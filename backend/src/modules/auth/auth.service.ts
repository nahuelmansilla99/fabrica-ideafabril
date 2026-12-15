import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { Repository } from 'typeorm';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import {
  PERMISOS,
  PERMISOS_OFICINA,
  rolRequierePin,
} from '../../common/constants/permisos.constants';
import { PinTokenPayload, UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { Usuario } from '../../database/entities';
import { LoginDto, ValidarPinDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
    private readonly jwtService: JwtService,
  ) {}

  async login(
    dto: LoginDto,
  ): Promise<{ token: string; maxAgeMs: number; usuario: UsuarioSesion }> {
    const usuario = await this.usuarioRepo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .innerJoinAndSelect('u.rol', 'rol')
      .where('LOWER(u.usuario) = LOWER(:usuario)', { usuario: dto.usuario.trim() })
      .andWhere('u.activo = true')
      .andWhere('rol.activo = true')
      .getOne();

    if (!usuario || !usuario.passwordHash) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const valida = await argon2.verify(usuario.passwordHash, dto.password);
    if (!valida) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const permisos = usuario.rol.permisos ?? [];
    const sesion: UsuarioSesion = {
      id: usuario.id,
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rolId: usuario.rolId,
      rolNombre: usuario.rol.nombre,
      permisos,
    };

    const tieneOficina = permisos.some((p) => (PERMISOS_OFICINA as string[]).includes(p));
    const esSoloEstacion =
      sesion.rolNombre === ROLES_BASE.ESTACION_PLANTA ||
      (permisos.includes(PERMISOS.ACCESO_ESTACION_PLANTA) && !tieneOficina);

    const expiresIn = esSoloEstacion ? '365d' : '12h';
    const maxAgeMs = esSoloEstacion ? 365 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;

    const token = await this.jwtService.signAsync(
      { sub: sesion.id, rolNombre: sesion.rolNombre, permisos },
      { expiresIn },
    );

    return { token, maxAgeMs, usuario: sesion };
  }

  async generarTokenEstacionPlanta(): Promise<string> {
    return this.jwtService.signAsync({ tipo: 'ESTACION_PLANTA' }, { expiresIn: '365d' });
  }

  async validarPin(dto: ValidarPinDto): Promise<{
    pinToken: string;
    expiraEnSegundos: number;
    usuario: { id: string; nombre: string; rolNombre: string };
  }> {
    const usuario = await this.usuarioRepo
      .createQueryBuilder('u')
      .addSelect('u.pinHash')
      .innerJoinAndSelect('u.rol', 'rol')
      .where('u.id = :id', { id: dto.usuarioId })
      .andWhere('u.activo = true')
      .andWhere('rol.activo = true')
      .getOne();

    if (!usuario || !usuario.pinHash || !rolRequierePin(usuario.rol.permisos ?? [])) {
      throw new UnauthorizedException('Usuario o PIN incorrecto.');
    }

    const valido = await argon2.verify(usuario.pinHash, dto.pin);
    if (!valido) {
      throw new UnauthorizedException('PIN incorrecto.');
    }

    const expiraEnSegundos = 90;
    const payload: PinTokenPayload = {
      sub: usuario.id,
      nombre: usuario.nombre,
      tipo: 'PIN_PLANTA',
    };
    const pinToken = await this.jwtService.signAsync(payload, {
      expiresIn: `${expiraEnSegundos}s`,
    });

    return {
      pinToken,
      expiraEnSegundos,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        rolNombre: usuario.rol.nombre,
      },
    };
  }

  verificarPinToken(pinToken: string): PinTokenPayload {
    try {
      const payload = this.jwtService.verify<PinTokenPayload>(pinToken);
      if (payload.tipo !== 'PIN_PLANTA' || !payload.sub) {
        throw new UnauthorizedException('Token de PIN inválido.');
      }
      return payload;
    } catch {
      throw new UnauthorizedException('Tu autorización por PIN expiró. Volvé a ingresar tu PIN.');
    }
  }
}
