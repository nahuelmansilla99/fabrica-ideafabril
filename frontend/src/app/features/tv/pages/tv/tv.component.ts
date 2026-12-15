import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { TvTableroDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { BadgeAlertaComponent } from '../../../../shared/components/badge-alerta/badge-alerta.component';
import { BadgePlazoComponent } from '../../../../shared/components/badge-plazo/badge-plazo.component';
import { BarraProgresoComponent } from '../../../../shared/components/barra-progreso/barra-progreso.component';
import { ObjetivoHoyComponent } from '../../../../shared/components/objetivo-hoy/objetivo-hoy.component';
import { TimelinePedidoComponent } from '../../../../shared/components/timeline-pedido/timeline-pedido.component';
import { formatNumero } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-tv',
  standalone: true,
  imports: [
    BadgeAlertaComponent,
    BadgePlazoComponent,
    BarraProgresoComponent,
    ObjetivoHoyComponent,
    TimelinePedidoComponent,
  ],
  templateUrl: './tv.component.html',
  styleUrl: './tv.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TvComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly sse = inject(SseService);
  readonly reloj = inject(RelojService);

  readonly datos = signal<TvTableroDto | null>(null);
  readonly error = signal<string | null>(null);

  readonly formatNum = formatNumero;

  private token = '';
  private sseSub?: Subscription;
  private pollInterval?: ReturnType<typeof setInterval>;

  async ngOnInit(): Promise<void> {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!this.token) {
      this.error.set('Falta el parámetro ?token=... en la URL de la pantalla TV.');
      return;
    }

    await this.cargar();

    this.sseSub = this.sse
      .conectar(`/api/tv/stream?token=${encodeURIComponent(this.token)}`)
      .subscribe(() => void this.cargar());

    this.pollInterval = setInterval(() => void this.cargar(), 60_000);
  }

  ngOnDestroy(): void {
    this.sseSub?.unsubscribe();
    if (this.pollInterval) clearInterval(this.pollInterval);
  }

  private async cargar(): Promise<void> {
    try {
      const res = await this.api.obtenerTableroTv(this.token);
      this.datos.set(res);
      this.error.set(null);
    } catch {
      this.error.set('El token de TV es inválido o el servidor no responde.');
    }
  }
}
