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

  it('carga usuarios, roles y estados incluyendo inactivos y omite el checkbox de mostrar inactivos', async () => {
    const fixture = TestBed.createComponent(SysadminComponent);
    const api = TestBed.inject(ApiService);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();

    expect(fixture.componentInstance.tab()).toBe('usuarios');
    expect(api.listarUsuarios).toHaveBeenCalledWith(true);
    expect(api.listarRoles).toHaveBeenCalledWith(true);
    expect(api.listarEstados).toHaveBeenCalledWith(true);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Mostrar inactivos');
  });
});
