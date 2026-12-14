import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class RelojService {
  private readonly fmtHora = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  private readonly fmtHoraCorta = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  private readonly fmtFecha = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    dateStyle: 'full',
  });

  readonly ahora = signal(new Date());
  readonly hora = signal('');
  readonly horaCorta = signal('');
  readonly fecha = signal('');

  constructor() {
    this.actualizar();
    setInterval(() => this.actualizar(), 1000);
  }

  private actualizar(): void {
    const now = new Date();
    this.ahora.set(now);
    this.hora.set(this.fmtHora.format(now));
    this.horaCorta.set(this.fmtHoraCorta.format(now));
    this.fecha.set(this.fmtFecha.format(now));
  }
}
