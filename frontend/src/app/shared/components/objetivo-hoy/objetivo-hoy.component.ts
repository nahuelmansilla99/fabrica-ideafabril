import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ObjetivoHoyItemDto } from '../../../core/models/api.models';
import { formatNumero } from '../../utils/formato.util';

@Component({
  selector: 'app-objetivo-hoy',
  standalone: true,
  templateUrl: './objetivo-hoy.component.html',
  styleUrl: './objetivo-hoy.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObjetivoHoyComponent {
  readonly objetivo = input<ObjetivoHoyItemDto | null>(null);
  readonly oscuro = input<boolean>(false);

  readonly formatNum = formatNumero;
}
