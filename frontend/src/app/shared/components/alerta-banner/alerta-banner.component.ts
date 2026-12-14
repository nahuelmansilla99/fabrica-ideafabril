import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export type TipoBanner = 'error' | 'exito' | 'aviso' | 'info';

@Component({
  selector: 'app-alerta-banner',
  standalone: true,
  templateUrl: './alerta-banner.component.html',
  styleUrl: './alerta-banner.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertaBannerComponent {
  readonly tipo = input<TipoBanner>('info');
  readonly mensaje = input<string | null>(null);
  readonly cerrable = input<boolean>(false);

  readonly cerrar = output<void>();

  readonly clases = computed(() => {
    switch (this.tipo()) {
      case 'error':
        return 'bg-estado-peligroSuave border-estado-peligro/30 text-estado-peligro';
      case 'exito':
        return 'bg-estado-exitoSuave border-estado-exito/30 text-estado-exito';
      case 'aviso':
        return 'bg-estado-avisoSuave border-estado-aviso/30 text-estado-aviso';
      default:
        return 'bg-estado-infoSuave border-estado-info/30 text-estado-info';
    }
  });
}
