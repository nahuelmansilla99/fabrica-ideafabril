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
import { ActualizarClienteDto, CrearClienteDto } from './dto/cliente.dto';
import { ClientesService } from './clientes.service';

@Controller('clientes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Get()
  @Permisos(PERMISOS.VER_TABLERO, PERMISOS.GESTIONAR_CATALOGOS, PERMISOS.VER_REPORTES)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.clientesService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Permisos(PERMISOS.GESTIONAR_CATALOGOS)
  crear(@Body() dto: CrearClienteDto) {
    return this.clientesService.crear(dto);
  }

  @Patch(':id')
  @Permisos(PERMISOS.GESTIONAR_CATALOGOS)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarClienteDto) {
    return this.clientesService.actualizar(id, dto);
  }

  @Delete(':id')
  @Permisos(PERMISOS.GESTIONAR_CATALOGOS)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientesService.desactivar(id);
  }
}
