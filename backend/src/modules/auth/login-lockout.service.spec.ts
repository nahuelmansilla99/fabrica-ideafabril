import { HttpException, HttpStatus } from '@nestjs/common';
import { Repository } from 'typeorm';
import { BloqueoAcceso } from '../../database/entities';
import {
  LoginLockoutService,
  POLITICA_LOGIN,
  POLITICA_PIN,
} from './login-lockout.service';

function crearBloqueoRepoEnMemoria() {
  const filas = new Map<string, BloqueoAcceso>();
  let seq = 1;

  return {
    filas,
    findOne: jest.fn(async ({ where }: { where: Partial<BloqueoAcceso> }) => {
      for (const fila of filas.values()) {
        if (where.id && fila.id !== where.id) continue;
        if (where.clave && fila.clave !== where.clave) continue;
        if (where.activo !== undefined && fila.activo !== where.activo) continue;
        return fila;
      }
      return null;
    }),
    create: jest.fn((data: Partial<BloqueoAcceso>) => ({
      id: `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
      creadoEn: new Date(),
      actualizadoEn: new Date(),
      ...data,
    })),
    save: jest.fn(async (entidad: BloqueoAcceso) => {
      entidad.actualizadoEn = new Date();
      filas.set(entidad.clave, entidad);
      return entidad;
    }),
    find: jest.fn(async () => Array.from(filas.values()).filter((f) => f.activo)),
  };
}

describe('LoginLockoutService (persistente con espera progresiva)', () => {
  it('escala bloqueo de login progresivamente: 5 fallos (5m) -> 10 fallos (30m) -> 15 fallos (120m)', async () => {
    const repo = crearBloqueoRepoEnMemoria();
    const service = new LoginLockoutService(
      repo as unknown as Repository<BloqueoAcceso>,
    );

    const clave = 'login:nahuel@ideafabril.com';
    const id = 'nahuel@ideafabril.com';
    let ahora = Date.UTC(2026, 11, 20, 12, 0, 0);

    // 4 fallos no bloquean aún
    for (let i = 0; i < 4; i++) {
      const r = await service.registrarFallo(clave, id, POLITICA_LOGIN, ahora);
      expect(r.bloqueadoHasta).toBeNull();
    }

    // 5° fallo bloquea 5 minutos
    const fallo5 = await service.registrarFallo(clave, id, POLITICA_LOGIN, ahora);
    expect(fallo5.intentosFallidos).toBe(5);
    expect(fallo5.bloqueadoHasta?.getTime()).toBe(ahora + 5 * 60_000);

    await expect(
      service.verificarNoBloqueado(clave, POLITICA_LOGIN, ahora + 60_000),
    ).rejects.toThrow(HttpException);

    // Pasan 6 minutos -> permite reintentar pero conserva acumulado dentro de la ventana de 4h
    ahora += 6 * 60_000;
    await expect(
      service.verificarNoBloqueado(clave, POLITICA_LOGIN, ahora),
    ).resolves.toBeUndefined();

    // 5 fallos más (llega a 10) -> bloquea 30 minutos
    for (let i = 0; i < 4; i++) {
      await service.registrarFallo(clave, id, POLITICA_LOGIN, ahora);
    }
    const fallo10 = await service.registrarFallo(clave, id, POLITICA_LOGIN, ahora);
    expect(fallo10.intentosFallidos).toBe(10);
    expect(fallo10.bloqueadoHasta?.getTime()).toBe(ahora + 30 * 60_000);

    // Pasan 31 minutos -> 5 fallos más (llega a 15) -> bloquea 120 minutos (2 horas)
    ahora += 31 * 60_000;
    await service.verificarNoBloqueado(clave, POLITICA_LOGIN, ahora);
    for (let i = 0; i < 4; i++) {
      await service.registrarFallo(clave, id, POLITICA_LOGIN, ahora);
    }
    const fallo15 = await service.registrarFallo(clave, id, POLITICA_LOGIN, ahora);
    expect(fallo15.intentosFallidos).toBe(15);
    expect(fallo15.bloqueadoHasta?.getTime()).toBe(ahora + 120 * 60_000);

    // Sobrevive a un "reinicio" (nueva instancia del servicio leyendo el mismo repo/DB)
    const serviceTrasReinicio = new LoginLockoutService(
      repo as unknown as Repository<BloqueoAcceso>,
    );
    try {
      await serviceTrasReinicio.verificarNoBloqueado(
        clave,
        POLITICA_LOGIN,
        ahora + 60_000,
      );
      fail('Debería seguir bloqueado tras reiniciar');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });

  it('permite desbloquear manualmente una cuenta bloqueada y limpia contadores', async () => {
    const repo = crearBloqueoRepoEnMemoria();
    const service = new LoginLockoutService(
      repo as unknown as Repository<BloqueoAcceso>,
    );

    const clave = 'pin:op-1';
    const ahora = Date.UTC(2026, 11, 20, 14, 0, 0);
    for (let i = 0; i < 5; i++) {
      await service.registrarFallo(clave, 'Operario 1', POLITICA_PIN, ahora);
    }

    const fila = repo.filas.get(clave)!;
    expect(fila.bloqueadoHasta).not.toBeNull();

    const desbloqueado = await service.desbloquearPorId(fila.id);
    expect(desbloqueado?.activo).toBe(false);
    expect(desbloqueado?.intentosFallidos).toBe(0);
    expect(desbloqueado?.bloqueadoHasta).toBeNull();

    await expect(
      service.verificarNoBloqueado(clave, POLITICA_PIN, ahora + 1000),
    ).resolves.toBeUndefined();
  });

  it('escala bloqueo de PIN progresivamente: 5 fallos (1m) -> 10 (5m) -> 15 (10m) -> 20 (30m)', async () => {
    const repo = crearBloqueoRepoEnMemoria();
    const service = new LoginLockoutService(
      repo as unknown as Repository<BloqueoAcceso>,
    );

    const clave = 'pin:op-progresivo';
    let ahora = Date.UTC(2026, 11, 20, 15, 0, 0);

    for (let i = 0; i < 4; i++) {
      const r = await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
      expect(r.bloqueadoHasta).toBeNull();
    }
    const f5 = await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
    expect(f5.bloqueadoHasta?.getTime()).toBe(ahora + 1 * 60_000);

    ahora += 2 * 60_000;
    await service.verificarNoBloqueado(clave, POLITICA_PIN, ahora);
    for (let i = 0; i < 4; i++) {
      await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
    }
    const f10 = await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
    expect(f10.bloqueadoHasta?.getTime()).toBe(ahora + 5 * 60_000);

    ahora += 6 * 60_000;
    await service.verificarNoBloqueado(clave, POLITICA_PIN, ahora);
    for (let i = 0; i < 4; i++) {
      await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
    }
    const f15 = await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
    expect(f15.bloqueadoHasta?.getTime()).toBe(ahora + 10 * 60_000);

    ahora += 11 * 60_000;
    await service.verificarNoBloqueado(clave, POLITICA_PIN, ahora);
    for (let i = 0; i < 4; i++) {
      await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
    }
    const f20 = await service.registrarFallo(clave, 'Operario 2', POLITICA_PIN, ahora);
    expect(f20.bloqueadoHasta?.getTime()).toBe(ahora + 30 * 60_000);
  });
});
