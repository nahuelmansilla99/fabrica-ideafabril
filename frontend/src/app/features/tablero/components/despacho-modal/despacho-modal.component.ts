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
import { PedidoResumenDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { extraerMensajeError, formatNumero } from '../../../../shared/utils/formato.util';

type LineaDespachoFormGroup = FormGroup<{
  pedidoItemId: FormControl<string>;
  productoNombre: FormControl<string>;
  listoEnPlanta: FormControl<number>;
  pendienteDespacho: FormControl<number>;
  cantidad: FormControl<number>;
}>;

@Component({
  selector: 'app-despacho-modal',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, AlertaBannerComponent],
  templateUrl: './despacho-modal.component.html',
  styleUrl: './despacho-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DespachoModalComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ApiService);

  readonly abierto = input<boolean>(false);
  readonly pedido = input<PedidoResumenDto | null>(null);

  readonly cerrar = output<void>();
  readonly registrado = output<void>();

  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly formatNum = formatNumero;

  readonly form = this.fb.group({
    numeroRemito: [''],
    observacion: [''],
    fechaDespachoLocal: ['', [Validators.required]],
    lineas: this.fb.array<LineaDespachoFormGroup>([]),
  });

  get lineasArray(): FormArray<LineaDespachoFormGroup> {
    return this.form.controls.lineas;
  }

  constructor() {
    effect(() => {
      if (!this.abierto()) return;
      const ped = this.pedido();
      if (ped) this.inicializar(ped);
    });
  }

  completarTodoListo(indice: number): void {
    const grupo = this.lineasArray.at(indice);
    const maximo = Math.min(
      grupo.controls.listoEnPlanta.value,
      grupo.controls.pendienteDespacho.value,
    );
    grupo.controls.cantidad.setValue(maximo);
  }

  async guardar(): Promise<void> {
    const ped = this.pedido();
    if (!ped || this.guardando()) return;

    const raw = this.form.getRawValue();
    const items = raw.lineas
      .filter((l) => Number(l.cantidad) > 0)
      .map((l) => ({ pedidoItemId: l.pedidoItemId, cantidad: Number(l.cantidad) }));

    if (items.length === 0) {
      this.error.set('Ingresá al menos una cantidad mayor a 0 para despachar.');
      return;
    }

    this.guardando.set(true);
    this.error.set(null);
    try {
      await this.api.registrarDespacho({
        pedidoId: ped.id,
        numeroRemito: raw.numeroRemito || null,
        observacion: raw.observacion || null,
        fechaDespacho: raw.fechaDespachoLocal
          ? new Date(raw.fechaDespachoLocal).toISOString()
          : undefined,
        items,
      });
      this.registrado.emit();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'No se pudo registrar el despacho.'));
    } finally {
      this.guardando.set(false);
    }
  }

  private inicializar(ped: PedidoResumenDto): void {
    this.error.set(null);
    this.lineasArray.clear();
    const ahora = new Date();
    const localISO = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}T${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;

    this.form.patchValue({
      numeroRemito: '',
      observacion: '',
      fechaDespachoLocal: localISO,
    });

    for (const item of ped.items) {
      const pendienteDespacho = Math.max(0, item.cantidadPedida - item.despachado);
      if (pendienteDespacho === 0) continue;
      this.lineasArray.push(
        this.fb.group({
          pedidoItemId: this.fb.control(item.id),
          productoNombre: this.fb.control(item.productoNombre),
          listoEnPlanta: this.fb.control(item.listoEnPlanta),
          pendienteDespacho: this.fb.control(pendienteDespacho),
          cantidad: this.fb.control(0, [Validators.min(0), Validators.max(pendienteDespacho)]),
        }),
      );
    }
  }
}
