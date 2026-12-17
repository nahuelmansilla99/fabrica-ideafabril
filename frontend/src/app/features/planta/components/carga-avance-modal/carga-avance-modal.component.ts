import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  OperarioPlantaDto,
  PedidoItemResumen,
  PedidoResumenDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { extraerMensajeError, formatNumero } from '../../../../shared/utils/formato.util';

const SEGUNDOS_AUTO_BLOQUEO = 60;

@Component({
  selector: 'app-carga-avance-modal',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, AlertaBannerComponent],
  templateUrl: './carga-avance-modal.component.html',
  styleUrl: './carga-avance-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CargaAvanceModalComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly abierto = input<boolean>(false);
  readonly pedido = input<PedidoResumenDto | null>(null);
  readonly item = input<PedidoItemResumen | null>(null);
  readonly operarios = input<OperarioPlantaDto[]>([]);

  readonly cerrar = output<void>();
  readonly registrado = output<{ cantidad: number; productoNombre: string; operarioNombre: string }>();

  readonly pinInputRef = viewChild<ElementRef<HTMLInputElement>>('pinInput');
  readonly cantidadInputRef = viewChild<ElementRef<HTMLInputElement>>('cantidadInput');

  readonly formPin = this.fb.group({
    pin: ['', [Validators.required, Validators.pattern(/^\d{4,6}$/)]],
  });

  readonly formCantidad = this.fb.group({
    cantidad: [0, [Validators.required, Validators.min(1)]],
  });

  readonly operarioSeleccionado = signal<OperarioPlantaDto | null>(null);
  readonly validandoPin = signal(false);
  readonly pinToken = signal<string | null>(null);
  readonly operarioVerificadoNombre = signal('');
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly segundosRestantes = signal(SEGUNDOS_AUTO_BLOQUEO);

  readonly atajosBultos: readonly number[] = [1, 2, 3, 5, 10];
  readonly formatNum = formatNumero;
  private lockInterval?: ReturnType<typeof setInterval>;

  constructor() {
    effect(() => {
      if (!this.abierto()) {
        this.resetearEstado();
      }
    });

    effect(() => {
      const pendiente = this.item()?.pendienteFabricar;
      const validadores = [Validators.required, Validators.min(1)];
      if (pendiente !== undefined) {
        validadores.push(Validators.max(Math.max(0, pendiente)));
      }
      this.formCantidad.controls.cantidad.setValidators(validadores);
      this.formCantidad.controls.cantidad.updateValueAndValidity({ emitEvent: false });
    });
  }

  ngOnDestroy(): void {
    this.detenerAutoBloqueo();
  }

  seleccionarOperario(op: OperarioPlantaDto): void {
    this.operarioSeleccionado.set(op);
    this.formPin.reset({ pin: '' });
    this.error.set(null);
    setTimeout(() => this.pinInputRef()?.nativeElement.focus(), 30);
  }

  alEscribirPin(): void {
    const crudo = this.formPin.controls.pin.value;
    const limpio = crudo.replace(/\D/g, '').slice(0, 6);
    if (limpio !== crudo) {
      this.formPin.controls.pin.setValue(limpio, { emitEvent: false });
    }
    if (limpio.length === 4) {
      void this.validarPin();
    }
  }

  async validarPin(): Promise<void> {
    const op = this.operarioSeleccionado();
    const pin = this.formPin.controls.pin.value;
    if (!op || this.formPin.invalid || this.validandoPin()) return;

    this.validandoPin.set(true);
    this.error.set(null);
    try {
      const res = await this.auth.validarPin(op.id, pin);
      this.pinToken.set(res.pinToken);
      this.operarioVerificadoNombre.set(res.usuario.nombre);
      this.formPin.reset({ pin: '' });
      this.formCantidad.reset({ cantidad: 0 });
      this.iniciarAutoBloqueo();
      setTimeout(() => this.cantidadInputRef()?.nativeElement.focus(), 30);
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'PIN incorrecto.'));
      this.formPin.reset({ pin: '' });
      setTimeout(() => this.pinInputRef()?.nativeElement.focus(), 30);
    } finally {
      this.validandoPin.set(false);
    }
  }

  sumarCantidad(delta: number): void {
    const actual = Number(this.formCantidad.controls.cantidad.value || 0);
    const maximo = this.item()?.pendienteFabricar;
    const siguiente = maximo !== undefined ? Math.min(actual + delta, maximo) : actual + delta;
    this.formCantidad.controls.cantidad.setValue(siguiente);
    this.reiniciarAutoBloqueo();
  }

  completarRestante(): void {
    const maximo = this.item()?.pendienteFabricar ?? 0;
    if (maximo > 0) {
      this.formCantidad.controls.cantidad.setValue(maximo);
      this.reiniciarAutoBloqueo();
    }
  }

  limpiarCantidad(): void {
    this.formCantidad.controls.cantidad.setValue(0);
    this.reiniciarAutoBloqueo();
  }

  reiniciarAutoBloqueo(): void {
    this.segundosRestantes.set(SEGUNDOS_AUTO_BLOQUEO);
  }

  async guardar(): Promise<void> {
    const item = this.item();
    const token = this.pinToken();
    const cantidad = Number(this.formCantidad.controls.cantidad.value || 0);
    if (!item || !token || this.formCantidad.invalid || cantidad <= 0 || this.guardando()) return;
    if (cantidad > item.pendienteFabricar) {
      this.error.set(
        `No podés cargar ${formatNumero(cantidad)} unidades: solo faltan ${formatNumero(item.pendienteFabricar)}.`,
      );
      return;
    }

    this.guardando.set(true);
    this.error.set(null);
    try {
      await this.api.registrarAvancePlanta({
        pedidoItemId: item.id,
        cantidad,
        pinToken: token,
      });
      const operarioNombre = this.operarioVerificadoNombre();
      const productoNombre = item.productoNombre;
      this.resetearEstado();
      this.registrado.emit({ cantidad, productoNombre, operarioNombre });
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al guardar el avance.'));
    } finally {
      this.guardando.set(false);
    }
  }

  manejarCerrar(): void {
    this.resetearEstado();
    this.cerrar.emit();
  }

  private resetearEstado(): void {
    this.detenerAutoBloqueo();
    this.operarioSeleccionado.set(null);
    this.pinToken.set(null);
    this.operarioVerificadoNombre.set('');
    this.error.set(null);
    this.formPin.reset({ pin: '' });
    this.formCantidad.reset({ cantidad: 0 });
  }

  private iniciarAutoBloqueo(): void {
    this.detenerAutoBloqueo();
    this.segundosRestantes.set(SEGUNDOS_AUTO_BLOQUEO);
    this.lockInterval = setInterval(() => {
      const siguiente = this.segundosRestantes() - 1;
      if (siguiente <= 0) {
        this.manejarCerrar();
      } else {
        this.segundosRestantes.set(siguiente);
      }
    }, 1000);
  }

  private detenerAutoBloqueo(): void {
    if (this.lockInterval) {
      clearInterval(this.lockInterval);
      this.lockInterval = undefined;
    }
  }
}
