import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PERMISOS } from '../../common/constants/permisos.constants';
import { Permisos } from '../../common/decorators/permisos.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { FiltrosReporteDto } from './dto/filtros-reporte.dto';
import { ReportesService } from './reportes.service';

@Controller('reportes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportesController {
  constructor(private readonly reportesService: ReportesService) {}

  @Get('resumen')
  @Permisos(PERMISOS.VER_REPORTES)
  obtenerResumen(@Query() filtros: FiltrosReporteDto) {
    return this.reportesService.obtenerResumen(filtros);
  }
}
