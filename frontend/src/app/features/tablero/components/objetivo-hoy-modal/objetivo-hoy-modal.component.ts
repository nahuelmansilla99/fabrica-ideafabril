import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { PedidoResumenDto, TipoMetaPedido } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { extraerMensajeError, formatNumero } from '../../../../shared/utils/formato.util';

type LineaObjetivoFormGroup = FormGroup<{
  id: FormControl<string>;
  productoId: FormControl<string>;
  productoNombre: FormControl<string>;
  cantidadPedida: FormControl<number>;
  pendienteFabricar: FormControl<number>;
  fabricadoHoy: FormControl<number>;
  unidadesPorBulto: FormControl<number | null>;
  metaCantidad: FormControl<number | null>;
}>;

@Component({
  selector: 'app-objetivo-hoy-modal',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, AlertaBannerComponent],
  templateUrl: './objetivo-hoy-modal.component.html',
  styleUrl: './objetivo-hoy-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObjetivoHoyModalComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ApiService);

  readonly abierto = input<boolean>(false);
  readonly pedido = input<PedidoResumenDto | null>(null);

  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly formatNum = formatNumero;

  readonly form = this.fb.group({
    metaTipo: ['HOY' as '' | TipoMetaPedido],
    lineas: this.fb.array<LineaObjetivoFormGroup>([]),
  });

  get lineasArray(): FormArray<LineaObjetivoFormGroup> {
    return this.form.controls.lineas;
  }

  constructor() {
    effect(() => {
      if (!this.abierto()) return;
      const ped = this.pedido();
      if (ped) this.inicializar(ped);
    });
  }

  sumarAtajo(indice: number, delta: number): void {
    const ctrl = this.lineasArray.at(indice).controls.metaCantidad;
    const actual = Number(ctrl.value ?? 0);
    ctrl.setValue(actual + delta);
  }

  async guardar(): Promise<void> {
    const ped = this.pedido();
    if (!ped || this.guardando()) return;

    const raw = this.form.getRawValue();
    const metaTipo: TipoMetaPedido | null = raw.metaTipo ? raw.metaTipo : null;

    if (
      metaTipo === 'HOY' &&
      raw.lineas.every((l) => !l.metaCantidad || Number(l.metaCantidad) <= 0)
    ) {
      this.error.set('Ingresá una cantidad objetivo para hoy en al menos un producto (o elegí "Sin objetivo").');
      return;
    }

    this.guardando.set(true);
    this.error.set(null);
    try {
      const hoy = this.fechaHoyLocalISO();
      await this.api.actualizarPedido(ped.id, {
        metaTipo,
        metaFecha: metaTipo === 'HOY' ? hoy : null,
        items: raw.lineas.map((l) => ({
          id: l.id,
          productoId: l.productoId,
          cantidadPedida: l.cantidadPedida,
          metaCantidad: metaTipo === 'HOY' && l.metaCantidad ? Number(l.metaCantidad) : null,
        })),
      });
      this.guardado.emit();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'No se pudo guardar el objetivo de hoy.'));
    } finally {
      this.guardando.set(false);
    }
  }

  private inicializar(ped: PedidoResumenDto): void {
    this.error.set(null);
    this.lineasArray.clear();
    // Por defecto abre directo en modo manual 'HOY' para cargar rápido cuántas tapas hacer hoy
    const tipoInicial: '' | TipoMetaPedido = ped.metaTipo ?? 'HOY';
    this.form.patchValue({ metaTipo: tipoInicial });

    for (const item of ped.items) {
      this.lineasArray.push(
        this.fb.group({
          id: this.fb.control(item.id),
          productoId: this.fb.control(item.productoId),
          productoNombre: this.fb.control(item.productoNombre),
          cantidadPedida: this.fb.control(item.cantidadPedida),
          pendienteFabricar: this.fb.control(item.pendienteFabricar),
          fabricadoHoy: this.fb.control(item.fabricadoHoy),
          unidadesPorBulto: new FormControl<number | null>(item.unidadesPorBulto),
          metaCantidad: new FormControl<number | null>(
            ped.metaTipo === 'HOY' ? item.metaCantidad : null,
            [Validators.min(1)],
          ),
        }),
      );
    }
  }

  private fechaHoyLocalISO(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}
