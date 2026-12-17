import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  input,
  output,
} from '@angular/core';

export type TamanoModal = 'md' | 'lg' | 'xl' | '2xl';
export type VarianteModal = 'acento' | 'primario' | 'info';

@Component({
  selector: 'app-modal',
  standalone: true,
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalComponent {
  readonly abierto = input<boolean>(false);
  readonly titulo = input.required<string>();
  readonly subtitulo = input<string | null>(null);
  readonly tamano = input<TamanoModal>('lg');
  readonly variante = input<VarianteModal>('acento');
  readonly textoCerrar = input<string>('Cerrar');

  readonly cerrar = output<void>();

  readonly claseAncho = computed(() => {
    switch (this.tamano()) {
      case 'md':
        return 'max-w-lg';
      case 'xl':
        return 'max-w-3xl';
      case '2xl':
        return 'max-w-4xl';
      default:
        return 'max-w-2xl';
    }
  });

  readonly claseCabecera = computed(() => {
    switch (this.variante()) {
      case 'primario':
        return 'bg-marca-primario text-white';
      case 'info':
        return 'bg-estado-info text-white';
      default:
        return 'bg-marca-acento text-white';
    }
  });

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.abierto()) {
      this.cerrar.emit();
    }
  }

  alClickBackdrop(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) {
      this.cerrar.emit();
    }
  }
}
