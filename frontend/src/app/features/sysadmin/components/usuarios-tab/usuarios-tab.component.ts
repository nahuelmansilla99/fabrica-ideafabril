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
import { RolDto, UsuarioDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { PasswordInputComponent } from '../../../../shared/components/password-input/password-input.component';
import { ToggleSwitchComponent } from '../../../../shared/components/toggle-switch/toggle-switch.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

const PERMISOS_CON_LOGIN = [
  'VER_TABLERO',
  'GESTIONAR_PEDIDOS',
  'REGISTRAR_DESPACHOS',
  'VER_REPORTES',
  'GESTIONAR_CATALOGOS',
  'ANULAR_AVANCES',
  'ACCESO_ESTACION_PLANTA',
  'ADMINISTRAR_SISTEMA',
];

@Component({
  selector: 'app-usuarios-tab',
  standalone: true,
  imports: [ReactiveFormsModule, PasswordInputComponent, ToggleSwitchComponent],
  templateUrl: './usuarios-tab.component.html',
  styleUrl: './usuarios-tab.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuariosTabComponent {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly usuarios = input.required<UsuarioDto[]>();
  readonly roles = input.required<RolDto[]>();

  readonly recargar = output<void>();
  readonly exito = output<string>();
  readonly error = output<string | null>();

  readonly formCardRef = viewChild<ElementRef<HTMLElement>>('formCard');
  readonly nombreInputRef = viewChild<ElementRef<HTMLInputElement>>('nombreInput');

  readonly usuarioEditando = signal<UsuarioDto | null>(null);
  readonly rolSeleccionadoId = signal('');
  readonly intentoEnvio = signal(false);
  readonly guardando = signal(false);
  readonly cambiandoEstadoId = signal<string | null>(null);

  readonly usuariosOrdenados = computed(() =>
    [...this.usuarios()].sort((a, b) => Number(b.activo) - Number(a.activo)),
  );
  readonly rolesActivos = computed(() => this.roles().filter((r) => r.activo));

  readonly rolActual = computed(() => {
    const id = this.rolSeleccionadoId();
    return this.roles().find((r) => r.id === id) ?? null;
  });

  readonly requiereLogin = computed(() => {
    const rol = this.rolActual();
    if (!rol) return false;
    return (rol.permisos ?? []).some((p) => PERMISOS_CON_LOGIN.includes(p));
  });

  readonly requierePin = computed(() => {
    const rol = this.rolActual();
    if (!rol) return false;
    return (rol.permisos ?? []).includes('CARGAR_AVANCES_PLANTA');
  });

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    rolId: ['', [Validators.required]],
    usuario: ['', [Validators.maxLength(120)]],
    password: [''],
    pin: ['', [Validators.pattern(/^(\d{4,6})?$/)]],
  });

  alCambiarRol(rolId: string): void {
    this.rolSeleccionadoId.set(rolId);
    if (!this.requiereLogin()) {
      this.form.patchValue({ usuario: '', password: '' });
    }
    if (!this.requierePin()) {
      this.form.patchValue({ pin: '' });
    }
  }

  campoInvalido(campo: 'nombre' | 'rolId' | 'usuario' | 'password' | 'pin'): boolean {
    const ctrl = this.form.controls[campo];
    const tocado = ctrl.touched || this.intentoEnvio();
    if (!tocado) return false;

    const editando = this.usuarioEditando() !== null;
    if (campo === 'usuario') {
      return this.requiereLogin() && !ctrl.value.trim();
    }
    if (campo === 'password') {
      if (!this.requiereLogin()) return false;
      if (!editando) return ctrl.value.trim().length < 12;
      return ctrl.value.length > 0 && ctrl.value.length < 12;
    }
    if (campo === 'pin') {
      if (!this.requierePin()) return false;
      if (!editando) return !/^\d{4,6}$/.test(ctrl.value);
      return ctrl.value.length > 0 && !/^\d{4,6}$/.test(ctrl.value);
    }
    return ctrl.invalid;
  }

  camposFaltantesResumen(): string[] {
    const faltantes: string[] = [];
    const editando = this.usuarioEditando() !== null;
    const raw = this.form.getRawValue();

    if (!raw.nombre.trim()) faltantes.push('Nombre completo');
    if (!raw.rolId) faltantes.push('Rol');
    if (this.requiereLogin()) {
      if (!raw.usuario.trim()) faltantes.push('Usuario o correo para iniciar sesión');
      if (!editando && raw.password.length < 12) faltantes.push('Contraseña (mín. 12 caracteres)');
      if (editando && raw.password.length > 0 && raw.password.length < 12) {
        faltantes.push('Nueva contraseña (mín. 12 caracteres)');
      }
    }
    if (this.requierePin()) {
      if (!editando && !/^\d{4,6}$/.test(raw.pin)) faltantes.push('PIN de planta (4 a 6 dígitos)');
      if (editando && raw.pin.length > 0 && !/^\d{4,6}$/.test(raw.pin)) {
        faltantes.push('Nuevo PIN (4 a 6 dígitos)');
      }
    }
    return faltantes;
  }

  editar(u: UsuarioDto): void {
    this.error.emit(null);
    this.intentoEnvio.set(false);
    this.usuarioEditando.set(u);
    this.rolSeleccionadoId.set(u.rolId);
    this.form.setValue({
      nombre: u.nombre,
      rolId: u.rolId,
      usuario: u.usuario ?? '',
      password: '',
      pin: '',
    });
    setTimeout(() => {
      this.formCardRef()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.nombreInputRef()?.nativeElement.focus();
    }, 30);
  }

  cancelarEdicion(): void {
    this.usuarioEditando.set(null);
    this.rolSeleccionadoId.set('');
    this.intentoEnvio.set(false);
    this.form.reset({ nombre: '', rolId: '', usuario: '', password: '', pin: '' });
  }

  async guardar(): Promise<void> {
    this.intentoEnvio.set(true);
    this.form.markAllAsTouched();
    this.error.emit(null);

    const faltantes = this.camposFaltantesResumen();
    if (faltantes.length > 0) {
      this.error.emit(`Completá los campos obligatorios: ${faltantes.join(', ')}.`);
      return;
    }

    this.guardando.set(true);
    try {
      const raw = this.form.getRawValue();
      const editando = this.usuarioEditando();
      const usaLogin = this.requiereLogin();
      const usaPin = this.requierePin();

      if (editando) {
        await this.api.actualizarUsuario(editando.id, {
          nombre: raw.nombre.trim(),
          rolId: raw.rolId,
          usuario: usaLogin ? raw.usuario.trim() : null,
          ...(usaLogin && raw.password ? { password: raw.password } : {}),
          ...(usaPin && raw.pin ? { pin: raw.pin } : {}),
        });
        this.exito.emit(`Usuario "${raw.nombre.trim()}" actualizado correctamente.`);
      } else {
        await this.api.crearUsuario({
          nombre: raw.nombre.trim(),
          rolId: raw.rolId,
          usuario: usaLogin ? raw.usuario.trim() : null,
          password: usaLogin ? raw.password : null,
          pin: usaPin ? raw.pin : null,
        });
        this.exito.emit(`Usuario "${raw.nombre.trim()}" creado correctamente.`);
      }
      this.cancelarEdicion();
      this.recargar.emit();
    } catch (err: unknown) {
      this.error.emit(extraerMensajeError(err, 'No se pudo guardar el usuario.'));
    } finally {
      this.guardando.set(false);
    }
  }

  async toggleActivo(u: UsuarioDto, activo: boolean): Promise<void> {
    this.error.emit(null);
    this.cambiandoEstadoId.set(u.id);
    try {
      if (!activo) await this.api.desactivarUsuario(u.id);
      else await this.api.actualizarUsuario(u.id, { activo: true });
      this.recargar.emit();
    } catch (err: unknown) {
      this.error.emit(extraerMensajeError(err, 'Error al actualizar el estado del usuario.'));
    } finally {
      this.cambiandoEstadoId.set(null);
    }
  }

  async revocarSesiones(u: UsuarioDto): Promise<void> {
    this.error.emit(null);
    try {
      await this.api.revocarSesionesUsuario(u.id);
      this.exito.emit(`Se cerraron todas las sesiones activas de "${u.nombre}".`);
    } catch (err: unknown) {
      this.error.emit(extraerMensajeError(err, 'No se pudieron cerrar las sesiones del usuario.'));
    }
  }
}
