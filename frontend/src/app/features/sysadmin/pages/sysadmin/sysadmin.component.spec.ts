import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SysadminComponent } from './sysadmin.component';

describe('SysadminComponent', () => {
  const crearRolSpy = jest.fn();

  beforeEach(async () => {
    crearRolSpy.mockReset();
    crearRolSpy.mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
      nombre: 'EXPEDICION',
      descripcion: null,
      activo: true,
      creadoEn: '',
    });

    await TestBed.configureTestingModule({
      imports: [SysadminComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            listarUsuarios: jest.fn().mockResolvedValue([]),
            listarRoles: jest.fn().mockResolvedValue([]),
            listarEstados: jest.fn().mockResolvedValue([]),
            crearRol: crearRolSpy,
          },
        },
        {
          provide: AuthService,
          useValue: {
            usuario: signal(null),
            esSysadmin: signal(true),
            estacionAutorizada: signal(false),
            autorizarEstacionPlanta: jest.fn(),
            revocarEstacionPlanta: jest.fn(),
            logout: jest.fn(),
          },
        },
        {
          provide: RelojService,
          useValue: { horaCorta: signal('12:00'), fecha: signal('domingo') },
        },
      ],
    }).compileComponents();
  });

  it('crea un rol nuevo usando el formulario reactivo', async () => {
    const fixture = TestBed.createComponent(SysadminComponent);
    const comp = fixture.componentInstance;
    await comp.ngOnInit();

    comp.formRol.setValue({ nombre: 'EXPEDICION', descripcion: 'Área de envíos' });
    await comp.crearRol();
    expect(crearRolSpy).toHaveBeenCalledWith({
      nombre: 'EXPEDICION',
      descripcion: 'Área de envíos',
    });
  });
});
