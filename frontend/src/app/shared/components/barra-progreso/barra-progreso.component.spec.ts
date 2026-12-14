import { TestBed } from '@angular/core/testing';
import { BarraProgresoComponent } from './barra-progreso.component';

describe('BarraProgresoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BarraProgresoComponent],
    }).compileComponents();
  });

  it('renderiza barra simple y barra doble de despacho', () => {
    const fixture = TestBed.createComponent(BarraProgresoComponent);
    fixture.componentRef.setInput('porcentajeFabricado', 70);
    fixture.componentRef.setInput('porcentajeDespachado', 30);
    fixture.detectChanges();

    const barras = fixture.nativeElement.querySelectorAll('.absolute');
    expect(barras.length).toBe(2);
  });
});
