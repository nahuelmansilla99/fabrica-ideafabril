import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  const loginSpy = jest.fn();

  beforeEach(async () => {
    loginSpy.mockReset();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            estacionAutorizada: signal(false),
            esEstacionPlanta: signal(false),
            login: loginSpy,
          },
        },
        {
          provide: RelojService,
          useValue: {
            horaCorta: signal('10:15'),
            fecha: signal('domingo, 13 de diciembre de 2026'),
          },
        },
      ],
    }).compileComponents();
  });

  it('valida el formulario reactivo antes de invocar login', async () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.form.invalid).toBe(true);
    await comp.enviar();
    expect(loginSpy).not.toHaveBeenCalled();

    comp.form.setValue({ usuario: 'sysadmin', password: 'Password123!' });
    expect(comp.form.valid).toBe(true);
    loginSpy.mockResolvedValue({ id: '1', nombre: 'Sys', usuario: 'sysadmin', rolId: '2', rolNombre: 'SYSADMIN' });
    await comp.enviar();
    expect(loginSpy).toHaveBeenCalledWith('sysadmin', 'Password123!');
  });

  it('redirige a /planta cuando inicia sesión una cuenta ESTACION_PLANTA', async () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    comp.form.setValue({ usuario: 'planta', password: 'PlantaPassword2026!' });
    loginSpy.mockResolvedValue({
      id: '3',
      nombre: 'PC Producción',
      usuario: 'planta',
      rolId: '4',
      rolNombre: 'ESTACION_PLANTA',
    });

    await comp.enviar();
    expect(navSpy).toHaveBeenCalledWith('/planta');
  });

  it('permite mostrar y ocultar la contraseña con el botón del ojito', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#login-password') as HTMLInputElement;
    const toggle = fixture.nativeElement.querySelector(
      'button[aria-label="Mostrar contraseña"]',
    ) as HTMLButtonElement;

    expect(input.type).toBe('password');
    toggle.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
  });
});
