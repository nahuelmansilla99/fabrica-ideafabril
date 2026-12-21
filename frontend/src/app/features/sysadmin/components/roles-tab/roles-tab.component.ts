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
import {
  CategoriaPermiso,
  DefinicionPermisoDto,
  RolDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { ToggleSwitchComponent } from '../../../../shared/components/toggle-switch/toggle-switch.component';
import { extraerMensajeError } from '../../../../shared/utils/formato.util';

@Component({
  selector: 'app-roles-tab',
  standalone: true,
  imports: [ReactiveFormsModule, ToggleSwitchComponent],
  templateUrl: './roles-tab.component.html',
  styleUrl: './roles-tab.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesTabComponent {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly roles = input.required<RolDto[]>();
  readonly permisosDisponibles = input.required<DefinicionPermisoDto[]>();

  readonly recargar = output<void>();
  readonly exito = output<string>();
  readonly error = output<string | null>();

  readonly formCardRef = viewChild<ElementRef<HTMLElement>>('formCard');
  readonly nombreInputRef = viewChild<ElementRef<HTMLInputElement>>('nombreInput');

  readonly rolEditando = signal<RolDto | null>(null);
  readonly permisosSeleccionados = signal<string[]>([]);
  readonly intentoEnvio = signal(false);
  readonly guardando = signal(false);
  readonly cambiandoEstadoId = signal<string | null>(null);

  readonly rolesOrdenados = computed(() =>
    [...this.roles()].sort((a, b) => Number(b.activo) - Number(a.activo)),
  );

  readonly categorias: readonly CategoriaPermiso[] = [
    'Oficina',
    'Planta',
    'Administración',
    'Sistemas',
  ];

  readonly categoriasAsignables = computed(() =>
    this.categorias.filter((cat) => this.permisosPorCategoria(cat).length > 0),
  );

  readonly etiquetasPermisos = computed(() => {
    const mapa = new Map<string, string>();
    for (const p of this.permisosDisponibles()) {
      mapa.set(p.codigo, p.etiqueta);
    }
    return mapa;
  });

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(50)]],
    descripcion: ['', [Validators.maxLength(255)]],
  });

  permisosPorCategoria(cat: CategoriaPermiso): DefinicionPermisoDto[] {
    return this.permisosDisponibles().filter(
      (p) => p.categoria === cat && p.asignable !== false,
    );
  }

  esEditable(rol: RolDto): boolean {
    return rol.editable !== false;
  }

  esRenombrable(rol: RolDto): boolean {
    return rol.renombrable !== false;
  }

  tienePermisoSeleccionado(codigo: string): boolean {
    return this.permisosSeleccionados().includes(codigo);
  }

  togglePermiso(codigo: string): void {
    const actual = this.permisosSeleccionados();
    if (actual.includes(codigo)) {
      this.permisosSeleccionados.set(actual.filter((p) => p !== codigo));
    } else {
      this.permisosSeleccionados.set([...actual, codigo]);
    }
  }

  etiquetaPermiso(codigo: string): string {
    return this.etiquetasPermisos().get(codigo) ?? codigo;
  }

  nombreInvalido(): boolean {
    const ctrl = this.form.controls.nombre;
    return (ctrl.touched || this.intentoEnvio()) && ctrl.invalid;
  }

  editar(rol: RolDto): void {
    if (!this.esEditable(rol)) return;
    this.error.emit(null);
    this.intentoEnvio.set(false);
    this.rolEditando.set(rol);
    this.permisosSeleccionados.set([...(rol.permisos ?? [])]);
    this.form.setValue({
      nombre: rol.nombre,
      descripcion: rol.descripcion ?? '',
    });
    if (!this.esRenombrable(rol)) {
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
    this.rolEditando.set(null);
    this.permisosSeleccionados.set([]);
    this.intentoEnvio.set(false);
    this.form.controls.nombre.enable();
    this.form.reset({ nombre: '', descripcion: '' });
  }

  async guardar(): Promise<void> {
    this.intentoEnvio.set(true);
    this.form.markAllAsTouched();
    this.error.emit(null);

    if (this.form.invalid) {
      this.error.emit('Ingresá un nombre válido para el rol.');
      return;
    }

    this.guardando.set(true);
    try {
      const raw = this.form.getRawValue();
      const permisos = this.permisosSeleccionados();
      const editando = this.rolEditando();

      if (editando) {
        await this.api.actualizarRol(editando.id, {
          ...(this.esRenombrable(editando) ? { nombre: raw.nombre.trim() } : {}),
          descripcion: raw.descripcion.trim() || null,
          permisos,
        });
        this.exito.emit(`Rol "${raw.nombre.trim().toUpperCase()}" actualizado correctamente.`);
      } else {
        await this.api.crearRol({
          nombre: raw.nombre.trim(),
          descripcion: raw.descripcion.trim() || null,
          permisos,
        });
        this.exito.emit(`Rol "${raw.nombre.trim().toUpperCase()}" creado correctamente.`);
      }
      this.cancelarEdicion();
      this.recargar.emit();
    } catch (err: unknown) {
      this.error.emit(extraerMensajeError(err, 'No se pudo guardar el rol.'));
    } finally {
      this.guardando.set(false);
    }
  }

  async toggleActivo(r: RolDto, activo: boolean): Promise<void> {
    this.error.emit(null);
    this.cambiandoEstadoId.set(r.id);
    try {
      if (!activo) await this.api.desactivarRol(r.id);
      else await this.api.actualizarRol(r.id, { activo: true });
      this.recargar.emit();
    } catch (err: unknown) {
      this.error.emit(extraerMensajeError(err, 'Error al actualizar el rol.'));
    } finally {
      this.cambiandoEstadoId.set(null);
    }
  }
}
