import { BadRequestException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { EventosService } from '../eventos/eventos.service';
import { PedidosService } from '../pedidos/pedidos.service';
import { DespachosService } from './despachos.service';

describe('DespachosService (lock pesimista y tope en reactivación)', () => {
  const crearServicio = (manager: Partial<EntityManager>) => {
    const dataSource = {
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<unknown>) =>
        cb(manager as EntityManager),
      ),
    } as unknown as DataSource;

    const pedidosService = {
      recalcularEstadoEnTransaccion: jest.fn().mockResolvedValue(undefined),
    } as unknown as PedidosService;

    return new DespachosService(
      dataSource,
      pedidosService,
      new EventosService(),
    );
  };

  it('rechaza reactivar un despacho si excede la cantidad pedida del ítem', async () => {
    const qb = {
      setLock: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 'item-1',
        cantidadPedida: 100,
        despachos: [{ cantidad: 80, activo: true }],
      }),
    };

    const service = crearServicio({
      findOne: jest.fn().mockResolvedValue({
        id: 'desp-1',
        pedidoItemId: 'item-1',
        cantidad: 30,
        activo: false,
        pedidoItem: { pedidoId: 'ped-1' },
      }),
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    });

    await expect(service.reactivar('desp-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(qb.setLock).toHaveBeenCalledWith('pessimistic_write');
  });
});
