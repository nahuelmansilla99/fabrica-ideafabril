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
import { DespachoModalComponent } from '../../components/despacho-modal/despacho-modal.component';
import { ObjetivoHoyModalComponent } from '../../components/objetivo-hoy-modal/objetivo-hoy-modal.component';
import { PedidoCardComponent } from '../../components/pedido-card/pedido-card.component';
import { PedidoFormModalComponent } from '../../components/pedido-form-modal/pedido-form-modal.component';

type FiltroKpi = 'todos' | 'abiertos' | 'atencion' | 'parcial' | 'despachados';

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
    DespachoModalComponent,
    ObjetivoHoyModalComponent,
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
  readonly filtroKpi = signal<FiltroKpi>('todos');
  readonly actualizandoPlantaId = signal<string | null>(null);

  readonly modalPedidoAbierto = signal(false);
  readonly pedidoEditando = signal<PedidoResumenDto | null>(null);
  readonly modalDespachoAbierto = signal(false);
  readonly pedidoDespachando = signal<PedidoResumenDto | null>(null);
  readonly modalObjetivoAbierto = signal(false);
  readonly pedidoObjetivo = signal<PedidoResumenDto | null>(null);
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
    switch (kpi) {
      case 'abiertos':
        return lista.filter(
          (p) => p.estado.nombre !== 'DESPACHADO' && p.estado.nombre !== 'CANCELADO',
        );
      case 'atencion':
        return lista.filter((p) => p.resumen.requiereAtencion);
      case 'parcial':
        return lista.filter((p) => p.estado.nombre === 'PARCIAL');
      case 'despachados':
        return lista.filter((p) => p.estado.nombre === 'DESPACHADO');
      default:
        return lista;
    }
  });

  readonly hayFiltrosActivos = computed(() => {
    const v = this.filtrosForm.getRawValue();
    return this.filtroKpi() !== 'todos' || Boolean(v.clienteId || v.productoId || v.estadoId);
  });

  private sseSub?: Subscription;
  private filtrosSub?: Subscription;

  async ngOnInit(): Promise<void> {
    await Promise.all([this.cargarCatalogos(), this.cargarPedidos(), this.cargarVistaPlanta()]);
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
      const lista = await this.api.listarPedidos({
        clienteId: f.clienteId || undefined,
        productoId: f.productoId || undefined,
        estadoId: f.estadoId || undefined,
      });
      this.pedidos.set(lista);
    } finally {
      this.cargando.set(false);
    }
  }

  toggleKpi(kpi: FiltroKpi): void {
    this.filtroKpi.set(this.filtroKpi() === kpi ? 'todos' : kpi);
  }

  limpiarFiltros(): void {
    this.filtroKpi.set('todos');
    this.filtrosForm.reset({ clienteId: '', productoId: '', estadoId: '' });
  }

  abrirNuevoPedido(): void {
    this.pedidoEditando.set(null);
    this.modalPedidoAbierto.set(true);
  }

  abrirEditarPedido(pedido: PedidoResumenDto): void {
    this.pedidoEditando.set(pedido);
    this.modalPedidoAbierto.set(true);
  }

  async cargarVistaPlanta(): Promise<void> {
    try {
      this.vistaPlanta.set(await this.api.obtenerColaPlanta());
    } catch {
      // ignorar fallo transitorio
    }
  }

  async alGuardarPedido(): Promise<void> {
    this.modalPedidoAbierto.set(false);
    await Promise.all([this.cargarPedidos(false), this.cargarVistaPlanta()]);
  }

  abrirDespacho(pedido: PedidoResumenDto): void {
    this.pedidoDespachando.set(pedido);
    this.modalDespachoAbierto.set(true);
  }

  async alRegistrarDespacho(): Promise<void> {
    this.modalDespachoAbierto.set(false);
    await Promise.all([this.cargarPedidos(false), this.cargarVistaPlanta()]);
  }

  abrirObjetivoHoy(pedido: PedidoResumenDto): void {
    this.pedidoObjetivo.set(pedido);
    this.modalObjetivoAbierto.set(true);
  }

  async alGuardarObjetivo(): Promise<void> {
    this.modalObjetivoAbierto.set(false);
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
