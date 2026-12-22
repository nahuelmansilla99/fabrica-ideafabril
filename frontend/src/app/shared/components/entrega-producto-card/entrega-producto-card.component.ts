import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { ObjetivoHoyItemDto, PedidoItemResumen } from '../../../core/models/api.models';
import { formatNumero } from '../../utils/formato.util';
import { BarraProgresoComponent } from '../barra-progreso/barra-progreso.component';

export interface ResumenBultos {
  etiqueta: string;
  completos: number;
  sueltas: number;
  unidadesPorBulto: number;
}

export function calcularBultosItem(item: PedidoItemResumen): ResumenBultos | null {
  const uPorBulto = item.unidadesPorBulto;
  if (!uPorBulto || uPorBulto <= 0) return null;

  if (item.pendienteFabricar > 0) {
    return {
      etiqueta: 'Bultos pendientes',
      completos: Math.floor(item.pendienteFabricar / uPorBulto),
      sueltas: item.pendienteFabricar % uPorBulto,
      unidadesPorBulto: uPorBulto,
    };
  }

  return {
    etiqueta: 'Bultos hechos',
    completos: Math.floor(item.fabricado / uPorBulto),
    sueltas: item.fabricado % uPorBulto,
    unidadesPorBulto: uPorBulto,
  };
}

export function formatearBultosCantidad(
  cantidad: number,
  unidadesPorBulto: number | null,
): string | null {
  if (!unidadesPorBulto || unidadesPorBulto <= 0) return null;
  const completos = Math.floor(cantidad / unidadesPorBulto);
  const sueltas = cantidad % unidadesPorBulto;
  if (completos > 0) {
    const etiqueta = completos === 1 ? 'bulto' : 'bultos';
    return sueltas > 0
      ? `${formatNumero(completos)} ${etiqueta} + ${formatNumero(sueltas)} u.`
      : `${formatNumero(completos)} ${etiqueta}`;
  }
  return `${formatNumero(sueltas)} u.`;
}

export function formatearBultosHoy(
  cantidad: number,
  unidadesPorBulto: number | null,
): string | null {
  if (!unidadesPorBulto || unidadesPorBulto <= 0 || cantidad <= 0) return null;
  const completos = Math.floor(cantidad / unidadesPorBulto);
  const sueltas = cantidad % unidadesPorBulto;
  if (completos > 0) {
    const etiqueta = completos === 1 ? 'bulto' : 'bultos';
    return sueltas > 0
      ? `${formatNumero(completos)} ${etiqueta} + ${formatNumero(sueltas)} u.`
      : `${formatNumero(completos)} ${etiqueta}`;
  }
  return '0 bultos';
}

export function calcularPorcentajeObjetivoHoy(obj: ObjetivoHoyItemDto): number {
  if (obj.cantidadObjetivo <= 0) return 0;
  return Math.min(100, Math.round((obj.fabricadoHoy / obj.cantidadObjetivo) * 100));
}

export function calcularPorcentajeHoyItem(item: PedidoItemResumen): {
  visual: number;
  etiqueta: string | null;
} {
  if (item.fabricadoHoy <= 0 || item.cantidadPedida <= 0 || item.porcentajeFabricado <= 0) {
    return { visual: 0, etiqueta: null };
  }
  const fabricadoEfectivo = Math.min(item.fabricado, item.cantidadPedida);
  const previoReal = Math.max(0, item.fabricado - item.fabricadoHoy);
  const previoEfectivo = Math.min(previoReal, item.cantidadPedida);
  const hoyEfectivo = Math.max(0, fabricadoEfectivo - previoEfectivo);
  if (hoyEfectivo <= 0) {
    return { visual: 0, etiqueta: null };
  }

  const pctExacto = (hoyEfectivo / item.cantidadPedida) * 100;
  const pctVisual =
    previoEfectivo === 0
      ? item.porcentajeFabricado
      : Math.min(item.porcentajeFabricado, Math.max(0.8, pctExacto));
  const pctRedondeado = Math.round(pctExacto);
  const etiqueta = pctRedondeado >= 1 ? `+${pctRedondeado}% hoy` : '+<1% hoy';

  return { visual: pctVisual, etiqueta };
}

@Component({
  selector: 'app-entrega-producto-card',
  standalone: true,
  imports: [BarraProgresoComponent],
  templateUrl: './entrega-producto-card.component.html',
  styleUrl: './entrega-producto-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'shrink-0 flex flex-col',
    '[class.tarjeta-expandible]': 'cantidadItems() <= 3',
    '[class.tarjeta-sola]': 'cantidadItems() === 1',
    '[class.tarjeta-doble]': 'cantidadItems() === 2',
  },
})
export class EntregaProductoCardComponent {
  readonly item = input.required<PedidoItemResumen>();
  readonly cantidadItems = input<number>(1);
  readonly permitirCargaAvance = input<boolean>(false);
  readonly tieneAlgunBulto = input<boolean>(false);
  readonly tieneAlgunAvanceHoy = input<boolean>(false);
  readonly tieneAlgunObjetivoHoy = input<boolean>(false);
  readonly claseGrillaKpis = input.required<string>();

  readonly cargarAvance = output<PedidoItemResumen>();

  readonly formatNum = formatNumero;

  readonly modoDenso = computed(() => this.cantidadItems() >= 5);
  readonly mostrarDetalleSecundario = computed(() => this.cantidadItems() <= 4);

  readonly bultos = computed(() => calcularBultosItem(this.item()));
  readonly pctHoy = computed(() => calcularPorcentajeHoyItem(this.item()));
  readonly bultosHoy = computed(() =>
    formatearBultosHoy(this.item().fabricadoHoy, this.item().unidadesPorBulto),
  );
  readonly bultosFabricados = computed(() =>
    formatearBultosHoy(this.item().fabricado, this.item().unidadesPorBulto),
  );

  readonly objetivoResumen = computed(() => {
    const item = this.item();
    const obj = item.objetivoHoy;
    if (!obj) return null;
    return {
      obj,
      pct: calcularPorcentajeObjetivoHoy(obj),
      bultosTotal: formatearBultosCantidad(obj.cantidadObjetivo, item.unidadesPorBulto),
      bultosFaltante: formatearBultosCantidad(obj.faltanteHoy, item.unidadesPorBulto),
    };
  });

  readonly alturaBarra = computed<'sm' | 'md' | 'lg' | 'xl'>(() => {
    const n = this.cantidadItems();
    if (n <= 2) return 'xl';
    if (n === 3) return 'lg';
    if (n === 4) return 'md';
    return 'sm';
  });

  readonly claseDensidadTarjeta = computed(() => {
    const n = this.cantidadItems();
    if (n === 1) return 'tarjeta-densidad--1';
    if (n === 2) return 'tarjeta-densidad--2';
    if (n === 3) return 'tarjeta-densidad--3';
    if (n === 4) return 'tarjeta-densidad--4';
    return 'tarjeta-densidad--5';
  });

  readonly claseTituloProducto = computed(() => {
    const n = this.cantidadItems();
    if (n <= 2) {
      return 'tarjeta-titulo text-xl sm:text-2xl xl:text-3xl font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
    }
    if (n === 3) {
      return 'tarjeta-titulo text-lg sm:text-xl xl:text-2xl font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
    }
    if (n === 4) {
      return 'tarjeta-titulo text-base sm:text-lg xl:text-xl font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
    }
    return 'tarjeta-titulo text-sm lg:text-base font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
  });

  readonly claseValorMetrica = computed(() => {
    const n = this.cantidadItems();
    if (n === 1) return 'kpi-valor text-3xl lg:text-4xl xl:text-5xl font-black tabular-nums leading-none';
    if (n === 2) return 'kpi-valor text-2xl lg:text-3xl xl:text-4xl font-black tabular-nums leading-none';
    if (n === 3) return 'kpi-valor text-2xl xl:text-3xl font-black tabular-nums leading-none';
    if (n === 4) return 'kpi-valor text-lg xl:text-xl font-black tabular-nums leading-none';
    return 'kpi-valor text-base lg:text-lg font-black tabular-nums leading-none';
  });

  readonly claseUnidadValor = computed(() =>
    this.cantidadItems() <= 2
      ? 'text-sm lg:text-base font-bold'
      : 'text-xs font-semibold',
  );

  readonly claseBotonCarga = computed(() => {
    const n = this.cantidadItems();
    if (n >= 5) {
      return 'tarjeta-btn px-3.5 py-1.5 rounded-control bg-marca-acento hover:bg-marca-acentoHover text-white font-bold text-xs shadow-sm transition active:scale-[0.98] whitespace-nowrap shrink-0';
    }
    if (n === 4) {
      return 'tarjeta-btn px-4 py-2 rounded-control bg-marca-acento hover:bg-marca-acentoHover text-white font-bold text-xs lg:text-sm shadow-sm transition active:scale-[0.98] whitespace-nowrap shrink-0';
    }
    return 'tarjeta-btn px-5 py-2.5 rounded-control bg-marca-acento hover:bg-marca-acentoHover text-white font-bold text-sm lg:text-base shadow-sm transition active:scale-[0.98] whitespace-nowrap shrink-0';
  });

  readonly clasePorcentajeBarra = computed(() => {
    const n = this.cantidadItems();
    if (n >= 5) return 'tarjeta-pct text-sm lg:text-base font-black text-marca-acento min-w-[2.5rem] text-right leading-none';
    if (n === 4) return 'tarjeta-pct text-base lg:text-lg font-black text-marca-acento min-w-[3rem] text-right leading-none';
    return 'tarjeta-pct text-xl xl:text-2xl font-black text-marca-acento min-w-[3.5rem] text-right leading-none';
  });
}
