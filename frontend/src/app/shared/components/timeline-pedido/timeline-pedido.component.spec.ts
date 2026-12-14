import { TestBed } from '@angular/core/testing';
import { TimelinePedidoComponent } from './timeline-pedido.component';

describe('TimelinePedidoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TimelinePedidoComponent],
    }).compileComponents();
  });

  it('muestra correctamente el texto de plazo vencido y la leyenda de fin de semana', () => {
    const fixture = TestBed.createComponent(TimelinePedidoComponent);
    fixture.componentRef.setInput('fechaInicio', '2026-12-04');
    fixture.componentRef.setInput('fechaEntrega', '2026-12-10');
    fixture.componentRef.setInput('diasRestantes', -2);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Venció hace 2 días');
    expect(texto).toContain('Sáb y dom');
  });
});
