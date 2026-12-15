import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  ClienteDto,
  EstadoDto,
  PedidoDetalleDto,
  ProductoDto,
  VistaPlantaDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { SseService } from '../../../../core/services/sse.service';
import { BadgeAlertaComponent } from '../../../../shared/components/badge-alerta/badge-alerta.component';
import { BadgePlazoComponent } from '../../../../shared/components/badge-plazo/badge-plazo.component';
import { BarraProgresoComponent } from '../../../../shared/components/barra-progreso/barra-progreso.component';
import { ConfirmarModalComponent } from '../../../../shared/components/confirmar-modal/confirmar-modal.component';
import { NavbarComponent } from '../../../../shared/components/navbar/navbar.component';
import { ObjetivoHoyComponent } from '../../../../shared/components/objetivo-hoy/objetivo-hoy.component';
import { TimelinePedidoComponent } from '../../../../shared/components/timeline-pedido/timeline-pedido.component';
import { formatFechaHoraArg, formatNumero } from '../../../../shared/utils/formato.util';
import { DespachoModalComponent } from '../../components/despacho-modal/despacho-modal.component';
import { ObjetivoHoyModalComponent } from '../../components/objetivo-hoy-modal/objetivo-hoy-modal.component';
import { PedidoFormModalComponent } from '../../components/pedido-form-modal/pedido-form-modal.component';

@Component({
  selector: 'app-pedido-detalle',
  standalone: true,
  imports: [
    RouterLink,
    NavbarComponent,
    BadgeAlertaComponent,
    BadgePlazoComponent,
    BarraProgresoComponent,
    ConfirmarModalComponent,
    ObjetivoHoyComponent,
    TimelinePedidoComponent,
    PedidoFormModalComponent,
    DespachoModalComponent,
    ObjetivoHoyModalComponent,
  ],
  templateUrl: './pedido-detalle.component.html',
  styleUrl: './pedido-detalle.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoDetalleComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly sse = inject(SseService);
  readonly auth = inject(AuthService);

  readonly pedido = signal<PedidoDetalleDto | null>(null);
  readonly vistaPlanta = signal<VistaPlantaDto | null>(null);
  readonly clientes = signal<ClienteDto[]>([]);
  readonly productos = signal<ProductoDto[]>([]);
  readonly estados = signal<EstadoDto[]>([]);
  readonly cargando = signal(true);
  readonly actualizandoPlanta = signal(false);

  readonly modalEditarAbierto = signal(false);
  readonly modalDespachoAbierto = signal(false);
  readonly modalObjetivoAbierto = signal(false);
  readonly modalEliminarAbierto = signal(false);
  readonly eliminando = signal(false);

  readonly formatNum = formatNumero;
  readonly formatFechaHora = formatFechaHoraArg;

  readonly enPlantaAhora = computed(
    () => Boolean(this.pedido()) && this.vistaPlanta()?.pedidoActual?.id === this.pedido()?.id,
  );

  readonly origenPlanta = computed(() => this.vistaPlanta()?.origenSeleccion ?? null);

  readonly posicionCola = computed<number | null>(() => {
    const id = this.pedido()?.id;
    const vista = this.vistaPlanta();
    if (!id || !vista || vista.origenSeleccion !== 'COLA_MANUAL') return null;
    if (vista.pedidoActual?.id === id) return 1;
    const idx = vista.siguientes.findIndex((p) => p.id === id);
    return idx >= 0 ? idx + 2 : null;
  });

  readonly pedidoAbierto = computed(() => {
    const estado = this.pedido()?.estado.nombre;
    return Boolean(estado && estado !== 'DESPACHADO' && estado !== 'CANCELADO');
  });

  private pedidoId = '';
  private sseSub?: Subscription;
  private catalogosCargados = false;

  async ngOnInit(): Promise<void> {
    this.pedidoId = this.route.snapshot.paramMap.get('id') ?? '';
    await Promise.all([this.cargar(true), this.cargarVistaPlanta()]);
    this.sseSub = this.sse.conectar('/api/eventos/stream').subscribe(() => {
      void Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
    });
  }

  ngOnDestroy(): void {
    this.sseSub?.unsubscribe();
  }

  private async cargar(mostrarLoader = false): Promise<void> {
    if (mostrarLoader) this.cargando.set(true);
    try {
      this.pedido.set(await this.api.obtenerPedido(this.pedidoId));
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarVistaPlanta(): Promise<void> {
    try {
      this.vistaPlanta.set(await this.api.obtenerColaPlanta());
    } catch {
      // ignorar fallo transitorio
    }
  }

  private async asegurarCatalogos(): Promise<void> {
    if (this.catalogosCargados) return;
    const [clientes, productos, estados] = await Promise.all([
      this.api.listarClientes(),
      this.api.listarProductos(),
      this.api.listarEstados(),
    ]);
    this.clientes.set(clientes);
    this.productos.set(productos);
    this.estados.set(estados);
    this.catalogosCargados = true;
  }

  async abrirEditar(): Promise<void> {
    await this.asegurarCatalogos();
    this.modalEditarAbierto.set(true);
  }

  async alGuardarEdicion(): Promise<void> {
    this.modalEditarAbierto.set(false);
    await Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
  }

  abrirDespacho(): void {
    this.modalDespachoAbierto.set(true);
  }

  async alRegistrarDespacho(): Promise<void> {
    this.modalDespachoAbierto.set(false);
    await Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
  }

  abrirObjetivoHoy(): void {
    this.modalObjetivoAbierto.set(true);
  }

  async alGuardarObjetivo(): Promise<void> {
    this.modalObjetivoAbierto.set(false);
    await Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
  }

  async mostrarEnPlanta(): Promise<void> {
    const p = this.pedido();
    if (!p) return;
    this.actualizandoPlanta.set(true);
    try {
      this.vistaPlanta.set(await this.api.mostrarEnPlanta(p.id));
    } finally {
      this.actualizandoPlanta.set(false);
    }
  }

  async anularAvance(id: string): Promise<void> {
    await this.api.anularAvance(id);
    await Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
  }

  async reactivarAvance(id: string): Promise<void> {
    await this.api.reactivarAvance(id);
    await Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
  }

  async anularDespacho(id: string): Promise<void> {
    await this.api.anularDespacho(id);
    await Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
  }

  async reactivarDespacho(id: string): Promise<void> {
    await this.api.reactivarDespacho(id);
    await Promise.all([this.cargar(false), this.cargarVistaPlanta()]);
  }

  abrirConfirmarEliminar(): void {
    this.modalEliminarAbierto.set(true);
  }

  async confirmarEliminarPedido(): Promise<void> {
    const p = this.pedido();
    if (!p || this.eliminando()) return;
    this.eliminando.set(true);
    try {
      await this.api.desactivarPedido(p.id);
      this.modalEliminarAbierto.set(false);
      await this.router.navigateByUrl('/');
    } finally {
      this.eliminando.set(false);
    }
  }
}
