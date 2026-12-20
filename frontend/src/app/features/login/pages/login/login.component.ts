import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { PasswordInputComponent } from '../../../../shared/components/password-input/password-input.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AlertaBannerComponent, PasswordInputComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  readonly auth = inject(AuthService);
  readonly reloj = inject(RelojService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly form = this.fb.group({
    usuario: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly avisoPlanta = signal<string | null>(
    this.route.snapshot.queryParamMap.get('plantaNoAutorizada') === '1'
      ? 'Esta computadora aún no está autorizada como estación de planta. Ingresá como SYSADMIN y autorizala desde el panel de Sistemas.'
      : null,
  );

  async enviar(): Promise<void> {
    if (this.form.invalid || this.cargando()) {
      this.form.markAllAsTouched();
      return;
    }

    this.error.set(null);
    this.cargando.set(true);
    try {
      const { usuario, password } = this.form.getRawValue();
      const sesion = await this.auth.login(usuario, password);
      const destino =
        sesion.rolNombre === 'ESTACION_PLANTA' || this.auth.esEstacionPlanta() ? '/planta' : '/';
      await this.router.navigateByUrl(destino);
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'No se pudo iniciar sesión.'));
    } finally {
      this.cargando.set(false);
    }
  }
}
