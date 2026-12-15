import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { PedidoResumenDto } from '../../../../core/models/api.models';
import { AuthService } from '../../../../core/services/auth.service';
import { PedidoCardComponent } from './pedido-card.component';

const PEDIDO_MOCK: PedidoResumenDto = {
  id: '11111111-1111-4111-8111-111111111111',
  codigo: 'IF-0001',
  cliente: { id: '22222222-2222-4222-8222-222222222222', nombre: 'EDEMSA' },
  estado: { id: '33333333-3333-4333-8333-333333333333', nombre: 'ABIERTO' },
  creadoPor: { id: '44444444-4444-4444-8444-444444444444', nombre: 'Admin' },
  fechaInicio: '2026-12-10',
  fechaEntrega: '2026-12-18',
  metaTipo: null,
  metaFecha: null,
  ordenPlanta: null,
  observaciones: null,
  activo: true,
  creadoEn: '2026-12-10T10:00:00Z',
  actualizadoEn: '2026-12-10T10:00:00Z',
  items: [
    {
      id: '55555555-5555-4555-8555-555555555555',
      productoId: '66666666-6666-4666-8666-666666666666',
      productoNombre: 'Tapa rectangular',
      unidadesPorBulto: 50,
      cantidadPedida: 1000,
      metaCantidad: null,
      fabricado: 500,
      fabricadoHoy: 100,
      despachado: 0,
      listoEnPlanta: 500,
      pendienteFabricar: 500,
      porcentajeFabricado: 50,
      porcentajeDespachado: 0,
      ultimoAvanceEn: null,
      objetivoHoy: null,
    },
  ],
  resumen: {
    totalPedido: 1000,
    totalFabricado: 500,
    totalFabricadoHoy: 100,
    totalDespachado: 0,
    totalListoEnPlanta: 500,
    totalPendienteFabricar: 500,
    porcentajeFabricado: 50,
    porcentajeDespachado: 0,
    diasRestantes: 5,
    ultimoAvanceEn: null,
    objetivoHoy: null,
    alerta: 'EN_PRODUCCION',
    etiquetaAlerta: 'En producción',
    motivoAlerta: null,
    requiereAtencion: false,
  },
};

describe('PedidoCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PedidoCardComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { tienePermiso: () => true } },
      ],
    }).compileComponents();
  });

  it('muestra la tarjeta minimalista, navega al detalle al hacer clic y permite Mostrar en planta sin navegar', () => {
    const router = TestBed.inject(Router);
    const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(PedidoCardComponent);
    fixture.componentRef.setInput('pedido', PEDIDO_MOCK);
    fixture.detectChanges();

    const spyMostrarEnPlanta = jest.fn();
    fixture.componentInstance.mostrarEnPlanta.subscribe(spyMostrarEnPlanta);

    const el = fixture.nativeElement as HTMLElement;
    const texto = el.textContent ?? '';
    expect(texto).toContain('EDEMSA');
    expect(texto).toContain('IF-0001');
    expect(texto).toContain('En producción');
    expect(texto).toContain('Tapa rectangular');
    expect(texto).toContain('500');
    expect(texto).toContain('1.000');

    const btnPlanta = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mostrar en planta'),
    );
    btnPlanta?.click();
    expect(spyMostrarEnPlanta).toHaveBeenCalledWith(PEDIDO_MOCK);
    expect(navSpy).not.toHaveBeenCalled();

    el.querySelector('article')?.click();
    expect(navSpy).toHaveBeenCalledWith(['/pedidos', PEDIDO_MOCK.id]);
  });

  it('oculta el botón Mostrar en planta cuando ya está fijado en planta manualmente', () => {
    const fixture = TestBed.createComponent(PedidoCardComponent);
    fixture.componentRef.setInput('pedido', PEDIDO_MOCK);
    fixture.componentRef.setInput('enPlantaAhora', true);
    fixture.componentRef.setInput('origenPlanta', 'COLA_MANUAL');
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('En Planta (#1)');
    expect(texto).not.toContain('Mostrar en planta');
  });
});
