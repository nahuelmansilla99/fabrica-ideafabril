import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RelojService } from '../../../../core/services/reloj.service';
import { ReportesComponent } from './reportes.component';

describe('ReportesComponent', () => {
  const obtenerReporteSpy = jest.fn();

  beforeEach(async () => {
    obtenerReporteSpy.mockReset();
    obtenerReporteSpy.mockResolvedValue({
      periodo: { desde: '2026-12-01', hasta: '2026-12-13' },
      kpis: {
        totalTapasProducidas: 1200,
        cantidadActualizaciones: 6,
        diaMasProductivo: { fecha: '2026-12-10', total: 500 },
        promedioDiario: 400,
        empleadoMasActivo: null,
      },
      productividadDiaria: { fechas: [], series: [], totalesPorDia: [] },
      actividadPorEmpleado: [],
      cumplimiento: {
        totalDespachados: 0,
        enTermino: 0,
        fueraDePlazo: 0,
        porcentajeEnTermino: 100,
        abiertosTotales: 1,
        abiertosVencidos: 0,
        abiertosEnRiesgo: 0,
      },
      volumenPorCliente: [],
      volumenPorProducto: [],
    });

    await TestBed.configureTestingModule({
      imports: [ReportesComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            listarClientes: jest.fn().mockResolvedValue([]),
            listarProductos: jest.fn().mockResolvedValue([]),
            obtenerReporte: obtenerReporteSpy,
          },
        },
        {
          provide: AuthService,
          useValue: {
            usuario: signal(null),
            esSysadmin: signal(false),
            tienePermiso: () => true,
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

  it('inicializa filtros reactivos de 30 días y consulta el reporte', async () => {
    const fixture = TestBed.createComponent(ReportesComponent);
    await fixture.componentInstance.ngOnInit();
    expect(obtenerReporteSpy).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.filtrosForm.controls.desde.value).toBeTruthy();
    expect(fixture.componentInstance.error()).toBeNull();
  });

  it('muestra error y mantiene activos los filtros cuando falla la carga inicial', async () => {
    obtenerReporteSpy.mockRejectedValueOnce({
      error: { message: 'Error interno al calcular reporte' },
    });
    const fixture = TestBed.createComponent(ReportesComponent);
    await fixture.componentInstance.ngOnInit();

    expect(fixture.componentInstance.error()).toBe('Error interno al calcular reporte');
    expect(fixture.componentInstance.cargando()).toBe(false);

    fixture.componentInstance.aplicarRango(7);
    await Promise.resolve();
    expect(obtenerReporteSpy).toHaveBeenCalledTimes(2);
  });

  it('valida que la fecha desde no sea posterior a hasta sin llamar a la API', async () => {
    const fixture = TestBed.createComponent(ReportesComponent);
    await fixture.componentInstance.ngOnInit();
    obtenerReporteSpy.mockClear();

    fixture.componentInstance.filtrosForm.patchValue({
      desde: '2026-12-20',
      hasta: '2026-12-10',
    });
    await Promise.resolve();

    expect(obtenerReporteSpy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toContain('Desde');
  });
});
