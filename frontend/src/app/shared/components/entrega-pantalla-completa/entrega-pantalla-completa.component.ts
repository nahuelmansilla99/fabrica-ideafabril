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
import { formatFechaCorta, formatNumero } from '../../utils/formato.util';
import {
  EntregaProductoCardComponent,
  ResumenBultos,
  calcularBultosItem,
  calcularPorcentajeHoyItem,
  calcularPorcentajeObjetivoHoy,
  formatearBultosCantidad,
  formatearBultosHoy,
} from '../entrega-producto-card/entrega-producto-card.component';
import { TimelinePedidoComponent } from '../timeline-pedido/timeline-pedido.component';

export type { ResumenBultos };

@Component({
  selector: 'app-entrega-pantalla-completa',
  standalone: true,
  imports: [RouterLink, EntregaProductoCardComponent, TimelinePedidoComponent],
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

    const gap =
      this.cantidadItems() >= 5
        ? 'gap-2'
        : this.cantidadItems() === 4
          ? 'gap-2.5'
          : 'gap-2.5 lg:gap-3';
    switch (columnas) {
      case 5:
        return `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 ${gap}`;
      case 4:
        return `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 ${gap}`;
      case 3:
        return `grid grid-cols-1 sm:grid-cols-3 ${gap}`;
      default:
        return `grid grid-cols-1 sm:grid-cols-2 ${gap}`;
    }
  });

  readonly claseLayoutPrincipal = computed(() =>
    this.modoDenso()
      ? 'visor-layout visor-layout--denso flex-1 min-h-0 flex flex-col'
      : 'visor-layout flex-1 min-h-0 flex flex-col',
  );

  // Siempre lista vertical (uno debajo del otro) con min-h-full para evitar compresión y permitir scroll limpio
  readonly claseContenedorProductos = computed(() => {
    const n = this.cantidadItems();
    if (n <= 2) return 'flex flex-col gap-4 lg:gap-5 min-h-full justify-center';
    if (n === 3) return 'flex flex-col gap-2.5 lg:gap-3 min-h-full';
    if (n === 4) return 'flex flex-col gap-2.5 min-h-full';
    return 'flex flex-col gap-2 min-h-full';
  });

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

  calcularBultos(item: PedidoItemResumen): ResumenBultos | null {
    return calcularBultosItem(item);
  }

  formatearBultosCantidad(cantidad: number, unidadesPorBulto: number | null): string | null {
    return formatearBultosCantidad(cantidad, unidadesPorBulto);
  }

  formatearBultosHoy(cantidad: number, unidadesPorBulto: number | null): string | null {
    return formatearBultosHoy(cantidad, unidadesPorBulto);
  }

  porcentajeObjetivoHoy(obj: ObjetivoHoyItemDto): number {
    return calcularPorcentajeObjetivoHoy(obj);
  }

  calcularPorcentajeHoy(item: PedidoItemResumen): { visual: number; etiqueta: string | null } {
    return calcularPorcentajeHoyItem(item);
  }
}
