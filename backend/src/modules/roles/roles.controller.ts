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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ActualizarRolDto, CrearRolDto } from './dto/rol.dto';
import { RolesService } from './roles.service';

@Controller('roles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.rolesService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Roles(ROLES_BASE.SYSADMIN)
  crear(@Body() dto: CrearRolDto) {
    return this.rolesService.crear(dto);
  }

  @Patch(':id')
  @Roles(ROLES_BASE.SYSADMIN)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarRolDto) {
    return this.rolesService.actualizar(id, dto);
  }

  @Delete(':id')
  @Roles(ROLES_BASE.SYSADMIN)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolesService.desactivar(id);
  }
}
