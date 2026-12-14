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
import { ActualizarProductoDto, CrearProductoDto } from './dto/producto.dto';
import { ProductosService } from './productos.service';

@Controller('productos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Get()
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  listar(@Query('incluirInactivos') incluirInactivos?: string) {
    return this.productosService.listar(incluirInactivos === 'true');
  }

  @Post()
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  crear(@Body() dto: CrearProductoDto) {
    return this.productosService.crear(dto);
  }

  @Patch(':id')
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarProductoDto) {
    return this.productosService.actualizar(id, dto);
  }

  @Delete(':id')
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  desactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.productosService.desactivar(id);
  }
}
