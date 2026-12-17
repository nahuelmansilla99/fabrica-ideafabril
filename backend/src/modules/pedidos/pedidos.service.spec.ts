import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { fechaHoyArgentinaISO } from '../../common/utils/fechas.util';
import { Cliente, Estado, Pedido, PedidoItem, Producto } from '../../database/entities';
import { EventosService } from '../eventos/eventos.service';
import { PedidosService } from './pedidos.service';

describe('PedidosService (alertas, objetivos diarios y recálculo de despachos)', () => {
  let service: PedidosService;
  let mockQueryBuilder: {
    innerJoinAndSelect: jest.Mock;
    leftJoinAndSelect: jest.Mock;
    andWhere: jest.Mock;
    getMany: jest.Mock;
  };

  beforeEach(() => {
    mockQueryBuilder = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
    };

    const pedidoRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    } as unknown as Repository<Pedido>;

    const estadoRepo = {} as unknown as Repository<Estado>;
    const dataSource = {} as unknown as DataSource;
    const eventosService = new EventosService();

    service = new PedidosService(dataSource, pedidoRepo, estadoRepo, eventosService);
  });

  it('calcula totales multi-producto e ignora avances/despachos anulados (activo=false)', async () => {
    const hoy = new Date();
    const hoyISO = fechaHoyArgentinaISO(hoy);
    const en5Dias = new Date(hoy.getTime() + 5 * 86_400_000).toISOString().slice(0, 10);
    const hace2Dias = new Date(hoy.getTime() - 2 * 86_400_000).toISOString().slice(0, 10);

    mockQueryBuilder.getMany.mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111111',
        codigo: 'IF-0001',
        cliente: { id: '22222222-2222-4222-8222-222222222222', nombre: 'EDEMSA' },
        estado: { id: '33333333-3333-4333-8333-333333333333', nombre: 'PARCIAL' },
        creadoPor: { id: '44444444-4444-4444-8444-444444444444', nombre: 'Admin' },
        fechaInicio: hace2Dias,
        fechaEntrega: en5Dias,
        metaTipo: 'HOY',
        metaFecha: hoyISO,
        observaciones: null,
        activo: true,
        creadoEn: hoy,
        actualizadoEn: hoy,
        items: [
          {
            id: '55555555-5555-4555-8555-555555555555',
            productoId: '66666666-6666-4666-8666-666666666666',
            producto: { nombre: 'Tapa rectangular', unidadesPorBulto: 50 },
            cantidadPedida: 1000,
            metaCantidad: 50,
            activo: true,
            avances: [
              { cantidad: 400, activo: true, creadoEn: new Date(hoy.getTime() - 86_400_000) },
              { cantidad: 999, activo: false, creadoEn: hoy },
              { cantidad: 50, activo: true, creadoEn: hoy },
            ],
            despachos: [
              { cantidad: 300, activo: true },
              { cantidad: 200, activo: false },
            ],
          },
        ],
      },
    ]);

    const resultado = await service.listar();
    expect(resultado).toHaveLength(1);
    const item = resultado[0].items[0];
    expect(item.fabricado).toBe(450);
    expect(item.fabricadoHoy).toBe(50);
    expect(item.despachado).toBe(300);
    expect(item.listoEnPlanta).toBe(150);
    expect(item.pendienteFabricar).toBe(550);
    expect(item.objetivoHoy?.cumplido).toBe(true);
    expect(item.objetivoHoy?.faltanteHoy).toBe(0);
    expect(resultado[0].resumen.alerta).toBe('PARCIAL');
  });

  it('marca como VENCIDO un pedido con fecha de entrega pasada', async () => {
    const hoy = new Date();
    const hace3Dias = new Date(hoy.getTime() - 3 * 86_400_000).toISOString().slice(0, 10);
    const hace1Dia = new Date(hoy.getTime() - 86_400_000).toISOString().slice(0, 10);

    mockQueryBuilder.getMany.mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111112',
        codigo: 'IF-0002',
        cliente: { id: '22222222-2222-4222-8222-222222222222', nombre: 'EDEA' },
        estado: { id: '33333333-3333-4333-8333-333333333334', nombre: 'ABIERTO' },
        creadoPor: { id: '44444444-4444-4444-8444-444444444444', nombre: 'Admin' },
        fechaInicio: hace3Dias,
        fechaEntrega: hace1Dia,
        metaTipo: null,
        metaFecha: null,
        observaciones: null,
        activo: true,
        creadoEn: hoy,
        actualizadoEn: hoy,
        items: [
          {
            id: '55555555-5555-4555-8555-555555555556',
            productoId: '66666666-6666-4666-8666-666666666667',
            producto: { nombre: 'Tapa capilla', unidadesPorBulto: 40 },
            cantidadPedida: 500,
            metaCantidad: null,
            activo: true,
            avances: [{ cantidad: 100, activo: true, creadoEn: hoy }],
            despachos: [],
          },
        ],
      },
    ]);

    const resultado = await service.listar();
    expect(resultado[0].resumen.alerta).toBe('VENCIDO');
    expect(resultado[0].resumen.requiereAtencion).toBe(true);
  });

  it('actualiza estadoId con manager.update al pasar de ABIERTO a DESPACHADO', async () => {
    const updateSpy = jest.fn().mockResolvedValue(undefined);
    const itemsQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        { cantidadPedida: 100, despachos: [{ cantidad: 100 }] },
      ]),
    };

    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'ped-1',
          estado: { id: 'est-abierto', nombre: 'ABIERTO' },
        })
        .mockResolvedValueOnce({
          id: 'est-despachado',
          nombre: 'DESPACHADO',
        }),
      createQueryBuilder: jest.fn().mockReturnValue(itemsQb),
      update: updateSpy,
    } as unknown as EntityManager;

    await service.recalcularEstadoEnTransaccion(manager, 'ped-1');

    expect(updateSpy).toHaveBeenCalledWith(
      Pedido,
      { id: 'ped-1' },
      { estadoId: 'est-despachado', ordenPlanta: null },
    );
  });

  it('resuelve la vista de planta respetando el orden manual y saltando pedidos terminados', () => {
    const crearResumen = (
      id: string,
      codigo: string,
      ordenPlanta: number | null,
      pendiente: number,
      fechaEntrega: string,
    ) => ({
      id,
      codigo,
      cliente: { id: 'c1', nombre: `Cliente ${codigo}` },
      estado: { id: 'e1', nombre: 'ABIERTO' },
      creadoPor: { id: 'u1', nombre: 'Admin' },
      fechaInicio: '2026-12-01',
      fechaEntrega,
      metaTipo: null,
      metaFecha: null,
      ordenPlanta,
      observaciones: null,
      activo: true,
      creadoEn: '2026-12-01T10:00:00.000Z',
      actualizadoEn: '2026-12-01T10:00:00.000Z',
      items: [],
      resumen: {
        totalPedido: 100,
        totalFabricado: 100 - pendiente,
        totalFabricadoHoy: 0,
        totalDespachado: 0,
        totalListoEnPlanta: 100 - pendiente,
        totalPendienteFabricar: pendiente,
        porcentajeFabricado: 100 - pendiente,
        porcentajeDespachado: 0,
        diasRestantes: 3,
        ultimoAvanceEn: null,
        objetivoHoy: null,
        alerta: pendiente === 0 ? ('LISTO_PARA_DESPACHAR' as const) : ('EN_PRODUCCION' as const),
        etiquetaAlerta: pendiente === 0 ? 'Listo para despachar' : 'En producción',
        motivoAlerta: null,
        requiereAtencion: false,
      },
    });

    // El #1 ya terminó producción (pendiente 0), debe pasar automáticamente al #2
    const vista = service.resolverVistaPlanta([
      crearResumen('p-urgente', 'IF-0001', null, 80, '2026-12-10'),
      crearResumen('p-uno', 'IF-0002', 1, 0, '2026-12-20'),
      crearResumen('p-dos', 'IF-0003', 2, 50, '2026-12-22'),
      crearResumen('p-tres', 'IF-0004', 3, 30, '2026-12-25'),
    ]);

    expect(vista.origenSeleccion).toBe('COLA_MANUAL');
    expect(vista.pedidoActual?.id).toBe('p-dos');
    expect(vista.siguientes.map((p) => p.id)).toEqual(['p-tres']);
    expect(vista.resumen.enCola).toBe(2);
  });

  it('usa el pedido más urgente como respaldo cuando no hay cola manual configurada', () => {
    const crearResumen = (id: string, codigo: string, fechaEntrega: string) => ({
      id,
      codigo,
      cliente: { id: 'c1', nombre: `Cliente ${codigo}` },
      estado: { id: 'e1', nombre: 'ABIERTO' },
      creadoPor: { id: 'u1', nombre: 'Admin' },
      fechaInicio: '2026-12-01',
      fechaEntrega,
      metaTipo: null,
      metaFecha: null,
      ordenPlanta: null,
      observaciones: null,
      activo: true,
      creadoEn: '2026-12-01T10:00:00.000Z',
      actualizadoEn: '2026-12-01T10:00:00.000Z',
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
        diasRestantes: 1,
        ultimoAvanceEn: null,
        objetivoHoy: null,
        alerta: 'EN_RIESGO' as const,
        etiquetaAlerta: 'En riesgo',
        motivoAlerta: 'Faltan unidades',
        requiereAtencion: true,
      },
    });

    const vista = service.resolverVistaPlanta([
      crearResumen('p-mas-urgente', 'IF-0010', '2026-12-16'),
      crearResumen('p-despues', 'IF-0011', '2026-12-20'),
    ]);

    expect(vista.origenSeleccion).toBe('RESPALDO_URGENTE');
    expect(vista.pedidoActual?.id).toBe('p-mas-urgente');
    expect(vista.siguientes).toHaveLength(0);
    expect(vista.resumen.enCola).toBe(0);
  });

  it('no infla el porcentaje total del pedido al 100% si un ítem tiene excedente y otro sigue incompleto', async () => {
    const hoy = new Date();
    const en5Dias = new Date(hoy.getTime() + 5 * 86_400_000).toISOString().slice(0, 10);
    const hace1Dia = new Date(hoy.getTime() - 86_400_000).toISOString().slice(0, 10);

    mockQueryBuilder.getMany.mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111199',
        codigo: 'IF-0099',
        cliente: { id: 'c1', nombre: 'EDEMSA' },
        estado: { id: 'e1', nombre: 'ABIERTO' },
        creadoPor: { id: 'u1', nombre: 'Admin' },
        fechaInicio: hace1Dia,
        fechaEntrega: en5Dias,
        metaTipo: null,
        metaFecha: null,
        ordenPlanta: null,
        observaciones: null,
        activo: true,
        creadoEn: hoy,
        actualizadoEn: hoy,
        items: [
          {
            id: 'i1',
            productoId: 'pr1',
            producto: { nombre: 'Tapa A', unidadesPorBulto: 44 },
            cantidadPedida: 100,
            metaCantidad: null,
            activo: true,
            avances: [{ cantidad: 500, activo: true, creadoEn: hoy }],
            despachos: [],
          },
          {
            id: 'i2',
            productoId: 'pr2',
            producto: { nombre: 'Tapa B', unidadesPorBulto: 15 },
            cantidadPedida: 300,
            metaCantidad: null,
            activo: true,
            avances: [{ cantidad: 30, activo: true, creadoEn: hoy }],
            despachos: [],
          },
        ],
      },
    ]);

    const [pedido] = await service.listar();
    // Solo computa 100 del ítem 1 + 30 del ítem 2 = 130 / 400 = 33%
    expect(pedido.resumen.totalFabricado).toBe(130);
    expect(pedido.resumen.totalPendienteFabricar).toBe(270);
    expect(pedido.resumen.porcentajeFabricado).toBe(33);
  });

  it('crea un pedido con el número de pedido ingresado por el usuario', async () => {
    const createSpy = jest.fn((_entity, data) => data);
    const saveSpy = jest.fn(async (entity, data) => {
      if (entity === Pedido) {
        return { ...data, id: 'ped-nuevo-1' };
      }
      return data;
    });
    const manager = {
      findOne: jest.fn(async (entity) => {
        if (entity === Pedido) return null;
        if (entity === Cliente) return { id: 'cli-1', nombre: 'EDEMSA', activo: true };
        if (entity === Estado) return { id: 'est-1', nombre: 'ABIERTO', activo: true };
        return null;
      }),
      find: jest.fn(async (entity) => {
        if (entity === Producto) return [{ id: 'prod-1', nombre: 'Tapa A', activo: true }];
        return [];
      }),
      create: createSpy,
      save: saveSpy,
    } as unknown as EntityManager;

    const dataSource = {
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<string>) => cb(manager)),
    } as unknown as DataSource;

    const pedidoRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    } as unknown as Repository<Pedido>;
    const eventosService = new EventosService();
    const servicioTx = new PedidosService(
      dataSource,
      pedidoRepo,
      {} as unknown as Repository<Estado>,
      eventosService,
    );
    const detalleMock = { id: 'ped-nuevo-1', codigo: '45890' } as never;
    jest.spyOn(servicioTx, 'obtenerDetalle').mockResolvedValue(detalleMock);

    const resultado = await servicioTx.crear(
      {
        codigo: ' 45890 ',
        clienteId: 'cli-1',
        fechaInicio: '2026-12-15',
        fechaEntrega: '2026-12-20',
        items: [{ productoId: 'prod-1', cantidadPedida: 100 }],
      },
      'user-1',
    );

    expect(createSpy).toHaveBeenCalledWith(
      Pedido,
      expect.objectContaining({ codigo: '45890', clienteId: 'cli-1' }),
    );
    expect(saveSpy).toHaveBeenCalledWith(
      PedidoItem,
      expect.arrayContaining([expect.objectContaining({ pedidoId: 'ped-nuevo-1' })]),
    );
    expect(resultado).toBe(detalleMock);
  });

  it('rechaza crear un pedido con número no numérico o duplicado', async () => {
    await expect(
      service.crear(
        {
          codigo: 'IF-123',
          clienteId: 'cli-1',
          fechaInicio: '2026-12-15',
          fechaEntrega: '2026-12-20',
          items: [{ productoId: 'prod-1', cantidadPedida: 100 }],
        },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);

    const manager = {
      findOne: jest.fn().mockResolvedValue({ id: 'ped-existente', codigo: '9001' }),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<string>) => cb(manager)),
    } as unknown as DataSource;
    const servicioTx = new PedidosService(
      dataSource,
      {} as unknown as Repository<Pedido>,
      {} as unknown as Repository<Estado>,
      new EventosService(),
    );

    await expect(
      servicioTx.crear(
        {
          codigo: '9001',
          clienteId: 'cli-1',
          fechaInicio: '2026-12-15',
          fechaEntrega: '2026-12-20',
          items: [{ productoId: 'prod-1', cantidadPedida: 100 }],
        },
        'user-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('permite actualizar el número de pedido y rechaza duplicados o letras', async () => {
    const pedidoExistente = {
      id: 'ped-1',
      codigo: '1001',
      clienteId: 'cli-1',
      estadoId: 'est-1',
      fechaInicio: '2026-12-15',
      fechaEntrega: '2026-12-20',
      metaTipo: null,
      metaFecha: null,
      observaciones: null,
      activo: true,
      items: [],
    };
    const saveSpy = jest.fn(async (_entity, data) => data);
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(pedidoExistente)
        .mockResolvedValueOnce(null),
      save: saveSpy,
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<void>) => cb(manager)),
    } as unknown as DataSource;
    const servicioTx = new PedidosService(
      dataSource,
      {} as unknown as Repository<Pedido>,
      {} as unknown as Repository<Estado>,
      new EventosService(),
    );
    jest.spyOn(servicioTx, 'obtenerDetalle').mockResolvedValue({ id: 'ped-1', codigo: '2002' } as never);

    await servicioTx.actualizar('ped-1', { codigo: ' 2002 ' });
    expect(saveSpy).toHaveBeenCalledWith(Pedido, expect.objectContaining({ codigo: '2002' }));

    const managerDuplicado = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({ ...pedidoExistente, codigo: '1001' })
        .mockResolvedValueOnce({ id: 'ped-otro', codigo: '3003' }),
    } as unknown as EntityManager;
    const dataSourceDuplicado = {
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<void>) => cb(managerDuplicado)),
    } as unknown as DataSource;
    const servicioDuplicado = new PedidosService(
      dataSourceDuplicado,
      {} as unknown as Repository<Pedido>,
      {} as unknown as Repository<Estado>,
      new EventosService(),
    );

    await expect(servicioDuplicado.actualizar('ped-1', { codigo: '3003' })).rejects.toThrow(
      ConflictException,
    );

    const managerInvalido = {
      findOne: jest.fn().mockResolvedValueOnce({ ...pedidoExistente, codigo: '1001' }),
    } as unknown as EntityManager;
    const servicioInvalido = new PedidosService(
      {
        transaction: jest.fn(async (cb: (m: EntityManager) => Promise<void>) => cb(managerInvalido)),
      } as unknown as DataSource,
      {} as unknown as Repository<Pedido>,
      {} as unknown as Repository<Estado>,
      new EventosService(),
    );

    await expect(servicioInvalido.actualizar('ped-1', { codigo: '12A' })).rejects.toThrow(
      BadRequestException,
    );
  });
});
