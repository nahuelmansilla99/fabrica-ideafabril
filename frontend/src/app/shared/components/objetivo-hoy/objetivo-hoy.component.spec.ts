import { TestBed } from '@angular/core/testing';
import { ObjetivoHoyComponent } from './objetivo-hoy.component';

describe('ObjetivoHoyComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ObjetivoHoyComponent],
    }).compileComponents();
  });

  it('muestra faltante cuando está pendiente y pasa a cumplido cuando llega a la meta', () => {
    const fixture = TestBed.createComponent(ObjetivoHoyComponent);
    fixture.componentRef.setInput('objetivo', {
      tipo: 'HOY',
      fecha: '2026-12-14',
      cantidadObjetivo: 50,
      fabricadoHoy: 20,
      faltanteHoy: 30,
      cumplido: false,
      diasHabilesRestantes: null,
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Faltan 30');

    fixture.componentRef.setInput('objetivo', {
      tipo: 'HOY',
      fecha: '2026-12-14',
      cantidadObjetivo: 50,
      fabricadoHoy: 50,
      faltanteHoy: 0,
      cumplido: true,
      diasHabilesRestantes: null,
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Objetivo de hoy cumplido');
  });
});
