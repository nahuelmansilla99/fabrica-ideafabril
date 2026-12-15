import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrigenSeleccionPlanta, PedidoResumenDto } from '../../../../core/models/api.models';
import { AuthService } from '../../../../core/services/auth.service';
import { BadgeAlertaComponent } from '../../../../shared/components/badge-alerta/badge-alerta.component';
import { BadgePlazoComponent } from '../../../../shared/components/badge-plazo/badge-plazo.component';
import { BarraProgresoComponent } from '../../../../shared/components/barra-progreso/barra-progreso.component';
import { ObjetivoHoyComponent } from '../../../../shared/components/objetivo-hoy/objetivo-hoy.component';
import { TimelinePedidoComponent } from '../../../../shared/components/timeline-pedido/timeline-pedido.component';
import { formatFechaHoraArg, formatNumero } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-pedido-card',
  standalone: true,
  imports: [
    RouterLink,
    BadgeAlertaComponent,
    BadgePlazoComponent,
    BarraProgresoComponent,
    ObjetivoHoyComponent,
    TimelinePedidoComponent,
  ],
  templateUrl: './pedido-card.component.html',
  styleUrl: './pedido-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoCardComponent {
  readonly auth = inject(AuthService);
  readonly pedido = input.required<PedidoResumenDto>();
  readonly enPlantaAhora = input<boolean>(false);
  readonly posicionCola = input<number | null>(null);
  readonly origenPlanta = input<OrigenSeleccionPlanta | null>(null);
  readonly actualizandoPlanta = input<boolean>(false);

  readonly editar = output<PedidoResumenDto>();
  readonly despachar = output<PedidoResumenDto>();
  readonly definirObjetivo = output<PedidoResumenDto>();
  readonly mostrarEnPlanta = output<PedidoResumenDto>();

  readonly formatNum = formatNumero;
  readonly formatFechaHora = formatFechaHoraArg;
}
