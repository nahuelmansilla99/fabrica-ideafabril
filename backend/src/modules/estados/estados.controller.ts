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
import { ActualizarEstadoDto, CrearEstadoDto } from './dto/estado.dto';
import { EstadosService } from './estados.service';

@Controller('estados')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EstadosController {
  constructor(private readonly estadosService: EstadosService) {}

  @Get()
  @Permisos(PERMISOS.VER_TABLERO, PERMISOS.GESTIONAR_PEDIDOS, PERMISOS.ADMINISTRAR_SISTEMA)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.estadosService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  crear(@Body() dto: CrearEstadoDto) {
    return this.estadosService.crear(dto);
  }

  @Patch(':id')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarEstadoDto) {
    return this.estadosService.actualizar(id, dto);
  }

  @Delete(':id')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.estadosService.desactivar(id);
  }
}
