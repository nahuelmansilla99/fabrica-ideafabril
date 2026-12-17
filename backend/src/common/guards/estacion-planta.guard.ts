import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from '../../modules/auth/auth.service';
import {
  COOKIE_AUTH,
  COOKIE_ESTACION_PLANTA,
} from '../constants/dominio.constants';

@Injectable()
export class EstacionPlantaGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const cookies = req.cookies as Record<string, string> | undefined;

    const estacionToken = cookies?.[COOKIE_ESTACION_PLANTA];
    if (estacionToken) {
      const estacionValida =
        await this.authService.verificarTokenEstacionPlanta(estacionToken);
      if (estacionValida) {
        return true;
      }
    }

    const sessionToken = cookies?.[COOKIE_AUTH];
    if (sessionToken) {
      const sesionValida =
        await this.authService.validarSesionActivaParaEstacion(sessionToken);
      if (sesionValida) {
        return true;
      }
    }

    throw new UnauthorizedException(
      'Esta PC no está autorizada como estación de planta.',
    );
  }
}
