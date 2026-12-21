import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ESTADOS_BASE } from '../../common/constants/dominio.constants';
import { Estado, Pedido } from '../../database/entities';
import { EstadosService } from './estados.service';

describe('EstadosService (protección de estados base)', () => {
  let service: EstadosService;
  let estadoRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let pedidoRepo: { count: jest.Mock };

  const estadoAbierto: Estado = {
    id: '11111111-1111-4111-8111-111111111111',
    nombre: ESTADOS_BASE.ABIERTO,
    descripcion: 'Abierto',
    activo: true,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    pedidos: [],
  };

  const estadoCustom: Estado = {
    id: '22222222-2222-4222-8222-222222222222',
    nombre: 'PAUSADO',
    descripcion: 'En espera',
    activo: true,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    pedidos: [],
  };

  beforeEach(() => {
    estadoRepo = {
      find: jest.fn().mockResolvedValue([estadoAbierto, estadoCustom]),
      findOne: jest.fn(),
      create: jest.fn((x: Partial<Estado>) => ({ ...x })),
      save: jest.fn(async (x: Estado) => x),
    };
    pedidoRepo = { count: jest.fn().mockResolvedValue(0) };
    service = new EstadosService(
      estadoRepo as unknown as Repository<Estado>,
      pedidoRepo as unknown as Repository<Pedido>,
    );
  });

  it('marca los estados base como protegido=true y los personalizados como protegido=false', async () => {
    const lista = await service.listar(true);
    expect(lista.find((e) => e.id === estadoAbierto.id)?.protegido).toBe(true);
    expect(lista.find((e) => e.id === estadoCustom.id)?.protegido).toBe(false);
  });

  it('impide renombrar o desactivar estados base pero permite editar su descripción', async () => {
    estadoRepo.findOne.mockResolvedValue({ ...estadoAbierto });
    await expect(
      service.actualizar(estadoAbierto.id, { nombre: 'OTRO' }),
    ).rejects.toThrow(BadRequestException);

    estadoRepo.findOne.mockResolvedValue({ ...estadoAbierto });
    await expect(service.desactivar(estadoAbierto.id)).rejects.toThrow(
      BadRequestException,
    );

    estadoRepo.findOne.mockResolvedValue({ ...estadoAbierto });
    const actualizado = await service.actualizar(estadoAbierto.id, {
      descripcion: 'Nueva descripción',
    });
    expect(actualizado.descripcion).toBe('Nueva descripción');
  });

  it('permite desactivar un estado personalizado que no esté en uso', async () => {
    estadoRepo.findOne.mockResolvedValue({ ...estadoCustom });
    const desactivado = await service.desactivar(estadoCustom.id);
    expect(desactivado.activo).toBe(false);
  });
});
