import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { PedidoResumenDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { SseService } from '../../../../core/services/sse.service';
import { TableroComponent } from './tablero.component';

const crearPedidoMock = (
  id: string,
  codigo: string,
  estadoNombre: string,
  creadoEn: string,
): PedidoResumenDto => ({
  id,
  codigo,
  cliente: { id: 'c1', nombre: `Cliente ${codigo}` },
  estado: { id: `e-${estadoNombre}`, nombre: estadoNombre },
  creadoPor: { id: 'u1', nombre: 'Admin' },
  fechaInicio: '2026-12-01',
  fechaEntrega: '2026-12-20',
  metaTipo: null,
  metaFecha: null,
  ordenPlanta: null,
  observaciones: null,
  activo: true,
  creadoEn,
  actualizadoEn: creadoEn,
  items: [],
  resumen: {
    totalPedido: 100,
    totalFabricado: estadoNombre === 'DESPACHADO' ? 100 : 20,
    totalFabricadoHoy: 0,
    totalDespachado: estadoNombre === 'DESPACHADO' ? 100 : 0,
    totalListoEnPlanta: 0,
    totalPendienteFabricar: estadoNombre === 'DESPACHADO' ? 0 : 80,
    porcentajeFabricado: estadoNombre === 'DESPACHADO' ? 100 : 20,
    porcentajeDespachado: estadoNombre === 'DESPACHADO' ? 100 : 0,
    diasRestantes: 5,
    ultimoAvanceEn: null,
    objetivoHoy: null,
    alerta: estadoNombre === 'DESPACHADO' ? 'DESPACHADO' : 'EN_PRODUCCION',
    etiquetaAlerta: estadoNombre === 'DESPACHADO' ? 'Despachado' : 'En producción',
    motivoAlerta: null,
    requiereAtencion: false,
  },
});

describe('TableroComponent', () => {
  const listarPedidosMock = jest.fn();

  beforeEach(async () => {
    listarPedidosMock.mockReset();
    listarPedidosMock.mockResolvedValue([
      crearPedidoMock('p-nuevo', 'IF-0003', 'ABIERTO', '2026-12-12T10:00:00Z'),
      crearPedidoMock('p-desp', 'IF-0001', 'DESPACHADO', '2026-12-08T10:00:00Z'),
      crearPedidoMock('p-viejo', 'IF-0002', 'PARCIAL', '2026-12-10T10:00:00Z'),
    ]);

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
            listarPedidos: listarPedidosMock,
            obtenerColaPlanta: jest.fn().mockResolvedValue({
              actualizadoEn: '2026-12-15T10:00:00Z',
              origenSeleccion: null,
              pedidoActual: null,
              siguientes: [],
              colaManual: [],
              resumen: { abiertos: 2, atencion: 0, listos: 0, enCola: 0 },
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

  it('muestra solo abiertos por defecto ordenados de último a primero creado y permite alternar KPIs', async () => {
    const fixture = TestBed.createComponent(TableroComponent);
    const comp = fixture.componentInstance;
    await comp.ngOnInit();
    fixture.detectChanges();

    expect(comp.filtroKpi()).toBe('abiertos');
    expect(comp.pedidosFiltrados().map((p) => p.codigo)).toEqual(['IF-0003', 'IF-0002']);

    comp.toggleKpi('despachados');
    expect(comp.filtroKpi()).toBe('despachados');
    expect(comp.pedidosFiltrados().map((p) => p.codigo)).toEqual(['IF-0001']);

    comp.toggleKpi('despachados');
    expect(comp.filtroKpi()).toBe('abiertos');
  });
});
