jest.mock('../auth/auth.service', () => ({ AuthService: jest.fn() }));

import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { PERMISOS } from '../../common/constants/permisos.constants';
import { AuthService } from '../auth/auth.service';
import { EventosService } from '../eventos/eventos.service';
import { AvancesService } from './avances.service';

describe('AvancesService (tope máximo, concurrencia y permisos de imputación)', () => {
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
    setLock: jest.fn().mockReturnThis(),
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

    expect(qb.setLock).toHaveBeenCalledWith('pessimistic_write');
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
      findOne: jest.fn().mockResolvedValue({ id: 'usr-1', activo: true }),
      create: jest.fn(
        (_: unknown, data: unknown) => data,
      ) as unknown as EntityManager['create'],
      save: saveSpy,
    });

    const res = await service.registrarDesdePlanta({
      pedidoItemId: 'item-1',
      cantidad: 30,
      pinToken: 'tok',
    });

    expect(res.cantidad).toBe(30);
    expect(qb.setLock).toHaveBeenCalledWith('pessimistic_write');
    expect(saveSpy).toHaveBeenCalled();
  });

  it('impide que un operario sin GESTIONAR_PEDIDOS impute avances a nombre de otro usuario', async () => {
    const service = crearServicioConManager({});

    await expect(
      service.registrarDesdeOficina(
        {
          pedidoItemId: 'item-1',
          cantidad: 10,
          usuarioId: 'otro-usuario-id',
        },
        {
          id: 'mi-usuario-id',
          nombre: 'Operario',
          usuario: 'operario1',
          rolId: 'rol-1',
          rolNombre: 'PRODUCCION',
          permisos: [PERMISOS.CARGAR_AVANCES_PLANTA],
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('permite a un usuario con GESTIONAR_PEDIDOS imputar avances a nombre de un operario', async () => {
    const qb = crearQueryBuilder({
      id: 'item-1',
      pedidoId: 'ped-1',
      cantidadPedida: 100,
      pedido: { activo: true, estado: { nombre: 'ABIERTO' } },
      avances: [],
    });

    const saveSpy = jest.fn().mockResolvedValue({
      id: 'av-2',
      usuarioId: 'otro-usuario-id',
      cantidad: 20,
    });

    const service = crearServicioConManager({
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 'otro-usuario-id', activo: true }),
      create: jest.fn(
        (_: unknown, data: unknown) => data,
      ) as unknown as EntityManager['create'],
      save: saveSpy,
    });

    const res = await service.registrarDesdeOficina(
      {
        pedidoItemId: 'item-1',
        cantidad: 20,
        usuarioId: 'otro-usuario-id',
      },
      {
        id: 'admin-id',
        nombre: 'Admin',
        usuario: 'admin',
        rolId: 'rol-admin',
        rolNombre: 'ADMIN',
        permisos: [PERMISOS.GESTIONAR_PEDIDOS],
      },
    );

    expect(res.usuarioId).toBe('otro-usuario-id');
  });
});
