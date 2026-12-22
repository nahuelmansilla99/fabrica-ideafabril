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

  it('destaca el avance de hoy con unidades, bultos y porcentaje diferenciado en la barra', () => {
    const itemConAvanceHoy = {
      ...vistaMock.pedidoActual!.items[0],
      unidadesPorBulto: 44,
      cantidadPedida: 400,
      fabricado: 254,
      fabricadoHoy: 54,
      pendienteFabricar: 146,
      porcentajeFabricado: 64,
    };

    const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
    fixture.componentRef.setInput('vista', {
      ...vistaMock,
      pedidoActual: {
        ...vistaMock.pedidoActual!,
        items: [itemConAvanceHoy],
      },
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const texto = el.textContent ?? '';
    expect(texto).toContain('+54');
    expect(texto).toContain('1 bulto + 10 u.');
    expect(texto).toContain('+14% hoy');

    const segmentoHoy = el.querySelector('.bg-progreso-hoy') as HTMLElement | null;
    expect(segmentoHoy).not.toBeNull();
  });

  it('muestra el mensaje de éxito como toast flotante fixed, mantiene lista vertical sin cuadrícula y oculta Siguiente en cola', () => {
    const crearItem = (idx: number) => ({
      ...vistaMock.pedidoActual!.items[0],
      id: `item-${idx}`,
      productoId: `prod-${idx}`,
      productoNombre: `Producto ${idx}`,
      pendienteFabricar: 100 * idx,
    });

    const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
    fixture.componentRef.setInput('vista', {
      ...vistaMock,
      pedidoActual: {
        ...vistaMock.pedidoActual!,
        items: [crearItem(1), crearItem(2), crearItem(3), crearItem(4), crearItem(5)],
      },
      siguientes: [vistaMock.pedidoActual!],
    });
    fixture.componentRef.setInput('mensajeOk', '+44 unidades registradas');
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.modoDenso()).toBe(true);
    expect(comp.claseContenedorProductos()).toContain('flex-col');
    expect(comp.claseContenedorProductos()).toContain('min-h-full');
    expect(comp.claseContenedorProductos()).not.toContain('lg:h-full');
    expect(comp.claseContenedorProductos()).not.toContain('grid-cols-2');

    const el = fixture.nativeElement as HTMLElement;
    const tarjetas = Array.from(el.querySelectorAll('app-entrega-producto-card'));
    expect(tarjetas).toHaveLength(5);
    expect(tarjetas.every((t) => t.className.includes('shrink-0'))).toBe(true);
    const toast = el.querySelector('[role="status"]') as HTMLElement | null;
    expect(toast).not.toBeNull();
    expect(toast?.className).toContain('fixed');
    expect(el.querySelector('.border-l-4')).toBeNull();
    expect(el.textContent).not.toContain('Siguiente en cola');
    expect(el.querySelector('footer .bg-ui-tarjeta')).not.toBeNull();
  });

  it('evita residuo previo en la barra cuando todo lo fabricado fue hoy y alinea KPIs en grilla equitativa', () => {
    const itemHoy = {
      ...vistaMock.pedidoActual!.items[0],
      id: 'item-hoy',
      unidadesPorBulto: 44,
      cantidadPedida: 3500,
      fabricado: 230,
      fabricadoHoy: 230,
      pendienteFabricar: 3270,
      porcentajeFabricado: 7,
      objetivoHoy: {
        tipo: 'HOY' as const,
        fecha: '2026-12-16',
        cantidadObjetivo: 440,
        fabricadoHoy: 230,
        faltanteHoy: 210,
        cumplido: false,
        diasHabilesRestantes: null,
      },
    };
    const itemSinHoy = {
      ...vistaMock.pedidoActual!.items[0],
      id: 'item-sin-hoy',
      productoNombre: 'Tapa capilla',
      unidadesPorBulto: 35,
      cantidadPedida: 400,
      fabricado: 210,
      fabricadoHoy: 0,
      pendienteFabricar: 190,
      porcentajeFabricado: 53,
      objetivoHoy: {
        tipo: 'HOY' as const,
        fecha: '2026-12-16',
        cantidadObjetivo: 210,
        fabricadoHoy: 0,
        faltanteHoy: 210,
        cumplido: false,
        diasHabilesRestantes: null,
      },
    };

    const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
    fixture.componentRef.setInput('vista', {
      ...vistaMock,
      pedidoActual: {
        ...vistaMock.pedidoActual!,
        items: [itemHoy, itemSinHoy],
      },
    });
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.calcularPorcentajeHoy(itemHoy)).toEqual({ visual: 7, etiqueta: '+7% hoy' });
    expect(comp.porcentajeObjetivoHoy(itemHoy.objetivoHoy)).toBe(52);
    expect(comp.claseGrillaKpis()).toContain('lg:grid-cols-5');

    const el = fixture.nativeElement as HTMLElement;
    const primeraBarra = el.querySelector('app-barra-progreso') as HTMLElement;
    expect(primeraBarra.querySelector('.bg-progreso-fabricado')).toBeNull();
    const barraHoy = primeraBarra.querySelector('.bg-progreso-hoy') as HTMLElement;
    expect(barraHoy.style.left).toBe('0%');
    expect(barraHoy.style.width).toBe('7%');
  });

  it('oculta texto de Cerrar estación y exige mantener presionado 2 segundos el candado discreto', () => {
    jest.useFakeTimers();
    try {
      const fixture = TestBed.createComponent(EntregaPantallaCompletaComponent);
      fixture.componentRef.setInput('vista', vistaMock);
      fixture.componentRef.setInput('mostrarCerrarEstacion', true);
      const emitSpy = jest.spyOn(fixture.componentInstance.cerrarEstacion, 'emit');
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(el.textContent).not.toContain('Cerrar estación');

      const btnCandado = el.querySelector(
        'button[aria-label*="cerrar estación"]',
      ) as HTMLButtonElement | null;
      expect(btnCandado).not.toBeNull();

      // Un toque breve NO debe cerrar ni emitir
      fixture.componentInstance.iniciarPresionCierre({
        pointerType: 'mouse',
        button: 0,
      } as PointerEvent);
      jest.advanceTimersByTime(1000);
      fixture.componentInstance.cancelarPresionCierre();
      jest.advanceTimersByTime(1500);
      expect(emitSpy).not.toHaveBeenCalled();

      // Mantener presionado 2 segundos completos SÍ emite cerrarEstacion
      fixture.componentInstance.iniciarPresionCierre({
        pointerType: 'touch',
        button: 0,
      } as PointerEvent);
      expect(fixture.componentInstance.presionandoCierre()).toBe(true);
      jest.advanceTimersByTime(2000);
      expect(emitSpy).toHaveBeenCalledTimes(1);
      expect(fixture.componentInstance.presionandoCierre()).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});
