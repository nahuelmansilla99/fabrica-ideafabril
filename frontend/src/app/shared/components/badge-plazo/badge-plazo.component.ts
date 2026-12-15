import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-badge-plazo',
  standalone: true,
  templateUrl: './badge-plazo.component.html',
  styleUrl: './badge-plazo.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BadgePlazoComponent {
  readonly diasRestantes = input.required<number>();
  readonly despachado = input<boolean>(false);
  readonly oscuro = input<boolean>(false);

  readonly texto = computed(() => {
    const d = this.diasRestantes();
    if (d < 0) {
      const abs = Math.abs(d);
      return abs === 1 ? 'Venció hace 1 día' : `Venció hace ${abs} días`;
    }
    if (d === 0) return '¡Entrega HOY!';
    if (d === 1) return 'Falta 1 día';
    return `Faltan ${d} días`;
  });

  readonly clases = computed(() => {
    const d = this.diasRestantes();
    if (d <= 0) {
      return 'bg-estado-peligro text-white shadow-sm';
    }
    if (d <= 2) {
      return 'bg-estado-aviso text-white shadow-sm';
    }
    if (this.oscuro()) {
      return 'bg-marca-primario/30 text-white border border-marca-primario/70';
    }
    return 'bg-marca-primarioSuave text-marca-primario border border-marca-primario/30';
  });
}
