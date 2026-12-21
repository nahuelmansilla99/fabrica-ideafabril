import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.inicializado()) {
    await auth.cargarSesion();
  }
  if (auth.esEstacionPlanta()) {
    return router.createUrlTree(['/planta']);
  }
  if (auth.estaAutenticado()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const sysadminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.inicializado()) {
    await auth.cargarSesion();
  }
  if (auth.puedeVerPanelAdministracion()) {
    return true;
  }
  if (auth.esEstacionPlanta()) {
    return router.createUrlTree(['/planta']);
  }
  return router.createUrlTree([auth.estaAutenticado() ? '/' : '/login']);
};

export const estacionPlantaGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.inicializado()) {
    await auth.cargarSesion();
  }
  if (auth.esEstacionPlanta() || auth.estacionAutorizada() || auth.esAdminOSysadmin()) {
    return true;
  }
  return router.createUrlTree(['/login'], { queryParams: { plantaNoAutorizada: '1' } });
};
