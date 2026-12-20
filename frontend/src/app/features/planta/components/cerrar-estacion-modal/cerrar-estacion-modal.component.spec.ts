import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/services/auth.service';
import { CerrarEstacionModalComponent } from './cerrar-estacion-modal.component';

describe('CerrarEstacionModalComponent', () => {
  let cerrarEstacionPlantaMock: jest.Mock;

  beforeEach(async () => {
    cerrarEstacionPlantaMock = jest.fn().mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [CerrarEstacionModalComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            cerrarEstacionPlanta: cerrarEstacionPlantaMock,
          },
        },
      ],
    }).compileComponents();
  });

  it('valida cierre con la contraseña de la estación por defecto y emite cerrada', async () => {
    const fixture = TestBed.createComponent(CerrarEstacionModalComponent);
    fixture.componentRef.setInput('abierto', true);
    fixture.componentRef.setInput('nombreEstacion', 'Terminal Planta');
    const cerradaSpy = jest.spyOn(fixture.componentInstance.cerrada, 'emit');
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.modoAdmin()).toBe(false);
    expect(comp.form.invalid).toBe(true);

    comp.form.controls.password.setValue('ClaveEstacion2026!');
    expect(comp.form.valid).toBe(true);

    await comp.enviar();

    expect(cerrarEstacionPlantaMock).toHaveBeenCalledWith({
      password: 'ClaveEstacion2026!',
    });
    expect(cerradaSpy).toHaveBeenCalledTimes(1);
  });

  it('permite cambiar a modo administrador, exige usuario y envía ambas credenciales', async () => {
    const fixture = TestBed.createComponent(CerrarEstacionModalComponent);
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.cambiarModo(true);
    fixture.detectChanges();

    expect(comp.modoAdmin()).toBe(true);
    comp.form.controls.password.setValue('ClaveAdmin2026!');
    expect(comp.form.invalid).toBe(true); // falta usuario

    comp.form.controls.usuario.setValue('  admin  ');
    expect(comp.form.valid).toBe(true);

    await comp.enviar();

    expect(cerrarEstacionPlantaMock).toHaveBeenCalledWith({
      usuario: 'admin',
      password: 'ClaveAdmin2026!',
    });
  });

  it('muestra error y limpia la contraseña cuando falla la validación', async () => {
    cerrarEstacionPlantaMock.mockRejectedValueOnce({
      error: { message: 'Contraseña de estación incorrecta.' },
    });

    const fixture = TestBed.createComponent(CerrarEstacionModalComponent);
    fixture.componentRef.setInput('abierto', true);
    const cerradaSpy = jest.spyOn(fixture.componentInstance.cerrada, 'emit');
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.form.controls.password.setValue('mala');
    await comp.enviar();
    fixture.detectChanges();

    expect(comp.error()).toBe('Contraseña de estación incorrecta.');
    expect(comp.form.controls.password.value).toBe('');
    expect(cerradaSpy).not.toHaveBeenCalled();
  });
});
