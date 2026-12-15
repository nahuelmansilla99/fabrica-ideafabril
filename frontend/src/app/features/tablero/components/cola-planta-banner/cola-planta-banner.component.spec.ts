import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VistaPlantaDto } from '../../../../core/models/api.models';
import { AuthService } from '../../../../core/services/auth.service';
import { ColaPlantaBannerComponent } from './cola-planta-banner.component';

const VISTA_MOCK: VistaPlantaDto = {
  actualizadoEn: '2026-12-15T12:00:00Z',
  origenSeleccion: 'COLA_MANUAL',
  pedidoActual: {
    id: 'p1',
    codigo: 'IF-0001',
    cliente: { id: 'c1', nombre: 'EDEMSA' },
    estado: { id: 'e1', nombre: 'ABIERTO' },
    creadoPor: { id: 'u1', nombre: 'Admin' },
    fechaInicio: '2026-12-10',
    fechaEntrega: '2026-12-20',
    metaTipo: null,
    metaFecha: null,
    ordenPlanta: 1,
    observaciones: null,
    activo: true,
    creadoEn: '2026-12-10T10:00:00Z',
    actualizadoEn: '2026-12-10T10:00:00Z',
    items: [],
    resumen: {
      totalPedido: 100,
      totalFabricado: 40,
      totalFabricadoHoy: 10,
      totalDespachado: 0,
      totalListoEnPlanta: 40,
      totalPendienteFabricar: 60,
      porcentajeFabricado: 40,
      porcentajeDespachado: 0,
      diasRestantes: 5,
      ultimoAvanceEn: null,
      objetivoHoy: null,
      alerta: 'EN_PRODUCCION',
      etiquetaAlerta: 'En producción',
      motivoAlerta: null,
      requiereAtencion: false,
    },
  },
  siguientes: [],
  colaManual: [],
  resumen: { abiertos: 1, atencion: 0, listos: 0, enCola: 1 },
};

describe('ColaPlantaBannerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ColaPlantaBannerComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            tienePermiso: () => true,
            esAdminOSysadmin: signal(true),
          },
        },
      ],
    }).compileComponents();
  });

  it('muestra la entrega en pantalla y emite abrirOrdenarCola al hacer clic', () => {
    const fixture = TestBed.createComponent(ColaPlantaBannerComponent);
    fixture.componentRef.setInput('vista', VISTA_MOCK);
    const spy = jest.spyOn(fixture.componentInstance.abrirOrdenarCola, 'emit');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('EDEMSA');
    expect(el.textContent).toContain('Orden manual (#1)');

    const btn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ordenar cola'),
    );
    btn?.click();
    expect(spy).toHaveBeenCalled();
  });
});
