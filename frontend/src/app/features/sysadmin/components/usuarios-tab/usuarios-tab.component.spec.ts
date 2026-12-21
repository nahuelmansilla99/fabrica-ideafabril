import { TestBed } from '@angular/core/testing';
import { ApiService } from '../../../../core/services/api.service';
import { UsuariosTabComponent } from './usuarios-tab.component';

describe('UsuariosTabComponent', () => {
  const revocarSesionesSpy = jest.fn();

  beforeEach(async () => {
    revocarSesionesSpy.mockReset();
    await TestBed.configureTestingModule({
      imports: [UsuariosTabComponent],
      providers: [
        {
          provide: ApiService,
          useValue: {
            crearUsuario: jest.fn(),
            actualizarUsuario: jest.fn(),
            desactivarUsuario: jest.fn(),
            revocarSesionesUsuario: revocarSesionesSpy,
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

  it('invoca la revocación de sesiones activas de un usuario', async () => {
    revocarSesionesSpy.mockResolvedValue({ ok: true, usuario: 'Admin' });
    const fixture = TestBed.createComponent(UsuariosTabComponent);
    const exitoSpy = jest.fn();
    fixture.componentInstance.exito.subscribe(exitoSpy);
    fixture.componentRef.setInput('usuarios', []);
    fixture.componentRef.setInput('roles', []);
    fixture.detectChanges();

    await fixture.componentInstance.revocarSesiones({
      id: '33333333-3333-4333-8333-333333333333',
      nombre: 'Admin',
      usuario: 'admin',
      rolId: '11111111-1111-4111-8111-111111111111',
      rol: {
        id: '11111111-1111-4111-8111-111111111111',
        nombre: 'ADMIN',
        descripcion: null,
        permisos: ['VER_TABLERO'],
        activo: true,
        creadoEn: '',
      },
      activo: true,
      creadoEn: '',
    });

    expect(revocarSesionesSpy).toHaveBeenCalledWith('33333333-3333-4333-8333-333333333333');
    expect(exitoSpy).toHaveBeenCalledWith('Se cerraron todas las sesiones activas de "Admin".');
  });

  it('permite mostrar y ocultar la contraseña y el PIN al crear un nuevo usuario', () => {
    const fixture = TestBed.createComponent(UsuariosTabComponent);
    fixture.componentRef.setInput('usuarios', []);
    fixture.componentRef.setInput('roles', [
      {
        id: '44444444-4444-4444-8444-444444444444',
        nombre: 'SUPERVISOR_PLANTA',
        descripcion: 'Login y PIN',
        permisos: ['VER_TABLERO', 'CARGAR_AVANCES_PLANTA'],
        activo: true,
        creadoEn: '',
      },
    ]);
    fixture.detectChanges();

    fixture.componentInstance.alCambiarRol('44444444-4444-4444-8444-444444444444');
    fixture.detectChanges();

    const inputPass = fixture.nativeElement.querySelector('#u-pass') as HTMLInputElement;
    const btnPass = fixture.nativeElement.querySelector(
      'button[aria-label="Mostrar contraseña"]',
    ) as HTMLButtonElement;
    expect(inputPass.type).toBe('password');
    expect(btnPass).not.toBeNull();

    btnPass.click();
    fixture.detectChanges();
    expect(inputPass.type).toBe('text');

    const inputPin = fixture.nativeElement.querySelector('#u-pin') as HTMLInputElement;
    const btnPin = fixture.nativeElement.querySelector(
      'button[aria-label="Mostrar PIN"]',
    ) as HTMLButtonElement;
    expect(inputPin.type).toBe('password');
    expect(btnPin).not.toBeNull();

    btnPin.click();
    fixture.detectChanges();
    expect(inputPin.type).toBe('text');
  });

  it('ubica usuarios inactivos al final de la lista y permite alternar estado con switch', async () => {
    const fixture = TestBed.createComponent(UsuariosTabComponent);
    const api = TestBed.inject(ApiService);
    const rolBase = {
      id: '11111111-1111-4111-8111-111111111111',
      nombre: 'PRODUCCION',
      descripcion: null,
      permisos: ['CARGAR_AVANCES_PLANTA'],
      activo: true,
      creadoEn: '',
    };
    fixture.componentRef.setInput('roles', [rolBase]);
    fixture.componentRef.setInput('usuarios', [
      {
        id: 'u-inactivo',
        nombre: 'Alberto Inactivo',
        usuario: null,
        rolId: rolBase.id,
        rol: rolBase,
        activo: false,
        creadoEn: '',
      },
      {
        id: 'u-activo',
        nombre: 'Zoe Activa',
        usuario: null,
        rolId: rolBase.id,
        rol: rolBase,
        activo: true,
        creadoEn: '',
      },
    ]);
    fixture.detectChanges();

    expect(fixture.componentInstance.usuariosOrdenados().map((u) => u.id)).toEqual([
      'u-activo',
      'u-inactivo',
    ]);

    const switches = fixture.nativeElement.querySelectorAll(
      'button[role="switch"]',
    ) as NodeListOf<HTMLButtonElement>;
    expect(switches.length).toBe(2);

    switches[0].click();
    await fixture.whenStable();
    expect(api.desactivarUsuario).toHaveBeenCalledWith('u-activo');

    switches[1].click();
    await fixture.whenStable();
    expect(api.actualizarUsuario).toHaveBeenCalledWith('u-inactivo', { activo: true });
  });

  it('oculta del selector los roles marcados como no asignables a usuarios', () => {
    const fixture = TestBed.createComponent(UsuariosTabComponent);
    fixture.componentRef.setInput('usuarios', []);
    fixture.componentRef.setInput('roles', [
      {
        id: 'rol-sys',
        nombre: 'SYSADMIN',
        descripcion: 'Sistemas',
        permisos: ['ADMINISTRAR_SISTEMA'],
        activo: true,
        creadoEn: '',
        asignableAUsuarios: false,
      },
      {
        id: 'rol-adm',
        nombre: 'ADMIN',
        descripcion: 'Dirección',
        permisos: ['GESTIONAR_USUARIOS'],
        activo: true,
        creadoEn: '',
        asignableAUsuarios: true,
      },
    ]);
    fixture.detectChanges();

    expect(fixture.componentInstance.rolesActivos().map((r) => r.nombre)).toEqual(['ADMIN']);
  });
});
