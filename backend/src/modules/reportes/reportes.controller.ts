import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { FiltrosReporteDto } from './dto/filtros-reporte.dto';
import { ReportesService } from './reportes.service';

@Controller('reportes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportesController {
  constructor(private readonly reportesService: ReportesService) {}

  @Get('resumen')
  @Roles(ROLES_BASE.SYSADMIN, ROLES_BASE.ADMIN)
  obtenerResumen(@Query() filtros: FiltrosReporteDto) {
    return this.reportesService.obtenerResumen(filtros);
  }
}
