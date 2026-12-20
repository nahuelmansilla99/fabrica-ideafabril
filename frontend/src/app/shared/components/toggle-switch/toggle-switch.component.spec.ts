import { TestBed } from '@angular/core/testing';
import { ToggleSwitchComponent } from './toggle-switch.component';

describe('ToggleSwitchComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToggleSwitchComponent],
    }).compileComponents();
  });

  it('emite el estado invertido al hacer clic y refleja aria-checked', () => {
    const fixture = TestBed.createComponent(ToggleSwitchComponent);
    fixture.componentRef.setInput('activo', true);
    fixture.componentRef.setInput('etiquetaAria', 'Activar usuario Admin');
    const cambiarSpy = jest.spyOn(fixture.componentInstance.cambiar, 'emit');
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('button[role="switch"]') as HTMLButtonElement;
    expect(boton.getAttribute('aria-checked')).toBe('true');
    expect(boton.getAttribute('aria-label')).toBe('Activar usuario Admin');

    boton.click();
    expect(cambiarSpy).toHaveBeenCalledWith(false);
  });

  it('no emite cuando está deshabilitado', () => {
    const fixture = TestBed.createComponent(ToggleSwitchComponent);
    fixture.componentRef.setInput('activo', false);
    fixture.componentRef.setInput('deshabilitado', true);
    const cambiarSpy = jest.spyOn(fixture.componentInstance.cambiar, 'emit');
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('button[role="switch"]') as HTMLButtonElement;
    boton.click();
    expect(cambiarSpy).not.toHaveBeenCalled();
  });
});
