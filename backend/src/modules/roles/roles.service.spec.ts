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

  it('marca editable=false para todos los roles cuando lista un ADMIN, manteniendo asignableAUsuarios en roles no-sistema', async () => {
    const lista = await service.listar(true, solicitanteAdmin);

    const sys = lista.find((r) => r.id === rolSysadmin.id)!;
    const adm = lista.find((r) => r.id === rolAdmin.id)!;
    const prod = lista.find((r) => r.id === rolProduccion.id)!;
    const est = lista.find((r) => r.id === rolEstacion.id)!;

    expect(sys.editable).toBe(false);
    expect(sys.asignableAUsuarios).toBe(false);
    expect(adm.editable).toBe(false);
    expect(adm.asignableAUsuarios).toBe(true);
    expect(prod.editable).toBe(false);
    expect(prod.asignableAUsuarios).toBe(true);
    expect(est.editable).toBe(false);
    expect(est.asignableAUsuarios).toBe(true);
  });

  it('solo permite asignar permisos en roles a SYSADMIN y omite GESTIONAR_ROLES del catálogo', () => {
    const catalogoAdmin = service.obtenerCatalogoPermisos(solicitanteAdmin);
    expect(catalogoAdmin.every((p) => !p.asignable)).toBe(true);
    expect(catalogoAdmin.some((p) => p.codigo === PERMISOS.GESTIONAR_ROLES)).toBe(false);

    const catalogoSysadmin = service.obtenerCatalogoPermisos(solicitanteSysadmin);
    expect(catalogoSysadmin.every((p) => p.asignable)).toBe(true);
    expect(catalogoSysadmin.some((p) => p.codigo === PERMISOS.ADMINISTRAR_SISTEMA)).toBe(true);
  });

  it('impide que un ADMIN cree, modifique o desactive cualquier rol', async () => {
    rolRepo.findOne.mockResolvedValue(null);
    await expect(
      service.crear({ nombre: 'EXPEDICION', permisos: [PERMISOS.VER_TABLERO] }, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.crear({ nombre: 'VACIO', permisos: [] }, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);

    rolRepo.findOne.mockResolvedValue({ ...rolProduccion });
    await expect(
      service.actualizar(
        rolProduccion.id,
        { permisos: [PERMISOS.CARGAR_AVANCES_PLANTA, PERMISOS.VER_TABLERO] },
        solicitanteAdmin,
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.desactivar(rolProduccion.id, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);

    rolRepo.findOne.mockResolvedValue({ ...rolAdmin });
    await expect(
      service.actualizar(rolAdmin.id, { descripcion: 'Hack' }, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);

    rolRepo.findOne.mockResolvedValue({ ...rolSysadmin });
    await expect(
      service.actualizar(rolSysadmin.id, { descripcion: 'Hack' }, solicitanteAdmin),
    ).rejects.toThrow(ForbiddenException);
  });

  it('permite que SYSADMIN cree y edite roles pero impide dejar al sistema sin roles con ADMINISTRAR_SISTEMA', async () => {
    rolRepo.findOne.mockResolvedValue(null);
    const creado = await service.crear(
      { nombre: 'EXPEDICION', permisos: [PERMISOS.VER_TABLERO, PERMISOS.REGISTRAR_DESPACHOS] },
      solicitanteSysadmin,
    );
    expect(creado.nombre).toBe('EXPEDICION');
    expect(creado.permisos).toEqual([PERMISOS.VER_TABLERO, PERMISOS.REGISTRAR_DESPACHOS]);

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
