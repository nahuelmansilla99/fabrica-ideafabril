import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  OperarioPlantaDto,
  PedidoItemResumen,
  PedidoResumenDto,
  VistaPlantaDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { EntregaPantallaCompletaComponent } from '../../../../shared/components/entrega-pantalla-completa/entrega-pantalla-completa.component';
import { formatNumero } from '../../../../shared/utils/formato.util';
import { CargaAvanceModalComponent } from '../../components/carga-avance-modal/carga-avance-modal.component';
import { CerrarEstacionModalComponent } from '../../components/cerrar-estacion-modal/cerrar-estacion-modal.component';

@Component({
  selector: 'app-planta',
  standalone: true,
  imports: [
    EntregaPantallaCompletaComponent,
    CargaAvanceModalComponent,
    CerrarEstacionModalComponent,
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

  readonly vista = signal<VistaPlantaDto | null>(null);
  readonly operarios = signal<OperarioPlantaDto[]>([]);
  readonly cargando = signal(true);
  readonly mensajeOk = signal<string | null>(null);

  readonly modalAbierto = signal(false);
  readonly modalCerrarEstacionAbierto = signal(false);
  readonly pedidoSeleccionado = signal<PedidoResumenDto | null>(null);
  readonly itemSeleccionado = signal<PedidoItemResumen | null>(null);

  private sseSub?: Subscription;
  private mensajeTimeout?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    await this.cargarDatos();
    this.sseSub = this.sse.conectar('/api/eventos/stream').subscribe(() => {
      void this.cargarVista();
    });
  }

  ngOnDestroy(): void {
    this.sseSub?.unsubscribe();
    if (this.mensajeTimeout) clearTimeout(this.mensajeTimeout);
  }

  async cargarDatos(): Promise<void> {
    this.cargando.set(true);
    try {
      const [vista, operarios] = await Promise.all([
        this.api.obtenerVistaPlanta(),
        this.api.listarUsuariosPlanta(),
      ]);
      this.vista.set(vista);
      this.operarios.set(operarios);
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarVista(): Promise<void> {
    try {
      this.vista.set(await this.api.obtenerVistaPlanta());
    } catch {
      // ignorar fallo transitorio
    }
  }

  abrirModalCarga(ev: { pedido: PedidoResumenDto; item: PedidoItemResumen }): void {
    this.pedidoSeleccionado.set(ev.pedido);
    this.itemSeleccionado.set(ev.item);
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.modalAbierto.set(false);
  }

  abrirModalCerrarEstacion(): void {
    this.modalCerrarEstacionAbierto.set(true);
  }

  cerrarModalCerrarEstacion(): void {
    this.modalCerrarEstacionAbierto.set(false);
  }

  async alCerrarEstacion(): Promise<void> {
    this.modalCerrarEstacionAbierto.set(false);
    await this.router.navigateByUrl('/login');
  }

  async alRegistrarAvance(ev: {
    cantidad: number;
    productoNombre: string;
    operarioNombre: string;
  }): Promise<void> {
    const pedidoAnteriorId = this.vista()?.pedidoActual?.id ?? null;
    this.modalAbierto.set(false);
    await this.cargarVista();

    const nuevoPedido = this.vista()?.pedidoActual ?? null;
    const cambioDeEntrega =
      pedidoAnteriorId !== null && nuevoPedido !== null && nuevoPedido.id !== pedidoAnteriorId;

    const textoBase = `+${formatNumero(ev.cantidad)} unidades de ${ev.productoNombre} registradas por ${ev.operarioNombre}.`;
    this.mensajeOk.set(
      cambioDeEntrega
        ? `${textoBase} ¡Entrega completada! Pasando a ${nuevoPedido.cliente.nombre} (${nuevoPedido.codigo}).`
        : `${textoBase} Estación bloqueada.`,
    );

    if (this.mensajeTimeout) clearTimeout(this.mensajeTimeout);
    this.mensajeTimeout = setTimeout(() => this.mensajeOk.set(null), 6000);
  }
}
