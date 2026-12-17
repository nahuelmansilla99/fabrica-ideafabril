import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { TvComponent } from './tv.component';

describe('TvComponent', () => {
  const configurar = async (queryParams: Record<string, string> = {}, apiMock?: Partial<ApiService>) => {
    const locationMock = { replaceState: jest.fn() };
    const sseMock = { conectar: jest.fn().mockReturnValue(EMPTY) };

    await TestBed.configureTestingModule({
      imports: [TvComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } },
        },
        { provide: Location, useValue: locationMock },
        {
          provide: ApiService,
          useValue: {
            iniciarSesionTv: jest.fn().mockResolvedValue({ ok: true }),
            obtenerTableroTv: jest.fn().mockRejectedValue(new Error('401')),
            ...apiMock,
          },
        },
        { provide: SseService, useValue: sseMock },
        { provide: RelojService, useValue: { horaCorta: signal('11:00'), fecha: signal('domingo') } },
      ],
    }).compileComponents();

    return { locationMock, sseMock };
  };

  it('muestra error si falta el parámetro token en la URL y no hay cookie previa', async () => {
    await configurar();
    const fixture = TestBed.createComponent(TvComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Acceso TV no válido');
  });

  it('intercambia token inicial por sesión HttpOnly, limpia la URL y conecta SSE sin token en query', async () => {
    const iniciarSesionTv = jest.fn().mockResolvedValue({ ok: true });
    const obtenerTableroTv = jest.fn().mockResolvedValue({
      actualizadoEn: '2026-12-15T12:00:00.000Z',
      origenSeleccion: null,
      pedidoActual: null,
      siguientes: [],
      colaManual: [],
      pedidos: [],
      resumen: { abiertos: 0, atencion: 0, listos: 0, enCola: 0 },
    });

    const { locationMock, sseMock } = await configurar(
      { token: 'secreto-tv-demo' },
      { iniciarSesionTv, obtenerTableroTv },
    );

    const fixture = TestBed.createComponent(TvComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect(iniciarSesionTv).toHaveBeenCalledWith('secreto-tv-demo');
    expect(locationMock.replaceState).toHaveBeenCalledWith('/tv');
    expect(obtenerTableroTv).toHaveBeenCalled();
    expect(sseMock.conectar).toHaveBeenCalledWith('/api/tv/stream');

    fixture.destroy();
  });
});
