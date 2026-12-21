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

  it('ordena roles inactivos al final y alterna su estado mediante el switch', async () => {
    const fixture = TestBed.createComponent(RolesTabComponent);
    const api = TestBed.inject(ApiService);
    fixture.componentRef.setInput('permisosDisponibles', []);
    fixture.componentRef.setInput('roles', [
      {
        id: 'rol-inactivo',
        nombre: 'A_INACTIVO',
        descripcion: null,
        permisos: [],
        activo: false,
        creadoEn: '',
      },
      {
        id: 'rol-activo',
        nombre: 'Z_ACTIVO',
        descripcion: null,
        permisos: [],
        activo: true,
        creadoEn: '',
      },
    ]);
    fixture.detectChanges();

    expect(fixture.componentInstance.rolesOrdenados().map((r) => r.id)).toEqual([
      'rol-activo',
      'rol-inactivo',
    ]);

    const switches = fixture.nativeElement.querySelectorAll(
      'button[role="switch"]',
    ) as NodeListOf<HTMLButtonElement>;
    switches[0].click();
    await fixture.whenStable();
    expect(api.desactivarRol).toHaveBeenCalledWith('rol-activo');

    switches[1].click();
    await fixture.whenStable();
    expect(api.actualizarRol).toHaveBeenCalledWith('rol-inactivo', { activo: true });
  });

  it('muestra Solo lectura para roles no editables y oculta permisos no asignables', () => {
    const fixture = TestBed.createComponent(RolesTabComponent);
    fixture.componentRef.setInput('permisosDisponibles', [
      {
        codigo: 'VER_TABLERO',
        etiqueta: 'Ver tablero',
        descripcion: 'Ver',
        categoria: 'Oficina',
        asignable: true,
      },
      {
        codigo: 'ADMINISTRAR_SISTEMA',
        etiqueta: 'Administrar sistema',
        descripcion: 'Sysadmin',
        categoria: 'Sistemas',
        asignable: false,
      },
    ]);
    fixture.componentRef.setInput('roles', [
      {
        id: 'rol-admin',
        nombre: 'ADMIN',
        descripcion: 'Dirección',
        permisos: ['VER_TABLERO'],
        activo: true,
        creadoEn: '',
        editable: false,
      },
    ]);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Solo lectura');
    expect(fixture.componentInstance.categoriasAsignables()).toEqual(['Oficina']);
    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]').length).toBe(1);
  });
});
