import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ObjetivoHoyItemDto,
  PedidoItemResumen,
  PedidoResumenDto,
  VistaPlantaDto,
} from '../../../core/models/api.models';
import { BarraProgresoComponent } from '../barra-progreso/barra-progreso.component';
import { TimelinePedidoComponent } from '../timeline-pedido/timeline-pedido.component';
import { formatFechaCorta, formatNumero } from '../../utils/formato.util';

export interface ResumenBultos {
  etiqueta: string;
  completos: number;
  sueltas: number;
  unidadesPorBulto: number;
}

@Component({
  selector: 'app-entrega-pantalla-completa',
  standalone: true,
  imports: [RouterLink, BarraProgresoComponent, TimelinePedidoComponent],
  templateUrl: './entrega-pantalla-completa.component.html',
  styleUrl: './entrega-pantalla-completa.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntregaPantallaCompletaComponent implements OnDestroy {
  readonly vista = input<VistaPlantaDto | null>(null);
  readonly cargando = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly tituloError = input<string>('Error de conexión');
  readonly mensajeOk = input<string | null>(null);

  readonly tituloHeader = input<string>('IDEA FABRIL - FÁBRICA');
  readonly permitirCargaAvance = input<boolean>(false);
  readonly mostrarVolverOficina = input<boolean>(false);
  readonly mostrarCerrarEstacion = input<boolean>(false);

  readonly hora = input<string>('');
  readonly fecha = input<string>('');

  readonly cargarAvance = output<{ pedido: PedidoResumenDto; item: PedidoItemResumen }>();
  readonly cerrarEstacion = output<void>();
  readonly cerrarMensajeOk = output<void>();

  readonly duracionPresionCierreMs = 2000;
  readonly presionandoCierre = signal<boolean>(false);

  private cierreHoldTimeout: ReturnType<typeof setTimeout> | null = null;

  ngOnDestroy(): void {
    this.cancelarPresionCierre();
  }

  iniciarPresionCierre(evento: PointerEvent): void {
    if (evento.pointerType === 'mouse' && evento.button !== 0) return;
    this.comenzarCuentaPresion();
  }

  iniciarPresionCierreTeclado(evento: Event): void {
    const keyEvent = evento as KeyboardEvent;
    if (keyEvent.repeat) return;
    keyEvent.preventDefault();
    this.comenzarCuentaPresion();
  }

  cancelarPresionCierre(): void {
    if (this.cierreHoldTimeout) {
      clearTimeout(this.cierreHoldTimeout);
      this.cierreHoldTimeout = null;
    }
    this.presionandoCierre.set(false);
  }

  private comenzarCuentaPresion(): void {
    if (this.cierreHoldTimeout) return;
    this.presionandoCierre.set(true);
    this.cierreHoldTimeout = setTimeout(() => {
      this.cierreHoldTimeout = null;
      this.presionandoCierre.set(false);
      this.cerrarEstacion.emit();
    }, this.duracionPresionCierreMs);
  }

  readonly formatNum = formatNumero;
  readonly formatFecha = formatFechaCorta;

  readonly pedidoActual = computed(() => this.vista()?.pedidoActual ?? null);
  readonly itemsOrdenados = computed(() => {
    const items = this.pedidoActual()?.items ?? [];
    return [...items].sort((a, b) => {
      const aCompleto = a.pendienteFabricar === 0 ? 1 : 0;
      const bCompleto = b.pendienteFabricar === 0 ? 1 : 0;
      if (aCompleto !== bCompleto) return aCompleto - bCompleto;
      if (b.pendienteFabricar !== a.pendienteFabricar) {
        return b.pendienteFabricar - a.pendienteFabricar;
      }
      return b.cantidadPedida - a.cantidadPedida;
    });
  });

  readonly cantidadItems = computed(() => this.pedidoActual()?.items.length ?? 0);
  readonly modoDenso = computed(() => this.cantidadItems() >= 5);
  readonly tieneAlgunBulto = computed(() =>
    this.itemsOrdenados().some((i) => !!i.unidadesPorBulto && i.unidadesPorBulto > 0),
  );
  readonly tieneAlgunAvanceHoy = computed(() =>
    this.itemsOrdenados().some((i) => i.fabricadoHoy > 0),
  );
  readonly tieneAlgunObjetivoHoy = computed(() =>
    this.itemsOrdenados().some((i) => i.objetivoHoy !== null),
  );

  // Grilla equitativa de KPIs a todo el ancho de la card, alineada entre todas las filas
  readonly claseGrillaKpis = computed(() => {
    const columnas =
      2 +
      (this.tieneAlgunBulto() ? 1 : 0) +
      (this.tieneAlgunAvanceHoy() ? 1 : 0) +
      (this.tieneAlgunObjetivoHoy() ? 1 : 0);

    const gap = this.cantidadItems() >= 5 ? 'gap-2' : this.cantidadItems() === 4 ? 'gap-2.5' : 'gap-3.5';
    switch (columnas) {
      case 5:
        return `grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 ${gap}`;
      case 4:
        return `grid grid-cols-2 lg:grid-cols-4 ${gap}`;
      case 3:
        return `grid grid-cols-1 sm:grid-cols-3 ${gap}`;
      default:
        return `grid grid-cols-2 ${gap}`;
    }
  });

  readonly claseLayoutPrincipal = computed(() =>
    this.modoDenso()
      ? 'flex-1 min-h-0 flex flex-col px-6 lg:px-10 py-3 gap-2.5'
      : 'flex-1 min-h-0 flex flex-col px-6 lg:px-10 py-5 gap-4',
  );

  // Siempre lista vertical (uno debajo del otro), equilibrada en 1-2 ítems y compacta en 3+
  readonly claseContenedorProductos = computed(() => {
    const n = this.cantidadItems();
    if (n <= 2) return 'flex flex-col gap-5 lg:h-full lg:justify-center';
    if (n === 3) return 'flex flex-col gap-3.5 lg:h-full';
    if (n === 4) return 'flex flex-col gap-2.5 lg:h-full';
    return 'flex flex-col gap-2 lg:h-full';
  });

  readonly claseTarjetaProducto = computed(() => {
    const n = this.cantidadItems();
    if (n === 1) return 'px-7 lg:px-9 py-7 lg:py-8 gap-6 lg:flex-1 lg:max-h-[340px]';
    if (n === 2) return 'px-7 lg:px-8 py-6 lg:py-7 gap-5 lg:flex-1 lg:max-h-[285px]';
    if (n === 3) return 'px-6 py-4 gap-3 lg:flex-1 min-h-0';
    if (n === 4) return 'px-5 py-3 gap-2 lg:flex-1 min-h-0';
    return 'px-4 lg:px-5 py-2 gap-1.5 lg:flex-1 min-h-0';
  });

  readonly claseCajaMetrica = computed(() => {
    const n = this.cantidadItems();
    if (n <= 2) return 'px-4 py-3';
    if (n === 3) return 'px-3.5 py-2.5';
    if (n === 4) return 'px-3 py-1.5';
    return 'px-2.5 py-1';
  });

  readonly mostrarDetalleSecundario = computed(() => this.cantidadItems() <= 4);

  readonly plazoHero = computed(() => {
    const p = this.pedidoActual();
    if (!p) return null;
    const dias = p.resumen.diasRestantes;

    if (dias < 0) {
      const atraso = Math.abs(dias);
      return {
        texto: atraso === 1 ? 'Vencido hace 1 día' : `Vencido hace ${atraso} días`,
        clase: 'bg-estado-peligro text-white',
        claseFecha: 'text-white/85',
      };
    }
    if (dias === 0) {
      return {
        texto: 'Entrega hoy',
        clase: 'bg-estado-peligro text-white',
        claseFecha: 'text-white/85',
      };
    }
    if (dias <= 2) {
      return {
        texto: dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`,
        clase: 'bg-marca-primario text-white',
        claseFecha: 'text-white/85',
      };
    }
    if (dias <= 5) {
      return {
        texto: `Faltan ${dias} días`,
        clase: 'bg-estado-avisoSuave text-estado-aviso',
        claseFecha: 'text-estado-aviso/80',
      };
    }
    return {
      texto: `Faltan ${dias} días`,
      clase: 'bg-marca-acentoSuave text-marca-acento',
      claseFecha: 'text-marca-acento/75',
    };
  });

  readonly alturaBarra = computed<'sm' | 'md' | 'lg' | 'xl'>(() => {
    const n = this.cantidadItems();
    if (n <= 2) return 'xl';
    if (n === 3) return 'lg';
    if (n === 4) return 'md';
    return 'sm';
  });

  readonly claseTituloProducto = computed(() => {
    const n = this.cantidadItems();
    if (n <= 2) return 'text-2xl lg:text-3xl font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
    if (n === 3) return 'text-xl lg:text-2xl font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
    if (n === 4) return 'text-lg lg:text-xl font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
    return 'text-sm lg:text-base font-extrabold uppercase tracking-wide text-marca-acento leading-tight';
  });

  readonly claseValorMetrica = computed(() => {
    const n = this.cantidadItems();
    if (n === 1) return 'text-3xl lg:text-5xl font-black tabular-nums leading-none';
    if (n === 2) return 'text-3xl lg:text-4xl font-black tabular-nums leading-none';
    if (n === 3) return 'text-2xl lg:text-3xl font-black tabular-nums leading-none';
    if (n === 4) return 'text-lg lg:text-xl font-black tabular-nums leading-none';
    return 'text-base lg:text-lg font-black tabular-nums leading-none';
  });

  readonly claseUnidadValor = computed(() =>
    this.cantidadItems() <= 2
      ? 'text-sm lg:text-base font-bold'
      : 'text-xs font-semibold',
  );

  readonly claseBotonCarga = computed(() => {
    const n = this.cantidadItems();
    if (n >= 5) {
      return 'px-3.5 py-1.5 rounded-control bg-marca-acento hover:bg-marca-acentoHover text-white font-bold text-xs shadow-sm transition active:scale-[0.98] whitespace-nowrap shrink-0';
    }
    if (n === 4) {
      return 'px-4 py-2 rounded-control bg-marca-acento hover:bg-marca-acentoHover text-white font-bold text-xs lg:text-sm shadow-sm transition active:scale-[0.98] whitespace-nowrap shrink-0';
    }
    return 'px-6 py-3 rounded-control bg-marca-acento hover:bg-marca-acentoHover text-white font-bold text-sm lg:text-base shadow-sm transition active:scale-[0.98] whitespace-nowrap shrink-0';
  });

  readonly clasePorcentajeBarra = computed(() => {
    const n = this.cantidadItems();
    if (n >= 5) return 'text-sm lg:text-base font-black text-marca-acento w-10 text-right leading-none';
    if (n === 4) return 'text-lg lg:text-xl font-black text-marca-acento w-12 text-right leading-none';
    return 'text-2xl lg:text-3xl font-black text-marca-acento w-16 text-right leading-none';
  });

  calcularBultos(item: PedidoItemResumen): ResumenBultos | null {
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

  formatearBultosCantidad(cantidad: number, unidadesPorBulto: number | null): string | null {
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

  formatearBultosHoy(cantidad: number, unidadesPorBulto: number | null): string | null {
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

  porcentajeObjetivoHoy(obj: ObjetivoHoyItemDto): number {
    if (obj.cantidadObjetivo <= 0) return 0;
    return Math.min(100, Math.round((obj.fabricadoHoy / obj.cantidadObjetivo) * 100));
  }

  calcularPorcentajeHoy(item: PedidoItemResumen): { visual: number; etiqueta: string | null } {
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
}
