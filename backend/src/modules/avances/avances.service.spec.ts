jest.mock('../auth/auth.service', () => ({ AuthService: jest.fn() }));

import { BadRequestException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AvanceProduccion, Usuario } from '../../database/entities';
import { AuthService } from '../auth/auth.service';
import { EventosService } from '../eventos/eventos.service';
import { AvancesService } from './avances.service';

describe('AvancesService (tope máximo de fabricación)', () => {
  const crearServicioConManager = (manager: Partial<EntityManager>) => {
    const dataSource = {
      transaction: jest.fn(async (cb: (m: EntityManager) => Promise<unknown>) =>
        cb(manager as EntityManager),
      ),
    } as unknown as DataSource;

    const authService = {
      verificarPinToken: jest.fn().mockReturnValue({ sub: 'usr-1' }),
    } as unknown as AuthService;

    const eventosService = new EventosService();
    return new AvancesService(dataSource, authService, eventosService);
  };

  const crearQueryBuilder = (item: unknown) => ({
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(item),
  });

  it('rechaza cargar más unidades que las pendientes de fabricar', async () => {
    const qb = crearQueryBuilder({
      id: 'item-1',
      pedidoId: 'ped-1',
      cantidadPedida: 100,
      pedido: { activo: true, estado: { nombre: 'ABIERTO' } },
      avances: [{ cantidad: 70, activo: true }],
    });

    const service = crearServicioConManager({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    });

    await expect(
      service.registrarDesdePlanta({
        pedidoItemId: 'item-1',
        cantidad: 31,
        pinToken: 'tok',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza cargar avances cuando el producto ya alcanzó el 100%', async () => {
    const qb = crearQueryBuilder({
      id: 'item-1',
      pedidoId: 'ped-1',
      cantidadPedida: 100,
      pedido: { activo: true, estado: { nombre: 'ABIERTO' } },
      avances: [{ cantidad: 100, activo: true }],
    });

    const service = crearServicioConManager({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    });

    await expect(
      service.registrarDesdePlanta({
        pedidoItemId: 'item-1',
        cantidad: 1,
        pinToken: 'tok',
      }),
    ).rejects.toThrow('100%');
  });

  it('permite cargar exactamente las unidades restantes para completar el producto', async () => {
    const qb = crearQueryBuilder({
      id: 'item-1',
      pedidoId: 'ped-1',
      cantidadPedida: 100,
      pedido: { activo: true, estado: { nombre: 'ABIERTO' } },
      avances: [{ cantidad: 70, activo: true }],
    });

    const saveSpy = jest.fn().mockResolvedValue({ id: 'av-1', cantidad: 30 });
    const service = crearServicioConManager({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest.fn().mockResolvedValue({ id: 'usr-1', activo: true } as Usuario),
      create: jest.fn((_, data) => data as AvanceProduccion),
      save: saveSpy,
    });

    const res = await service.registrarDesdePlanta({
      pedidoItemId: 'item-1',
      cantidad: 30,
      pinToken: 'tok',
    });

    expect(res.cantidad).toBe(30);
    expect(saveSpy).toHaveBeenCalled();
  });
});
