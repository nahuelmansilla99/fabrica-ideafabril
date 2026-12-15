import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { RolesTabComponent } from './roles-tab.component';

describe('RolesTabComponent', () => {
  const actualizarRolSpy = jest.fn();

  beforeEach(async () => {
    actualizarRolSpy.mockReset();
    actualizarRolSpy.mockResolvedValue({});

    await TestBed.configureTestingModule({
      imports: [RolesTabComponent],
      providers: [
        {
          provide: ApiService,
          useValue: {
            crearRol: jest.fn(),
            actualizarRol: actualizarRolSpy,
            desactivarRol: jest.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  it('permite editar un rol existente y modificar sus permisos', async () => {
    const fixture = TestBed.createComponent(RolesTabComponent);
    fixture.componentRef.setInput('roles', [
      {
        id: '11111111-1111-4111-8111-111111111111',
        nombre: 'EXPEDICION',
        descripcion: 'Envíos',
        permisos: ['VER_TABLERO'],
        activo: true,
        creadoEn: '',
      },
    ]);
    fixture.componentRef.setInput('permisosDisponibles', [
      {
        codigo: 'VER_TABLERO',
        etiqueta: 'Ver tablero',
        descripcion: 'Ver',
        categoria: 'Oficina',
      },
      {
        codigo: 'REGISTRAR_DESPACHOS',
        etiqueta: 'Registrar despachos',
        descripcion: 'Despachar',
        categoria: 'Oficina',
      },
    ]);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.editar(comp.roles()[0]);
    comp.togglePermiso('REGISTRAR_DESPACHOS');
    await comp.guardar();

    expect(actualizarRolSpy).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111', {
      nombre: 'EXPEDICION',
      descripcion: 'Envíos',
      permisos: ['VER_TABLERO', 'REGISTRAR_DESPACHOS'],
    });
  });
});
