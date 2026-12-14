import { Routes } from '@angular/router';
import { authGuard, estacionPlantaGuard, sysadminGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'planta',
    canActivate: [estacionPlantaGuard],
    loadComponent: () =>
      import('./features/planta/pages/planta/planta.component').then((m) => m.PlantaComponent),
  },
  {
    path: 'tv',
    loadComponent: () => import('./features/tv/pages/tv/tv.component').then((m) => m.TvComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/tablero/pages/tablero/tablero.component').then((m) => m.TableroComponent),
  },
  {
    path: 'pedidos/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/tablero/pages/pedido-detalle/pedido-detalle.component').then(
        (m) => m.PedidoDetalleComponent,
      ),
  },
  {
    path: 'reportes',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/reportes/pages/reportes/reportes.component').then(
        (m) => m.ReportesComponent,
      ),
  },
  {
    path: 'catalogos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/catalogos/pages/catalogos/catalogos.component').then(
        (m) => m.CatalogosComponent,
      ),
  },
  {
    path: 'sysadmin',
    canActivate: [sysadminGuard],
    loadComponent: () =>
      import('./features/sysadmin/pages/sysadmin/sysadmin.component').then(
        (m) => m.SysadminComponent,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
