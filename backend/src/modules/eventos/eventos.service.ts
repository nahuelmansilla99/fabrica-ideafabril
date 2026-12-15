import { Injectable, MessageEvent } from '@nestjs/common';
import { interval, map, merge, Observable, Subject } from 'rxjs';

export type TipoEventoSistema =
  | 'pedido_creado'
  | 'pedido_actualizado'
  | 'pedido_eliminado'
  | 'cola_planta_actualizada'
  | 'avance_registrado'
  | 'avance_actualizado'
  | 'despacho_registrado'
  | 'despacho_actualizado'
  | 'catalogo_actualizado';

export interface EventoSistema {
  tipo: TipoEventoSistema;
  entidadId?: string;
  timestamp: string;
}

@Injectable()
export class EventosService {
  private readonly subject = new Subject<EventoSistema>();

  emitir(tipo: TipoEventoSistema, entidadId?: string): void {
    this.subject.next({
      tipo,
      entidadId,
      timestamp: new Date().toISOString(),
    });
  }

  stream$(): Observable<MessageEvent> {
    const eventos$ = this.subject.asObservable().pipe(
      map((evento): MessageEvent => ({
        type: 'actualizacion',
        data: evento,
      })),
    );

    const heartbeat$ = interval(25_000).pipe(
      map((): MessageEvent => ({
        type: 'ping',
        data: { timestamp: new Date().toISOString() },
      })),
    );

    return merge(eventos$, heartbeat$);
  }
}
