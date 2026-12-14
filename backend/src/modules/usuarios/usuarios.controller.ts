import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import { Roles } from '../../common/decorators/roles.decorator';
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
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.usuariosService.listar(incluirInactivos === 'true');
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN)
  crear(@Body() dto: CrearUsuarioDto) {
    return this.usuariosService.crear(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN)
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarUsuarioDto,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.usuariosService.actualizar(id, dto, solicitante.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN)
  desactivar(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.usuariosService.desactivar(id, solicitante.id);
  }
}
