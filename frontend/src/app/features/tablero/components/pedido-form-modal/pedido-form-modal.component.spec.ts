import { TestBed } from '@angular/core/testing';
import { PedidoResumenDto } from '../../../../core/models/api.models';
import { ApiService } from '../../../../core/services/api.service';
import { PedidoFormModalComponent } from './pedido-form-modal.component';

const crearPedidoMock = (codigo: string): PedidoResumenDto => ({
  id: 'ped-1',
  codigo,
  cliente: { id: 'cli-1', nombre: 'EDEMSA' },
  estado: { id: 'est-1', nombre: 'ABIERTO' },
  creadoPor: { id: 'usr-1', nombre: 'Admin' },
  fechaInicio: '2026-12-15',
  fechaEntrega: '2026-12-20',
  metaTipo: null,
  metaFecha: null,
  ordenPlanta: null,
  observaciones: 'Urgente',
  activo: true,
  creadoEn: '2026-12-15T10:00:00.000Z',
  actualizadoEn: '2026-12-15T10:00:00.000Z',
  items: [
    {
      id: 'item-1',
      productoId: 'prod-1',
      productoNombre: 'Tapa A',
      unidadesPorBulto: 50,
      cantidadPedida: 500,
      metaCantidad: null,
      fabricado: 0,
      fabricadoHoy: 0,
      despachado: 0,
      listoEnPlanta: 0,
      pendienteFabricar: 500,
      porcentajeFabricado: 0,
      porcentajeDespachado: 0,
      ultimoAvanceEn: null,
      objetivoHoy: null,
    },
  ],
  resumen: {
    totalPedido: 500,
    totalFabricado: 0,
    totalFabricadoHoy: 0,
    totalDespachado: 0,
    totalListoEnPlanta: 0,
    totalPendienteFabricar: 500,
    porcentajeFabricado: 0,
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

describe('PedidoFormModalComponent', () => {
  let apiMock: { crearPedido: jest.Mock; actualizarPedido: jest.Mock };

  beforeEach(async () => {
    apiMock = {
      crearPedido: jest.fn().mockResolvedValue(crearPedidoMock('1045')),
      actualizarPedido: jest.fn().mockResolvedValue(crearPedidoMock('2045')),
    };

    await TestBed.configureTestingModule({
      imports: [PedidoFormModalComponent],
      providers: [{ provide: ApiService, useValue: apiMock }],
    }).compileComponents();
  });

  it('permite agregar y quitar líneas de productos en el FormArray', () => {
    const fixture = TestBed.createComponent(PedidoFormModalComponent);
    const comp = fixture.componentInstance;

    comp.agregarLinea({ productoId: '11111111-1111-4111-8111-111111111111', cantidadPedida: 500 });
    comp.agregarLinea({ productoId: '22222222-2222-4222-8222-222222222222', cantidadPedida: 300 });
    expect(comp.itemsArray.length).toBe(2);

    comp.quitarLinea(1);
    expect(comp.itemsArray.length).toBe(1);
    // No elimina la última línea restante
    comp.quitarLinea(0);
    expect(comp.itemsArray.length).toBe(1);
  });

  it('exige número de pedido obligatorio y solo numérico al crear', async () => {
    const fixture = TestBed.createComponent(PedidoFormModalComponent);
    fixture.componentRef.setInput('clientes', [{ id: 'cli-1', nombre: 'EDEMSA', observaciones: null, activo: true }]);
    fixture.componentRef.setInput('productos', [{ id: 'prod-1', nombre: 'Tapa A', unidadesPorBulto: 50, activo: true }]);
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.form.controls.codigo.errors).toEqual({ required: true });

    comp.form.controls.codigo.setValue('IF-1045');
    expect(comp.form.controls.codigo.errors).toEqual({ soloNumeros: true });

    comp.form.controls.codigo.setValue(' 1045 ');
    expect(comp.form.valid).toBe(true);

    await comp.guardar();
    expect(apiMock.crearPedido).toHaveBeenCalledWith(
      expect.objectContaining({
        codigo: '1045',
        clienteId: 'cli-1',
      }),
    );
  });

  it('permite editar el número de pedido a otro número y conserva códigos previos sin modificar', async () => {
    const fixture = TestBed.createComponent(PedidoFormModalComponent);
    fixture.componentRef.setInput('clientes', [{ id: 'cli-1', nombre: 'EDEMSA', observaciones: null, activo: true }]);
    fixture.componentRef.setInput('productos', [{ id: 'prod-1', nombre: 'Tapa A', unidadesPorBulto: 50, activo: true }]);
    fixture.componentRef.setInput('estados', [{ id: 'est-1', nombre: 'ABIERTO', descripcion: null, activo: true }]);
    fixture.componentRef.setInput('pedido', crearPedidoMock('IF-0001'));
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    // Sin cambiar el código anterior, permite guardar otros cambios sin enviar codigo
    expect(comp.form.valid).toBe(true);
    await comp.guardar();
    expect(apiMock.actualizarPedido).toHaveBeenCalledWith(
      'ped-1',
      expect.not.objectContaining({ codigo: expect.anything() }),
    );

    // Si se edita el código, exige solo números y lo envía en el PATCH
    comp.form.controls.codigo.setValue('ABC');
    expect(comp.form.controls.codigo.errors).toEqual({ soloNumeros: true });

    comp.form.controls.codigo.setValue('2045');
    expect(comp.form.valid).toBe(true);
    await comp.guardar();
    expect(apiMock.actualizarPedido).toHaveBeenLastCalledWith(
      'ped-1',
      expect.objectContaining({ codigo: '2045' }),
    );
  });

  it('calcula plazo, bultos y sugiere el siguiente producto libre', () => {
    const fixture = TestBed.createComponent(PedidoFormModalComponent);
    fixture.componentRef.setInput('clientes', [
      { id: 'cli-1', nombre: 'EDEMSA', observaciones: null, activo: true },
    ]);
    fixture.componentRef.setInput('productos', [
      { id: 'prod-1', nombre: 'Tapa A', unidadesPorBulto: 50, activo: true },
      { id: 'prod-2', nombre: 'Tapa B', unidadesPorBulto: 100, activo: true },
    ]);
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.form.controls.fechaInicio.setValue('2026-12-15');
    comp.form.controls.fechaEntrega.setValue('2026-12-22');
    expect(comp.plazoResumen().diasCorridos).toBe(7);
    expect(comp.plazoResumen().diasHabiles).toBe(6);

    comp.itemsArray.at(0).controls.cantidadPedida.setValue(1500);
    expect(comp.infoBultosLinea(0)).toBe('30 bultos');

    expect(comp.hayProductosDisponibles()).toBe(true);
    comp.agregarLinea();
    expect(comp.itemsArray.at(1).controls.productoId.value).toBe('prod-2');
    expect(comp.hayProductosDisponibles()).toBe(false);
    expect(comp.totalesProductos().totalUnidades).toBe(2500);
  });

  it('no marca Listo para guardar si Puntual del día no tiene ningún monto objetivo', () => {
    const fixture = TestBed.createComponent(PedidoFormModalComponent);
    fixture.componentRef.setInput('clientes', [
      { id: 'cli-1', nombre: 'EDEMSA', observaciones: null, activo: true },
    ]);
    fixture.componentRef.setInput('productos', [
      { id: 'prod-1', nombre: 'Tapa A', unidadesPorBulto: 50, activo: true },
    ]);
    fixture.componentRef.setInput('abierto', true);
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.form.controls.codigo.setValue('1234');
    expect(comp.mensajeEstadoFormulario().listo).toBe(true);
    expect(comp.puedeGuardar()).toBe(true);

    comp.form.controls.metaTipo.setValue('HOY');
    expect(comp.faltaObjetivoHoy()).toBe(true);
    expect(comp.mensajeEstadoFormulario().listo).toBe(false);
    expect(comp.puedeGuardar()).toBe(false);

    comp.itemsArray.at(0).controls.metaCantidad.setValue(250);
    expect(comp.faltaObjetivoHoy()).toBe(false);
    expect(comp.mensajeEstadoFormulario().listo).toBe(true);
    expect(comp.puedeGuardar()).toBe(true);
  });

  it('oculta el cartel de error al modificar el formulario o después de 5 segundos', async () => {
    jest.useFakeTimers();
    try {
      apiMock.crearPedido.mockRejectedValueOnce({
        error: { message: 'Ya existe un pedido con el número "1234".' },
      });

      const fixture = TestBed.createComponent(PedidoFormModalComponent);
      fixture.componentRef.setInput('clientes', [
        { id: 'cli-1', nombre: 'EDEMSA', observaciones: null, activo: true },
      ]);
      fixture.componentRef.setInput('productos', [
        { id: 'prod-1', nombre: 'Tapa A', unidadesPorBulto: 50, activo: true },
      ]);
      fixture.componentRef.setInput('abierto', true);
      fixture.detectChanges();

      const comp = fixture.componentInstance;
      comp.form.controls.codigo.setValue('1234');
      await comp.guardar();
      expect(comp.error()).toContain('1234');

      // Al corregir el número, el error desaparece de inmediato
      comp.form.controls.codigo.setValue('1235');
      expect(comp.error()).toBeNull();

      // Si vuelve a fallar y no se toca nada, desaparece automáticamente a los 5 segundos
      apiMock.crearPedido.mockRejectedValueOnce({
        error: { message: 'Error temporal' },
      });
      await comp.guardar();
      expect(comp.error()).toBe('Error temporal');

      jest.advanceTimersByTime(5000);
      expect(comp.error()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
