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
import { PERMISOS } from '../../common/constants/permisos.constants';
import { Permisos } from '../../common/decorators/permisos.decorator';
import { UsuarioActual } from '../../common/decorators/usuario-actual.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { ActualizarRolDto, CrearRolDto } from './dto/rol.dto';
import { RolesService } from './roles.service';

@Controller('roles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get('permisos-disponibles')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  obtenerCatalogoPermisos(@UsuarioActual() solicitante: UsuarioSesion) {
    return this.rolesService.obtenerCatalogoPermisos(solicitante);
  }

  @Get()
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA, PERMISOS.GESTIONAR_USUARIOS, PERMISOS.VER_TABLERO)
  listar(
    @UsuarioActual() solicitante: UsuarioSesion,
    @Query('incluirInactivos') incluirInactivos?: string,
  ) {
    return this.rolesService.listar(incluirInactivos === 'true', solicitante);
  }

  @Post()
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  crear(
    @Body() dto: CrearRolDto,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.rolesService.crear(dto, solicitante);
  }

  @Patch(':id')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarRolDto,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.rolesService.actualizar(id, dto, solicitante);
  }

  @Delete(':id')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  desactivar(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() solicitante: UsuarioSesion,
  ) {
    return this.rolesService.desactivar(id, solicitante);
  }
}
