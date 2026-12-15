import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VistaPlantaDto } from '../../../core/models/api.models';
import { EntregaPantallaCompletaComponent } from './entrega-pantalla-completa.component';

const vistaMock: VistaPlantaDto = {
  actualizadoEn: '2026-12-15T12:00:00.000Z',
  origenSeleccion: 'COLA_MANUAL',
  pedidoActual: {
    id: 'ped-1',
    codigo: 'IF-0001',
    cliente: { id: 'cli-1', nombre: 'EDEMSA' },
    estado: { id: 'est-1', nombre: 'ABIERTO' },
    creadoPor: { id: 'usr-1', nombre: 'Admin' },
    fechaInicio: '2026-12-10',
    fechaEntrega: '2026-12-20',
    metaTipo: null,
    metaFecha: null,
    ordenPlanta: 1,
    observaciones: 'Prioridad turno mañana',
    activo: true,
    creadoEn: '2026-12-10T10:00:00.000Z',
    actualizadoEn: '2026-12-15T10:00:00.000Z',
    items: [
      {
        id: 'item-1',
        productoId: 'prod-1',
        productoNombre: 'Tapa rectangular',
        unidadesPorBulto: 44,
        cantidadPedida: 100,
        metaCantidad: null,
        fabricado: 0,
        fabricadoHoy: 0,
        despachado: 0,
        listoEnPlanta: 0,
        pendienteFabricar: 100,
        porcentajeFabricado: 0,
        porcentajeDespachado: 0,
        ultimoAvanceEn: null,
        objetivoHoy: null,
      },
    ],
    resumen: {
      totalPedido: 100,
      totalFabricado: 0,
      totalFabricadoHoy: 0,
      totalDespachado: 0,
      totalListoEnPlanta: 0,
      totalPendienteFabricar: 100,
      porcentajeFabricado: 0,
      porcentajeDespachado: 0,
      diasRestantes: 4,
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

describe('EntregaPantallaCompletaComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EntregaPantallaCompletaComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('muestra plazo protagonista, KPIs clave y bultos sin ruido visual en modo TV', () => {
    const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
    fixture.componentRef.setInput('vista', vistaMock);
    fixture.componentRef.setInput('permitirCargaAvance', false);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('IDEA FABRIL - FÁBRICA');
    expect(texto).toContain('EDEMSA');
    expect(texto).toContain('Faltan 4 días');
    expect(texto).toContain('Tapa rectangular');
    expect(texto).toContain('2');
    expect(texto).toContain('bultos');
    expect(texto).toContain('+ 12 u.');
    expect(texto).not.toContain('Cargar avance');
    expect(texto).not.toContain('Prioridad manual');
    expect(texto).not.toContain('Despachado');
    expect(texto).not.toContain('Listo en planta');
  });

  it('emite cargarAvance al hacer clic en Cargar avance en modo planta', () => {
    const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
    fixture.componentRef.setInput('vista', vistaMock);
    fixture.componentRef.setInput('permitirCargaAvance', true);
    const emitSpy = jest.spyOn(fixture.componentInstance.cargarAvance, 'emit');
    fixture.detectChanges();

    const btn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Cargar avance'));
    expect(btn).toBeTruthy();
    btn?.click();

    expect(emitSpy).toHaveBeenCalledWith({
      pedido: vistaMock.pedidoActual,
      item: vistaMock.pedidoActual!.items[0],
    });
  });

  it('mueve los productos completados abajo y sube el de mayor cantidad pendiente', () => {
    const itemCompleto = {
      ...vistaMock.pedidoActual!.items[0],
      id: 'item-completo',
      productoNombre: 'Producto Completo',
      cantidadPedida: 100,
      fabricado: 100,
      pendienteFabricar: 0,
      porcentajeFabricado: 100,
    };
    const itemChico = {
      ...vistaMock.pedidoActual!.items[0],
      id: 'item-chico',
      productoNombre: 'Producto Chico',
      cantidadPedida: 200,
      fabricado: 64,
      pendienteFabricar: 136,
      porcentajeFabricado: 32,
    };
    const itemGrande = {
      ...vistaMock.pedidoActual!.items[0],
      id: 'item-grande',
      productoNombre: 'Producto Grande',
      cantidadPedida: 300,
      fabricado: 30,
      pendienteFabricar: 270,
      porcentajeFabricado: 10,
    };

    const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
    fixture.componentRef.setInput('vista', {
      ...vistaMock,
      pedidoActual: {
        ...vistaMock.pedidoActual!,
        items: [itemCompleto, itemChico, itemGrande],
      },
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.itemsOrdenados().map((i) => i.productoNombre)).toEqual([
      'Producto Grande',
      'Producto Chico',
      'Producto Completo',
    ]);
  });

  it('muestra Objetivo hoy como 4ta columna en unidades y en bultos', () => {
    const itemConObjetivo = {
      ...vistaMock.pedidoActual!.items[0],
      unidadesPorBulto: 44,
      objetivoHoy: {
        tipo: 'HOY' as const,
        fecha: '2026-12-15',
        cantidadObjetivo: 88,
        fabricadoHoy: 0,
        faltanteHoy: 88,
        cumplido: false,
        diasHabilesRestantes: null,
      },
    };

    const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
    fixture.componentRef.setInput('vista', {
      ...vistaMock,
      pedidoActual: {
        ...vistaMock.pedidoActual!,
        items: [itemConObjetivo],
      },
    });
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Objetivo hoy');
    expect(texto).toContain('88');
    expect(texto).toContain('2 bultos');
  });
});
