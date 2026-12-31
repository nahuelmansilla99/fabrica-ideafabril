import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ChartConfiguration, ChartType } from 'chart.js';
import { Subscription } from 'rxjs';
import { ClienteDto, ProductoDto, ReporteResumenDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { AlertaBannerComponent } from '../../../../shared/components/alerta-banner/alerta-banner.component';
import { ChartCanvasComponent } from '../../../../shared/components/chart-canvas/chart-canvas.component';
import { KpiCardComponent } from '../../../../shared/components/kpi-card/kpi-card.component';
import { NavbarComponent } from '../../../../shared/components/navbar/navbar.component';
import {
  extraerMensajeError,
  formatFechaCorta,
  formatFechaHoraArg,
  formatNumero,
} from '../../../../shared/utils/formato.util';
import { leerColorCss, paletaGraficosDesdeCss } from '../../../../shared/utils/tema.util';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    NavbarComponent,
    AlertaBannerComponent,
    KpiCardComponent,
    ChartCanvasComponent,
  ],
  templateUrl: './reportes.component.html',
  styleUrl: './reportes.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportesComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly formatNum = formatNumero;
  readonly formatFecha = formatFechaCorta;
  readonly formatFechaHora = formatFechaHoraArg;

  readonly filtrosForm = this.fb.group({
    desde: [''],
    hasta: [''],
    clienteId: [''],
    productoId: [''],
  });

  readonly reporte = signal<ReporteResumenDto | null>(null);
  readonly clientes = signal<ClienteDto[]>([]);
  readonly productos = signal<ProductoDto[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  private filtrosSub?: Subscription;
  private consultaSeq = 0;

  readonly chartDiario = computed<ChartConfiguration<ChartType>>(() => {
    const r = this.reporte();
    const paleta = paletaGraficosDesdeCss();
    const fechas = (r?.productividadDiaria.fechas ?? []).map((f) => f.slice(5));
    const datasets = (r?.productividadDiaria.series ?? []).map((s, idx) => ({
      label: s.productoNombre,
      data: s.datos,
      backgroundColor: paleta[idx % paleta.length],
      borderRadius: 4,
    }));

    return {
      type: 'bar',
      data: { labels: fechas, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, beginAtZero: true },
        },
        plugins: { legend: { position: 'bottom' } },
      },
    };
  });

  readonly chartEmpleados = computed<ChartConfiguration<ChartType>>(() => {
    const empleados = this.reporte()?.actividadPorEmpleado ?? [];
    return {
      type: 'bar',
      data: {
        labels: empleados.map((e) => e.nombre),
        datasets: [
          {
            label: 'Actualizaciones registradas',
            data: empleados.map((e) => e.cantidadActualizaciones),
            backgroundColor: leerColorCss('--color-marca-primario', '165 31 43'),
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
        plugins: { legend: { display: false } },
      },
    };
  });

  readonly chartCumplimiento = computed<ChartConfiguration<ChartType>>(() => {
    const c = this.reporte()?.cumplimiento;
    const enTermino = c?.enTermino ?? 0;
    const fuera = c?.fueraDePlazo ?? 0;
    const sinDatos = enTermino === 0 && fuera === 0;

    return {
      type: 'doughnut',
      data: {
        labels: sinDatos ? ['Sin despachos completos aún'] : ['En término', 'Fuera de plazo'],
        datasets: [
          {
            data: sinDatos ? [1] : [enTermino, fuera],
            backgroundColor: sinDatos
              ? [leerColorCss('--color-grafico-neutro', '148 163 184')]
              : [
                  leerColorCss('--color-marca-acento', '24 56 44'),
                  leerColorCss('--color-marca-primario', '165 31 43'),
                ],
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
      },
    };
  });

  readonly chartClientes = computed<ChartConfiguration<ChartType>>(() => {
    const lista = this.reporte()?.volumenPorCliente ?? [];
    return {
      type: 'bar',
      data: {
        labels: lista.map((c) => c.clienteNombre),
        datasets: [
          {
            label: 'Pedido',
            data: lista.map((c) => c.pedido),
            backgroundColor: leerColorCss('--color-grafico-neutro', '148 163 184'),
            borderRadius: 4,
          },
          {
            label: 'Fabricado',
            data: lista.map((c) => c.fabricado),
            backgroundColor: leerColorCss('--color-marca-acento', '24 56 44'),
            borderRadius: 4,
          },
          {
            label: 'Despachado',
            data: lista.map((c) => c.despachado),
            backgroundColor: leerColorCss('--color-progreso-despachado', '2 132 199'),
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true } },
        plugins: { legend: { position: 'bottom' } },
      },
    };
  });

  async ngOnInit(): Promise<void> {
    this.aplicarRango(30, false);
    this.filtrosSub = this.filtrosForm.valueChanges.subscribe(() => {
      void this.cargarReporte();
    });

    try {
      const [clientes, productos] = await Promise.all([
        this.api.listarClientes(),
        this.api.listarProductos(),
      ]);
      this.clientes.set(clientes);
      this.productos.set(productos);
    } catch (err: unknown) {
      this.error.set(extraerMensajeError(err, 'No se pudieron cargar los filtros del reporte.'));
    }

    await this.cargarReporte();
  }

  ngOnDestroy(): void {
    this.filtrosSub?.unsubscribe();
  }

  aplicarRango(dias: number, recargar = true): void {
    const hoy = new Date();
    const hastaISO = this.toLocalDateISO(hoy);
    const desdeDate = new Date(hoy.getTime() - (dias - 1) * 86_400_000);
    this.filtrosForm.patchValue(
      { desde: this.toLocalDateISO(desdeDate), hasta: hastaISO },
      { emitEvent: recargar },
    );
  }

  aplicarMesActual(): void {
    const hoy = new Date();
    const desde = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`;
    this.filtrosForm.patchValue({ desde, hasta: this.toLocalDateISO(hoy) });
  }

  async cargarReporte(): Promise<void> {
    const seq = ++this.consultaSeq;
    const f = this.filtrosForm.getRawValue();

    if (f.desde && f.hasta && f.desde > f.hasta) {
      this.error.set('La fecha "Desde" no puede ser posterior a "Hasta".');
      this.cargando.set(false);
      return;
    }

    this.error.set(null);
    this.cargando.set(true);
    try {
      const res = await this.api.obtenerReporte({
        desde: f.desde || undefined,
        hasta: f.hasta || undefined,
        clienteId: f.clienteId || undefined,
        productoId: f.productoId || undefined,
      });
      if (seq === this.consultaSeq) {
        this.reporte.set(res);
      }
    } catch (err: unknown) {
      if (seq === this.consultaSeq) {
        this.error.set(extraerMensajeError(err, 'No se pudo cargar el reporte de producción.'));
      }
    } finally {
      if (seq === this.consultaSeq) {
        this.cargando.set(false);
      }
    }
  }

  private toLocalDateISO(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
