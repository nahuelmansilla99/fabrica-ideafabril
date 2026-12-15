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
import { ActualizarProductoDto, CrearProductoDto } from './dto/producto.dto';
import { ProductosService } from './productos.service';

@Controller('productos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Get()
  @Permisos(PERMISOS.VER_TABLERO, PERMISOS.GESTIONAR_CATALOGOS, PERMISOS.VER_REPORTES)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.productosService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Permisos(PERMISOS.GESTIONAR_CATALOGOS)
  crear(@Body() dto: CrearProductoDto) {
    return this.productosService.crear(dto);
  }

  @Patch(':id')
  @Permisos(PERMISOS.GESTIONAR_CATALOGOS)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarProductoDto) {
    return this.productosService.actualizar(id, dto);
  }

  @Delete(':id')
  @Permisos(PERMISOS.GESTIONAR_CATALOGOS)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.productosService.desactivar(id);
  }
}
