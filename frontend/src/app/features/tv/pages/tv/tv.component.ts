import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { TvTableroDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { EntregaPantallaCompletaComponent } from '../../../../shared/components/entrega-pantalla-completa/entrega-pantalla-completa.component';

@Component({
  selector: 'app-tv',
  standalone: true,
  imports: [EntregaPantallaCompletaComponent],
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
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  private token = '';
  private sseSub?: Subscription;
  private pollInterval?: ReturnType<typeof setInterval>;

  async ngOnInit(): Promise<void> {
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!this.token) {
      this.cargando.set(false);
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
    } finally {
      this.cargando.set(false);
    }
  }
}
