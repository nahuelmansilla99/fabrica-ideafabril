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
    const vista = await this.pedidosService.obtenerVistaPlanta();
    return {
      ...vista,
      pedidos: vista.pedidoActual ? [vista.pedidoActual] : [],
    };
  }

  @Sse('stream')
  stream(): Observable<MessageEvent> {
    return this.eventosService.stream$();
  }
}
