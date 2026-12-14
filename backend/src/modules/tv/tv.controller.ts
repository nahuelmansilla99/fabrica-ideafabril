import { Controller, Get, MessageEvent, Sse, UseGuards } from '@nestjs/common';
import { Observable } from 'rxjs';
import { TvTokenGuard } from '../../common/guards/tv-token.guard';
import { EventosService } from '../eventos/eventos.service';
import { PedidosService } from '../pedidos/pedidos.service';

@Controller('tv')
@UseGuards(TvTokenGuard)
export class TvController {
  constructor(
    private readonly pedidosService: PedidosService,
    private readonly eventosService: EventosService,
  ) {}

  @Get('tablero')
  async tablero() {
    const pedidos = await this.pedidosService.listar({ soloActivosOperativos: true });
    return {
      actualizadoEn: new Date().toISOString(),
      resumen: {
        abiertos: pedidos.length,
        atencion: pedidos.filter((p) => p.resumen.requiereAtencion).length,
        listos: pedidos.filter((p) => p.resumen.totalPendienteFabricar === 0).length,
      },
      pedidos,
    };
  }

  @Sse('stream')
  stream(): Observable<MessageEvent> {
    return this.eventosService.stream$();
  }
}
