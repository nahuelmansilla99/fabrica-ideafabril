import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-toggle-switch',
  standalone: true,
  templateUrl: './toggle-switch.component.html',
  styleUrl: './toggle-switch.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleSwitchComponent {
  readonly activo = input<boolean>(false);
  readonly deshabilitado = input<boolean>(false);
  readonly etiquetaAria = input<string>('Cambiar estado');

  readonly cambiar = output<boolean>();

  alternar(): void {
    if (this.deshabilitado()) return;
    this.cambiar.emit(!this.activo());
  }
}
