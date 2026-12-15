import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ModalComponent, VarianteModal } from '../modal/modal.component';

@Component({
  selector: 'app-confirmar-modal',
  standalone: true,
  imports: [ModalComponent],
  templateUrl: './confirmar-modal.component.html',
  styleUrl: './confirmar-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmarModalComponent {
  readonly abierto = input<boolean>(false);
  readonly titulo = input.required<string>();
  readonly subtitulo = input<string | null>(null);
  readonly mensaje = input.required<string>();
  readonly detalle = input<string | null>(null);
  readonly textoConfirmar = input<string>('Confirmar');
  readonly textoCancelar = input<string>('Cancelar');
  readonly cargando = input<boolean>(false);
  readonly variante = input<VarianteModal>('primario');

  readonly confirmar = output<void>();
  readonly cancelar = output<void>();
}
