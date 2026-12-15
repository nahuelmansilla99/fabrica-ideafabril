import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VistaPlantaDto } from '../../../../core/models/api.models';
import { AuthService } from '../../../../core/services/auth.service';
import { formatNumero } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-cola-planta-banner',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './cola-planta-banner.component.html',
  styleUrl: './cola-planta-banner.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColaPlantaBannerComponent {
  readonly auth = inject(AuthService);

  readonly vista = input<VistaPlantaDto | null>(null);
  readonly abrirOrdenarCola = output<void>();

  readonly formatNum = formatNumero;

  readonly pedidoActual = computed(() => this.vista()?.pedidoActual ?? null);
  readonly siguientes = computed(() => this.vista()?.siguientes ?? []);
}
