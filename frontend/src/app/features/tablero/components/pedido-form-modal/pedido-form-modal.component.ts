import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { merge } from 'rxjs';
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
import {
  extraerMensajeError,
  formatFechaCorta,
  formatNumero,
} from '../../../../shared/utils/formato.util';

type ItemPedidoFormGroup = FormGroup<{
  id: FormControl<string>;
  productoId: FormControl<string>;
  cantidadPedida: FormControl<number>;
  metaCantidad: FormControl<number | null>;
}>;

const DURACION_ERROR_MS = 5000;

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
  private readonly destroyRef = inject(DestroyRef);

  private timerError: ReturnType<typeof setTimeout> | null = null;

  readonly abierto = input<boolean>(false);
  readonly pedido = input<PedidoResumenDto | null>(null);
  readonly clientes = input<ClienteDto[]>([]);
  readonly productos = input<ProductoDto[]>([]);
  readonly estados = input<EstadoDto[]>([]);

  readonly cerrar = output<void>();
  readonly guardado = output<void>();

  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly formVersion = signal(0);

  readonly formatNumero = formatNumero;

  private readonly validarCodigoControl = (
    control: AbstractControl<string>,
  ): ValidationErrors | null => {
    const valor = (control.value ?? '').trim();
    if (!valor) {
      return { required: true };
    }
    if (valor.length > 30) {
      return { maxlength: { requiredLength: 30, actualLength: valor.length } };
    }
    const original = this.pedido()?.codigo;
    if (original && valor === original) {
      return null;
    }
    return /^\d+$/.test(valor) ? null : { soloNumeros: true };
  };

  readonly form = this.fb.group({
    codigo: ['', [this.validarCodigoControl]],
    clienteId: ['', [Validators.required]],
    estadoId: [''],
    fechaInicio: ['', [Validators.required]],
    fechaEntrega: ['', [Validators.required]],
    metaTipo: ['' as '' | TipoMetaPedido],
    metaFecha: [''],
    observaciones: [''],
    items: this.fb.array<ItemPedidoFormGroup>([]),
  });

  readonly productosPorId = computed(
    () => new Map(this.productos().map((prod) => [prod.id, prod])),
  );

  readonly codigoPreview = computed(() => {
    this.formVersion();
    return this.form.controls.codigo.value.trim();
  });

  readonly clienteSeleccionadoNombre = computed(() => {
    this.formVersion();
    const id = this.form.controls.clienteId.value;
    return this.clientes().find((c) => c.id === id)?.nombre ?? null;
  });

  readonly plazoResumen = computed(() => {
    this.formVersion();
    const inicio = this.form.controls.fechaInicio.value;
    const entrega = this.form.controls.fechaEntrega.value;
    if (!inicio || !entrega) {
      return {
        invalido: false,
        diasCorridos: 0,
        diasHabiles: 0,
        entregaTexto: null as string | null,
      };
    }

    const diasCorridos = this.diferenciaDiasISO(inicio, entrega);
    const invalido = diasCorridos < 0;
    const diasHabiles = invalido ? 0 : this.contarDiasHabilesInclusive(inicio, entrega);

    return {
      invalido,
      diasCorridos,
      diasHabiles,
      entregaTexto: formatFechaCorta(entrega),
    };
  });

  readonly totalesProductos = computed(() => {
    this.formVersion();
    const mapa = this.productosPorId();
    const vistos = new Set<string>();
    let tieneDuplicados = false;
    let totalUnidades = 0;
    let totalBultos = 0;
    let lineasConBultos = 0;

    for (const ctrl of this.itemsArray.controls) {
      const productoId = ctrl.controls.productoId.value;
      const cantidad = Number(ctrl.controls.cantidadPedida.value) || 0;
      if (productoId) {
        if (vistos.has(productoId)) {
          tieneDuplicados = true;
        }
        vistos.add(productoId);
      }
      if (cantidad > 0) {
        totalUnidades += cantidad;
        const prod = productoId ? mapa.get(productoId) : undefined;
        if (prod?.unidadesPorBulto && prod.unidadesPorBulto > 0) {
          totalBultos += cantidad / prod.unidadesPorBulto;
          lineasConBultos++;
        }
      }
    }

    const diasHabiles = this.plazoResumen().diasHabiles;
    const ritmoDiarioEstimado =
      diasHabiles > 0 && totalUnidades > 0 ? Math.ceil(totalUnidades / diasHabiles) : null;

    return {
      cantidadLineas: this.itemsArray.length,
      totalUnidades,
      totalBultos: lineasConBultos > 0 ? totalBultos : null,
      tieneDuplicados,
      ritmoDiarioEstimado,
    };
  });

  readonly faltaObjetivoHoy = computed(() => {
    this.formVersion();
    if (this.form.controls.metaTipo.value !== 'HOY') {
      return false;
    }
    return this.itemsArray.controls.every((ctrl) => {
      const valor = Number(ctrl.controls.metaCantidad.value);
      return !valor || valor <= 0;
    });
  });

  readonly hayProductosDisponibles = computed(() => {
    this.formVersion();
    const catalogo = this.productos();
    if (catalogo.length === 0) return true;
    const usados = this.obtenerIdsProductosUsados();
    return catalogo.some((p) => !usados.has(p.id));
  });

  readonly mensajeEstadoFormulario = computed(() => {
    this.formVersion();
    const codigoCtrl = this.form.controls.codigo;
    if (codigoCtrl.errors?.['required']) {
      return { listo: false, texto: 'Ingresá el número de pedido' };
    }
    if (codigoCtrl.errors?.['soloNumeros']) {
      return { listo: false, texto: 'El número debe tener solo dígitos' };
    }
    if (codigoCtrl.errors?.['maxlength']) {
      return { listo: false, texto: 'Máximo 30 dígitos' };
    }
    if (!this.form.controls.clienteId.value) {
      return { listo: false, texto: 'Seleccioná un cliente' };
    }
    if (this.plazoResumen().invalido) {
      return { listo: false, texto: 'La entrega no puede ser anterior al inicio' };
    }
    if (this.totalesProductos().tieneDuplicados) {
      return { listo: false, texto: 'Hay productos repetidos' };
    }
    if (this.faltaObjetivoHoy()) {
      return { listo: false, texto: 'Indicá el objetivo del día en al menos un producto' };
    }
    if (this.form.invalid || this.itemsArray.length === 0) {
      return { listo: false, texto: 'Completá los productos y cantidades' };
    }
    return { listo: true, texto: 'Listo para guardar' };
  });

  readonly puedeGuardar = computed(() => {
    this.formVersion();
    return (
      !this.guardando() &&
      this.form.valid &&
      this.itemsArray.length > 0 &&
      !this.plazoResumen().invalido &&
      !this.totalesProductos().tieneDuplicados &&
      !this.faltaObjetivoHoy()
    );
  });

  get itemsArray(): FormArray<ItemPedidoFormGroup> {
    return this.form.controls.items;
  }

  constructor() {
    this.destroyRef.onDestroy(() => this.cancelarTimerError());

    merge(this.form.valueChanges, this.form.statusChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.formVersion.update((v) => v + 1);
      });

    // Al corregir o modificar cualquier campo, se limpia el cartel de error automáticamente
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.error()) {
        this.limpiarError();
      }
    });

    effect(() => {
      if (!this.abierto()) {
        this.limpiarError();
        return;
      }
      this.inicializarFormulario(this.pedido());
    });
  }

  agregarLinea(datos?: {
    id?: string;
    productoId?: string;
    cantidadPedida?: number;
    metaCantidad?: number | null;
  }): void {
    const productoSugerido =
      datos?.productoId !== undefined ? datos.productoId : this.siguienteProductoDisponibleId();

    const grupo: ItemPedidoFormGroup = this.fb.group({
      id: this.fb.control(datos?.id ?? ''),
      productoId: this.fb.control(productoSugerido, [Validators.required]),
      cantidadPedida: this.fb.control(datos?.cantidadPedida ?? 1000, [
        Validators.required,
        Validators.min(1),
      ]),
      metaCantidad: new FormControl<number | null>(datos?.metaCantidad ?? null, [
        Validators.min(1),
      ]),
    });
    this.itemsArray.push(grupo);
    this.formVersion.update((v) => v + 1);
  }

  quitarLinea(indice: number): void {
    if (this.itemsArray.length > 1) {
      this.itemsArray.removeAt(indice);
      this.formVersion.update((v) => v + 1);
    }
  }

  limpiarError(): void {
    this.cancelarTimerError();
    this.error.set(null);
  }

  productoUsadoEnOtraLinea(productoId: string, indiceActual: number): boolean {
    if (!productoId) return false;
    return this.itemsArray.controls.some(
      (ctrl, idx) => idx !== indiceActual && ctrl.controls.productoId.value === productoId,
    );
  }

  infoBultosLinea(indice: number): string | null {
    const linea = this.itemsArray.at(indice);
    if (!linea) return null;
    const prod = this.productosPorId().get(linea.controls.productoId.value);
    const cantidad = Number(linea.controls.cantidadPedida.value) || 0;
    if (!prod?.unidadesPorBulto || prod.unidadesPorBulto <= 0 || cantidad <= 0) {
      return null;
    }
    const bultos = cantidad / prod.unidadesPorBulto;
    return Number.isInteger(bultos)
      ? `${formatNumero(bultos)} ${bultos === 1 ? 'bulto' : 'bultos'}`
      : `~${bultos.toFixed(1).replace('.', ',')} bultos`;
  }

  formatearTotalBultos(bultos: number): string {
    return Number.isInteger(bultos)
      ? `${formatNumero(bultos)} ${bultos === 1 ? 'bulto' : 'bultos'}`
      : `~${bultos.toFixed(1).replace('.', ',')} bultos`;
  }

  async guardar(): Promise<void> {
    if (
      this.form.invalid ||
      this.itemsArray.length === 0 ||
      this.totalesProductos().tieneDuplicados ||
      this.guardando()
    ) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    if (raw.fechaEntrega < raw.fechaInicio) {
      this.mostrarError('La fecha de entrega no puede ser anterior a la fecha de inicio.');
      return;
    }

    const metaTipo: TipoMetaPedido | null = raw.metaTipo ? raw.metaTipo : null;
    const metaFecha = metaTipo === 'HOY' ? raw.metaFecha || this.fechaHoyLocalInput() : null;

    if (metaTipo === 'HOY' && raw.items.every((i) => !i.metaCantidad || Number(i.metaCantidad) <= 0)) {
      this.mostrarError('Indicá el objetivo diario en al menos uno de los productos.');
      return;
    }

    this.limpiarError();
    this.guardando.set(true);
    try {
      const items = raw.items.map((i) => ({
        ...(i.id ? { id: i.id } : {}),
        productoId: i.productoId,
        cantidadPedida: Number(i.cantidadPedida),
        metaCantidad: metaTipo === 'HOY' && i.metaCantidad ? Number(i.metaCantidad) : null,
      }));

      const codigo = raw.codigo.trim();
      const editando = this.pedido();
      if (editando) {
        await this.api.actualizarPedido(editando.id, {
          ...(codigo !== editando.codigo ? { codigo } : {}),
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
          codigo,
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
      this.mostrarError(extraerMensajeError(err, 'No se pudo guardar el pedido.'));
    } finally {
      this.guardando.set(false);
    }
  }

  private mostrarError(mensaje: string): void {
    this.cancelarTimerError();
    this.error.set(mensaje);
    this.timerError = setTimeout(() => {
      this.error.set(null);
      this.timerError = null;
    }, DURACION_ERROR_MS);
  }

  private cancelarTimerError(): void {
    if (this.timerError !== null) {
      clearTimeout(this.timerError);
      this.timerError = null;
    }
  }

  private inicializarFormulario(ped: PedidoResumenDto | null): void {
    this.limpiarError();
    this.itemsArray.clear();
    const hoy = this.fechaHoyLocalInput();

    if (ped) {
      this.form.patchValue({
        codigo: ped.codigo,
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
        codigo: '',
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
    this.form.controls.codigo.updateValueAndValidity();
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.formVersion.update((v) => v + 1);
  }

  private obtenerIdsProductosUsados(): Set<string> {
    const usados = new Set<string>();
    for (const ctrl of this.itemsArray.controls) {
      if (ctrl.controls.productoId.value) {
        usados.add(ctrl.controls.productoId.value);
      }
    }
    return usados;
  }

  private siguienteProductoDisponibleId(): string {
    const usados = this.obtenerIdsProductosUsados();
    const libre = this.productos().find((p) => !usados.has(p.id));
    return libre?.id ?? '';
  }

  private fechaHoyLocalInput(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  private diferenciaDiasISO(desdeISO: string, hastaISO: string): number {
    const [y1, m1, d1] = desdeISO.slice(0, 10).split('-').map(Number);
    const [y2, m2, d2] = hastaISO.slice(0, 10).split('-').map(Number);
    const ms = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1);
    return Math.round(ms / 86_400_000);
  }

  private contarDiasHabilesInclusive(desdeISO: string, hastaISO: string): number {
    const [y1, m1, d1] = desdeISO.slice(0, 10).split('-').map(Number);
    const [y2, m2, d2] = hastaISO.slice(0, 10).split('-').map(Number);
    const cursor = new Date(Date.UTC(y1, m1 - 1, d1));
    const limite = new Date(Date.UTC(y2, m2 - 1, d2));
    let habiles = 0;
    while (cursor <= limite) {
      const diaSemana = cursor.getUTCDay();
      if (diaSemana !== 0 && diaSemana !== 6) {
        habiles++;
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return habiles;
  }
}
