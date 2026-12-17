import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Post,
  Res,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Observable } from 'rxjs';
import {
  COOKIE_TV,
  JWT_AUDIENCE,
  JWT_TOKEN_TIPO,
} from '../../common/constants/dominio.constants';
import { hashTvToken, TvTokenGuard } from '../../common/guards/tv-token.guard';
import { EventosService } from '../eventos/eventos.service';
import { PedidosService } from '../pedidos/pedidos.service';

@Controller('tv')
@UseGuards(TvTokenGuard)
@Throttle({ default: { limit: 30, ttl: 60_000 } })
export class TvController {
  constructor(
    private readonly pedidosService: PedidosService,
    private readonly eventosService: EventosService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  @Post('sesion')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async iniciarSesion(@Res({ passthrough: true }) res: Response) {
    const tvToken = (this.configService.get<string>('TV_TOKEN') ?? '').trim();
    const token = await this.jwtService.signAsync(
      {
        tipo: JWT_TOKEN_TIPO.TV_SOLO_LECTURA,
        tokenHash: hashTvToken(tvToken),
      },
      {
        expiresIn: '365d',
        audience: JWT_AUDIENCE.TV_SOLO_LECTURA,
      },
    );

    const cookieSecureEnv = this.configService.get<string>('COOKIE_SECURE');
    const secure =
      cookieSecureEnv !== undefined
        ? cookieSecureEnv === 'true'
        : this.configService.get<string>('NODE_ENV') === 'production';

    res.cookie(COOKIE_TV, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/api/tv',
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });

    return { ok: true };
  }

  @Get('tablero')
  async tablero() {
    const vista = await this.pedidosService.obtenerVistaPlanta();
    return {
      ...vista,
      pedidos: vista.pedidoActual ? [vista.pedidoActual] : [],
    };
  }

  @Sse('stream')
  stream(): Observable<MessageEvent> {
    return this.eventosService.stream$();
  }
}
