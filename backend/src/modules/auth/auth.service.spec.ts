jest.mock('@nestjs/config', () => ({
  ConfigService: class MockConfigService {},
}));

jest.mock('@nestjs/passport', () => ({
  PassportStrategy: (
    StrategyClass: new (opts: unknown, verify: () => void) => object,
  ) =>
    class MockPassportStrategy extends StrategyClass {
      readonly strategyOptions: Record<string, unknown>;
      constructor(opts: Record<string, unknown>) {
        super(opts, () => {});
        this.strategyOptions = opts;
      }
    },
}));

jest.mock('@nestjs/jwt', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const jwt = require('jsonwebtoken') as {
    sign: (payload: object, secret: string, options?: object) => string;
    verify: (token: string, secret: string, options?: object) => unknown;
  };
  return {
    JwtService: class MockJwtService {
      private readonly secret: string;
      constructor(opts?: { secret?: string }) {
        this.secret = opts?.secret ?? '';
      }
      signAsync(payload: object, options?: object): Promise<string> {
        return Promise.resolve(jwt.sign(payload, this.secret, options));
      }
      verify<T = unknown>(token: string, options?: object): T {
        return jwt.verify(token, this.secret, options) as T;
      }
    },
  };
});

import {
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Repository } from 'typeorm';
import {
  COOKIE_AUTH,
  COOKIE_ESTACION_PLANTA,
  JWT_AUDIENCE,
  JWT_TOKEN_TIPO,
  ROLES_BASE,
} from '../../common/constants/dominio.constants';
import {
  PERMISOS,
  PERMISOS_POR_ROL_BASE,
} from '../../common/constants/permisos.constants';
import { EstacionPlantaGuard } from '../../common/guards/estacion-planta.guard';
import { SesionTokenPayload } from '../../common/interfaces/usuario-sesion.interface';
import { BloqueoAcceso, EstacionPlanta, Usuario } from '../../database/entities';
import { AuditoriaAccesoService } from './auditoria-acceso.service';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { LoginLockoutService } from './login-lockout.service';

const TEST_SECRET = 'test-secret-muy-largo-para-suite-de-seguridad-2026';

describe('Seguridad de Autenticación (JWT, Estación de Planta y Lockout)', () => {
  let jwtService: JwtService;
  let lockoutService: LoginLockoutService;
  let auditoriaService: {
    registrar: jest.Mock;
    consultar: jest.Mock;
  };
  let usuarioRepo: {
    createQueryBuilder: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
  };
  let estacionRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
  };
  let authService: AuthService;
  let jwtStrategy: JwtStrategy;
  let estacionGuard: EstacionPlantaGuard;

  const crearQbUsuario = (resultado: unknown) => ({
    addSelect: jest.fn().mockReturnThis(),
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(resultado),
  });

  beforeEach(() => {
    jwtService = new JwtService({ secret: TEST_SECRET });
    const bloqueosMap = new Map<string, BloqueoAcceso>();
    let seqBloqueo = 1;
    const bloqueoRepoMock = {
      findOne: jest.fn(async ({ where }: { where: Partial<BloqueoAcceso> }) => {
        for (const fila of bloqueosMap.values()) {
          if (where.id && fila.id !== where.id) continue;
          if (where.clave && fila.clave !== where.clave) continue;
          if (where.activo !== undefined && fila.activo !== where.activo)
            continue;
          return fila;
        }
        return null;
      }),
      create: jest.fn((data: Partial<BloqueoAcceso>) => ({
        id: `bbbbbbbb-bbbb-4bbb-8bbb-${String(seqBloqueo++).padStart(12, '0')}`,
        creadoEn: new Date(),
        actualizadoEn: new Date(),
        ...data,
      })),
      save: jest.fn(async (entidad: BloqueoAcceso) => {
        bloqueosMap.set(entidad.clave, entidad);
        return entidad;
      }),
      find: jest.fn(async () =>
        Array.from(bloqueosMap.values()).filter((f) => f.activo),
      ),
    };
    lockoutService = new LoginLockoutService(
      bloqueoRepoMock as unknown as Repository<BloqueoAcceso>,
    );
    auditoriaService = {
      registrar: jest.fn().mockResolvedValue(undefined),
      consultar: jest.fn().mockResolvedValue({
        eventos: [],
        resumen: { ultimas24hExitosos: 0, ultimas24hFallidos: 0 },
      }),
    };
    usuarioRepo = {
      createQueryBuilder: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
    };
    estacionRepo = {
      create: jest.fn((x: unknown) => x),
      save: jest.fn((x: Record<string, unknown>) =>
        Promise.resolve({
          ...x,
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        }),
      ),
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_SECRET') return TEST_SECRET;
        if (key === 'SESSION_TTL_DAYS') return '14';
        return undefined;
      }),
    } as unknown as ConfigService;

    authService = new AuthService(
      usuarioRepo as unknown as Repository<Usuario>,
      estacionRepo as unknown as Repository<EstacionPlanta>,
      jwtService,
      lockoutService,
      configService,
      auditoriaService as unknown as AuditoriaAccesoService,
    );

    jwtStrategy = new JwtStrategy(
      configService,
      usuarioRepo as unknown as Repository<Usuario>,
    );
    estacionGuard = new EstacionPlantaGuard(authService);
  });

  it('separa audiencias y tipos de JWT: un pinToken NO sirve como sesión ni un token de sesión sirve como pinToken', async () => {
    const pinHash = await argon2.hash('1234');
    const passwordHash = await argon2.hash('ClaveSegura2026!');
    const sysadmin = {
      id: '11111111-1111-4111-8111-111111111111',
      nombre: 'Sysadmin',
      usuario: 'sysadmin',
      passwordHash,
      pinHash,
      rolId: '22222222-2222-4222-8222-222222222222',
      activo: true,
      tokenVersion: 1,
      rol: {
        nombre: ROLES_BASE.SYSADMIN,
        permisos: [
          PERMISOS.ADMINISTRAR_SISTEMA,
          PERMISOS.CARGAR_AVANCES_PLANTA,
        ],
        activo: true,
      },
    };

    usuarioRepo.createQueryBuilder.mockReturnValue(crearQbUsuario(sysadmin));
    usuarioRepo.findOne.mockResolvedValue(sysadmin);

    const { pinToken } = await authService.validarPin({
      usuarioId: sysadmin.id,
      pin: '1234',
    });

    // El pinToken es válido solo como PIN_PLANTA
    expect(authService.verificarPinToken(pinToken).sub).toBe(sysadmin.id);

    // El pinToken es rechazado al verificar audiencia de SESION y en JwtStrategy.validate
    expect(() =>
      jwtService.verify<Record<string, unknown>>(pinToken, {
        audience: JWT_AUDIENCE.SESION,
      }),
    ).toThrow();
    await expect(
      jwtStrategy.validate({
        sub: sysadmin.id,
        tipo: JWT_TOKEN_TIPO.PIN_PLANTA as unknown as typeof JWT_TOKEN_TIPO.SESION,
      }),
    ).rejects.toThrow(UnauthorizedException);

    // El pinToken tampoco pasa EstacionPlantaGuard como cookie de sesión
    expect(await authService.validarSesionActivaParaEstacion(pinToken)).toBe(
      false,
    );

    // A la inversa, un token de SESION es rechazado por verificarPinToken
    const { token: sessionToken } = await authService.login({
      usuario: 'sysadmin',
      password: 'ClaveSegura2026!',
    });
    expect(() => authService.verificarPinToken(sessionToken)).toThrow(
      UnauthorizedException,
    );

    // Pero sí pasa JwtStrategy.validate con tipo SESION
    const payloadSesion = jwtService.verify<Partial<SesionTokenPayload>>(
      sessionToken,
      {
        audience: JWT_AUDIENCE.SESION,
      },
    );
    const sesionValidada = await jwtStrategy.validate(payloadSesion);
    expect(sesionValidada.id).toBe(sysadmin.id);
    expect(sesionValidada.rolNombre).toBe(ROLES_BASE.SYSADMIN);
  });

  it('revoca estaciones de planta en base de datos e invalida cookies copiadas inmediatamente', async () => {
    const tokenEstacion = await authService.autorizarEstacionPlanta(
      '11111111-1111-4111-8111-111111111111',
      'PC Planta 1',
    );

    estacionRepo.findOne.mockResolvedValue({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      activo: true,
    });
    expect(await authService.verificarTokenEstacionPlanta(tokenEstacion)).toBe(
      true,
    );

    // Al revocar, se actualiza en DB
    await authService.revocarEstacionPlantaPorToken(tokenEstacion);
    expect(estacionRepo.update).toHaveBeenCalledWith(
      { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', activo: true },
      expect.objectContaining({ activo: false }),
    );

    // Una vez inactiva en DB, la cookie ya no autoriza acceso
    estacionRepo.findOne.mockResolvedValue(null);
    expect(await authService.verificarTokenEstacionPlanta(tokenEstacion)).toBe(
      false,
    );
  });

  it('EstacionPlantaGuard rechaza usuarios desactivados en DB aunque tengan JWT vigente', async () => {
    const tokenSesion = await jwtService.signAsync(
      {
        sub: '33333333-3333-4333-8333-333333333333',
        rolNombre: ROLES_BASE.ESTACION_PLANTA,
        permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
        tokenVersion: 1,
        tipo: JWT_TOKEN_TIPO.SESION,
      },
      { expiresIn: '365d', audience: JWT_AUDIENCE.SESION },
    );

    // Usuario inactivo en DB (findOne con activo: true devuelve null)
    usuarioRepo.findOne.mockResolvedValue(null);

    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({
          cookies: {
            [COOKIE_AUTH]: tokenSesion,
            [COOKIE_ESTACION_PLANTA]: undefined,
          },
        }),
      }),
    } as unknown as ExecutionContext;

    await expect(estacionGuard.canActivate(ctx)).rejects.toThrow(
      UnauthorizedException,
    );

    // Si está activo en DB con permiso vigente, permite acceso
    usuarioRepo.findOne.mockResolvedValue({
      id: '33333333-3333-4333-8333-333333333333',
      activo: true,
      tokenVersion: 1,
      rol: {
        nombre: ROLES_BASE.ESTACION_PLANTA,
        permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
        activo: true,
      },
    });
    await expect(estacionGuard.canActivate(ctx)).resolves.toBe(true);
  });

  it('respeta SESSION_TTL_DAYS e invalida tokens previos cuando cambia tokenVersion en DB', async () => {
    const passwordHash = await argon2.hash('ClaveSegura2026!');
    const admin = {
      id: '77777777-7777-4777-8777-777777777777',
      nombre: 'Dirección',
      usuario: 'admin',
      passwordHash,
      rolId: '88888888-8888-4888-8888-888888888888',
      activo: true,
      tokenVersion: 2,
      rol: {
        nombre: ROLES_BASE.ADMIN,
        permisos: [PERMISOS.VER_TABLERO],
        activo: true,
      },
    };

    usuarioRepo.createQueryBuilder.mockReturnValue(crearQbUsuario(admin));
    const { token, maxAgeMs } = await authService.login({
      usuario: 'admin',
      password: 'ClaveSegura2026!',
    });

    // ConfigService mock configurado con SESSION_TTL_DAYS = '14'
    expect(maxAgeMs).toBe(14 * 24 * 60 * 60 * 1000);

    const payload = jwtService.verify<SesionTokenPayload>(token, {
      audience: JWT_AUDIENCE.SESION,
    });
    expect(payload.tokenVersion).toBe(2);

    // Coincide con tokenVersion=2 -> válido
    usuarioRepo.findOne.mockResolvedValue({ ...admin, tokenVersion: 2 });
    await expect(jwtStrategy.validate(payload)).resolves.toMatchObject({
      id: admin.id,
    });

    // Al incrementar tokenVersion (ej. cambio de clave o revocar sesiones) -> rechazado inmediatamente
    usuarioRepo.findOne.mockResolvedValue({ ...admin, tokenVersion: 3 });
    await expect(jwtStrategy.validate(payload)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(await authService.validarSesionActivaParaEstacion(token)).toBe(false);
  });

  it('bloquea temporalmente login tras 5 intentos fallidos para el mismo usuario', async () => {
    const passwordHash = await argon2.hash('ClaveCorrecta2026!');
    usuarioRepo.createQueryBuilder.mockReturnValue(
      crearQbUsuario({
        id: '44444444-4444-4444-8444-444444444444',
        nombre: 'Admin',
        usuario: 'admin',
        passwordHash,
        rolId: '55555555-5555-4555-8555-555555555555',
        activo: true,
        rol: {
          nombre: ROLES_BASE.ADMIN,
          permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
          activo: true,
        },
      }),
    );

    for (let i = 0; i < 5; i++) {
      await expect(
        authService.login({ usuario: 'admin', password: 'incorrecta' }),
      ).rejects.toThrow(UnauthorizedException);
    }

    // Al 6° intento, incluso con la clave correcta, responde 429 Too Many Requests y registra auditoría
    try {
      await authService.login(
        {
          usuario: 'admin',
          password: 'ClaveCorrecta2026!',
        },
        { ip: '190.10.20.30', userAgent: 'JestTest' },
      );
      fail('Debería haber bloqueado el intento');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    expect(auditoriaService.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'LOGIN',
        identificador: 'admin',
        exitoso: false,
        motivo: 'CUENTA_BLOQUEADA',
        ip: '190.10.20.30',
      }),
    );
  });

  it('bloquea temporalmente validarPin tras 5 intentos fallidos para el mismo usuarioId', async () => {
    const pinHash = await argon2.hash('9876');
    const operarioId = '66666666-6666-4666-8666-666666666666';
    usuarioRepo.createQueryBuilder.mockReturnValue(
      crearQbUsuario({
        id: operarioId,
        nombre: 'Operario',
        pinHash,
        activo: true,
        rol: {
          nombre: ROLES_BASE.PRODUCCION,
          permisos: [PERMISOS.CARGAR_AVANCES_PLANTA],
          activo: true,
        },
      }),
    );

    for (let i = 0; i < 5; i++) {
      await expect(
        authService.validarPin({ usuarioId: operarioId, pin: '0000' }),
      ).rejects.toThrow(UnauthorizedException);
    }

    try {
      await authService.validarPin({ usuarioId: operarioId, pin: '9876' });
      fail('Debería haber bloqueado el PIN');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });

  it('valida cierre de estación con contraseña de la propia terminal y audita el evento', async () => {
    const passwordHash = await argon2.hash('ClaveEstacion2026!');
    const sesionEstacion = {
      id: '99999999-9999-4999-8999-999999999999',
      nombre: 'Terminal Planta 1',
      usuario: 'planta',
      rolId: 'aaaaaaaa-1111-4111-8111-111111111111',
      rolNombre: ROLES_BASE.ESTACION_PLANTA,
      permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
    };

    usuarioRepo.createQueryBuilder.mockReturnValue(
      crearQbUsuario({
        ...sesionEstacion,
        passwordHash,
        activo: true,
        rol: {
          nombre: ROLES_BASE.ESTACION_PLANTA,
          permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
          activo: true,
        },
      }),
    );

    await expect(
      authService.validarCierreEstacion(sesionEstacion, {
        password: 'incorrecta',
      }),
    ).rejects.toThrow(UnauthorizedException);

    const res = await authService.validarCierreEstacion(
      sesionEstacion,
      { password: 'ClaveEstacion2026!' },
      { ip: '10.0.0.5', userAgent: 'PlantaKiosk' },
    );

    expect(res).toEqual({ autorizadaPor: 'Terminal Planta 1' });
    expect(auditoriaService.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'CIERRE_ESTACION',
        identificador: 'planta',
        usuarioId: sesionEstacion.id,
        exitoso: true,
        motivo: 'ESTACION_CERRADA',
      }),
    );
  });

  it('permite cerrar estación con credenciales de ADMIN/SYSADMIN y rechaza cuentas sin permisos', async () => {
    const passwordAdmin = await argon2.hash('ClaveAdmin2026!');
    const passwordOperario = await argon2.hash('ClaveOperario2026!');
    const sesionEstacion = {
      id: '99999999-9999-4999-8999-999999999999',
      nombre: 'Terminal Planta 1',
      usuario: 'planta',
      rolId: 'aaaaaaaa-1111-4111-8111-111111111111',
      rolNombre: ROLES_BASE.ESTACION_PLANTA,
      permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
    };

    // Cuenta sin permisos de administrador -> 403 Forbidden
    usuarioRepo.createQueryBuilder.mockReturnValue(
      crearQbUsuario({
        id: '12121212-1212-4121-8121-121212121212',
        nombre: 'Juan Operario',
        usuario: 'juan',
        passwordHash: passwordOperario,
        activo: true,
        rol: {
          nombre: ROLES_BASE.PRODUCCION,
          permisos: [PERMISOS.CARGAR_AVANCES_PLANTA],
          activo: true,
        },
      }),
    );

    await expect(
      authService.validarCierreEstacion(sesionEstacion, {
        usuario: 'juan',
        password: 'ClaveOperario2026!',
      }),
    ).rejects.toThrow(ForbiddenException);

    // Cuenta ADMIN -> autorizada
    usuarioRepo.createQueryBuilder.mockReturnValue(
      crearQbUsuario({
        id: '13131313-1313-4131-8131-131313131313',
        nombre: 'María Encargada',
        usuario: 'maria',
        passwordHash: passwordAdmin,
        activo: true,
        rol: {
          nombre: ROLES_BASE.ADMIN,
          permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
          activo: true,
        },
      }),
    );

    const res = await authService.validarCierreEstacion(sesionEstacion, {
      usuario: 'maria',
      password: 'ClaveAdmin2026!',
    });

    expect(res).toEqual({ autorizadaPor: 'María Encargada' });
    expect(auditoriaService.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'CIERRE_ESTACION',
        identificador: 'maria',
        exitoso: true,
        motivo: 'ESTACION_CERRADA_POR_María Encargada',
      }),
    );
  });

  it('bloquea cierre de estación tras 5 fallos e identifica correctamente tokens de solo estación', async () => {
    const passwordHash = await argon2.hash('ClaveEstacion2026!');
    const sesionEstacion = {
      id: '99999999-9999-4999-8999-999999999999',
      nombre: 'Terminal Planta 1',
      usuario: 'planta',
      rolId: 'aaaaaaaa-1111-4111-8111-111111111111',
      rolNombre: ROLES_BASE.ESTACION_PLANTA,
      permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
    };

    usuarioRepo.createQueryBuilder.mockReturnValue(
      crearQbUsuario({
        ...sesionEstacion,
        passwordHash,
        activo: true,
        rol: {
          nombre: ROLES_BASE.ESTACION_PLANTA,
          permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
          activo: true,
        },
      }),
    );

    for (let i = 0; i < 5; i++) {
      await expect(
        authService.validarCierreEstacion(sesionEstacion, {
          password: 'clave-invalida',
        }),
      ).rejects.toThrow(UnauthorizedException);
    }

    try {
      await authService.validarCierreEstacion(sesionEstacion, {
        password: 'ClaveEstacion2026!',
      });
      fail('Debería haber bloqueado el cierre tras 5 intentos fallidos');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Verifica esTokenDeSoloEstacionPlanta para distinguir estación vs oficina
    const tokenEstacion = await jwtService.signAsync(
      {
        sub: sesionEstacion.id,
        rolNombre: ROLES_BASE.ESTACION_PLANTA,
        permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
        tokenVersion: 1,
        tipo: JWT_TOKEN_TIPO.SESION,
      },
      { expiresIn: '1d', audience: JWT_AUDIENCE.SESION },
    );

    usuarioRepo.findOne.mockResolvedValue({
      id: sesionEstacion.id,
      activo: true,
      tokenVersion: 1,
      rol: {
        nombre: ROLES_BASE.ESTACION_PLANTA,
        permisos: [PERMISOS.ACCESO_ESTACION_PLANTA],
        activo: true,
      },
    });
    expect(await authService.esTokenDeSoloEstacionPlanta(tokenEstacion)).toBe(
      true,
    );

    usuarioRepo.findOne.mockResolvedValue({
      id: sesionEstacion.id,
      activo: true,
      tokenVersion: 1,
      rol: {
        nombre: ROLES_BASE.ADMIN,
        permisos: [PERMISOS.VER_TABLERO],
        activo: true,
      },
    });
    expect(await authService.esTokenDeSoloEstacionPlanta(tokenEstacion)).toBe(
      false,
    );
  });

  it('filtra eventos y bloqueos de SYSADMIN cuando consulta auditoría un ADMIN, pero permite desbloquear cuentas no-sistema', async () => {
    const sysadminUser = {
      id: '11111111-1111-4111-8111-111111111111',
      nombre: 'Sistemas (Sysadmin)',
      usuario: 'sysadmin',
      rol: {
        nombre: ROLES_BASE.SYSADMIN,
        permisos: [...PERMISOS_POR_ROL_BASE.SYSADMIN],
      },
    };
    const adminUser = {
      id: '22222222-2222-4222-8222-222222222222',
      nombre: 'Dirección',
      usuario: 'admin',
      rol: {
        nombre: ROLES_BASE.ADMIN,
        permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
      },
    };
    usuarioRepo.find.mockResolvedValue([sysadminUser, adminUser]);

    // Generamos 5 fallos para sysadmin y 5 fallos para admin para crear 2 bloqueos activos
    for (let i = 0; i < 5; i++) {
      await lockoutService.registrarFallo('login:sysadmin', 'sysadmin', {
        tipo: 'LOGIN',
        ventanaMs: 60_000,
        escalones: [{ desdeIntentos: 5, duracionMs: 60_000 }],
        mensajeBloqueo: () => 'Bloqueado',
      });
      await lockoutService.registrarFallo('login:admin', 'admin', {
        tipo: 'LOGIN',
        ventanaMs: 60_000,
        escalones: [{ desdeIntentos: 5, duracionMs: 60_000 }],
        mensajeBloqueo: () => 'Bloqueado',
      });
    }

    const sesionAdmin = {
      id: adminUser.id,
      nombre: adminUser.nombre,
      usuario: adminUser.usuario,
      rolId: 'rol-admin',
      rolNombre: ROLES_BASE.ADMIN,
      permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
    };
    const sesionSysadmin = {
      id: sysadminUser.id,
      nombre: sysadminUser.nombre,
      usuario: sysadminUser.usuario,
      rolId: 'rol-sysadmin',
      rolNombre: ROLES_BASE.SYSADMIN,
      permisos: [...PERMISOS_POR_ROL_BASE.SYSADMIN],
    };

    // ADMIN solo ve el bloqueo de admin y pasa exclusiones de sysadmin a auditoría
    const panelAdmin = await authService.obtenerPanelAuditoria({}, sesionAdmin);
    expect(panelAdmin.bloqueosActivos.map((b) => b.identificador)).toEqual(['admin']);
    expect(panelAdmin.resumen.bloqueosActivos).toBe(1);
    expect(auditoriaService.consultar).toHaveBeenCalledWith(
      expect.objectContaining({
        excluirUsuarioIds: [sysadminUser.id],
        excluirIdentificadoresLower: expect.arrayContaining(['sysadmin', 'sistemas (sysadmin)']),
      }),
    );

    // SYSADMIN ve ambos bloqueos sin exclusiones
    const panelSys = await authService.obtenerPanelAuditoria({}, sesionSysadmin);
    expect(panelSys.bloqueosActivos.map((b) => b.identificador)).toEqual(
      expect.arrayContaining(['sysadmin', 'admin']),
    );
    expect(panelSys.resumen.bloqueosActivos).toBe(2);

    const bloqueoSys = panelSys.bloqueosActivos.find((b) => b.identificador === 'sysadmin')!;
    const bloqueoAdm = panelSys.bloqueosActivos.find((b) => b.identificador === 'admin')!;

    // ADMIN no puede desbloquear cuenta de SYSADMIN
    await expect(
      authService.desbloquearAcceso(bloqueoSys.id, sesionAdmin),
    ).rejects.toThrow(ForbiddenException);

    // ADMIN sí puede desbloquear cuenta de ADMIN/operarios
    await expect(
      authService.desbloquearAcceso(bloqueoAdm.id, sesionAdmin),
    ).resolves.toEqual({ ok: true, identificador: 'admin' });

    // SYSADMIN sí puede desbloquear cuenta de SYSADMIN
    await expect(
      authService.desbloquearAcceso(bloqueoSys.id, sesionSysadmin),
    ).resolves.toEqual({ ok: true, identificador: 'sysadmin' });
  });
});
