import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TipoAlertaPedido } from '../../../core/models/api.models';

@Component({
  selector: 'app-badge-alerta',
  standalone: true,
  templateUrl: './badge-alerta.component.html',
  styleUrl: './badge-alerta.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BadgeAlertaComponent {
  readonly alerta = input.required<TipoAlertaPedido>();
  readonly etiqueta = input.required<string>();
  readonly oscuro = input<boolean>(false);

  readonly clases = computed(() => {
    const a = this.alerta();
    if (this.oscuro()) {
      if (a === 'VENCIDO') return 'bg-estado-peligro text-white';
      if (a === 'EN_RIESGO' || a === 'DESPACHO_PROXIMO' || a === 'SIN_ACTUALIZAR') {
        return 'bg-estado-aviso text-white';
      }
      return 'bg-estado-exito/25 text-tv-progreso border border-tv-progreso/40';
    }

    switch (a) {
      case 'VENCIDO':
        return 'bg-estado-peligroSuave text-estado-peligro border border-estado-peligro/25';
      case 'EN_RIESGO':
      case 'DESPACHO_PROXIMO':
      case 'SIN_ACTUALIZAR':
        return 'bg-estado-avisoSuave text-estado-aviso border border-estado-aviso/25';
      case 'PARCIAL':
        return 'bg-estado-infoSuave text-estado-info border border-estado-info/25';
      case 'LISTO_PARA_DESPACHAR':
        return 'bg-estado-exitoSuave text-estado-exito border border-estado-exito/25';
      case 'DESPACHADO':
        return 'bg-ui-borde text-ui-texto border border-ui-bordeFuerte';
      case 'CANCELADO':
        return 'bg-ui-borde/70 text-ui-textoSuave border border-ui-bordeFuerte line-through';
      default:
        return 'bg-marca-acentoSuave text-marca-acento border border-marca-acento/20';
    }
  });
}
