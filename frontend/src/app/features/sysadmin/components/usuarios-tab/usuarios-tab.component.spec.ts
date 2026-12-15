import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { UsuariosTabComponent } from './usuarios-tab.component';

describe('UsuariosTabComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UsuariosTabComponent],
      providers: [
        {
          provide: ApiService,
          useValue: {
            crearUsuario: jest.fn(),
            actualizarUsuario: jest.fn(),
            desactivarUsuario: jest.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  it('oculta el campo PIN cuando se selecciona un rol sin permiso de planta (ESTACION_PLANTA)', () => {
    const fixture = TestBed.createComponent(UsuariosTabComponent);
    fixture.componentRef.setInput('usuarios', []);
    fixture.componentRef.setInput('roles', [
      {
        id: '11111111-1111-4111-8111-111111111111',
        nombre: 'ESTACION_PLANTA',
        descripcion: 'Terminal',
        permisos: ['ACCESO_ESTACION_PLANTA'],
        activo: true,
        creadoEn: '',
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        nombre: 'PRODUCCION',
        descripcion: 'Operario',
        permisos: ['CARGAR_AVANCES_PLANTA'],
        activo: true,
        creadoEn: '',
      },
    ]);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.alCambiarRol('11111111-1111-4111-8111-111111111111');
    fixture.detectChanges();
    expect(comp.requiereLogin()).toBe(true);
    expect(comp.requierePin()).toBe(false);
    expect(fixture.nativeElement.querySelector('#u-pin')).toBeNull();
    expect(fixture.nativeElement.querySelector('#u-usuario')).not.toBeNull();

    comp.alCambiarRol('22222222-2222-4222-8222-222222222222');
    fixture.detectChanges();
    expect(comp.requiereLogin()).toBe(false);
    expect(comp.requierePin()).toBe(true);
    expect(fixture.nativeElement.querySelector('#u-pin')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#u-usuario')).toBeNull();
  });
});
