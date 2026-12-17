import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatFechaCorta } from '../../utils/formato.util';

@Component({
  selector: 'app-timeline-pedido',
  standalone: true,
  templateUrl: './timeline-pedido.component.html',
  styleUrl: './timeline-pedido.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimelinePedidoComponent {
  readonly fechaInicio = input.required<string>();
  readonly fechaEntrega = input.required<string>();
  readonly diasRestantes = input.required<number>();
  readonly despachado = input<boolean>(false);
  readonly oscuro = input<boolean>(false);
  readonly grande = input<boolean>(false);
  readonly compacto = input<boolean>(false);

  private parseUTC(iso: string): number {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }

  readonly inicioTexto = computed(() => formatFechaCorta(this.fechaInicio()));
  readonly entregaTexto = computed(() => formatFechaCorta(this.fechaEntrega()));

  readonly textoPlazo = computed(() => {
    if (this.despachado()) return 'Despacho completo';
    const d = this.diasRestantes();
    if (d === 0) return 'Entrega hoy';
    if (d === 1) return 'Falta 1 día';
    if (d > 1) return `Faltan ${d} días`;
    const abs = Math.abs(d);
    return abs === 1 ? 'Venció hace 1 día' : `Venció hace ${abs} días`;
  });

  readonly claseEtiqueta = computed(() => {
    if (this.despachado()) return this.oscuro() ? 'text-tv-progreso' : 'text-marca-acentoHover';
    const d = this.diasRestantes();
    if (d < 0) return 'text-estado-peligro';
    if (d <= 2) return 'text-estado-aviso';
    return this.oscuro() ? 'text-tv-texto' : 'text-marca-acento';
  });

  readonly posicionPorcentaje = computed(() => {
    const inicio = this.parseUTC(this.fechaInicio());
    const entrega = this.parseUTC(this.fechaEntrega());
    const duracion = Math.max(0, Math.round((entrega - inicio) / 86_400_000));
    const transcurrido = duracion - this.diasRestantes();
    const ratio = duracion === 0 ? (this.diasRestantes() <= 0 ? 1 : 0) : transcurrido / duracion;
    return Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  });

  readonly gradienteFinesDeSemana = computed(() => {
    const inicioMs = this.parseUTC(this.fechaInicio());
    const entregaMs = this.parseUTC(this.fechaEntrega());
    const duracion = Math.round((entregaMs - inicioMs) / 86_400_000);
    if (duracion <= 0) return null;

    const startWeekday = new Date(inicioMs).getUTCDay();
    const daysSinceSaturday = (startWeekday + 1) % 7;
    const firstSaturday = daysSinceSaturday === 0 ? 0 : 7 - daysSinceSaturday;
    const hasWeekend = startWeekday === 0 || firstSaturday <= duracion;
    if (!hasWeekend) return null;

    const startOfBand = -daysSinceSaturday - 0.5;
    const scale = (offset: number) => `${(offset / Math.max(1, duracion)) * 100}%`;
    const p0 = scale(startOfBand);
    const p1 = scale(startOfBand + 2);
    const p2 = scale(startOfBand + 7);
    return `repeating-linear-gradient(to right, rgb(var(--color-timeline-finde)) ${p0} ${p1}, transparent ${p1} ${p2})`;
  });
}
