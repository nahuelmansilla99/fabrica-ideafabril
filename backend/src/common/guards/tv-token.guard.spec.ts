jest.mock('@nestjs/config', () => ({
  ConfigService: class MockConfigService {},
}));

jest.mock('@nestjs/jwt', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const jwt = require('jsonwebtoken') as {
    sign: (payload: object, secret: string, options?: object) => string;
    verify: (token: string, secret: string, options?: object) => unknown;
  };
  return {
    JwtService: class MockJwtService {
      private readonly secret: string;
      constructor(opts?: { secret?: string }) {
        this.secret = opts?.secret ?? '';
      }
      signAsync(payload: object, options?: object): Promise<string> {
        return Promise.resolve(jwt.sign(payload, this.secret, options));
      }
      verify<T = unknown>(token: string, options?: object): T {
        return jwt.verify(token, this.secret, options) as T;
      }
    },
  };
});

import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  COOKIE_TV,
  JWT_AUDIENCE,
  JWT_TOKEN_TIPO,
} from '../constants/dominio.constants';
import { hashTvToken, TvTokenGuard } from './tv-token.guard';

describe('TvTokenGuard (cookie HttpOnly, header x-tv-token y bloqueo de query string)', () => {
  const JWT_SECRET = 'test-secret-muy-largo-para-tv-guard-2026';
  let tvTokenActual: string;
  let jwtService: JwtService;
  let guard: TvTokenGuard;

  const crearContexto = (req: Record<string, unknown>) =>
    ({
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    tvTokenActual = 'tv-secret-token-seguro-2026';
    jwtService = new JwtService({ secret: JWT_SECRET });
    const configService = {
      get: jest.fn((key: string) =>
        key === 'TV_TOKEN' ? tvTokenActual : undefined,
      ),
    } as unknown as ConfigService;
    guard = new TvTokenGuard(configService, jwtService);
  });

  it('rechaza token enviado por query string (?token=...)', () => {
    const ctx = crearContexto({
      query: { token: tvTokenActual },
      headers: {},
      cookies: {},
    });

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('acepta token válido enviado por header x-tv-token', () => {
    const ctx = crearContexto({
      query: {},
      headers: { 'x-tv-token': tvTokenActual },
      cookies: {},
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('acepta cookie HttpOnly válida y la invalida inmediatamente si se rota TV_TOKEN', async () => {
    const cookieJwt = await jwtService.signAsync(
      {
        tipo: JWT_TOKEN_TIPO.TV_SOLO_LECTURA,
        tokenHash: hashTvToken(tvTokenActual),
      },
      { expiresIn: '365d', audience: JWT_AUDIENCE.TV_SOLO_LECTURA },
    );

    const ctx = crearContexto({
      query: {},
      headers: {},
      cookies: { [COOKIE_TV]: cookieJwt },
    });

    expect(guard.canActivate(ctx)).toBe(true);

    // Al rotar TV_TOKEN en el servidor, la cookie vieja deja de ser válida
    tvTokenActual = 'nuevo-tv-secret-token-rotado-2026';
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });
});
