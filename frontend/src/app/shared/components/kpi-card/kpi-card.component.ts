import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export type TonoKpi = 'acento' | 'primario' | 'aviso' | 'info' | 'exito';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  templateUrl: './kpi-card.component.html',
  styleUrl: './kpi-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiCardComponent {
  readonly etiqueta = input.required<string>();
  readonly valor = input.required<string | number>();
  readonly subtitulo = input<string | null>(null);
  readonly tono = input<TonoKpi>('acento');
  readonly interactivo = input<boolean>(false);
  readonly activo = input<boolean>(false);

  readonly seleccionar = output<void>();

  readonly claseValor = computed(() => {
    switch (this.tono()) {
      case 'primario':
        return 'text-marca-primario';
      case 'aviso':
        return 'text-estado-aviso';
      case 'info':
        return 'text-estado-info';
      case 'exito':
        return 'text-estado-exito';
      default:
        return 'text-marca-acento';
    }
  });

  readonly claseEstadoInteractivo = computed(() => {
    if (!this.activo()) {
      return 'border-ui-borde bg-ui-tarjeta text-ui-texto hover:border-marca-acento/50';
    }
    switch (this.tono()) {
      case 'primario':
        return 'border-marca-primario bg-marca-primarioSuave text-marca-primarioOscuro ring-2 ring-marca-primario/15';
      case 'aviso':
        return 'border-estado-aviso bg-estado-avisoSuave/70 text-estado-aviso ring-2 ring-estado-aviso/15';
      case 'info':
        return 'border-estado-info bg-estado-infoSuave/70 text-estado-info ring-2 ring-estado-info/15';
      case 'exito':
        return 'border-estado-exito bg-estado-exitoSuave/70 text-estado-exito ring-2 ring-estado-exito/15';
      default:
        return 'border-marca-acento bg-marca-acentoSuave/65 text-marca-acento ring-2 ring-marca-acento/15';
    }
  });
}
