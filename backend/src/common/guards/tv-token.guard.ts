import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, timingSafeEqual } from 'crypto';
import { Request } from 'express';
import {
  COOKIE_TV,
  JWT_AUDIENCE,
  JWT_TOKEN_TIPO,
} from '../constants/dominio.constants';

interface TvSessionPayload {
  tipo: typeof JWT_TOKEN_TIPO.TV_SOLO_LECTURA;
  tokenHash: string;
}

export function hashTvToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function compararSeguro(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

@Injectable()
export class TvTokenGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const esperado = this.configService.get<string>('TV_TOKEN')?.trim();
    if (!esperado) {
      throw new UnauthorizedException(
        'El token de TV no está configurado en el servidor.',
      );
    }

    const req = context.switchToHttp().getRequest<Request>();
    const cookies = req.cookies as Record<string, string> | undefined;
    const tvCookie = cookies?.[COOKIE_TV];

    if (tvCookie) {
      try {
        const payload = this.jwtService.verify<Partial<TvSessionPayload>>(
          tvCookie,
          {
            audience: JWT_AUDIENCE.TV_SOLO_LECTURA,
          },
        );
        if (
          payload.tipo === JWT_TOKEN_TIPO.TV_SOLO_LECTURA &&
          typeof payload.tokenHash === 'string' &&
          compararSeguro(payload.tokenHash, hashTvToken(esperado))
        ) {
          return true;
        }
      } catch {
        // Cookie expirada o inválida: continuar con validación de header
      }
    }

    const recibidoHeader =
      typeof req.headers['x-tv-token'] === 'string'
        ? req.headers['x-tv-token'].trim()
        : '';

    if (recibidoHeader && compararSeguro(esperado, recibidoHeader)) {
      return true;
    }

    throw new UnauthorizedException('Token de acceso TV inválido.');
  }
}
