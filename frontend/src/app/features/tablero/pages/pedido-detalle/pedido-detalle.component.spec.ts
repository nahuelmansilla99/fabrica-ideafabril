import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { PedidoDetalleComponent } from './pedido-detalle.component';

describe('PedidoDetalleComponent', () => {
  const obtenerPedidoSpy = jest.fn();

  beforeEach(async () => {
    obtenerPedidoSpy.mockReset();
    obtenerPedidoSpy.mockResolvedValue(null);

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
        { provide: ApiService, useValue: { obtenerPedido: obtenerPedidoSpy } },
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

  it('consulta el detalle del pedido por UUID al iniciar', async () => {
    const fixture = TestBed.createComponent(PedidoDetalleComponent);
    await fixture.componentInstance.ngOnInit();
    expect(obtenerPedidoSpy).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111');
  });
});
