import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-barra-progreso',
  standalone: true,
  templateUrl: './barra-progreso.component.html',
  styleUrl: './barra-progreso.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarraProgresoComponent {
  readonly porcentajeFabricado = input.required<number>();
  readonly porcentajeHoy = input<number>(0);
  readonly porcentajeDespachado = input<number | null>(null);
  readonly oscuro = input<boolean>(false);
  readonly altura = input<'sm' | 'md' | 'lg' | 'xl'>('md');

  readonly porcentajeTotal = computed(() => Math.max(0, Math.min(100, this.porcentajeFabricado())));
  readonly porcentajeHoyClamped = computed(() =>
    Math.max(0, Math.min(this.porcentajeTotal(), this.porcentajeHoy())),
  );
  readonly porcentajePrevio = computed(() =>
    Math.max(0, this.porcentajeTotal() - this.porcentajeHoyClamped()),
  );

  readonly claseAltura = computed(() => {
    switch (this.altura()) {
      case 'sm':
        return 'h-2';
      case 'lg':
        return 'h-3.5';
      case 'xl':
        return 'h-5';
      default:
        return 'h-2.5';
    }
  });
}
