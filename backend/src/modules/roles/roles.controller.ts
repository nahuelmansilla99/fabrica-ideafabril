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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ActualizarRolDto, CrearRolDto } from './dto/rol.dto';
import { RolesService } from './roles.service';

@Controller('roles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get('permisos-disponibles')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  obtenerCatalogoPermisos() {
    return this.rolesService.obtenerCatalogoPermisos();
  }

  @Get()
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA, PERMISOS.VER_TABLERO)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.rolesService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  crear(@Body() dto: CrearRolDto) {
    return this.rolesService.crear(dto);
  }

  @Patch(':id')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarRolDto) {
    return this.rolesService.actualizar(id, dto);
  }

  @Delete(':id')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolesService.desactivar(id);
  }
}
