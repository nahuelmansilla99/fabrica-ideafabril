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
import { EstacionPlantaGuard } from '../../common/guards/estacion-planta.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { AvancesService } from './avances.service';
import { CrearAvanceOficinaDto, CrearAvancePlantaDto } from './dto/avance.dto';

@Controller('avances')
export class AvancesController {
  constructor(private readonly avancesService: AvancesService) {}

  @Post('planta')
  @UseGuards(EstacionPlantaGuard)
  registrarDesdePlanta(@Body() dto: CrearAvancePlantaDto) {
    return this.avancesService.registrarDesdePlanta(dto);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  registrarDesdeOficina(
    @Body() dto: CrearAvanceOficinaDto,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.avancesService.registrarDesdeOficina(dto, usuario.id);
  }

  @Patch(':id/anular')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  anular(@Param('id', ParseUUIDPipe) id: string) {
    return this.avancesService.anular(id);
  }

  @Patch(':id/reactivar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(ROLES_BASE.SYSADMIN)
  reactivar(@Param('id', ParseUUIDPipe) id: string) {
    return this.avancesService.reactivar(id);
  }
}
