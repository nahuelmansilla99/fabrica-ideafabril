import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  PedidoItemResumen,
  PedidoResumenDto,
  VistaPlantaDto,
} from '../../../core/models/api.models';
import { AlertaBannerComponent } from '../alerta-banner/alerta-banner.component';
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
  imports: [
    RouterLink,
    AlertaBannerComponent,
    BarraProgresoComponent,
    TimelinePedidoComponent,
  ],
  templateUrl: './entrega-pantalla-completa.component.html',
  styleUrl: './entrega-pantalla-completa.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntregaPantallaCompletaComponent {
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
  readonly tieneAlgunObjetivoHoy = computed(() =>
    this.itemsOrdenados().some((i) => i.objetivoHoy !== null),
  );
  readonly siguientes = computed(() => this.vista()?.siguientes ?? []);
  readonly proximoPedido = computed(() => this.siguientes()[0] ?? null);
  readonly cantidadRestanteCola = computed(() => Math.max(0, this.siguientes().length - 1));
  readonly cantidadItems = computed(() => this.pedidoActual()?.items.length ?? 0);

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

  readonly alturaBarra = computed<'lg' | 'xl'>(() => (this.cantidadItems() <= 2 ? 'xl' : 'lg'));

  readonly claseColumnaProducto = computed(() =>
    this.tieneAlgunObjetivoHoy() ? 'lg:col-span-3' : 'lg:col-span-4',
  );

  readonly claseColumnaMetricasBase = computed(() => {
    if (this.permitirCargaAvance()) {
      return this.tieneAlgunObjetivoHoy() ? 'lg:col-span-7' : 'lg:col-span-6';
    }
    return this.tieneAlgunObjetivoHoy() ? 'lg:col-span-9' : 'lg:col-span-8';
  });

  readonly claseTituloProducto = computed(() => {
    const n = this.cantidadItems();
    const conObjetivo = this.tieneAlgunObjetivoHoy();
    if (n <= 1) {
      return conObjetivo
        ? 'text-2xl lg:text-4xl font-extrabold text-marca-acento leading-tight'
        : 'text-3xl lg:text-5xl font-extrabold text-marca-acento leading-tight';
    }
    if (n === 2) {
      return conObjetivo
        ? 'text-xl lg:text-3xl font-extrabold text-marca-acento leading-tight'
        : 'text-2xl lg:text-4xl font-extrabold text-marca-acento leading-tight';
    }
    if (n <= 4) return 'text-xl lg:text-2xl font-extrabold text-marca-acento leading-snug';
    return 'text-lg lg:text-xl font-extrabold text-marca-acento leading-snug';
  });

  readonly claseValorMetrica = computed(() => {
    const n = this.cantidadItems();
    const conObjetivo = this.tieneAlgunObjetivoHoy();
    if (n <= 1) {
      return conObjetivo
        ? 'text-3xl lg:text-5xl font-black tabular-nums leading-none'
        : 'text-4xl lg:text-6xl font-black tabular-nums leading-none';
    }
    if (n === 2) {
      return conObjetivo
        ? 'text-2xl lg:text-4xl font-black tabular-nums leading-none'
        : 'text-3xl lg:text-5xl font-black tabular-nums leading-none';
    }
    if (n <= 4) return 'text-2xl lg:text-3xl font-black tabular-nums leading-none';
    return 'text-xl lg:text-2xl font-black tabular-nums leading-none';
  });

  claseGrillaMetricas(tieneBultos: boolean, tieneObjetivo: boolean): string {
    const columnas = 2 + (tieneBultos ? 1 : 0) + (tieneObjetivo ? 1 : 0);
    const colsClass =
      columnas === 4
        ? 'grid-cols-2 lg:grid-cols-4'
        : columnas === 3
          ? 'grid-cols-3'
          : 'grid-cols-2';
    return `${this.claseColumnaMetricasBase()} ${colsClass}`;
  }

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
}
