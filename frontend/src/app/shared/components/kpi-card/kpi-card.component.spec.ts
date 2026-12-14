import { TestBed } from '@angular/core/testing';
import { KpiCardComponent } from './kpi-card.component';

describe('KpiCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KpiCardComponent],
    }).compileComponents();
  });

  it('emite seleccionar al hacer clic cuando es interactivo', () => {
    const fixture = TestBed.createComponent(KpiCardComponent);
    fixture.componentRef.setInput('etiqueta', 'Pedidos abiertos');
    fixture.componentRef.setInput('valor', 12);
    fixture.componentRef.setInput('interactivo', true);
    fixture.detectChanges();

    const spy = jest.fn();
    fixture.componentInstance.seleccionar.subscribe(spy);

    const btn = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    btn.click();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(btn.textContent).toContain('12');
  });
});
