import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { Repository } from 'typeorm';
import {
  JWT_AUDIENCE,
  JWT_TOKEN_TIPO,
} from '../../common/constants/dominio.constants';
import {
  PERMISOS,
  PERMISOS_OFICINA,
  rolRequierePin,
  tieneAccesoSistemaCompleto,
} from '../../common/constants/permisos.constants';
import {
  EstacionPlantaTokenPayload,
  PinTokenPayload,
  SesionTokenPayload,
  UsuarioSesion,
} from '../../common/interfaces/usuario-sesion.interface';
import { obtenerSessionTtlDias } from '../../config/security.config';
import { EstacionPlanta, Usuario } from '../../database/entities';
import {
  AuditoriaAccesoService,
  FiltrosAuditoria,
} from './auditoria-acceso.service';
import { CerrarEstacionDto, LoginDto, ValidarPinDto } from './dto/auth.dto';
import {
  LoginLockoutService,
  POLITICA_CIERRE_ESTACION,
  POLITICA_LOGIN,
  POLITICA_PIN,
} from './login-lockout.service';

export interface ContextoAccesoRequest {
  ip?: string | null;
  userAgent?: string | null;
}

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
    private readonly auditoriaService?: AuditoriaAccesoService,
  ) {}

  async login(
    dto: LoginDto,
    contexto?: ContextoAccesoRequest,
  ): Promise<{ token: string; maxAgeMs: number; usuario: UsuarioSesion }> {
    const usuarioNormalizado = dto.usuario.trim();
    const claveBloqueo = `login:${usuarioNormalizado.toLowerCase()}`;

    try {
      await this.lockoutService.verificarNoBloqueado(
        claveBloqueo,
        POLITICA_LOGIN,
      );
    } catch (error) {
      await this.auditoriaService?.registrar({
        tipo: 'LOGIN',
        identificador: usuarioNormalizado,
        exitoso: false,
        motivo: 'CUENTA_BLOQUEADA',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw error;
    }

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
      const fallo = await this.lockoutService.registrarFallo(
        claveBloqueo,
        usuarioNormalizado,
        POLITICA_LOGIN,
      );
      await this.auditoriaService?.registrar({
        tipo: 'LOGIN',
        identificador: usuarioNormalizado,
        exitoso: false,
        motivo: fallo.bloqueadoHasta
          ? `CREDENCIALES_INVALIDAS_BLOQUEADO_${fallo.intentosFallidos}`
          : 'CREDENCIALES_INVALIDAS',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    const valida = await argon2.verify(usuario.passwordHash, dto.password);
    if (!valida) {
      const fallo = await this.lockoutService.registrarFallo(
        claveBloqueo,
        usuarioNormalizado,
        POLITICA_LOGIN,
      );
      await this.auditoriaService?.registrar({
        tipo: 'LOGIN',
        identificador: usuarioNormalizado,
        usuarioId: usuario.id,
        exitoso: false,
        motivo: fallo.bloqueadoHasta
          ? `CLAVE_INCORRECTA_BLOQUEADO_${fallo.intentosFallidos}`
          : 'CLAVE_INCORRECTA',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }

    await this.lockoutService.limpiar(claveBloqueo);
    await this.auditoriaService?.registrar({
      tipo: 'LOGIN',
      identificador: usuarioNormalizado,
      usuarioId: usuario.id,
      exitoso: true,
      motivo: 'OK',
      ip: contexto?.ip,
      userAgent: contexto?.userAgent,
    });

    const permisos = usuario.rol.permisos ?? [];
    const sesion: UsuarioSesion = {
      id: usuario.id,
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rolId: usuario.rolId,
      rolNombre: usuario.rol.nombre,
      permisos,
    };

    const esSoloEstacion = this.esSoloEstacionPlanta(permisos);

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

  esSoloEstacionPlanta(permisos: string[]): boolean {
    const tieneOficina = permisos.some((p) =>
      (PERMISOS_OFICINA as readonly string[]).includes(p),
    );
    return permisos.includes(PERMISOS.ACCESO_ESTACION_PLANTA) && !tieneOficina;
  }

  private esAdminAutorizadoParaCerrarEstacion(permisos: string[]): boolean {
    return (
      tieneAccesoSistemaCompleto(permisos) ||
      permisos.includes(PERMISOS.ADMINISTRAR_TERMINALES) ||
      permisos.includes(PERMISOS.GESTIONAR_USUARIOS)
    );
  }

  async esTokenDeSoloEstacionPlanta(token?: string): Promise<boolean> {
    if (!token) return false;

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

      return this.esSoloEstacionPlanta(usuario.rol.permisos ?? []);
    } catch {
      return false;
    }
  }

  async validarCierreEstacion(
    sesionActual: UsuarioSesion,
    dto: CerrarEstacionDto,
    contexto?: ContextoAccesoRequest,
  ): Promise<{ autorizadaPor: string }> {
    const usuarioIngresado = dto.usuario?.trim();
    const modoAdmin = Boolean(usuarioIngresado);
    const identificador = modoAdmin
      ? usuarioIngresado!
      : sesionActual.usuario?.trim() || sesionActual.nombre;
    const claveBloqueo = modoAdmin
      ? `cierre-estacion:${usuarioIngresado!.toLowerCase()}`
      : `cierre-estacion:${(sesionActual.usuario ?? sesionActual.id).toLowerCase()}`;

    try {
      await this.lockoutService.verificarNoBloqueado(
        claveBloqueo,
        POLITICA_CIERRE_ESTACION,
      );
    } catch (error) {
      await this.auditoriaService?.registrar({
        tipo: 'CIERRE_ESTACION',
        identificador,
        usuarioId: modoAdmin ? null : sesionActual.id,
        exitoso: false,
        motivo: 'CUENTA_BLOQUEADA',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw error;
    }

    const qb = this.usuarioRepo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .innerJoinAndSelect('u.rol', 'rol')
      .andWhere('u.activo = true')
      .andWhere('rol.activo = true');

    if (modoAdmin) {
      qb.andWhere('LOWER(u.usuario) = LOWER(:usuario)', {
        usuario: usuarioIngresado,
      });
    } else {
      qb.andWhere('u.id = :id', { id: sesionActual.id });
    }

    const usuario = await qb.getOne();

    if (!usuario || !usuario.passwordHash) {
      const fallo = await this.lockoutService.registrarFallo(
        claveBloqueo,
        identificador,
        POLITICA_CIERRE_ESTACION,
      );
      await this.auditoriaService?.registrar({
        tipo: 'CIERRE_ESTACION',
        identificador,
        usuarioId: modoAdmin ? null : sesionActual.id,
        exitoso: false,
        motivo: fallo.bloqueadoHasta
          ? `CREDENCIALES_INVALIDAS_BLOQUEADO_${fallo.intentosFallidos}`
          : 'CREDENCIALES_INVALIDAS',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw new UnauthorizedException(
        modoAdmin
          ? 'Usuario o contraseña incorrectos.'
          : 'Contraseña de estación incorrecta.',
      );
    }

    const valida = await argon2.verify(usuario.passwordHash, dto.password);
    if (!valida) {
      const fallo = await this.lockoutService.registrarFallo(
        claveBloqueo,
        identificador,
        POLITICA_CIERRE_ESTACION,
      );
      await this.auditoriaService?.registrar({
        tipo: 'CIERRE_ESTACION',
        identificador,
        usuarioId: usuario.id,
        exitoso: false,
        motivo: fallo.bloqueadoHasta
          ? `CLAVE_INCORRECTA_BLOQUEADO_${fallo.intentosFallidos}`
          : 'CLAVE_INCORRECTA',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw new UnauthorizedException(
        modoAdmin
          ? 'Usuario o contraseña incorrectos.'
          : 'Contraseña de estación incorrecta.',
      );
    }

    if (modoAdmin) {
      const permisos = usuario.rol.permisos ?? [];
      const autorizado =
        usuario.id === sesionActual.id ||
        this.esAdminAutorizadoParaCerrarEstacion(permisos);
      if (!autorizado) {
        const fallo = await this.lockoutService.registrarFallo(
          claveBloqueo,
          identificador,
          POLITICA_CIERRE_ESTACION,
        );
        await this.auditoriaService?.registrar({
          tipo: 'CIERRE_ESTACION',
          identificador,
          usuarioId: usuario.id,
          exitoso: false,
          motivo: fallo.bloqueadoHasta
            ? `SIN_PERMISO_CIERRE_BLOQUEADO_${fallo.intentosFallidos}`
            : 'SIN_PERMISO_CIERRE_ESTACION',
          ip: contexto?.ip,
          userAgent: contexto?.userAgent,
        });
        throw new ForbiddenException(
          'Esta cuenta no tiene permisos de administrador para cerrar la estación.',
        );
      }
    }

    await this.lockoutService.limpiar(claveBloqueo);
    await this.auditoriaService?.registrar({
      tipo: 'CIERRE_ESTACION',
      identificador,
      usuarioId: usuario.id,
      exitoso: true,
      motivo: modoAdmin
        ? `ESTACION_CERRADA_POR_${usuario.nombre}`
        : 'ESTACION_CERRADA',
      ip: contexto?.ip,
      userAgent: contexto?.userAgent,
    });

    return { autorizadaPor: usuario.nombre };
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
        permisos.includes(PERMISOS.ACCESO_ESTACION_PLANTA) ||
        permisos.some((p) => (PERMISOS_OFICINA as readonly string[]).includes(p))
      );
    } catch {
      return false;
    }
  }

  async validarPin(
    dto: ValidarPinDto,
    contexto?: ContextoAccesoRequest,
  ): Promise<{
    pinToken: string;
    expiraEnSegundos: number;
    usuario: { id: string; nombre: string; rolNombre: string };
  }> {
    const claveBloqueo = `pin:${dto.usuarioId}`;

    try {
      await this.lockoutService.verificarNoBloqueado(
        claveBloqueo,
        POLITICA_PIN,
      );
    } catch (error) {
      await this.auditoriaService?.registrar({
        tipo: 'PIN',
        identificador: dto.usuarioId,
        usuarioId: dto.usuarioId,
        exitoso: false,
        motivo: 'PIN_BLOQUEADO',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw error;
    }

    const usuario = await this.usuarioRepo
      .createQueryBuilder('u')
      .addSelect('u.pinHash')
      .innerJoinAndSelect('u.rol', 'rol')
      .where('u.id = :id', { id: dto.usuarioId })
      .andWhere('u.activo = true')
      .andWhere('rol.activo = true')
      .getOne();

    const identificadorPin = usuario?.nombre ?? dto.usuarioId;

    if (
      !usuario ||
      !usuario.pinHash ||
      !rolRequierePin(usuario.rol.permisos ?? [])
    ) {
      await this.lockoutService.registrarFallo(
        claveBloqueo,
        identificadorPin,
        POLITICA_PIN,
      );
      await this.auditoriaService?.registrar({
        tipo: 'PIN',
        identificador: identificadorPin,
        usuarioId: usuario?.id ?? null,
        exitoso: false,
        motivo: 'PIN_NO_AUTORIZADO',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw new UnauthorizedException('PIN incorrecto.');
    }

    const valido = await argon2.verify(usuario.pinHash, dto.pin);
    if (!valido) {
      const fallo = await this.lockoutService.registrarFallo(
        claveBloqueo,
        identificadorPin,
        POLITICA_PIN,
      );
      await this.auditoriaService?.registrar({
        tipo: 'PIN',
        identificador: identificadorPin,
        usuarioId: usuario.id,
        exitoso: false,
        motivo: fallo.bloqueadoHasta
          ? `PIN_INCORRECTO_BLOQUEADO_${fallo.intentosFallidos}`
          : 'PIN_INCORRECTO',
        ip: contexto?.ip,
        userAgent: contexto?.userAgent,
      });
      throw new UnauthorizedException('PIN incorrecto.');
    }

    await this.lockoutService.limpiar(claveBloqueo);
    await this.auditoriaService?.registrar({
      tipo: 'PIN',
      identificador: identificadorPin,
      usuarioId: usuario.id,
      exitoso: true,
      motivo: 'OK',
      ip: contexto?.ip,
      userAgent: contexto?.userAgent,
    });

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

  private async obtenerIdentidadesSistema(): Promise<{
    usuarioIds: string[];
    identificadoresLower: string[];
    clavesBloqueo: Set<string>;
  }> {
    const usuarios = await this.usuarioRepo.find({
      relations: { rol: true },
    });
    const usuariosSistema = usuarios.filter((u) =>
      tieneAccesoSistemaCompleto(u.rol?.permisos ?? []),
    );

    const usuarioIds: string[] = [];
    const identificadoresSet = new Set<string>();
    const clavesBloqueo = new Set<string>();

    for (const u of usuariosSistema) {
      usuarioIds.push(u.id);
      identificadoresSet.add(u.id.toLowerCase());
      clavesBloqueo.add(`pin:${u.id}`);
      if (u.nombre?.trim()) {
        identificadoresSet.add(u.nombre.trim().toLowerCase());
      }
      if (u.usuario?.trim()) {
        const usrLower = u.usuario.trim().toLowerCase();
        identificadoresSet.add(usrLower);
        clavesBloqueo.add(`login:${usrLower}`);
        clavesBloqueo.add(`cierre-estacion:${usrLower}`);
      }
    }

    return {
      usuarioIds,
      identificadoresLower: [...identificadoresSet],
      clavesBloqueo,
    };
  }

  private perteneceAIdentidadSistema(
    bloqueo: { clave: string; identificador: string },
    identidadesSistema: {
      identificadoresLower: string[];
      clavesBloqueo: Set<string>;
    },
  ): boolean {
    return (
      identidadesSistema.clavesBloqueo.has(bloqueo.clave) ||
      identidadesSistema.identificadoresLower.includes(
        bloqueo.identificador.trim().toLowerCase(),
      )
    );
  }

  async obtenerPanelAuditoria(
    filtros: FiltrosAuditoria = {},
    solicitante?: UsuarioSesion,
  ) {
    const veTodo = solicitante
      ? tieneAccesoSistemaCompleto(solicitante.permisos ?? [])
      : true;
    const identidadesSistema = veTodo
      ? null
      : await this.obtenerIdentidadesSistema();

    const filtrosEfectivos: FiltrosAuditoria = identidadesSistema
      ? {
          ...filtros,
          excluirUsuarioIds: identidadesSistema.usuarioIds,
          excluirIdentificadoresLower: identidadesSistema.identificadoresLower,
        }
      : filtros;

    const [auditoria, todosBloqueosActivos] = await Promise.all([
      this.auditoriaService
        ? this.auditoriaService.consultar(filtrosEfectivos)
        : Promise.resolve({
            eventos: [],
            resumen: { ultimas24hExitosos: 0, ultimas24hFallidos: 0 },
          }),
      this.lockoutService.listarBloqueosActivos(),
    ]);

    const bloqueosActivos = identidadesSistema
      ? todosBloqueosActivos.filter(
          (b) => !this.perteneceAIdentidadSistema(b, identidadesSistema),
        )
      : todosBloqueosActivos;

    return {
      eventos: auditoria.eventos,
      bloqueosActivos: bloqueosActivos.map((b) => ({
        id: b.id,
        tipo: b.tipo,
        identificador: b.identificador,
        intentosFallidos: b.intentosFallidos,
        bloqueadoHasta: b.bloqueadoHasta,
        actualizadoEn: b.actualizadoEn,
      })),
      resumen: {
        ...auditoria.resumen,
        bloqueosActivos: bloqueosActivos.length,
      },
    };
  }

  async desbloquearAcceso(
    bloqueoId: string,
    admin: UsuarioSesion,
    contexto?: ContextoAccesoRequest,
  ): Promise<{ ok: true; identificador: string }> {
    if (!tieneAccesoSistemaCompleto(admin.permisos ?? [])) {
      const bloqueo = await this.lockoutService.obtenerPorId(bloqueoId);
      if (!bloqueo) {
        throw new NotFoundException('Bloqueo no encontrado.');
      }
      const identidadesSistema = await this.obtenerIdentidadesSistema();
      if (this.perteneceAIdentidadSistema(bloqueo, identidadesSistema)) {
        throw new ForbiddenException(
          'No tenés permisos para desbloquear esta cuenta.',
        );
      }
    }

    const desbloqueado = await this.lockoutService.desbloquearPorId(bloqueoId);
    if (!desbloqueado) {
      throw new NotFoundException('Bloqueo no encontrado.');
    }
    await this.auditoriaService?.registrar({
      tipo: 'DESBLOQUEO',
      identificador: desbloqueado.identificador,
      usuarioId: admin.id,
      exitoso: true,
      motivo: `DESBLOQUEADO_POR_${admin.nombre}`,
      ip: contexto?.ip,
      userAgent: contexto?.userAgent,
    });
    return { ok: true, identificador: desbloqueado.identificador };
  }
}
