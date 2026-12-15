import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import {
  ClienteDto,
  EstadoDto,
  PedidoResumenDto,
  ProductoDto,
  VistaPlantaDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { SseService } from '../../../../core/services/sse.service';
import { KpiCardComponent } from '../../../../shared/components/kpi-card/kpi-card.component';
import { NavbarComponent } from '../../../../shared/components/navbar/navbar.component';
import { ColaPlantaBannerComponent } from '../../components/cola-planta-banner/cola-planta-banner.component';
import { ColaPlantaModalComponent } from '../../components/cola-planta-modal/cola-planta-modal.component';
import { PedidoCardComponent } from '../../components/pedido-card/pedido-card.component';
import { PedidoFormModalComponent } from '../../components/pedido-form-modal/pedido-form-modal.component';

type FiltroKpi = 'todos' | 'abiertos' | 'atencion' | 'parcial' | 'despachados';

const ESTADO_FILTRO_TODOS = '__TODOS__';

@Component({
  selector: 'app-tablero',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    NavbarComponent,
    KpiCardComponent,
    ColaPlantaBannerComponent,
    ColaPlantaModalComponent,
    PedidoCardComponent,
    PedidoFormModalComponent,
  ],
  templateUrl: './tablero.component.html',
  styleUrl: './tablero.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableroComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly sse = inject(SseService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly estadoFiltroTodos = ESTADO_FILTRO_TODOS;

  readonly filtrosForm = this.fb.group({
    clienteId: [''],
    productoId: [''],
    estadoId: [''],
  });

  readonly pedidos = signal<PedidoResumenDto[]>([]);
  readonly pedidosSinFiltro = signal<PedidoResumenDto[]>([]);
  readonly vistaPlanta = signal<VistaPlantaDto | null>(null);
  readonly clientes = signal<ClienteDto[]>([]);
  readonly productos = signal<ProductoDto[]>([]);
  readonly estados = signal<EstadoDto[]>([]);
  readonly cargando = signal(true);
  readonly filtroKpi = signal<FiltroKpi>('abiertos');
  readonly actualizandoPlantaId = signal<string | null>(null);

  readonly modalPedidoAbierto = signal(false);
  readonly modalColaAbierto = signal(false);

  readonly posicionesCola = computed(() => {
    const mapa = new Map<string, number>();
    const vista = this.vistaPlanta();
    if (!vista || vista.origenSeleccion !== 'COLA_MANUAL') {
      return mapa;
    }
    if (vista.pedidoActual) {
      mapa.set(vista.pedidoActual.id, 1);
    }
    vista.siguientes.forEach((p, idx) => {
      mapa.set(p.id, idx + 2);
    });
    return mapa;
  });

  readonly colaManualIds = computed(() =>
    (this.vistaPlanta()?.colaManual ?? []).map((p) => p.id),
  );

  readonly kpis = computed(() => {
    const lista = this.pedidos();
    return {
      abiertos: lista.filter(
        (p) => p.estado.nombre !== 'DESPACHADO' && p.estado.nombre !== 'CANCELADO',
      ).length,
      atencion: lista.filter((p) => p.resumen.requiereAtencion).length,
      parcial: lista.filter((p) => p.estado.nombre === 'PARCIAL').length,
      despachados: lista.filter((p) => p.estado.nombre === 'DESPACHADO').length,
    };
  });

  readonly pedidosFiltrados = computed(() => {
    const kpi = this.filtroKpi();
    const lista = this.pedidos();
    let resultado: PedidoResumenDto[];
    switch (kpi) {
      case 'abiertos':
        resultado = lista.filter(
          (p) => p.estado.nombre !== 'DESPACHADO' && p.estado.nombre !== 'CANCELADO',
        );
        break;
      case 'atencion':
        resultado = lista.filter((p) => p.resumen.requiereAtencion);
        break;
      case 'parcial':
        resultado = lista.filter((p) => p.estado.nombre === 'PARCIAL');
        break;
      case 'despachados':
        resultado = lista.filter((p) => p.estado.nombre === 'DESPACHADO');
        break;
      default:
        resultado = lista;
        break;
    }

    return [...resultado].sort(
      (a, b) => b.creadoEn.localeCompare(a.creadoEn) || b.codigo.localeCompare(a.codigo),
    );
  });

  readonly hayFiltrosActivos = computed(() => {
    const v = this.filtrosForm.getRawValue();
    return this.filtroKpi() !== 'abiertos' || Boolean(v.clienteId || v.productoId || v.estadoId);
  });

  private sseSub?: Subscription;
  private filtrosSub?: Subscription;
  private estadoSub?: Subscription;

  async ngOnInit(): Promise<void> {
    await Promise.all([this.cargarCatalogos(), this.cargarPedidos(), this.cargarVistaPlanta()]);
    this.estadoSub = this.filtrosForm.controls.estadoId.valueChanges.subscribe((estadoId) => {
      if (estadoId === '') {
        this.filtroKpi.set('abiertos');
      } else {
        this.filtroKpi.set('todos');
      }
    });
    this.filtrosSub = this.filtrosForm.valueChanges.subscribe(() => {
      void this.cargarPedidos();
    });
    this.sseSub = this.sse.conectar('/api/eventos/stream').subscribe(() => {
      void Promise.all([this.cargarPedidos(false), this.cargarVistaPlanta()]);
    });
  }

  ngOnDestroy(): void {
    this.sseSub?.unsubscribe();
    this.filtrosSub?.unsubscribe();
    this.estadoSub?.unsubscribe();
  }

  private async cargarCatalogos(): Promise<void> {
    const [clientes, productos, estados] = await Promise.all([
      this.api.listarClientes(),
      this.api.listarProductos(),
      this.api.listarEstados(),
    ]);
    this.clientes.set(clientes);
    this.productos.set(productos);
    this.estados.set(estados);
  }

  async cargarPedidos(mostrarLoader = true): Promise<void> {
    if (mostrarLoader) this.cargando.set(true);
    try {
      const f = this.filtrosForm.getRawValue();
      const estadoIdReal =
        f.estadoId && f.estadoId !== ESTADO_FILTRO_TODOS ? f.estadoId : undefined;
      const lista = await this.api.listarPedidos({
        clienteId: f.clienteId || undefined,
        productoId: f.productoId || undefined,
        estadoId: estadoIdReal,
      });
      this.pedidos.set(lista);
    } finally {
      this.cargando.set(false);
    }
  }

  async cargarVistaPlanta(): Promise<void> {
    try {
      this.vistaPlanta.set(await this.api.obtenerColaPlanta());
    } catch {
      // ignorar fallo transitorio
    }
  }

  toggleKpi(kpi: FiltroKpi): void {
    const siguiente: FiltroKpi = this.filtroKpi() === kpi ? 'abiertos' : kpi;
    this.filtroKpi.set(siguiente);
    if (
      this.filtrosForm.controls.estadoId.value &&
      this.filtrosForm.controls.estadoId.value !== ESTADO_FILTRO_TODOS
    ) {
      this.filtrosForm.controls.estadoId.setValue('', { emitEvent: false });
      void this.cargarPedidos();
    }
  }

  limpiarFiltros(): void {
    this.filtroKpi.set('abiertos');
    this.filtrosForm.reset({ clienteId: '', productoId: '', estadoId: '' });
  }

  abrirNuevoPedido(): void {
    this.modalPedidoAbierto.set(true);
  }

  async alGuardarPedido(): Promise<void> {
    this.modalPedidoAbierto.set(false);
    await Promise.all([this.cargarPedidos(false), this.cargarVistaPlanta()]);
  }

  async mostrarEnPlanta(pedido: PedidoResumenDto): Promise<void> {
    this.actualizandoPlantaId.set(pedido.id);
    try {
      const vista = await this.api.mostrarEnPlanta(pedido.id);
      this.vistaPlanta.set(vista);
      await this.cargarPedidos(false);
    } finally {
      this.actualizandoPlantaId.set(null);
    }
  }

  async abrirOrdenarCola(): Promise<void> {
    try {
      const todos = await this.api.listarPedidos();
      this.pedidosSinFiltro.set(todos);
    } catch {
      this.pedidosSinFiltro.set(this.pedidos());
    }
    this.modalColaAbierto.set(true);
  }

  async alGuardarCola(vista: VistaPlantaDto): Promise<void> {
    this.modalColaAbierto.set(false);
    this.vistaPlanta.set(vista);
    await this.cargarPedidos(false);
  }
}
