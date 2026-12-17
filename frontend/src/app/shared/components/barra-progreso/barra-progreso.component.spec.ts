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

  it('separa en otro color el segmento correspondiente al porcentaje avanzado hoy', () => {
    const fixture = TestBed.createComponent(BarraProgresoComponent);
    fixture.componentRef.setInput('porcentajeFabricado', 60);
    fixture.componentRef.setInput('porcentajeHoy', 15);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.porcentajePrevio()).toBe(45);
    expect(comp.porcentajeHoyClamped()).toBe(15);

    const barraHoy = fixture.nativeElement.querySelector('.bg-progreso-hoy') as HTMLElement | null;
    expect(barraHoy).not.toBeNull();
    expect(barraHoy?.style.left).toBe('45%');
    expect(barraHoy?.style.width).toBe('15%');
  });
});
