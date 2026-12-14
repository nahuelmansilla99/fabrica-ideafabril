import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { Request } from 'express';

@Injectable()
export class TvTokenGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const esperado = this.configService.get<string>('TV_TOKEN');
    if (!esperado) {
      throw new UnauthorizedException('El token de TV no está configurado en el servidor.');
    }

    const req = context.switchToHttp().getRequest<Request>();
    const recibidoQuery = typeof req.query.token === 'string' ? req.query.token : '';
    const recibidoHeader = typeof req.headers['x-tv-token'] === 'string' ? req.headers['x-tv-token'] : '';
    const recibido = recibidoQuery || recibidoHeader;

    const bufEsperado = Buffer.from(esperado);
    const bufRecibido = Buffer.from(recibido);
    if (bufEsperado.length !== bufRecibido.length || !timingSafeEqual(bufEsperado, bufRecibido)) {
      throw new UnauthorizedException('Token de acceso TV inválido.');
    }

    return true;
  }
}
