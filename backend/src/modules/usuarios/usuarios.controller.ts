import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { PERMISOS } from '../../common/constants/permisos.constants';
import { Permisos } from '../../common/decorators/permisos.decorator';
import { UsuarioActual } from '../../common/decorators/usuario-actual.decorator';
import { EstacionPlantaGuard } from '../../common/guards/estacion-planta.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './dto/usuario.dto';
import { UsuariosService } from './usuarios.service';

@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get('planta')
  @UseGuards(EstacionPlantaGuard)
  listarParaPlanta() {
    return this.usuariosService.listarParaPlanta();
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_USUARIOS, PERMISOS.VER_REPORTES)
  listar(
    @UsuarioActual() solicitante: UsuarioSesion,
    @Query('incluirInactivos') incluirInactivos?: string,
  ) {
    return this.usuariosService.listar(incluirInactivos === 'true', solicitante);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_USUARIOS)
  crear(
    @Body() dto: CrearUsuarioDto,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.usuariosService.crear(dto, solicitante);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_USUARIOS)
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarUsuarioDto,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.usuariosService.actualizar(id, dto, solicitante);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_USUARIOS)
  desactivar(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.usuariosService.desactivar(id, solicitante);
  }

  @Post(':id/revocar-sesiones')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_USUARIOS)
  revocarSesiones(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() solicitante: UsuarioSesion,
    @Req() req: Request,
  ) {
    return this.usuariosService.revocarSesiones(
      id,
      {
        solicitanteNombre: solicitante.nombre,
        ip: req.ip ?? null,
        userAgent:
          typeof req.headers['user-agent'] === 'string'
            ? req.headers['user-agent']
            : null,
      },
      solicitante,
    );
  }
}
