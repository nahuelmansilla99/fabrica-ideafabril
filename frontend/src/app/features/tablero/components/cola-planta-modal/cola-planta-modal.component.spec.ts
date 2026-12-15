import { TestBed } from '@angular/core/testing';
import { PedidoResumenDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { ColaPlantaModalComponent } from './cola-planta-modal.component';

const crearPedido = (id: string, codigo: string, cliente: string): PedidoResumenDto => ({
  id,
  codigo,
  cliente: { id: `c-${id}`, nombre: cliente },
  estado: { id: 'e1', nombre: 'ABIERTO' },
  creadoPor: { id: 'u1', nombre: 'Admin' },
  fechaInicio: '2026-12-10',
  fechaEntrega: '2026-12-20',
  metaTipo: null,
  metaFecha: null,
  ordenPlanta: null,
  observaciones: null,
  activo: true,
  creadoEn: '2026-12-10T10:00:00Z',
  actualizadoEn: '2026-12-10T10:00:00Z',
  items: [],
  resumen: {
    totalPedido: 100,
    totalFabricado: 20,
    totalFabricadoHoy: 0,
    totalDespachado: 0,
    totalListoEnPlanta: 20,
    totalPendienteFabricar: 80,
    porcentajeFabricado: 20,
    porcentajeDespachado: 0,
    diasRestantes: 5,
    ultimoAvanceEn: null,
    objetivoHoy: null,
    alerta: 'EN_PRODUCCION',
    etiquetaAlerta: 'En producción',
    motivoAlerta: null,
    requiereAtencion: false,
  },
});

describe('ColaPlantaModalComponent', () => {
  const actualizarColaMock = jest.fn().mockResolvedValue({
    actualizadoEn: '2026-12-15T12:00:00Z',
    origenSeleccion: 'COLA_MANUAL',
    pedidoActual: null,
    siguientes: [],
    colaManual: [],
    resumen: { abiertos: 2, atencion: 0, listos: 0, enCola: 2 },
  });

  beforeEach(async () => {
    actualizarColaMock.mockClear();
    await TestBed.configureTestingModule({
      imports: [ColaPlantaModalComponent],
      providers: [
        {
          provide: ApiService,
          useValue: { actualizarColaPlanta: actualizarColaMock },
        },
      ],
    }).compileComponents();
  });

  it('permite agregar, reordenar y guardar el orden manual de la cola', async () => {
    const p1 = crearPedido('11111111-1111-4111-8111-111111111111', 'IF-0001', 'EDEMSA');
    const p2 = crearPedido('22222222-2222-4222-8222-222222222222', 'IF-0002', 'EDEA');

    const fixture = TestBed.createComponent(ColaPlantaModalComponent);
    fixture.componentRef.setInput('pedidos', [p1, p2]);
    fixture.componentRef.setInput('colaInicialIds', [p1.id]);
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.colaIds()).toEqual([p1.id]);

    comp.agregarAlFinal(p2.id);
    expect(comp.colaIds()).toEqual([p1.id, p2.id]);

    comp.mover(1, -1);
    expect(comp.colaIds()).toEqual([p2.id, p1.id]);

    await comp.guardar();
    expect(actualizarColaMock).toHaveBeenCalledWith([p2.id, p1.id]);
  });
});
