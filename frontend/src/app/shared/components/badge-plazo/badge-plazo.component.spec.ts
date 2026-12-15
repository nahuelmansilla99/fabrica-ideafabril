import { TestBed } from '@angular/core/testing';
import { BadgePlazoComponent } from './badge-plazo.component';

describe('BadgePlazoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BadgePlazoComponent],
    }).compileComponents();
  });

  it('muestra alerta roja para entrega hoy y días faltantes para plazos futuros', () => {
    const fixture = TestBed.createComponent(BadgePlazoComponent);
    fixture.componentRef.setInput('diasRestantes', 0);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('¡Entrega HOY!');

    fixture.componentRef.setInput('diasRestantes', 5);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Faltan 5 días');
  });
});
