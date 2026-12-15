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
import {
  ClienteDto,
  EstadoDto,
  PedidoResumenDto,
  ProductoDto,
  TipoMetaPedido,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

type ItemPedidoFormGroup = FormGroup<{
  id: FormControl<string>;
  productoId: FormControl<string>;
  cantidadPedida: FormControl<number>;
  metaCantidad: FormControl<number | null>;
}>;

@Component({
  selector: 'app-pedido-form-modal',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, AlertaBannerComponent],
  templateUrl: './pedido-form-modal.component.html',
  styleUrl: './pedido-form-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidoFormModalComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ApiService);

  readonly abierto = input<boolean>(false);
  readonly pedido = input<PedidoResumenDto | null>(null);
  readonly clientes = input<ClienteDto[]>([]);
  readonly productos = input<ProductoDto[]>([]);
  readonly estados = input<EstadoDto[]>([]);

  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.group({
    clienteId: ['', [Validators.required]],
    estadoId: [''],
    fechaInicio: ['', [Validators.required]],
    fechaEntrega: ['', [Validators.required]],
    metaTipo: ['' as '' | TipoMetaPedido],
    metaFecha: [''],
    observaciones: [''],
    items: this.fb.array<ItemPedidoFormGroup>([]),
  });

  get itemsArray(): FormArray<ItemPedidoFormGroup> {
    return this.form.controls.items;
  }

  constructor() {
    effect(() => {
      if (!this.abierto()) return;
      this.inicializarFormulario(this.pedido());
    });
  }

  agregarLinea(datos?: {
    id?: string;
    productoId?: string;
    cantidadPedida?: number;
    metaCantidad?: number | null;
  }): void {
    const grupo: ItemPedidoFormGroup = this.fb.group({
      id: this.fb.control(datos?.id ?? ''),
      productoId: this.fb.control(datos?.productoId ?? '', [Validators.required]),
      cantidadPedida: this.fb.control(datos?.cantidadPedida ?? 1000, [
        Validators.required,
        Validators.min(1),
      ]),
      metaCantidad: new FormControl<number | null>(datos?.metaCantidad ?? null, [
        Validators.min(1),
      ]),
    });
    this.itemsArray.push(grupo);
  }

  quitarLinea(indice: number): void {
    if (this.itemsArray.length > 1) {
      this.itemsArray.removeAt(indice);
    }
  }

  async guardar(): Promise<void> {
    if (this.form.invalid || this.itemsArray.length === 0 || this.guardando()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    if (raw.fechaEntrega < raw.fechaInicio) {
      this.error.set('La fecha de entrega no puede ser anterior a la fecha de inicio.');
      return;
    }

    const metaTipo: TipoMetaPedido | null = raw.metaTipo ? raw.metaTipo : null;
    const metaFecha = metaTipo === 'HOY' ? raw.metaFecha || this.fechaHoyLocalInput() : null;

    if (metaTipo === 'HOY' && raw.items.every((i) => !i.metaCantidad || Number(i.metaCantidad) <= 0)) {
      this.error.set('Indicá el objetivo de tapas del día en al menos uno de los productos.');
      return;
    }

    this.error.set(null);
    this.guardando.set(true);
    try {
      const items = raw.items.map((i) => ({
        ...(i.id ? { id: i.id } : {}),
        productoId: i.productoId,
        cantidadPedida: Number(i.cantidadPedida),
        metaCantidad: metaTipo === 'HOY' && i.metaCantidad ? Number(i.metaCantidad) : null,
      }));

      const editando = this.pedido();
      if (editando) {
        await this.api.actualizarPedido(editando.id, {
          clienteId: raw.clienteId,
          estadoId: raw.estadoId || undefined,
          fechaInicio: raw.fechaInicio,
          fechaEntrega: raw.fechaEntrega,
          metaTipo,
          metaFecha,
          observaciones: raw.observaciones || null,
          items,
        });
      } else {
        await this.api.crearPedido({
          clienteId: raw.clienteId,
          fechaInicio: raw.fechaInicio,
          fechaEntrega: raw.fechaEntrega,
          metaTipo,
          metaFecha,
          observaciones: raw.observaciones || null,
          items,
        });
      }
      this.guardado.emit();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'No se pudo guardar el pedido.'));
    } finally {
      this.guardando.set(false);
    }
  }

  private inicializarFormulario(ped: PedidoResumenDto | null): void {
    this.error.set(null);
    this.itemsArray.clear();
    const hoy = this.fechaHoyLocalInput();

    if (ped) {
      this.form.patchValue({
        clienteId: ped.cliente.id,
        estadoId: ped.estado.id,
        fechaInicio: ped.fechaInicio.slice(0, 10),
        fechaEntrega: ped.fechaEntrega.slice(0, 10),
        metaTipo: ped.metaTipo ?? '',
        metaFecha: ped.metaFecha ? ped.metaFecha.slice(0, 10) : hoy,
        observaciones: ped.observaciones ?? '',
      });
      for (const item of ped.items) {
        this.agregarLinea({
          id: item.id,
          productoId: item.productoId,
          cantidadPedida: item.cantidadPedida,
          metaCantidad: item.metaCantidad,
        });
      }
    } else {
      this.form.patchValue({
        clienteId: this.clientes()[0]?.id ?? '',
        estadoId: '',
        fechaInicio: hoy,
        fechaEntrega: hoy,
        metaTipo: '',
        metaFecha: hoy,
        observaciones: '',
      });
      this.agregarLinea({ productoId: this.productos()[0]?.id ?? '', cantidadPedida: 1000 });
    }
  }

  private fechaHoyLocalInput(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}
