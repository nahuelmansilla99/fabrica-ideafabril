import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  OperarioPlantaDto,
  PedidoItemResumen,
  PedidoResumenDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { BadgeAlertaComponent } from '../../../../shared/components/badge-alerta/badge-alerta.component';
import { BadgePlazoComponent } from '../../../../shared/components/badge-plazo/badge-plazo.component';
import { BarraProgresoComponent } from '../../../../shared/components/barra-progreso/barra-progreso.component';
import { ObjetivoHoyComponent } from '../../../../shared/components/objetivo-hoy/objetivo-hoy.component';
import { TimelinePedidoComponent } from '../../../../shared/components/timeline-pedido/timeline-pedido.component';
import { formatNumero } from '../../../../shared/utils/formato.util';
import { CargaAvanceModalComponent } from '../../components/carga-avance-modal/carga-avance-modal.component';

@Component({
  selector: 'app-planta',
  standalone: true,
  imports: [
    RouterLink,
    AlertaBannerComponent,
    BadgeAlertaComponent,
    BadgePlazoComponent,
    BarraProgresoComponent,
    ObjetivoHoyComponent,
    TimelinePedidoComponent,
    CargaAvanceModalComponent,
  ],
  templateUrl: './planta.component.html',
  styleUrl: './planta.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlantaComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly sse = inject(SseService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly reloj = inject(RelojService);

  readonly pedidos = signal<PedidoResumenDto[]>([]);
  readonly operarios = signal<OperarioPlantaDto[]>([]);
  readonly cargando = signal(true);
  readonly mensajeOk = signal<string | null>(null);

  readonly modalAbierto = signal(false);
  readonly pedidoSeleccionado = signal<PedidoResumenDto | null>(null);
  readonly itemSeleccionado = signal<PedidoItemResumen | null>(null);

  readonly formatNum = formatNumero;

  private sseSub?: Subscription;

  async ngOnInit(): Promise<void> {
    await this.cargarDatos();
    this.sseSub = this.sse.conectar('/api/eventos/stream').subscribe(() => {
      void this.cargarPedidos();
    });
  }

  ngOnDestroy(): void {
    this.sseSub?.unsubscribe();
  }

  async cargarDatos(): Promise<void> {
    this.cargando.set(true);
    try {
      const [pedidos, operarios] = await Promise.all([
        this.api.listarPedidosPlanta(),
        this.api.listarUsuariosPlanta(),
      ]);
      this.pedidos.set(pedidos);
      this.operarios.set(operarios);
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarPedidos(): Promise<void> {
    try {
      this.pedidos.set(await this.api.listarPedidosPlanta());
    } catch {
      // ignorar fallo transitorio
    }
  }

  abrirModalCarga(pedido: PedidoResumenDto, item: PedidoItemResumen): void {
    this.pedidoSeleccionado.set(pedido);
    this.itemSeleccionado.set(item);
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
  }

  async cerrarSesionEstacion(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }

  async alRegistrarAvance(ev: {
    cantidad: number;
    productoNombre: string;
    operarioNombre: string;
  }): Promise<void> {
    this.modalAbierto.set(false);
    await this.cargarPedidos();
    this.mensajeOk.set(
      `+${formatNumero(ev.cantidad)} unidades de ${ev.productoNombre} registradas por ${ev.operarioNombre}. Estación bloqueada.`,
    );
    setTimeout(() => this.mensajeOk.set(null), 5000);
  }
}
