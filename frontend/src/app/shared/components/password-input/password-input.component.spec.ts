import { TestBed } from '@angular/core/testing';
import { PasswordInputComponent } from './password-input.component';

describe('PasswordInputComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PasswordInputComponent],
    }).compileComponents();
  });

  it('alterna la visibilidad entre password y text al hacer clic en el botón del ojito', () => {
    const fixture = TestBed.createComponent(PasswordInputComponent);
    fixture.componentRef.setInput('inputId', 'clave-test');
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#clave-test') as HTMLInputElement;
    const boton = fixture.nativeElement.querySelector('button[type="button"]') as HTMLButtonElement;

    expect(input.type).toBe('password');
    expect(boton.getAttribute('aria-pressed')).toBe('false');
    expect(boton.getAttribute('aria-label')).toBe('Mostrar contraseña');

    boton.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(boton.getAttribute('aria-pressed')).toBe('true');
    expect(boton.getAttribute('aria-label')).toBe('Ocultar contraseña');

    boton.click();
    fixture.detectChanges();
    expect(input.type).toBe('password');
    expect(boton.getAttribute('aria-pressed')).toBe('false');
  });

  it('propaga valores y eventos de ControlValueAccessor', () => {
    const fixture = TestBed.createComponent(PasswordInputComponent);
    const comp = fixture.componentInstance;
    const onChange = jest.fn();
    const onTouched = jest.fn();
    comp.registerOnChange(onChange);
    comp.registerOnTouched(onTouched);
    comp.writeValue('ClaveInicial2026!');
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('ClaveInicial2026!');

    input.value = 'NuevaClave2026!';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));

    expect(onChange).toHaveBeenCalledWith('NuevaClave2026!');
    expect(onTouched).toHaveBeenCalledTimes(1);
  });

  it('vuelve a ocultar el valor cuando el formulario limpia el campo programáticamente', () => {
    const fixture = TestBed.createComponent(PasswordInputComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('button[type="button"]') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();
    expect(comp.visible()).toBe(true);

    comp.writeValue('');
    fixture.detectChanges();
    expect(comp.visible()).toBe(false);
  });
});
