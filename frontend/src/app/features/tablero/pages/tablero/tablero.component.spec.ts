import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { TableroComponent } from './tablero.component';

describe('TableroComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableroComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            listarClientes: jest.fn().mockResolvedValue([]),
            listarProductos: jest.fn().mockResolvedValue([]),
            listarEstados: jest.fn().mockResolvedValue([]),
            listarPedidos: jest.fn().mockResolvedValue([]),
            obtenerColaPlanta: jest.fn().mockResolvedValue({
              actualizadoEn: '2026-12-15T10:00:00Z',
              origenSeleccion: null,
              pedidoActual: null,
              siguientes: [],
              colaManual: [],
              resumen: { abiertos: 0, atencion: 0, listos: 0, enCola: 0 },
            }),
            mostrarEnPlanta: jest.fn(),
          },
        },
        { provide: SseService, useValue: { conectar: jest.fn().mockReturnValue(EMPTY) } },
        {
          provide: AuthService,
          useValue: {
            usuario: signal(null),
            esSysadmin: signal(false),
            esAdminOSysadmin: signal(true),
            tienePermiso: () => true,
            logout: jest.fn(),
          },
        },
        {
          provide: RelojService,
          useValue: { horaCorta: signal('10:00'), fecha: signal('domingo') },
        },
      ],
    }).compileComponents();
  });

  it('alterna filtros KPI y carga el tablero correctamente', async () => {
    const fixture = TestBed.createComponent(TableroComponent);
    const comp = fixture.componentInstance;
    await comp.ngOnInit();
    fixture.detectChanges();

    comp.toggleKpi('atencion');
    expect(comp.filtroKpi()).toBe('atencion');
    comp.toggleKpi('atencion');
    expect(comp.filtroKpi()).toBe('todos');
  });
});
