import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { PERMISOS } from '../../common/constants/permisos.constants';
import { Permisos } from '../../common/decorators/permisos.decorator';
import { UsuarioActual } from '../../common/decorators/usuario-actual.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { DespachosService } from './despachos.service';
import { CrearDespachoDto } from './dto/despacho.dto';

@Controller('despachos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DespachosController {
  constructor(private readonly despachosService: DespachosService) {}

  @Post()
  @Permisos(PERMISOS.REGISTRAR_DESPACHOS)
  registrar(@Body() dto: CrearDespachoDto, @UsuarioActual() usuario: UsuarioSesion) {
    return this.despachosService.registrar(dto, usuario.id);
  }

  @Patch(':id/anular')
  @Permisos(PERMISOS.REGISTRAR_DESPACHOS)
  anular(@Param('id', ParseUUIDPipe) id: string) {
    return this.despachosService.anular(id);
  }

  @Patch(':id/reactivar')
  @Permisos(PERMISOS.ADMINISTRAR_SISTEMA)
  reactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.despachosService.reactivar(id);
  }
}
