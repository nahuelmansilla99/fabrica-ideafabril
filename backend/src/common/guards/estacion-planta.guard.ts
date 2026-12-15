import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { COOKIE_AUTH, COOKIE_ESTACION_PLANTA, ROLES_BASE } from '../constants/dominio.constants';
import { PERMISOS } from '../constants/permisos.constants';

@Injectable()
export class EstacionPlantaGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const cookies = req.cookies as Record<string, string> | undefined;

    const estacionToken = cookies?.[COOKIE_ESTACION_PLANTA];
    if (estacionToken) {
      try {
        const payload = this.jwtService.verify<{ tipo?: string }>(estacionToken);
        if (payload.tipo === 'ESTACION_PLANTA') {
          return true;
        }
      } catch {
        // continuar y verificar sesión de usuario
      }
    }

    const authCookie = cookies?.[COOKIE_AUTH];
    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const sessionToken = authCookie ?? bearer;

    if (sessionToken) {
      try {
        const payload = this.jwtService.verify<{ rolNombre?: string; permisos?: string[] }>(
          sessionToken,
        );
        const permisos = payload.permisos ?? [];
        if (
          payload.rolNombre === ROLES_BASE.SYSADMIN ||
          payload.rolNombre === ROLES_BASE.ADMIN ||
          payload.rolNombre === ROLES_BASE.ESTACION_PLANTA ||
          permisos.includes(PERMISOS.ACCESO_ESTACION_PLANTA) ||
          permisos.includes(PERMISOS.VER_TABLERO) ||
          permisos.includes(PERMISOS.ADMINISTRAR_SISTEMA)
        ) {
          return true;
        }
      } catch {
        // inválido
      }
    }

    throw new UnauthorizedException('Esta PC no está autorizada como estación de planta.');
  }
}
