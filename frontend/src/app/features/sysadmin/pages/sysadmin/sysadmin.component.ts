import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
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

type TabSysadmin = 'usuarios' | 'roles' | 'estados' | 'estacion' | 'auditoria';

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

  readonly origenActual = typeof window !== 'undefined' ? window.location.origin : '';
  readonly tab = signal<TabSysadmin>('usuarios');
  readonly verInactivos = signal(false);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);

  readonly usuarios = signal<UsuarioDto[]>([]);
  readonly roles = signal<RolDto[]>([]);
  readonly estados = signal<EstadoDto[]>([]);
  readonly permisosDisponibles = signal<DefinicionPermisoDto[]>([]);

  async ngOnInit(): Promise<void> {
    await this.cargarTodo();
  }

  async alCambiarInactivos(evento: Event): Promise<void> {
    this.verInactivos.set((evento.target as HTMLInputElement).checked);
    await this.cargarTodo();
  }

  async cargarTodo(): Promise<void> {
    const inc = this.verInactivos();
    const [usuarios, roles, estados, permisos] = await Promise.all([
      this.api.listarUsuarios(inc),
      this.api.listarRoles(inc),
      this.api.listarEstados(inc),
      this.api.obtenerPermisosDisponibles(),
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
