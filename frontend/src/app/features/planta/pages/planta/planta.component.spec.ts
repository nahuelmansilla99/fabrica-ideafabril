import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { PlantaComponent } from './planta.component';

describe('PlantaComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlantaComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            obtenerVistaPlanta: jest.fn().mockResolvedValue({
              actualizadoEn: '2026-12-15T10:00:00.000Z',
              origenSeleccion: null,
              pedidoActual: null,
              siguientes: [],
              colaManual: [],
              resumen: { abiertos: 0, atencion: 0, listos: 0, enCola: 0 },
            }),
            listarUsuariosPlanta: jest.fn().mockResolvedValue([]),
          },
        },
        { provide: SseService, useValue: { conectar: jest.fn().mockReturnValue(EMPTY) } },
        {
          provide: AuthService,
          useValue: {
            usuario: signal({
              id: 'est-1',
              nombre: 'Terminal Planta',
              usuario: 'planta',
              rolId: 'rol-1',
              rolNombre: 'ESTACION_PLANTA',
              permisos: ['ACCESO_ESTACION_PLANTA'],
            }),
            esAdminOSysadmin: signal(false),
            esEstacionPlanta: signal(true),
            logout: jest.fn(),
            cerrarEstacionPlanta: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: RelojService,
          useValue: { horaCorta: signal('09:00'), fecha: signal('domingo') },
        },
      ],
    }).compileComponents();
  });

  it('se inicializa y muestra estado vacío cuando no hay pedidos abiertos', async () => {
    const fixture = TestBed.createComponent(PlantaComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No hay pedidos abiertos');
  });

  it('abre el modal protegido al solicitar cierre de estación sin ejecutar logout directo', async () => {
    const fixture = TestBed.createComponent(PlantaComponent);
    const auth = TestBed.inject(AuthService);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.modalCerrarEstacionAbierto()).toBe(false);
    fixture.componentInstance.abrirModalCerrarEstacion();
    fixture.detectChanges();

    expect(fixture.componentInstance.modalCerrarEstacionAbierto()).toBe(true);
    expect(auth.logout).not.toHaveBeenCalled();
  });
});
