import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { OrigenSeleccionPlanta, PedidoResumenDto } from '../../../../core/models/api.models';
import { AuthService } from '../../../../core/services/auth.service';
import { BadgeAlertaComponent } from '../../../../shared/components/badge-alerta/badge-alerta.component';
import { BadgePlazoComponent } from '../../../../shared/components/badge-plazo/badge-plazo.component';
import { BarraProgresoComponent } from '../../../../shared/components/barra-progreso/barra-progreso.component';
import { formatFechaCorta, formatNumero } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-pedido-card',
  standalone: true,
  imports: [BadgeAlertaComponent, BadgePlazoComponent, BarraProgresoComponent],
  templateUrl: './pedido-card.component.html',
  styleUrl: './pedido-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoCardComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly pedido = input.required<PedidoResumenDto>();
  readonly enPlantaAhora = input<boolean>(false);
  readonly posicionCola = input<number | null>(null);
  readonly origenPlanta = input<OrigenSeleccionPlanta | null>(null);
  readonly actualizandoPlanta = input<boolean>(false);

  readonly mostrarEnPlanta = output<PedidoResumenDto>();

  readonly formatNum = formatNumero;
  readonly formatFecha = formatFechaCorta;

  abrirDetalle(): void {
    void this.router.navigate(['/pedidos', this.pedido().id]);
  }

  alClickMostrarEnPlanta(ev: MouseEvent): void {
    ev.stopPropagation();
    this.mostrarEnPlanta.emit(this.pedido());
  }
}
