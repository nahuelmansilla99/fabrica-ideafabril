import { TestBed } from '@angular/core/testing';
import { AlertaBannerComponent } from './alerta-banner.component';

describe('AlertaBannerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlertaBannerComponent],
    }).compileComponents();
  });

  it('se oculta si mensaje es null y muestra el texto si está definido', () => {
    const fixture = TestBed.createComponent(AlertaBannerComponent);
    fixture.componentRef.setInput('mensaje', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();

    fixture.componentRef.setInput('tipo', 'error');
    fixture.componentRef.setInput('mensaje', 'PIN incorrecto');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('PIN incorrecto');
  });
});
