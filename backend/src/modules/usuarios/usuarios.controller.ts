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
  UseGuards,
} from '@nestjs/common';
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
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA, PERMISOS.VER_REPORTES)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.usuariosService.listar(incluirInactivos === 'true');
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  crear(@Body() dto: CrearUsuarioDto) {
    return this.usuariosService.crear(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarUsuarioDto,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.usuariosService.actualizar(id, dto, solicitante.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  desactivar(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.usuariosService.desactivar(id, solicitante.id);
  }

  @Post(':id/revocar-sesiones')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  revocarSesiones(@Param('id', ParseUUIDPipe) id: string) {
    return this.usuariosService.revocarSesiones(id);
  }
}
