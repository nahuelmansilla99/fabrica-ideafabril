import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import { Roles } from '../../common/decorators/roles.decorator';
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
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  registrar(@Body() dto: CrearDespachoDto, @UsuarioActual() usuario: UsuarioSesion) {
    return this.despachosService.registrar(dto, usuario.id);
  }

  @Patch(':id/anular')
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  anular(@Param('id', ParseUUIDPipe) id: string) {
    return this.despachosService.anular(id);
  }

  @Patch(':id/reactivar')
  @Roles(ROLES_BASE.SYSADMIN)
  reactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.despachosService.reactivar(id);
  }
}
