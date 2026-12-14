import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { PedidoFormModalComponent } from './pedido-form-modal.component';

describe('PedidoFormModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PedidoFormModalComponent],
      providers: [
        {
          provide: ApiService,
          useValue: { crearPedido: jest.fn(), actualizarPedido: jest.fn() },
        },
      ],
    }).compileComponents();
  });

  it('permite agregar y quitar líneas de productos en el FormArray', () => {
    const fixture = TestBed.createComponent(PedidoFormModalComponent);
    const comp = fixture.componentInstance;

    comp.agregarLinea({ productoId: '11111111-1111-4111-8111-111111111111', cantidadPedida: 500 });
    comp.agregarLinea({ productoId: '22222222-2222-4222-8222-222222222222', cantidadPedida: 300 });
    expect(comp.itemsArray.length).toBe(2);

    comp.quitarLinea(1);
    expect(comp.itemsArray.length).toBe(1);
    // No elimina la última línea restante
    comp.quitarLinea(0);
    expect(comp.itemsArray.length).toBe(1);
  });
});
