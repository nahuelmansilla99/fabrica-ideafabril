import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { COOKIE_AUTH } from '../../common/constants/dominio.constants';
import { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { Usuario } from '../../database/entities';

interface JwtPayload {
  sub: string;
  rolNombre: string;
}

function extraerToken(req: Request): string | null {
  const cookies = req?.cookies as Record<string, string> | undefined;
  if (cookies?.[COOKIE_AUTH]) {
    return cookies[COOKIE_AUTH];
  }
  return ExtractJwt.fromAuthHeaderAsBearerToken()(req);
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
  ) {
    super({
      jwtFromRequest: extraerToken,
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') ?? 'dev-secret-cambiar-en-produccion',
    });
  }

  async validate(payload: JwtPayload): Promise<UsuarioSesion> {
    const usuario = await this.usuarioRepo.findOne({
      where: { id: payload.sub, activo: true },
      relations: { rol: true },
    });

    if (!usuario || !usuario.rol?.activo) {
      throw new UnauthorizedException('Sesión inválida o usuario desactivado.');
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
