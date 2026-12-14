import { Injectable, NgZone, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface EventoSse {
  tipo: string;
  entidadId?: string;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class SseService {
  private readonly ngZone = inject(NgZone);

  conectar(url: string): Observable<EventoSse> {
    return new Observable<EventoSse>((subscriber) => {
      let source: EventSource | null = null;
      let retryTimeout: ReturnType<typeof setTimeout> | null = null;
      let cerrado = false;

      const abrir = () => {
        if (cerrado) return;
        source = new EventSource(url, { withCredentials: true });
        source.addEventListener('actualizacion', (ev) => {
          this.ngZone.run(() => {
            try {
              const data = JSON.parse((ev as MessageEvent).data) as EventoSse;
              subscriber.next(data);
            } catch {
              subscriber.next({ tipo: 'actualizacion', timestamp: new Date().toISOString() });
            }
          });
        });
        source.onerror = () => {
          source?.close();
          if (!cerrado) {
            retryTimeout = setTimeout(abrir, 5000);
          }
        };
      };

      abrir();

      return () => {
        cerrado = true;
        if (retryTimeout) clearTimeout(retryTimeout);
        source?.close();
      };
    });
  }
}
