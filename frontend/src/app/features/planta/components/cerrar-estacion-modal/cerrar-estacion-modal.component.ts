import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../../core/services/auth.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { PasswordInputComponent } from '../../../../shared/components/password-input/password-input.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-cerrar-estacion-modal',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, AlertaBannerComponent, PasswordInputComponent],
  templateUrl: './cerrar-estacion-modal.component.html',
  styleUrl: './cerrar-estacion-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CerrarEstacionModalComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);

  readonly abierto = input<boolean>(false);
  readonly nombreEstacion = input<string | null>(null);

  readonly cerrar = output<void>();
  readonly cerrada = output<void>();

  readonly modoAdmin = signal(false);
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.group({
    usuario: [''],
    password: ['', [Validators.required]],
  });

  constructor() {
    effect(() => {
      if (this.abierto()) {
        this.reiniciarEstado();
      }
    });
  }

  cambiarModo(admin: boolean): void {
    this.modoAdmin.set(admin);
    this.error.set(null);
    const ctrlUsuario = this.form.controls.usuario;
    if (admin) {
      ctrlUsuario.setValidators([Validators.required]);
    } else {
      ctrlUsuario.clearValidators();
      ctrlUsuario.setValue('');
    }
    ctrlUsuario.updateValueAndValidity();
    this.form.controls.password.reset('');
    this.form.markAsUntouched();
  }

  manejarCerrar(): void {
    if (this.enviando()) return;
    this.reiniciarEstado();
    this.cerrar.emit();
  }

  async enviar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { usuario, password } = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);

    try {
      await this.auth.cerrarEstacionPlanta(
        this.modoAdmin() ? { usuario: usuario.trim(), password } : { password },
      );
      this.reiniciarEstado();
      this.cerrada.emit();
    } catch (err: unknown) {
      this.error.set(
        extraerMensajeError(
          err,
          this.modoAdmin()
            ? 'No se pudieron validar las credenciales de administrador.'
            : 'Contraseña incorrecta.',
        ),
      );
      this.form.controls.password.reset('');
    } finally {
      this.enviando.set(false);
    }
  }

  private reiniciarEstado(): void {
    this.modoAdmin.set(false);
    this.error.set(null);
    this.enviando.set(false);
    const ctrlUsuario = this.form.controls.usuario;
    ctrlUsuario.clearValidators();
    ctrlUsuario.updateValueAndValidity();
    this.form.reset({ usuario: '', password: '' });
  }
}
