import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { PERMISOS_PANEL_ADMIN } from '../../../core/constants/permisos.constants';
import { AuthService } from '../../../core/services/auth.service';
import { RelojService } from '../../../core/services/reloj.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  readonly auth = inject(AuthService);
  readonly reloj = inject(RelojService);
  private readonly router = inject(Router);

  mostrarPanelAdministracion(): boolean {
    return (
      this.auth.esSysadmin() ||
      PERMISOS_PANEL_ADMIN.some((permiso) => this.auth.tienePermiso(permiso))
    );
  }

  async salir(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }
}
