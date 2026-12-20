import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import { PERMISOS_POR_ROL_BASE } from '../../common/constants/permisos.constants';
import { Rol, Usuario } from '../../database/entities';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService (validación dinámica por permisos del rol)', () => {
  let service: UsuariosService;
  let rolRepo: { findOne: jest.Mock };
  let usuarioRepo: {
    createQueryBuilder: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    findOneOrFail: jest.Mock;
  };

  beforeEach(() => {
    rolRepo = { findOne: jest.fn() };
    const qbMock = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
      getMany: jest.fn().mockResolvedValue([]),
    };
    usuarioRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qbMock),
      create: jest.fn((x: unknown) => x),
      findOne: jest.fn(),
      save: jest.fn(async (x: Record<string, unknown>) => ({
        ...x,
        id: (x.id as string | undefined) ?? '11111111-1111-4111-8111-111111111111',
      })),
      findOneOrFail: jest.fn(async () => ({
        id: '11111111-1111-4111-8111-111111111111',
        nombre: 'PC Centro Producción',
        usuario: 'planta',
        rolId: '22222222-2222-4222-8222-222222222222',
        rol: {
          nombre: ROLES_BASE.ESTACION_PLANTA,
          permisos: PERMISOS_POR_ROL_BASE.ESTACION_PLANTA,
        },
        activo: true,
      })),
    };

    service = new UsuariosService(
      usuarioRepo as unknown as Repository<Usuario>,
      rolRepo as unknown as Repository<Rol>,
    );
  });

  it('permite crear usuario ESTACION_PLANTA sin PIN guardando pinHash=null', async () => {
    rolRepo.findOne.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      nombre: ROLES_BASE.ESTACION_PLANTA,
      permisos: PERMISOS_POR_ROL_BASE.ESTACION_PLANTA,
      activo: true,
    });

    await service.crear({
      nombre: 'PC Centro Producción',
      usuario: 'planta',
      password: 'PlantaPassword2026!',
      rolId: '22222222-2222-4222-8222-222222222222',
    });

    expect(usuarioRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario: 'planta',
        pinHash: null,
      }),
    );
  });

  it('exige PIN al crear un operario con permiso CARGAR_AVANCES_PLANTA', async () => {
    rolRepo.findOne.mockResolvedValue({
      id: '33333333-3333-4333-8333-333333333333',
      nombre: ROLES_BASE.PRODUCCION,
      permisos: PERMISOS_POR_ROL_BASE.PRODUCCION,
      activo: true,
    });

    await expect(
      service.crear({
        nombre: 'Juan Pérez',
        rolId: '33333333-3333-4333-8333-333333333333',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('incrementa tokenVersion al cambiar contraseña o revocar sesiones de un usuario', async () => {
    const usuarioExistente = {
      id: '44444444-4444-4444-8444-444444444444',
      nombre: 'Admin',
      usuario: 'admin',
      rolId: '22222222-2222-4222-8222-222222222222',
      activo: true,
      tokenVersion: 1,
      rol: {
        nombre: ROLES_BASE.ADMIN,
        permisos: PERMISOS_POR_ROL_BASE.ADMIN,
      },
    };
    usuarioRepo.findOne.mockResolvedValue(usuarioExistente);

    await service.actualizar(
      usuarioExistente.id,
      { password: 'NuevaClaveSegura2026!' },
      '99999999-9999-4999-8999-999999999999',
    );
    expect(usuarioExistente.tokenVersion).toBe(2);

    const res = await service.revocarSesiones(usuarioExistente.id);
    expect(res).toEqual({ ok: true, usuario: 'Admin' });
    expect(usuarioExistente.tokenVersion).toBe(3);
  });
});
