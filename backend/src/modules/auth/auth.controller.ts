import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  COOKIE_AUTH,
  COOKIE_ESTACION_PLANTA,
  ROLES_BASE,
} from '../../common/constants/dominio.constants';
import { Roles } from '../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../common/decorators/usuario-actual.decorator';
import { EstacionPlantaGuard } from '../../common/guards/estacion-planta.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { AuthService } from './auth.service';
import { LoginDto, ValidarPinDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  private cookieBaseOptions() {
    const cookieSecureEnv = this.configService.get<string>('COOKIE_SECURE');
    const secure =
      cookieSecureEnv !== undefined
        ? cookieSecureEnv === 'true'
        : this.configService.get<string>('NODE_ENV') === 'production';
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure,
      path: '/',
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { token, maxAgeMs, usuario } = await this.authService.login(dto);
    res.cookie(COOKIE_AUTH, token, {
      ...this.cookieBaseOptions(),
      maxAge: maxAgeMs,
    });
    return { usuario };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE_AUTH, this.cookieBaseOptions());
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@UsuarioActual() usuario: UsuarioSesion, @Req() req: Request) {
    const cookies = req.cookies as Record<string, string> | undefined;
    let estacionPlantaAutorizada = false;
    if (cookies?.[COOKIE_ESTACION_PLANTA]) {
      try {
        const payload = this.jwtService.verify<{ tipo?: string }>(cookies[COOKIE_ESTACION_PLANTA]);
        estacionPlantaAutorizada = payload.tipo === 'ESTACION_PLANTA';
      } catch {
        estacionPlantaAutorizada = false;
      }
    }
    return { usuario, estacionPlantaAutorizada };
  }

  @Get('estacion-planta/estado')
  estadoEstacion(@Req() req: Request) {
    const cookies = req.cookies as Record<string, string> | undefined;
    let autorizada = false;
    if (cookies?.[COOKIE_ESTACION_PLANTA]) {
      try {
        const payload = this.jwtService.verify<{ tipo?: string }>(cookies[COOKIE_ESTACION_PLANTA]);
        autorizada = payload.tipo === 'ESTACION_PLANTA';
      } catch {
        autorizada = false;
      }
    }
    return { autorizada };
  }

  @Post('estacion-planta/autorizar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN)
  async autorizarEstacion(@Res({ passthrough: true }) res: Response) {
    const token = await this.authService.generarTokenEstacionPlanta();
    res.cookie(COOKIE_ESTACION_PLANTA, token, {
      ...this.cookieBaseOptions(),
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });
    return { autorizada: true };
  }

  @Post('estacion-planta/revocar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN)
  revocarEstacion(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE_ESTACION_PLANTA, this.cookieBaseOptions());
    return { autorizada: false };
  }

  @Post('validar-pin')
  @HttpCode(HttpStatus.OK)
  @UseGuards(EstacionPlantaGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async validarPin(@Body() dto: ValidarPinDto) {
    return this.authService.validarPin(dto);
  }
}
