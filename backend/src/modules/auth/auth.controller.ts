import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  COOKIE_AUTH,
  COOKIE_ESTACION_PLANTA,
} from '../../common/constants/dominio.constants';
import { PERMISOS } from '../../common/constants/permisos.constants';
import { Permisos } from '../../common/decorators/permisos.decorator';
import { UsuarioActual } from '../../common/decorators/usuario-actual.decorator';
import { EstacionPlantaGuard } from '../../common/guards/estacion-planta.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { AuthService } from './auth.service';
import { CerrarEstacionDto, LoginDto, ValidarPinDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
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

  private extraerContexto(req: Request) {
    return {
      ip: req.ip ?? null,
      userAgent:
        typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent']
          : null,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, maxAgeMs, usuario } = await this.authService.login(
      dto,
      this.extraerContexto(req),
    );
    res.cookie(COOKIE_AUTH, token, {
      ...this.cookieBaseOptions(),
      maxAge: maxAgeMs,
    });
    return { usuario };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookies = req.cookies as Record<string, string> | undefined;
    const token = cookies?.[COOKIE_AUTH];
    if (await this.authService.esTokenDeSoloEstacionPlanta(token)) {
      throw new ForbiddenException(
        'La estación de planta requiere contraseña para cerrar sesión.',
      );
    }
    res.clearCookie(COOKIE_AUTH, this.cookieBaseOptions());
    return { ok: true };
  }

  @Post('estacion-planta/cerrar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async cerrarEstacion(
    @Body() dto: CerrarEstacionDto,
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const resultado = await this.authService.validarCierreEstacion(
      usuario,
      dto,
      this.extraerContexto(req),
    );
    res.clearCookie(COOKIE_AUTH, this.cookieBaseOptions());
    return { ok: true, autorizadaPor: resultado.autorizadaPor };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@UsuarioActual() usuario: UsuarioSesion, @Req() req: Request) {
    const cookies = req.cookies as Record<string, string> | undefined;
    const estacionToken = cookies?.[COOKIE_ESTACION_PLANTA];
    const estacionPlantaAutorizada = estacionToken
      ? await this.authService.verificarTokenEstacionPlanta(estacionToken)
      : false;
    return { usuario, estacionPlantaAutorizada };
  }

  @Get('estacion-planta/estado')
  async estadoEstacion(@Req() req: Request) {
    const cookies = req.cookies as Record<string, string> | undefined;
    const estacionToken = cookies?.[COOKIE_ESTACION_PLANTA];
    const autorizada = estacionToken
      ? await this.authService.verificarTokenEstacionPlanta(estacionToken)
      : false;
    return { autorizada };
  }

  @Post('estacion-planta/autorizar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.ADMINISTRAR_TERMINALES)
  async autorizarEstacion(
    @UsuarioActual() usuario: UsuarioSesion,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userAgent = req.headers['user-agent'];
    const token = await this.authService.autorizarEstacionPlanta(
      usuario.id,
      typeof userAgent === 'string' ? userAgent : undefined,
    );
    res.cookie(COOKIE_ESTACION_PLANTA, token, {
      ...this.cookieBaseOptions(),
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });
    return { autorizada: true };
  }

  @Post('estacion-planta/revocar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.ADMINISTRAR_TERMINALES)
  async revocarEstacion(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookies = req.cookies as Record<string, string> | undefined;
    await this.authService.revocarEstacionPlantaPorToken(
      cookies?.[COOKIE_ESTACION_PLANTA],
    );
    res.clearCookie(COOKIE_ESTACION_PLANTA, this.cookieBaseOptions());
    return { autorizada: false };
  }

  @Post('estacion-planta/revocar-todas')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.ADMINISTRAR_TERMINALES)
  async revocarTodasLasEstaciones(@Res({ passthrough: true }) res: Response) {
    const revocadas = await this.authService.revocarTodasLasEstacionesPlanta();
    res.clearCookie(COOKIE_ESTACION_PLANTA, this.cookieBaseOptions());
    return { autorizada: false, revocadas };
  }

  @Post('validar-pin')
  @HttpCode(HttpStatus.OK)
  @UseGuards(EstacionPlantaGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async validarPin(@Body() dto: ValidarPinDto, @Req() req: Request) {
    return this.authService.validarPin(dto, this.extraerContexto(req));
  }

  @Get('auditoria')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.VER_AUDITORIA)
  obtenerAuditoria(
    @UsuarioActual() solicitante: UsuarioSesion,
    @Query('soloFallidos') soloFallidos?: string,
    @Query('resultado') resultado?: string,
    @Query('tipo') tipo?: string,
    @Query('busqueda') busqueda?: string,
    @Query('limite') limite?: string,
  ) {
    const limiteNum = limite ? Number.parseInt(limite, 10) : undefined;
    const resultadoValido =
      resultado === 'exitosos' || resultado === 'fallidos'
        ? resultado
        : undefined;
    return this.authService.obtenerPanelAuditoria(
      {
        soloFallidos: soloFallidos === 'true',
        resultado: resultadoValido,
        tipo: tipo?.trim() || undefined,
        busqueda: busqueda?.trim() || undefined,
        limite: Number.isFinite(limiteNum) ? limiteNum : undefined,
      },
      solicitante,
    );
  }

  @Post('bloqueos/:id/desbloquear')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.VER_AUDITORIA)
  desbloquear(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() admin: UsuarioSesion,
    @Req() req: Request,
  ) {
    return this.authService.desbloquearAcceso(
      id,
      admin,
      this.extraerContexto(req),
    );
  }
}
