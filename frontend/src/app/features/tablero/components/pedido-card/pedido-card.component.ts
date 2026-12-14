import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PedidoResumenDto } from '../../../../core/models/api.models';
import { BadgeAlertaComponent } from '../../../../shared/components/badge-alerta/badge-alerta.component';
import { BarraProgresoComponent } from '../../../../shared/components/barra-progreso/barra-progreso.component';
import { TimelinePedidoComponent } from '../../../../shared/components/timeline-pedido/timeline-pedido.component';
import { formatFechaHoraArg, formatNumero } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-pedido-card',
  standalone: true,
  imports: [RouterLink, BadgeAlertaComponent, BarraProgresoComponent, TimelinePedidoComponent],
  templateUrl: './pedido-card.component.html',
  styleUrl: './pedido-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoCardComponent {
  readonly pedido = input.required<PedidoResumenDto>();

  readonly editar = output<PedidoResumenDto>();
  readonly despachar = output<PedidoResumenDto>();

  readonly formatNum = formatNumero;
  readonly formatFechaHora = formatFechaHoraArg;
}
