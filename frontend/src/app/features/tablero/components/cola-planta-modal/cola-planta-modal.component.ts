import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { PedidoResumenDto, VistaPlantaDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { BadgePlazoComponent } from '../../../../shared/components/badge-plazo/badge-plazo.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { formatNumero } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-cola-planta-modal',
  standalone: true,
  imports: [ModalComponent, AlertaBannerComponent, BadgePlazoComponent],
  templateUrl: './cola-planta-modal.component.html',
  styleUrl: './cola-planta-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColaPlantaModalComponent {
  private readonly api = inject(ApiService);

  readonly abierto = input<boolean>(false);
  readonly pedidos = input<PedidoResumenDto[]>([]);
  readonly colaInicialIds = input<string[]>([]);

  readonly cerrar = output<void>();
  readonly guardado = output<VistaPlantaDto>();

  readonly colaIds = signal<string[]>([]);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly arrastrandoId = signal<string | null>(null);

  readonly formatNum = formatNumero;

  private readonly pedidosPorId = computed(() => {
    const mapa = new Map<string, PedidoResumenDto>();
    for (const p of this.pedidos()) {
      mapa.set(p.id, p);
    }
    return mapa;
  });

  readonly pedidosEnCola = computed(() => {
    const mapa = this.pedidosPorId();
    return this.colaIds()
      .map((id) => mapa.get(id))
      .filter((p): p is PedidoResumenDto => Boolean(p));
  });

  readonly primerPendienteEnColaId = computed(() => {
    const primero = this.pedidosEnCola().find((p) => p.resumen.totalPendienteFabricar > 0);
    return primero?.id ?? null;
  });

  readonly pedidosDisponibles = computed(() => {
    const enCola = new Set(this.colaIds());
    return this.pedidos().filter(
      (p) =>
        !enCola.has(p.id) &&
        p.estado.nombre !== 'DESPACHADO' &&
        p.estado.nombre !== 'CANCELADO' &&
        p.resumen.totalPendienteFabricar > 0,
    );
  });

  constructor() {
    effect(() => {
      if (this.abierto()) {
        const validos = new Set(
          this.pedidos()
            .filter(
              (p) =>
                p.estado.nombre !== 'DESPACHADO' &&
                p.estado.nombre !== 'CANCELADO',
            )
            .map((p) => p.id),
        );
        this.colaIds.set(this.colaInicialIds().filter((id) => validos.has(id)));
        this.error.set(null);
        this.arrastrandoId.set(null);
      }
    });
  }

  agregarAlFinal(id: string): void {
    if (this.colaIds().includes(id)) return;
    this.colaIds.update((lista) => [...lista, id]);
  }

  ponerPrimero(id: string): void {
    this.colaIds.update((lista) => [id, ...lista.filter((x) => x !== id)]);
  }

  quitarDeCola(id: string): void {
    this.colaIds.update((lista) => lista.filter((x) => x !== id));
  }

  mover(indice: number, direccion: -1 | 1): void {
    const lista = [...this.colaIds()];
    const destino = indice + direccion;
    if (destino < 0 || destino >= lista.length) return;
    const [movido] = lista.splice(indice, 1);
    lista.splice(destino, 0, movido);
    this.colaIds.set(lista);
  }

  vaciarCola(): void {
    this.colaIds.set([]);
  }

  alIniciarArrastre(id: string): void {
    this.arrastrandoId.set(id);
  }

  alPermitirSoltar(ev: DragEvent): void {
    ev.preventDefault();
  }

  alSoltarSobre(destinoId: string, ev: DragEvent): void {
    ev.preventDefault();
    const origenId = this.arrastrandoId();
    this.arrastrandoId.set(null);
    if (!origenId || origenId === destinoId) return;

    const lista = [...this.colaIds()];
    const idxOrigen = lista.indexOf(origenId);
    const idxDestino = lista.indexOf(destinoId);
    if (idxOrigen === -1 || idxDestino === -1) return;

    const [movido] = lista.splice(idxOrigen, 1);
    lista.splice(idxDestino, 0, movido);
    this.colaIds.set(lista);
  }

  alTerminarArrastre(): void {
    this.arrastrandoId.set(null);
  }

  async guardar(): Promise<void> {
    this.error.set(null);
    this.guardando.set(true);
    try {
      const vista = await this.api.actualizarColaPlanta(this.colaIds());
      this.guardado.emit(vista);
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo guardar el orden de planta.'));
    } finally {
      this.guardando.set(false);
    }
  }

  private extraerMensajeError(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      const msg = err.error?.message;
      if (Array.isArray(msg)) return msg.join(' ');
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
    return respaldo;
  }
}
