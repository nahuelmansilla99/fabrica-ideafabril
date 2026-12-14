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
    if (this.activo()) return 'text-marca-primarioOscuro';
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
}
