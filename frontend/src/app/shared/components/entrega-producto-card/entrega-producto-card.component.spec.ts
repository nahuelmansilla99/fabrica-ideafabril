import { TestBed } from '@angular/core/testing';
import { PedidoItemResumen } from '../../../core/models/api.models';
import { EntregaProductoCardComponent } from './entrega-producto-card.component';

const itemBase: PedidoItemResumen = {
  id: 'item-1',
  productoId: 'prod-1',
  productoNombre: 'Tapa capilla monofásica',
  unidadesPorBulto: 35,
  cantidadPedida: 1000,
  metaCantidad: null,
  fabricado: 0,
  fabricadoHoy: 0,
  despachado: 0,
  listoEnPlanta: 0,
  pendienteFabricar: 1000,
  porcentajeFabricado: 0,
  porcentajeDespachado: 0,
  ultimoAvanceEn: null,
  objetivoHoy: null,
};

describe('EntregaProductoCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EntregaProductoCardComponent],
    }).compileComponents();
  });

  it('muestra métricas clave, bultos pendientes y no permite compresión por debajo de su contenido', () => {
    const fixture = TestBed.createComponent(EntregaProductoCardComponent);
    fixture.componentRef.setInput('item', itemBase);
    fixture.componentRef.setInput('cantidadItems', 3);
    fixture.componentRef.setInput('permitirCargaAvance', true);
    fixture.componentRef.setInput('tieneAlgunBulto', true);
    fixture.componentRef.setInput('claseGrillaKpis', 'grid grid-cols-1 sm:grid-cols-3 gap-3');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.className).toContain('shrink-0');
    expect(host.className).toContain('tarjeta-expandible');
    expect(host.textContent).toContain('Tapa capilla monofásica');
    expect(host.textContent).toContain('35 u. por bulto');
    expect(host.textContent).toContain('28');
    expect(host.textContent).toContain('+ 20 u. sueltas');
    expect(host.textContent).toContain('+ Cargar avance');
  });

  it('emite cargarAvance al presionar el botón y lo oculta cuando el ítem está completo', () => {
    const fixture = TestBed.createComponent(EntregaProductoCardComponent);
    fixture.componentRef.setInput('item', itemBase);
    fixture.componentRef.setInput('permitirCargaAvance', true);
    fixture.componentRef.setInput('claseGrillaKpis', 'grid grid-cols-2 gap-3');
    const emitSpy = jest.spyOn(fixture.componentInstance.cargarAvance, 'emit');
    fixture.detectChanges();

    const btn = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(btn).not.toBeNull();
    btn?.click();
    expect(emitSpy).toHaveBeenCalledWith(itemBase);

    fixture.componentRef.setInput('item', {
      ...itemBase,
      fabricado: 1000,
      pendienteFabricar: 0,
      porcentajeFabricado: 100,
    });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('✓ Completo');
  });

  it('muestra Hecho hoy y Objetivo hoy cuando están habilitados', () => {
    const fixture = TestBed.createComponent(EntregaProductoCardComponent);
    fixture.componentRef.setInput('item', {
      ...itemBase,
      fabricado: 210,
      fabricadoHoy: 70,
      pendienteFabricar: 790,
      porcentajeFabricado: 21,
      objetivoHoy: {
        tipo: 'HOY',
        fecha: '2026-12-22',
        cantidadObjetivo: 140,
        fabricadoHoy: 70,
        faltanteHoy: 70,
        cumplido: false,
        diasHabilesRestantes: null,
      },
    });
    fixture.componentRef.setInput('cantidadItems', 2);
    fixture.componentRef.setInput('tieneAlgunBulto', true);
    fixture.componentRef.setInput('tieneAlgunAvanceHoy', true);
    fixture.componentRef.setInput('tieneAlgunObjetivoHoy', true);
    fixture.componentRef.setInput('claseGrillaKpis', 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3');
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Hecho hoy');
    expect(texto).toContain('+70');
    expect(texto).toContain('2 bultos');
    expect(texto).toContain('Objetivo hoy');
    expect(texto).toContain('50%');
    expect(texto).toContain('Faltan 2 bultos');
  });
});
