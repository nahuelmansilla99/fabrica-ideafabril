import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

interface RegistroIntentos {
  intentosFallidos: number;
  primeraFallaEn: number;
  bloqueadoHasta: number | null;
}

export interface PoliticaBloqueo {
  maxIntentos: number;
  ventanaMs: number;
  bloqueoMs: number;
  mensajeBloqueo: (minutosRestantes: number) => string;
}

export const POLITICA_LOGIN: PoliticaBloqueo = {
  maxIntentos: 5,
  ventanaMs: 15 * 60_000,
  bloqueoMs: 15 * 60_000,
  mensajeBloqueo: (min) =>
    `Demasiados intentos fallidos para este usuario. Volvé a intentar en ${min} minuto(s).`,
};

export const POLITICA_PIN: PoliticaBloqueo = {
  maxIntentos: 5,
  ventanaMs: 10 * 60_000,
  bloqueoMs: 10 * 60_000,
  mensajeBloqueo: (min) =>
    `Demasiados intentos de PIN fallidos para este operario. Volvé a intentar en ${min} minuto(s).`,
};

const LIMITE_ENTRADAS_MEMORIA = 5_000;

@Injectable()
export class LoginLockoutService {
  private readonly registros = new Map<string, RegistroIntentos>();

  verificarNoBloqueado(
    clave: string,
    politica: PoliticaBloqueo,
    ahora = Date.now(),
  ): void {
    const registro = this.registros.get(clave);
    if (!registro) return;

    if (registro.bloqueadoHasta !== null) {
      if (ahora < registro.bloqueadoHasta) {
        const minutosRestantes = Math.max(
          1,
          Math.ceil((registro.bloqueadoHasta - ahora) / 60_000),
        );
        throw new HttpException(
          politica.mensajeBloqueo(minutosRestantes),
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      this.registros.delete(clave);
      return;
    }

    if (ahora - registro.primeraFallaEn > politica.ventanaMs) {
      this.registros.delete(clave);
    }
  }

  registrarFallo(
    clave: string,
    politica: PoliticaBloqueo,
    ahora = Date.now(),
  ): void {
    this.limpiarExpiradosSiExcede(ahora, politica.ventanaMs);

    const existente = this.registros.get(clave);
    if (!existente || ahora - existente.primeraFallaEn > politica.ventanaMs) {
      const bloqueadoHasta =
        politica.maxIntentos <= 1 ? ahora + politica.bloqueoMs : null;
      this.registros.set(clave, {
        intentosFallidos: 1,
        primeraFallaEn: ahora,
        bloqueadoHasta,
      });
      return;
    }

    existente.intentosFallidos += 1;
    if (existente.intentosFallidos >= politica.maxIntentos) {
      existente.bloqueadoHasta = ahora + politica.bloqueoMs;
    }
  }

  limpiar(clave: string): void {
    this.registros.delete(clave);
  }

  private limpiarExpiradosSiExcede(
    ahora: number,
    ventanaFallbackMs: number,
  ): void {
    if (this.registros.size < LIMITE_ENTRADAS_MEMORIA) return;

    for (const [clave, reg] of this.registros.entries()) {
      const bloqueoVencido =
        reg.bloqueadoHasta !== null && ahora >= reg.bloqueadoHasta;
      const ventanaVencida =
        reg.bloqueadoHasta === null &&
        ahora - reg.primeraFallaEn > ventanaFallbackMs;
      if (bloqueoVencido || ventanaVencida) {
        this.registros.delete(clave);
      }
    }

    // Si aún excede, eliminar la entrada más antigua para acotar memoria
    if (this.registros.size >= LIMITE_ENTRADAS_MEMORIA) {
      const primera = this.registros.keys().next();
      if (!primera.done) {
        this.registros.delete(primera.value);
      }
    }
  }
}
