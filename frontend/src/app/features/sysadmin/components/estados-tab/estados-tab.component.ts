import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EstadoDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { ToggleSwitchComponent } from '../../../../shared/components/toggle-switch/toggle-switch.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-estados-tab',
  standalone: true,
  imports: [ReactiveFormsModule, ToggleSwitchComponent],
  templateUrl: './estados-tab.component.html',
  styleUrl: './estados-tab.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadosTabComponent {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly estados = input.required<EstadoDto[]>();

  readonly recargar = output<void>();
  readonly exito = output<string>();
  readonly error = output<string | null>();

  readonly formCardRef = viewChild<ElementRef<HTMLElement>>('formCard');
  readonly nombreInputRef = viewChild<ElementRef<HTMLInputElement>>('nombreInput');

  readonly estadoEditando = signal<EstadoDto | null>(null);
  readonly intentoEnvio = signal(false);
  readonly guardando = signal(false);
  readonly cambiandoEstadoId = signal<string | null>(null);

  readonly estadosOrdenados = computed(() =>
    [...this.estados()].sort((a, b) => Number(b.activo) - Number(a.activo)),
  );

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(50)]],
    descripcion: ['', [Validators.maxLength(255)]],
  });

  esProtegido(estado: EstadoDto): boolean {
    return Boolean(estado.protegido);
  }

  nombreInvalido(): boolean {
    const ctrl = this.form.controls.nombre;
    return (ctrl.touched || this.intentoEnvio()) && ctrl.invalid;
  }

  editar(estado: EstadoDto): void {
    this.error.emit(null);
    this.intentoEnvio.set(false);
    this.estadoEditando.set(estado);
    this.form.setValue({
      nombre: estado.nombre,
      descripcion: estado.descripcion ?? '',
    });
    if (this.esProtegido(estado)) {
      this.form.controls.nombre.disable();
    } else {
      this.form.controls.nombre.enable();
    }
    setTimeout(() => {
      this.formCardRef()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.nombreInputRef()?.nativeElement.focus();
    }, 30);
  }

  cancelarEdicion(): void {
    this.estadoEditando.set(null);
    this.intentoEnvio.set(false);
    this.form.controls.nombre.enable();
    this.form.reset({ nombre: '', descripcion: '' });
  }

  async guardar(): Promise<void> {
    this.intentoEnvio.set(true);
    this.form.markAllAsTouched();
    this.error.emit(null);

    if (this.form.invalid) {
      this.error.emit('Ingresá un nombre válido para el estado.');
      return;
    }

    this.guardando.set(true);
    try {
      const raw = this.form.getRawValue();
      const editando = this.estadoEditando();

      if (editando) {
        await this.api.actualizarEstado(editando.id, {
          ...(this.esProtegido(editando) ? {} : { nombre: raw.nombre.trim() }),
          descripcion: raw.descripcion.trim() || null,
        });
        this.exito.emit(`Estado "${raw.nombre.trim().toUpperCase()}" actualizado correctamente.`);
      } else {
        await this.api.crearEstado({
          nombre: raw.nombre.trim(),
          descripcion: raw.descripcion.trim() || null,
        });
        this.exito.emit(`Estado "${raw.nombre.trim().toUpperCase()}" creado correctamente.`);
      }
      this.cancelarEdicion();
      this.recargar.emit();
    } catch (err: unknown) {
      this.error.emit(extraerMensajeError(err, 'No se pudo guardar el estado.'));
    } finally {
      this.guardando.set(false);
    }
  }

  async toggleActivo(e: EstadoDto, activo: boolean): Promise<void> {
    this.error.emit(null);
    this.cambiandoEstadoId.set(e.id);
    try {
      if (!activo) await this.api.desactivarEstado(e.id);
      else await this.api.actualizarEstado(e.id, { activo: true });
      this.recargar.emit();
    } catch (err: unknown) {
      this.error.emit(extraerMensajeError(err, 'Error al actualizar el estado.'));
    } finally {
      this.cambiandoEstadoId.set(null);
    }
  }
}
