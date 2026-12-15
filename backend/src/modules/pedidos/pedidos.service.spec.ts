import { DataSource, EntityManager, Repository } from 'typeorm';
import { fechaHoyArgentinaISO } from '../../common/utils/fechas.util';
import { Estado, Pedido } from '../../database/entities';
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
      { estadoId: 'est-despachado' },
    );
  });
});
