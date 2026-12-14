import { Controller, MessageEvent, Sse, UseGuards } from '@nestjs/common';
import { Observable } from 'rxjs';
import { EstacionPlantaGuard } from '../../common/guards/estacion-planta.guard';
import { EventosService } from './eventos.service';

@Controller('eventos')
export class EventosController {
  constructor(private readonly eventosService: EventosService) {}

  @Sse('stream')
  @UseGuards(EstacionPlantaGuard)
  stream(): Observable<MessageEvent> {
    return this.eventosService.stream$();
  }
}
