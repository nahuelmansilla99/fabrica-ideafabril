import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EstadoDto, RolDto, UsuarioDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { NavbarComponent } from '../../../../shared/components/navbar/navbar.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

type TabSysadmin = 'usuarios' | 'roles' | 'estados' | 'estacion';

@Component({
  selector: 'app-sysadmin',
  standalone: true,
  imports: [ReactiveFormsModule, NavbarComponent, AlertaBannerComponent],
  templateUrl: './sysadmin.component.html',
  styleUrl: './sysadmin.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SysadminComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly auth = inject(AuthService);

  readonly origenActual = typeof window !== 'undefined' ? window.location.origin : '';
  readonly tab = signal<TabSysadmin>('usuarios');
  readonly verInactivos = signal(false);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);

  readonly usuarios = signal<UsuarioDto[]>([]);
  readonly roles = signal<RolDto[]>([]);
  readonly estados = signal<EstadoDto[]>([]);
  readonly rolesActivos = computed(() => this.roles().filter((r) => r.activo));

  readonly usuarioEditId = signal<string | null>(null);

  readonly formUsuario = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    rolId: ['', [Validators.required]],
    usuario: [''],
    password: [''],
    pin: ['', [Validators.pattern(/^(\d{4,6})?$/)]],
  });

  readonly formRol = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(50)]],
    descripcion: [''],
  });

  readonly formEstado = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(50)]],
    descripcion: [''],
  });

  async ngOnInit(): Promise<void> {
    await this.cargarTodo();
  }

  async alCambiarInactivos(evento: Event): Promise<void> {
    this.verInactivos.set((evento.target as HTMLInputElement).checked);
    await this.cargarTodo();
  }

  async cargarTodo(): Promise<void> {
    const inc = this.verInactivos();
    const [usuarios, roles, estados] = await Promise.all([
      this.api.listarUsuarios(inc),
      this.api.listarRoles(inc),
      this.api.listarEstados(inc),
    ]);
    this.usuarios.set(usuarios);
    this.roles.set(roles);
    this.estados.set(estados);
  }

  editarUsuario(u: UsuarioDto): void {
    this.usuarioEditId.set(u.id);
    this.formUsuario.setValue({
      nombre: u.nombre,
      rolId: u.rolId,
      usuario: u.usuario ?? '',
      password: '',
      pin: '',
    });
  }

  cancelarEdicionUsuario(): void {
    this.usuarioEditId.set(null);
    this.formUsuario.reset({ nombre: '', rolId: '', usuario: '', password: '', pin: '' });
  }

  esRolEstacionSeleccionado(): boolean {
    const rolId = this.formUsuario.controls.rolId.value;
    const rol = this.roles().find((r) => r.id === rolId);
    return rol?.nombre === 'ESTACION_PLANTA';
  }

  async guardarUsuario(): Promise<void> {
    if (this.formUsuario.invalid) {
      this.formUsuario.markAllAsTouched();
      return;
    }
    const raw = this.formUsuario.getRawValue();
    const id = this.usuarioEditId();
    const esEstacion = this.esRolEstacionSeleccionado();
    if (!id && !esEstacion && !raw.pin) {
      this.error.set('El PIN (4 a 6 dígitos) es obligatorio para este rol.');
      return;
    }

    this.error.set(null);
    this.mensaje.set(null);
    try {
      if (id) {
        await this.api.actualizarUsuario(id, {
          nombre: raw.nombre,
          rolId: raw.rolId,
          usuario: raw.usuario || null,
          ...(raw.password ? { password: raw.password } : {}),
          ...(raw.pin && !esEstacion ? { pin: raw.pin } : {}),
        });
        this.mensaje.set('Usuario actualizado correctamente.');
      } else {
        await this.api.crearUsuario({
          nombre: raw.nombre,
          rolId: raw.rolId,
          usuario: raw.usuario || null,
          password: raw.password || null,
          pin: esEstacion ? null : raw.pin,
        });
        this.mensaje.set('Usuario creado correctamente.');
      }
      this.cancelarEdicionUsuario();
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al guardar usuario.'));
    }
  }

  async toggleUsuario(u: UsuarioDto, activo: boolean): Promise<void> {
    this.error.set(null);
    try {
      if (!activo) await this.api.desactivarUsuario(u.id);
      else await this.api.actualizarUsuario(u.id, { activo: true });
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al actualizar usuario.'));
    }
  }

  async crearRol(): Promise<void> {
    if (this.formRol.invalid) return;
    this.error.set(null);
    try {
      const raw = this.formRol.getRawValue();
      await this.api.crearRol({ nombre: raw.nombre, descripcion: raw.descripcion || null });
      this.formRol.reset({ nombre: '', descripcion: '' });
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al crear rol.'));
    }
  }

  async toggleRol(r: RolDto, activo: boolean): Promise<void> {
    this.error.set(null);
    try {
      if (!activo) await this.api.desactivarRol(r.id);
      else await this.api.actualizarRol(r.id, { activo: true });
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al actualizar rol.'));
    }
  }

  async crearEstado(): Promise<void> {
    if (this.formEstado.invalid) return;
    this.error.set(null);
    try {
      const raw = this.formEstado.getRawValue();
      await this.api.crearEstado({ nombre: raw.nombre, descripcion: raw.descripcion || null });
      this.formEstado.reset({ nombre: '', descripcion: '' });
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al crear estado.'));
    }
  }

  async toggleEstado(e: EstadoDto, activo: boolean): Promise<void> {
    this.error.set(null);
    try {
      if (!activo) await this.api.desactivarEstado(e.id);
      else await this.api.actualizarEstado(e.id, { activo: true });
      await this.cargarTodo();
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'Error al actualizar estado.'));
    }
  }

  async autorizarEstaPc(): Promise<void> {
    this.error.set(null);
    await this.auth.autorizarEstacionPlanta();
    this.mensaje.set(
      'Esta PC quedó autorizada como Estación de Planta. Podés cerrar sesión y dejar abierto /planta.',
    );
  }

  async revocarEstaPc(): Promise<void> {
    this.error.set(null);
    await this.auth.revocarEstacionPlanta();
    this.mensaje.set('Autorización de estación de planta revocada en este navegador.');
  }
}
