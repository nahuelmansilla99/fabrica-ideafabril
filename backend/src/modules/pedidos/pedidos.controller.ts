import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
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
import { ActualizarColaPlantaDto, ActualizarPedidoDto, CrearPedidoDto } from './dto/pedido.dto';
import { PedidosService } from './pedidos.service';

@Controller('pedidos')
export class PedidosController {
  constructor(private readonly pedidosService: PedidosService) {}

  @Get('planta')
  @UseGuards(EstacionPlantaGuard)
  listarParaPlanta() {
    return this.pedidosService.listar({ soloActivosOperativos: true });
  }

  @Get('planta/actual')
  @UseGuards(EstacionPlantaGuard)
  obtenerVistaPlanta() {
    return this.pedidosService.obtenerVistaPlanta();
  }

  @Get('cola-planta')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.VER_TABLERO, PERMISOS.GESTIONAR_PEDIDOS)
  obtenerColaPlanta() {
    return this.pedidosService.obtenerVistaPlanta();
  }

  @Put('cola-planta')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_PEDIDOS)
  actualizarColaPlanta(@Body() dto: ActualizarColaPlantaDto) {
    return this.pedidosService.actualizarColaPlanta(dto.pedidoIds);
  }

  @Patch(':id/mostrar-en-planta')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_PEDIDOS)
  mostrarEnPlanta(@Param('id', ParseUUIDPipe) id: string) {
    return this.pedidosService.mostrarEnPlanta(id);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.VER_TABLERO, PERMISOS.GESTIONAR_PEDIDOS)
  listar(
    @Query('clienteId') clienteId?: string,
    @Query('productoId') productoId?: string,
    @Query('estadoId') estadoId?: string,
    @Query('incluirInactivos') incluirInactivos?: string,
  ) {
    return this.pedidosService.listar({
      clienteId: clienteId || undefined,
      productoId: productoId || undefined,
      estadoId: estadoId || undefined,
      incluirInactivos: incluirInactivos === 'true',
    });
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.VER_TABLERO, PERMISOS.GESTIONAR_PEDIDOS)
  obtenerDetalle(@Param('id', ParseUUIDPipe) id: string) {
    return this.pedidosService.obtenerDetalle(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_PEDIDOS)
  crear(@Body() dto: CrearPedidoDto, @UsuarioActual() usuario: UsuarioSesion) {
    return this.pedidosService.crear(dto, usuario.id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_PEDIDOS)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarPedidoDto) {
    return this.pedidosService.actualizar(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permisos(PERMISOS.GESTIONAR_PEDIDOS)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.pedidosService.desactivar(id);
  }
}
