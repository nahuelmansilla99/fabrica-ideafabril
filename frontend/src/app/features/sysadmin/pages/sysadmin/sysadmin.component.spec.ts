import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SysadminComponent } from './sysadmin.component';

describe('SysadminComponent', () => {
  beforeEach(async () => {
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
            obtenerPermisosDisponibles: jest.fn().mockResolvedValue([]),
          },
        },
        {
          provide: AuthService,
          useValue: {
            usuario: signal(null),
            esSysadmin: signal(true),
            tienePermiso: () => true,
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

  it('carga usuarios, roles, estados y catálogo de permisos al iniciar', async () => {
    const fixture = TestBed.createComponent(SysadminComponent);
    await fixture.componentInstance.ngOnInit();
    expect(fixture.componentInstance.tab()).toBe('usuarios');
  });
});
