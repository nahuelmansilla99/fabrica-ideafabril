import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { PedidoDetalleComponent } from './pedido-detalle.component';

describe('PedidoDetalleComponent', () => {
  const obtenerPedidoSpy = jest.fn();
  const obtenerColaSpy = jest.fn();

  beforeEach(async () => {
    obtenerPedidoSpy.mockReset();
    obtenerPedidoSpy.mockResolvedValue(null);
    obtenerColaSpy.mockReset();
    obtenerColaSpy.mockResolvedValue({
      actualizadoEn: '2026-12-15T12:00:00Z',
      origenSeleccion: null,
      pedidoActual: null,
      siguientes: [],
      colaManual: [],
      resumen: { abiertos: 0, atencion: 0, listos: 0, enCola: 0 },
    });

    await TestBed.configureTestingModule({
      imports: [PedidoDetalleComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '11111111-1111-4111-8111-111111111111' }),
            },
          },
        },
        {
          provide: ApiService,
          useValue: {
            obtenerPedido: obtenerPedidoSpy,
            obtenerColaPlanta: obtenerColaSpy,
            listarClientes: jest.fn().mockResolvedValue([]),
            listarProductos: jest.fn().mockResolvedValue([]),
            listarEstados: jest.fn().mockResolvedValue([]),
          },
        },
        { provide: SseService, useValue: { conectar: jest.fn().mockReturnValue(EMPTY) } },
        {
          provide: AuthService,
          useValue: {
            usuario: signal(null),
            esSysadmin: signal(true),
            tienePermiso: () => true,
            logout: jest.fn(),
          },
        },
        {
          provide: RelojService,
          useValue: { horaCorta: signal('12:00'), fecha: signal('domingo') },
        },
      ],
    }).compileComponents();
  });

  it('consulta el detalle del pedido por UUID al iniciar y muestra el botón volver', async () => {
    const fixture = TestBed.createComponent(PedidoDetalleComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect(obtenerPedidoSpy).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Volver al tablero');
  });
});
