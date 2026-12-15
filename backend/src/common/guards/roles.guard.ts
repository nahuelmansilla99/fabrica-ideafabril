import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_BASE } from '../constants/dominio.constants';
import { PERMISOS, PermisoCodigo } from '../constants/permisos.constants';
import { PERMISOS_KEY } from '../decorators/permisos.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { UsuarioSesion } from '../interfaces/usuario-sesion.interface';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const permisosRequeridos = this.reflector.getAllAndOverride<PermisoCodigo[]>(PERMISOS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const rolesRequeridos = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (
      (!permisosRequeridos || permisosRequeridos.length === 0) &&
      (!rolesRequeridos || rolesRequeridos.length === 0)
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: UsuarioSesion }>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('No tenés permisos para realizar esta acción.');
    }

    // SYSADMIN siempre tiene acceso completo
    if (
      user.rolNombre === ROLES_BASE.SYSADMIN ||
      user.permisos?.includes(PERMISOS.ADMINISTRAR_SISTEMA)
    ) {
      return true;
    }

    if (permisosRequeridos && permisosRequeridos.length > 0) {
      const tieneAlguno = permisosRequeridos.some((p) => user.permisos?.includes(p));
      if (!tieneAlguno) {
        throw new ForbiddenException('Tu rol no tiene permiso para realizar esta acción.');
      }
      return true;
    }

    if (rolesRequeridos && rolesRequeridos.length > 0) {
      if (!rolesRequeridos.includes(user.rolNombre)) {
        throw new ForbiddenException('No tenés permisos para realizar esta acción.');
      }
    }

    return true;
  }
}
