import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { BloqueoAcceso } from '../../database/entities';

export interface EscalonBloqueo {
  desdeIntentos: number;
  duracionMs: number;
}

export interface PoliticaBloqueo {
  tipo: 'LOGIN' | 'PIN' | 'CIERRE_ESTACION';
  ventanaMs: number;
  escalones: EscalonBloqueo[];
  mensajeBloqueo: (minutosRestantes: number) => string;
}

export const POLITICA_LOGIN: PoliticaBloqueo = {
  tipo: 'LOGIN',
  ventanaMs: 4 * 60 * 60_000, // 4 horas
  escalones: [
    { desdeIntentos: 5, duracionMs: 5 * 60_000 }, // 5 fallos: 5 min
    { desdeIntentos: 10, duracionMs: 30 * 60_000 }, // 10 fallos: 30 min
    { desdeIntentos: 15, duracionMs: 120 * 60_000 }, // 15+ fallos: 2 horas
  ],
  mensajeBloqueo: (min) =>
    `Demasiados intentos fallidos para este usuario. Volvé a intentar en ${min} minuto(s).`,
};

export const POLITICA_CIERRE_ESTACION: PoliticaBloqueo = {
  tipo: 'CIERRE_ESTACION',
  ventanaMs: 4 * 60 * 60_000, // 4 horas
  escalones: [
    { desdeIntentos: 5, duracionMs: 5 * 60_000 }, // 5 fallos: 5 min
    { desdeIntentos: 10, duracionMs: 30 * 60_000 }, // 10 fallos: 30 min
    { desdeIntentos: 15, duracionMs: 120 * 60_000 }, // 15+ fallos: 2 horas
  ],
  mensajeBloqueo: (min) =>
    `Demasiados intentos fallidos al intentar cerrar la estación. Volvé a intentar en ${min} minuto(s).`,
};

export const POLITICA_PIN: PoliticaBloqueo = {
  tipo: 'PIN',
  ventanaMs: 60 * 60_000, // 1 hora
  escalones: [
    { desdeIntentos: 5, duracionMs: 1 * 60_000 }, // 5 fallos: 1 min
    { desdeIntentos: 10, duracionMs: 5 * 60_000 }, // 10 fallos: 5 min
    { desdeIntentos: 15, duracionMs: 10 * 60_000 }, // 15 fallos: 10 min
    { desdeIntentos: 20, duracionMs: 30 * 60_000 }, // 20+ fallos: 30 min
  ],
  mensajeBloqueo: (min) =>
    `Demasiados intentos de PIN fallidos para este operario. Volvé a intentar en ${min} minuto(s).`,
};

export function calcularDuracionBloqueoMs(
  intentosFallidos: number,
  politica: PoliticaBloqueo,
): number | null {
  if (politica.escalones.length === 0) return null;

  const escalonExacto = politica.escalones.find(
    (e) => e.desdeIntentos === intentosFallidos,
  );
  if (escalonExacto) {
    return escalonExacto.duracionMs;
  }

  const ultimoEscalon = politica.escalones[politica.escalones.length - 1];
  if (intentosFallidos > ultimoEscalon.desdeIntentos) {
    return ultimoEscalon.duracionMs;
  }

  return null;
}

@Injectable()
export class LoginLockoutService {
  constructor(
    @InjectRepository(BloqueoAcceso)
    private readonly bloqueoRepo: Repository<BloqueoAcceso>,
  ) {}

  async verificarNoBloqueado(
    clave: string,
    politica: PoliticaBloqueo,
    ahora = Date.now(),
  ): Promise<void> {
    const registro = await this.bloqueoRepo.findOne({
      where: { clave, activo: true },
    });
    if (!registro) return;

    if (registro.bloqueadoHasta) {
      const hastaMs = registro.bloqueadoHasta.getTime();
      if (ahora < hastaMs) {
        const minutosRestantes = Math.max(1, Math.ceil((hastaMs - ahora) / 60_000));
        throw new HttpException(
          politica.mensajeBloqueo(minutosRestantes),
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      // El bloqueo venció: si también venció la ventana de progresión, reiniciamos por completo
      if (ahora - registro.primeraFallaEn.getTime() > politica.ventanaMs) {
        registro.activo = false;
        registro.intentosFallidos = 0;
        registro.bloqueadoHasta = null;
      } else {
        registro.bloqueadoHasta = null;
      }
      await this.bloqueoRepo.save(registro);
      return;
    }

    if (ahora - registro.primeraFallaEn.getTime() > politica.ventanaMs) {
      registro.activo = false;
      registro.intentosFallidos = 0;
      registro.bloqueadoHasta = null;
      await this.bloqueoRepo.save(registro);
    }
  }

  async registrarFallo(
    clave: string,
    identificador: string,
    politica: PoliticaBloqueo,
    ahora = Date.now(),
  ): Promise<{ intentosFallidos: number; bloqueadoHasta: Date | null }> {
    const ahoraDate = new Date(ahora);
    const identificadorLimpio = identificador.trim().slice(0, 160) || clave;
    const existente = await this.bloqueoRepo.findOne({ where: { clave } });

    if (
      !existente ||
      !existente.activo ||
      ahora - existente.primeraFallaEn.getTime() > politica.ventanaMs
    ) {
      const duracionMs = calcularDuracionBloqueoMs(1, politica);
      const bloqueadoHasta = duracionMs ? new Date(ahora + duracionMs) : null;

      if (existente) {
        existente.tipo = politica.tipo;
        existente.identificador = identificadorLimpio;
        existente.intentosFallidos = 1;
        existente.primeraFallaEn = ahoraDate;
        existente.bloqueadoHasta = bloqueadoHasta;
        existente.activo = true;
        await this.bloqueoRepo.save(existente);
      } else {
        await this.bloqueoRepo.save(
          this.bloqueoRepo.create({
            clave,
            tipo: politica.tipo,
            identificador: identificadorLimpio,
            intentosFallidos: 1,
            primeraFallaEn: ahoraDate,
            bloqueadoHasta,
            activo: true,
          }),
        );
      }
      return { intentosFallidos: 1, bloqueadoHasta };
    }

    existente.identificador = identificadorLimpio;
    existente.intentosFallidos += 1;
    const duracionMs = calcularDuracionBloqueoMs(
      existente.intentosFallidos,
      politica,
    );
    if (duracionMs) {
      existente.bloqueadoHasta = new Date(ahora + duracionMs);
    }
    await this.bloqueoRepo.save(existente);

    return {
      intentosFallidos: existente.intentosFallidos,
      bloqueadoHasta: existente.bloqueadoHasta,
    };
  }

  async limpiar(clave: string): Promise<void> {
    const existente = await this.bloqueoRepo.findOne({
      where: { clave, activo: true },
    });
    if (!existente) return;
    existente.activo = false;
    existente.intentosFallidos = 0;
    existente.bloqueadoHasta = null;
    await this.bloqueoRepo.save(existente);
  }

  async listarBloqueosActivos(ahora = Date.now()): Promise<BloqueoAcceso[]> {
    return this.bloqueoRepo.find({
      where: {
        activo: true,
        bloqueadoHasta: MoreThan(new Date(ahora)),
      },
      order: { bloqueadoHasta: 'DESC' },
    });
  }

  async obtenerPorId(id: string): Promise<BloqueoAcceso | null> {
    return this.bloqueoRepo.findOne({ where: { id } });
  }

  async desbloquearPorId(id: string): Promise<BloqueoAcceso | null> {
    const registro = await this.bloqueoRepo.findOne({ where: { id } });
    if (!registro) return null;
    registro.activo = false;
    registro.intentosFallidos = 0;
    registro.bloqueadoHasta = null;
    return this.bloqueoRepo.save(registro);
  }
}
