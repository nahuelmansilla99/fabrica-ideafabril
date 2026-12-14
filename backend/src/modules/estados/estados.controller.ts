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
import { ActualizarEstadoDto, CrearEstadoDto } from './dto/estado.dto';
import { EstadosService } from './estados.service';

@Controller('estados')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EstadosController {
  constructor(private readonly estadosService: EstadosService) {}

  @Get()
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.estadosService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Roles(ROLES_BASE.SYSADMIN)
  crear(@Body() dto: CrearEstadoDto) {
    return this.estadosService.crear(dto);
  }

  @Patch(':id')
  @Roles(ROLES_BASE.SYSADMIN)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarEstadoDto) {
    return this.estadosService.actualizar(id, dto);
  }

  @Delete(':id')
  @Roles(ROLES_BASE.SYSADMIN)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.estadosService.desactivar(id);
  }
}
