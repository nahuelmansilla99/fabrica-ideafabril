import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import {
  COOKIE_AUTH,
  JWT_AUDIENCE,
  JWT_TOKEN_TIPO,
} from '../../common/constants/dominio.constants';
import {
  SesionTokenPayload,
  UsuarioSesion,
} from '../../common/interfaces/usuario-sesion.interface';
import { obtenerJwtSecret } from '../../config/security.config';
import { Usuario } from '../../database/entities';

function extraerTokenDeCookie(req: Request): string | null {
  const cookies = req?.cookies as Record<string, string> | undefined;
  return cookies?.[COOKIE_AUTH] ?? null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
  ) {
    super({
      jwtFromRequest: extraerTokenDeCookie,
      ignoreExpiration: false,
      audience: JWT_AUDIENCE.SESION,
      secretOrKey: obtenerJwtSecret(configService),
    });
  }

  async validate(payload: Partial<SesionTokenPayload>): Promise<UsuarioSesion> {
    if (payload.tipo !== JWT_TOKEN_TIPO.SESION || !payload.sub) {
      throw new UnauthorizedException('Token de sesión inválido.');
    }

    const usuario = await this.usuarioRepo.findOne({
      where: { id: payload.sub, activo: true },
      relations: { rol: true },
    });

    if (!usuario || !usuario.rol?.activo) {
      throw new UnauthorizedException('Sesión inválida o usuario desactivado.');
    }

    const versionActual = usuario.tokenVersion ?? 1;
    if (
      typeof payload.tokenVersion !== 'number' ||
      payload.tokenVersion !== versionActual
    ) {
      throw new UnauthorizedException(
        'Tu sesión fue cerrada o expiró. Volvé a iniciar sesión.',
      );
    }

    return {
      id: usuario.id,
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rolId: usuario.rolId,
      rolNombre: usuario.rol.nombre,
      permisos: usuario.rol.permisos ?? [],
    };
  }
}
