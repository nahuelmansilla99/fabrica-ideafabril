import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { PERMISOS } from '../../../../core/constants/permisos.constants';
import {
  DefinicionPermisoDto,
  EstadoDto,
  RolDto,
  UsuarioDto,
} from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { NavbarComponent } from '../../../../shared/components/navbar/navbar.component';
import { AuditoriaTabComponent } from '../../components/auditoria-tab/auditoria-tab.component';
import { EstadosTabComponent } from '../../components/estados-tab/estados-tab.component';
import { RolesTabComponent } from '../../components/roles-tab/roles-tab.component';
import { UsuariosTabComponent } from '../../components/usuarios-tab/usuarios-tab.component';

export type TabAdministracion = 'usuarios' | 'roles' | 'estados' | 'estacion' | 'auditoria';

interface DefinicionTab {
  id: TabAdministracion;
  etiqueta: string;
  permiso: string;
}

const DEFINICIONES_TABS: readonly DefinicionTab[] = [
  { id: 'usuarios', etiqueta: 'Usuarios y PINs', permiso: PERMISOS.GESTIONAR_USUARIOS },
  { id: 'roles', etiqueta: 'Roles y Permisos', permiso: PERMISOS.ADMINISTRAR_SISTEMA },
  { id: 'estados', etiqueta: 'Estados de pedidos', permiso: PERMISOS.GESTIONAR_ESTADOS },
  { id: 'estacion', etiqueta: 'PC de Planta y TV', permiso: PERMISOS.ADMINISTRAR_TERMINALES },
  { id: 'auditoria', etiqueta: 'Seguridad y Auditoría', permiso: PERMISOS.VER_AUDITORIA },
];

@Component({
  selector: 'app-sysadmin',
  standalone: true,
  imports: [
    NavbarComponent,
    AlertaBannerComponent,
    UsuariosTabComponent,
    RolesTabComponent,
    EstadosTabComponent,
    AuditoriaTabComponent,
  ],
  templateUrl: './sysadmin.component.html',
  styleUrl: './sysadmin.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SysadminComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly permisos = PERMISOS;
  readonly origenActual = typeof window !== 'undefined' ? window.location.origin : '';
  readonly tab = signal<TabAdministracion>('usuarios');
  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);

  readonly usuarios = signal<UsuarioDto[]>([]);
  readonly roles = signal<RolDto[]>([]);
  readonly estados = signal<EstadoDto[]>([]);
  readonly permisosDisponibles = signal<DefinicionPermisoDto[]>([]);

  readonly tabsDisponibles = computed(() =>
    DEFINICIONES_TABS.filter((t) => this.auth.tienePermiso(t.permiso)),
  );

  async ngOnInit(): Promise<void> {
    const disponibles = this.tabsDisponibles();
    if (disponibles.length > 0 && !disponibles.some((t) => t.id === this.tab())) {
      this.tab.set(disponibles[0].id);
    }
    await this.cargarTodo();
  }

  seleccionarTab(id: TabAdministracion): void {
    this.tab.set(id);
    this.error.set(null);
    this.mensaje.set(null);
  }

  async cargarTodo(): Promise<void> {
    const puedeUsuarios = this.auth.tienePermiso(PERMISOS.GESTIONAR_USUARIOS);
    const puedeRoles = this.auth.tienePermiso(PERMISOS.ADMINISTRAR_SISTEMA);
    const puedeEstados = this.auth.tienePermiso(PERMISOS.GESTIONAR_ESTADOS);

    const [usuarios, roles, estados, permisos] = await Promise.all([
      puedeUsuarios ? this.api.listarUsuarios(true) : Promise.resolve<UsuarioDto[]>([]),
      puedeUsuarios || puedeRoles ? this.api.listarRoles(true) : Promise.resolve<RolDto[]>([]),
      puedeEstados ? this.api.listarEstados(true) : Promise.resolve<EstadoDto[]>([]),
      puedeRoles
        ? this.api.obtenerPermisosDisponibles()
        : Promise.resolve<DefinicionPermisoDto[]>([]),
    ]);
    this.usuarios.set(usuarios);
    this.roles.set(roles);
    this.estados.set(estados);
    this.permisosDisponibles.set(permisos);
  }

  mostrarExito(msg: string): void {
    this.error.set(null);
    this.mensaje.set(msg);
  }

  mostrarError(msg: string | null): void {
    if (msg) this.mensaje.set(null);
    this.error.set(msg);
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
