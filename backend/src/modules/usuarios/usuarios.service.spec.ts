import { BadRequestException, ForbiddenException } from '@nestjs/common';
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
    find: jest.Mock;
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
      find: jest.fn().mockResolvedValue([]),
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

  it('permite que un ADMIN cree/edite otro ADMIN pero oculta y protege a usuarios con rol de Sistemas', async () => {
    const solicitanteAdmin = {
      id: '99999999-9999-4999-8999-999999999999',
      permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
    };
    const solicitanteSysadmin = {
      id: '88888888-8888-4888-8888-888888888888',
      permisos: [...PERMISOS_POR_ROL_BASE.SYSADMIN],
    };

    const usuarioSysadmin = {
      id: '10101010-1010-4010-8010-101010101010',
      nombre: 'Sysadmin',
      usuario: 'sysadmin',
      rolId: 'aaaa1111-1111-4111-8111-111111111111',
      activo: true,
      rol: {
        id: 'aaaa1111-1111-4111-8111-111111111111',
        nombre: ROLES_BASE.SYSADMIN,
        permisos: [...PERMISOS_POR_ROL_BASE.SYSADMIN],
      },
    };
    const otroAdmin = {
      id: '20202020-2020-4020-8020-202020202020',
      nombre: 'Otro Admin',
      usuario: 'admin2',
      rolId: 'bbbb2222-2222-4222-8222-222222222222',
      activo: true,
      tokenVersion: 1,
      rol: {
        id: 'bbbb2222-2222-4222-8222-222222222222',
        nombre: ROLES_BASE.ADMIN,
        permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
      },
    };

    // Listar: ADMIN no ve SYSADMIN; SYSADMIN ve a todos
    usuarioRepo.find.mockResolvedValue([usuarioSysadmin, otroAdmin]);
    const listaAdmin = await service.listar(true, solicitanteAdmin);
    expect(listaAdmin.map((u) => u.id)).toEqual([otroAdmin.id]);
    const listaSys = await service.listar(true, solicitanteSysadmin);
    expect(listaSys.map((u) => u.id)).toEqual([usuarioSysadmin.id, otroAdmin.id]);

    // ADMIN puede editar a otro ADMIN
    usuarioRepo.findOne.mockResolvedValue(otroAdmin);
    usuarioRepo.findOneOrFail.mockResolvedValue(otroAdmin);
    await expect(
      service.actualizar(otroAdmin.id, { nombre: 'Admin Editado' }, solicitanteAdmin),
    ).resolves.toBeDefined();

    // ADMIN no puede crear usuario con rol SYSADMIN
    rolRepo.findOne.mockResolvedValue({ ...usuarioSysadmin.rol, activo: true });
    await expect(
      service.crear(
        {
          nombre: 'Nuevo Sys',
          usuario: 'nuevosys',
          password: 'PasswordMuySegura2026!',
          pin: '1234',
          rolId: usuarioSysadmin.rolId,
        },
        solicitanteAdmin,
      ),
    ).rejects.toThrow(ForbiddenException);

    // ADMIN no puede editar, desactivar ni revocar sesiones de SYSADMIN
    usuarioRepo.findOne.mockResolvedValue(usuarioSysadmin);
    await expect(
      service.actualizar(usuarioSysadmin.id, { nombre: 'Hack' }, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.desactivar(usuarioSysadmin.id, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.revocarSesiones(usuarioSysadmin.id, undefined, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);
  });
});
