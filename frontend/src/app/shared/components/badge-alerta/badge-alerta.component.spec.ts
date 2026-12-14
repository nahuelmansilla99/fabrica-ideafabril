import { TestBed } from '@angular/core/testing';
import { BadgeAlertaComponent } from './badge-alerta.component';

describe('BadgeAlertaComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BadgeAlertaComponent],
    }).compileComponents();
  });

  it('muestra la etiqueta y aplica clase de peligro cuando está VENCIDO', () => {
    const fixture = TestBed.createComponent(BadgeAlertaComponent);
    fixture.componentRef.setInput('alerta', 'VENCIDO');
    fixture.componentRef.setInput('etiqueta', 'Vencido');
    fixture.detectChanges();

    const span = fixture.nativeElement.querySelector('span') as HTMLElement;
    expect(span.textContent?.trim()).toBe('Vencido');
    expect(span.className).toContain('text-estado-peligro');
  });
});
