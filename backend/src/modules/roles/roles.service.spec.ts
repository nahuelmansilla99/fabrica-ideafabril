import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import {
  PERMISOS,
  PERMISOS_POR_ROL_BASE,
} from '../../common/constants/permisos.constants';
import { Rol, Usuario } from '../../database/entities';
import { RolesService } from './roles.service';

describe('RolesService (RBAC puro por permisos)', () => {
  let service: RolesService;
  let rolRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let usuarioRepo: { count: jest.Mock };

  const rolSysadmin: Rol = {
    id: '11111111-1111-4111-8111-111111111111',
    nombre: ROLES_BASE.SYSADMIN,
    descripcion: 'Sistemas',
    permisos: [...PERMISOS_POR_ROL_BASE.SYSADMIN],
    activo: true,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    usuarios: [],
  };

  const rolAdmin: Rol = {
    id: '22222222-2222-4222-8222-222222222222',
    nombre: ROLES_BASE.ADMIN,
    descripcion: 'Dirección',
    permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
    activo: true,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    usuarios: [],
  };

  const rolProduccion: Rol = {
    id: '33333333-3333-4333-8333-333333333333',
    nombre: ROLES_BASE.PRODUCCION,
    descripcion: 'Operario',
    permisos: [...PERMISOS_POR_ROL_BASE.PRODUCCION],
    activo: true,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    usuarios: [],
  };

  const rolEstacion: Rol = {
    id: '44444444-4444-4444-8444-444444444444',
    nombre: ROLES_BASE.ESTACION_PLANTA,
    descripcion: 'Terminal',
    permisos: [...PERMISOS_POR_ROL_BASE.ESTACION_PLANTA],
    activo: true,
    creadoEn: new Date(),
    actualizadoEn: new Date(),
    usuarios: [],
  };

  const solicitanteAdmin = {
    rolId: rolAdmin.id,
    permisos: [...PERMISOS_POR_ROL_BASE.ADMIN],
  };

  const solicitanteSysadmin = {
    rolId: rolSysadmin.id,
    permisos: [...PERMISOS_POR_ROL_BASE.SYSADMIN],
  };

  beforeEach(() => {
    rolRepo = {
      find: jest.fn().mockResolvedValue([rolSysadmin, rolAdmin, rolProduccion, rolEstacion]),
      findOne: jest.fn(),
      create: jest.fn((data: Partial<Rol>) => ({ ...data })),
      save: jest.fn(async (data: Rol) => data),
    };
    usuarioRepo = {
      count: jest.fn().mockResolvedValue(0),
    };
    service = new RolesService(
      rolRepo as unknown as Repository<Rol>,
      usuarioRepo as unknown as Repository<Usuario>,
    );
  });

  it('marca editable=false para ADMIN y SYSADMIN cuando lista un ADMIN, y asignableAUsuarios=true para ADMIN', async () => {
    const lista = await service.listar(true, solicitanteAdmin);

    const sys = lista.find((r) => r.id === rolSysadmin.id)!;
    const adm = lista.find((r) => r.id === rolAdmin.id)!;
    const prod = lista.find((r) => r.id === rolProduccion.id)!;
    const est = lista.find((r) => r.id === rolEstacion.id)!;

    expect(sys.editable).toBe(false);
    expect(sys.asignableAUsuarios).toBe(false);
    expect(adm.editable).toBe(false);
    expect(adm.asignableAUsuarios).toBe(true);
    expect(prod.editable).toBe(true);
    expect(est.editable).toBe(true);
  });

  it('marca permisos de Sistemas y GESTIONAR_ROLES como no asignables para un ADMIN', () => {
    const catalogoAdmin = service.obtenerCatalogoPermisos(solicitanteAdmin);
    const noAsignables = catalogoAdmin
      .filter((p) => !p.asignable)
      .map((p) => p.codigo);

    expect(noAsignables).toEqual(
      expect.arrayContaining([
        PERMISOS.ADMINISTRAR_SISTEMA,
        PERMISOS.ADMINISTRAR_TERMINALES,
        PERMISOS.GESTIONAR_ESTADOS,
        PERMISOS.GESTIONAR_ROLES,
      ]),
    );
    expect(
      catalogoAdmin.find((p) => p.codigo === PERMISOS.ACCESO_ESTACION_PLANTA)?.asignable,
    ).toBe(true);
    expect(
      catalogoAdmin.find((p) => p.codigo === PERMISOS.REACTIVAR_REGISTROS)?.asignable,
    ).toBe(true);
  });

  it('impide que un ADMIN modifique o desactive los roles ADMIN o SYSADMIN', async () => {
    rolRepo.findOne.mockResolvedValue({ ...rolAdmin });
    await expect(
      service.actualizar(rolAdmin.id, { descripcion: 'Hack' }, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.desactivar(rolAdmin.id, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);

    rolRepo.findOne.mockResolvedValue({ ...rolSysadmin });
    await expect(
      service.actualizar(rolSysadmin.id, { descripcion: 'Hack' }, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);
  });

  it('permite que un ADMIN edite roles operativos pero rechaza delegar permisos de Sistemas o GESTIONAR_ROLES', async () => {
    rolRepo.findOne.mockResolvedValue({ ...rolProduccion });

    const actualizado = await service.actualizar(
      rolProduccion.id,
      { permisos: [PERMISOS.CARGAR_AVANCES_PLANTA, PERMISOS.VER_TABLERO] },
      solicitanteAdmin,
    );
    expect(actualizado.permisos).toEqual([
      PERMISOS.CARGAR_AVANCES_PLANTA,
      PERMISOS.VER_TABLERO,
    ]);

    rolRepo.findOne.mockResolvedValue({ ...rolProduccion });
    await expect(
      service.actualizar(
        rolProduccion.id,
        { permisos: [PERMISOS.CARGAR_AVANCES_PLANTA, PERMISOS.ADMINISTRAR_SISTEMA] },
        solicitanteAdmin,
      ),
    ).rejects.toThrow(ForbiddenException);

    rolRepo.findOne.mockResolvedValue(null);
    await expect(
      service.crear(
        { nombre: 'FALSO_ADMIN', permisos: [PERMISOS.GESTIONAR_ROLES] },
        solicitanteAdmin,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('permite que SYSADMIN edite ADMIN pero impide dejar al sistema sin roles con ADMINISTRAR_SISTEMA', async () => {
    rolRepo.findOne.mockResolvedValue({ ...rolAdmin });
    const editado = await service.actualizar(
      rolAdmin.id,
      { descripcion: 'Dirección actualizada' },
      solicitanteSysadmin,
    );
    expect(editado.descripcion).toBe('Dirección actualizada');

    rolRepo.findOne.mockResolvedValue({ ...rolSysadmin });
    rolRepo.find.mockResolvedValue([rolSysadmin, rolAdmin]);
    await expect(
      service.actualizar(
        rolSysadmin.id,
        { permisos: [PERMISOS.VER_TABLERO] },
        solicitanteSysadmin,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
