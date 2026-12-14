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
import { ActualizarClienteDto, CrearClienteDto } from './dto/cliente.dto';
import { ClientesService } from './clientes.service';

@Controller('clientes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Get()
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.clientesService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  crear(@Body() dto: CrearClienteDto) {
    return this.clientesService.crear(dto);
  }

  @Patch(':id')
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarClienteDto) {
    return this.clientesService.actualizar(id, dto);
  }

  @Delete(':id')
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientesService.desactivar(id);
  }
}
