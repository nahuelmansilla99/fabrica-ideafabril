import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { Repository } from 'typeorm';
import {
  JWT_AUDIENCE,
  JWT_TOKEN_TIPO,
  ROLES_BASE,
} from '../../common/constants/dominio.constants';
import {
  PERMISOS,
  PERMISOS_OFICINA,
  rolRequierePin,
} from '../../common/constants/permisos.constants';
import {
  EstacionPlantaTokenPayload,
  PinTokenPayload,
  SesionTokenPayload,
  UsuarioSesion,
} from '../../common/interfaces/usuario-sesion.interface';
import { obtenerSessionTtlDias } from '../../config/security.config';
import { EstacionPlanta, Usuario } from '../../database/entities';
import { LoginDto, ValidarPinDto } from './dto/auth.dto';
import {
  LoginLockoutService,
  POLITICA_LOGIN,
  POLITICA_PIN,
} from './login-lockout.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
    @InjectRepository(EstacionPlanta)
    private readonly estacionRepo: Repository<EstacionPlanta>,
    private readonly jwtService: JwtService,
    private readonly lockoutService: LoginLockoutService,
    private readonly configService?: ConfigService,
  ) {}

  async login(
    dto: LoginDto,
  ): Promise<{ token: string; maxAgeMs: number; usuario: UsuarioSesion }> {
    const usuarioNormalizado = dto.usuario.trim();
    const claveBloqueo = `login:${usuarioNormalizado.toLowerCase()}`;
    this.lockoutService.verificarNoBloqueado(claveBloqueo, POLITICA_LOGIN);

    const usuario = await this.usuarioRepo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .innerJoinAndSelect('u.rol', 'rol')
      .where('LOWER(u.usuario) = LOWER(:usuario)', {
        usuario: usuarioNormalizado,
      })
      .andWhere('u.activo = true')
      .andWhere('rol.activo = true')
      .getOne();

    if (!usuario || !usuario.passwordHash) {
      this.lockoutService.registrarFallo(claveBloqueo, POLITICA_LOGIN);
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const valida = await argon2.verify(usuario.passwordHash, dto.password);
    if (!valida) {
      this.lockoutService.registrarFallo(claveBloqueo, POLITICA_LOGIN);
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    this.lockoutService.limpiar(claveBloqueo);

    const permisos = usuario.rol.permisos ?? [];
    const sesion: UsuarioSesion = {
      id: usuario.id,
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rolId: usuario.rolId,
      rolNombre: usuario.rol.nombre,
      permisos,
    };

    const tieneOficina = permisos.some((p) =>
      (PERMISOS_OFICINA as string[]).includes(p),
    );
    const esSoloEstacion =
      sesion.rolNombre === ROLES_BASE.ESTACION_PLANTA ||
      (permisos.includes(PERMISOS.ACCESO_ESTACION_PLANTA) && !tieneOficina);

    const diasSesionOficina = obtenerSessionTtlDias(this.configService);
    const diasSesion = esSoloEstacion ? 365 : diasSesionOficina;
    const expiresInSegundos = diasSesion * 24 * 60 * 60;
    const maxAgeMs = expiresInSegundos * 1000;

    const payload: SesionTokenPayload = {
      sub: sesion.id,
      rolNombre: sesion.rolNombre,
      permisos,
      tokenVersion: usuario.tokenVersion ?? 1,
      tipo: JWT_TOKEN_TIPO.SESION,
    };

    const token = await this.jwtService.signAsync(payload, {
      expiresIn: expiresInSegundos,
      audience: JWT_AUDIENCE.SESION,
    });

    return { token, maxAgeMs, usuario: sesion };
  }

  async autorizarEstacionPlanta(
    autorizadaPorId: string,
    etiqueta?: string,
  ): Promise<string> {
    const estacion = await this.estacionRepo.save(
      this.estacionRepo.create({
        autorizadaPorId,
        etiqueta: etiqueta?.trim().slice(0, 120) || 'Estación de planta',
        activo: true,
        revocadaEn: null,
      }),
    );

    const payload: EstacionPlantaTokenPayload = {
      jti: estacion.id,
      tipo: JWT_TOKEN_TIPO.ESTACION_PLANTA,
    };

    return this.jwtService.signAsync(payload, {
      expiresIn: '365d',
      audience: JWT_AUDIENCE.ESTACION_PLANTA,
    });
  }

  async verificarTokenEstacionPlanta(token: string): Promise<boolean> {
    try {
      const payload = this.jwtService.verify<
        Partial<EstacionPlantaTokenPayload>
      >(token, {
        audience: JWT_AUDIENCE.ESTACION_PLANTA,
      });
      if (payload.tipo !== JWT_TOKEN_TIPO.ESTACION_PLANTA || !payload.jti) {
        return false;
      }

      const estacion = await this.estacionRepo.findOne({
        where: { id: payload.jti, activo: true },
      });
      return Boolean(estacion);
    } catch {
      return false;
    }
  }

  async revocarEstacionPlantaPorToken(token?: string): Promise<void> {
    if (!token) return;

    try {
      const payload = this.jwtService.verify<
        Partial<EstacionPlantaTokenPayload>
      >(token, {
        audience: JWT_AUDIENCE.ESTACION_PLANTA,
      });
      if (payload.tipo !== JWT_TOKEN_TIPO.ESTACION_PLANTA || !payload.jti) {
        return;
      }

      await this.estacionRepo.update(
        { id: payload.jti, activo: true },
        { activo: false, revocadaEn: new Date() },
      );
    } catch {
      // Token inválido o expirado; no requiere actualización en DB
    }
  }

  async revocarTodasLasEstacionesPlanta(): Promise<number> {
    const resultado = await this.estacionRepo.update(
      { activo: true },
      { activo: false, revocadaEn: new Date() },
    );
    return resultado.affected ?? 0;
  }

  async validarSesionActivaParaEstacion(token: string): Promise<boolean> {
    try {
      const payload = this.jwtService.verify<Partial<SesionTokenPayload>>(
        token,
        {
          audience: JWT_AUDIENCE.SESION,
        },
      );
      if (payload.tipo !== JWT_TOKEN_TIPO.SESION || !payload.sub) {
        return false;
      }

      const usuario = await this.usuarioRepo.findOne({
        where: { id: payload.sub, activo: true },
        relations: { rol: true },
      });

      if (!usuario || !usuario.rol?.activo) {
        return false;
      }

      const versionActual = usuario.tokenVersion ?? 1;
      if (
        typeof payload.tokenVersion !== 'number' ||
        payload.tokenVersion !== versionActual
      ) {
        return false;
      }

      const permisos = usuario.rol.permisos ?? [];
      return (
        usuario.rol.nombre === ROLES_BASE.SYSADMIN ||
        usuario.rol.nombre === ROLES_BASE.ADMIN ||
        usuario.rol.nombre === ROLES_BASE.ESTACION_PLANTA ||
        permisos.includes(PERMISOS.ACCESO_ESTACION_PLANTA) ||
        permisos.includes(PERMISOS.VER_TABLERO) ||
        permisos.includes(PERMISOS.ADMINISTRAR_SISTEMA)
      );
    } catch {
      return false;
    }
  }

  async validarPin(dto: ValidarPinDto): Promise<{
    pinToken: string;
    expiraEnSegundos: number;
    usuario: { id: string; nombre: string; rolNombre: string };
  }> {
    const claveBloqueo = `pin:${dto.usuarioId}`;
    this.lockoutService.verificarNoBloqueado(claveBloqueo, POLITICA_PIN);

    const usuario = await this.usuarioRepo
      .createQueryBuilder('u')
      .addSelect('u.pinHash')
      .innerJoinAndSelect('u.rol', 'rol')
      .where('u.id = :id', { id: dto.usuarioId })
      .andWhere('u.activo = true')
      .andWhere('rol.activo = true')
      .getOne();

    if (
      !usuario ||
      !usuario.pinHash ||
      !rolRequierePin(usuario.rol.permisos ?? [])
    ) {
      this.lockoutService.registrarFallo(claveBloqueo, POLITICA_PIN);
      throw new UnauthorizedException('Usuario o PIN incorrecto.');
    }

    const valido = await argon2.verify(usuario.pinHash, dto.pin);
    if (!valido) {
      this.lockoutService.registrarFallo(claveBloqueo, POLITICA_PIN);
      throw new UnauthorizedException('Usuario o PIN incorrecto.');
    }

    this.lockoutService.limpiar(claveBloqueo);

    const expiraEnSegundos = 180;
    const payload: PinTokenPayload = {
      sub: usuario.id,
      nombre: usuario.nombre,
      tipo: JWT_TOKEN_TIPO.PIN_PLANTA,
    };
    const pinToken = await this.jwtService.signAsync(payload, {
      expiresIn: `${expiraEnSegundos}s`,
      audience: JWT_AUDIENCE.PIN_PLANTA,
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
      const payload = this.jwtService.verify<Partial<PinTokenPayload>>(
        pinToken,
        {
          audience: JWT_AUDIENCE.PIN_PLANTA,
        },
      );
      if (
        payload.tipo !== JWT_TOKEN_TIPO.PIN_PLANTA ||
        !payload.sub ||
        !payload.nombre
      ) {
        throw new UnauthorizedException('Token de PIN inválido.');
      }
      return {
        sub: payload.sub,
        nombre: payload.nombre,
        tipo: JWT_TOKEN_TIPO.PIN_PLANTA,
      };
    } catch {
      throw new UnauthorizedException(
        'Tu autorización por PIN expiró. Volvé a ingresar tu PIN.',
      );
    }
  }
}
