import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PedidoDetalleDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { BadgeAlertaComponent } from '../../../../shared/components/badge-alerta/badge-alerta.component';
import { BarraProgresoComponent } from '../../../../shared/components/barra-progreso/barra-progreso.component';
import { NavbarComponent } from '../../../../shared/components/navbar/navbar.component';
import { TimelinePedidoComponent } from '../../../../shared/components/timeline-pedido/timeline-pedido.component';
import { formatFechaHoraArg, formatNumero } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-pedido-detalle',
  standalone: true,
  imports: [
    RouterLink,
    NavbarComponent,
    BadgeAlertaComponent,
    BarraProgresoComponent,
    TimelinePedidoComponent,
  ],
  templateUrl: './pedido-detalle.component.html',
  styleUrl: './pedido-detalle.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoDetalleComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly pedido = signal<PedidoDetalleDto | null>(null);
  readonly cargando = signal(true);

  readonly formatNum = formatNumero;
  readonly formatFechaHora = formatFechaHoraArg;

  private pedidoId = '';

  async ngOnInit(): Promise<void> {
    this.pedidoId = this.route.snapshot.paramMap.get('id') ?? '';
    await this.cargar();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.pedido.set(await this.api.obtenerPedido(this.pedidoId));
    } finally {
      this.cargando.set(false);
    }
  }

  async anularAvance(id: string): Promise<void> {
    await this.api.anularAvance(id);
    await this.cargar();
  }

  async reactivarAvance(id: string): Promise<void> {
    await this.api.reactivarAvance(id);
    await this.cargar();
  }

  async anularDespacho(id: string): Promise<void> {
    await this.api.anularDespacho(id);
    await this.cargar();
  }

  async reactivarDespacho(id: string): Promise<void> {
    await this.api.reactivarDespacho(id);
    await this.cargar();
  }

  async darDeBajaPedido(id: string): Promise<void> {
    await this.api.desactivarPedido(id);
    await this.router.navigateByUrl('/');
  }
}
