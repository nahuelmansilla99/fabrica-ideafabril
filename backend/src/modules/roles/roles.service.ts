import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import {
  CATALOGO_PERMISOS,
  PERMISOS,
  puedeAsignarPermisoEnRol,
  puedeGestionarRol,
  puedeGestionarUsuarioDeRol,
  tieneAccesoSistemaCompleto,
} from '../../common/constants/permisos.constants';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { Rol, Usuario } from '../../database/entities';
import { ActualizarRolDto, CrearRolDto } from './dto/rol.dto';

export interface RolConCapacidades extends Rol {
  editable: boolean;
  asignableAUsuarios: boolean;
  renombrable: boolean;
}

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Rol)
    private readonly rolRepo: Repository<Rol>,
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
  ) {}

  obtenerCatalogoPermisos(solicitante?: Pick<UsuarioSesion, 'permisos'>) {
    const permisosSolicitante = solicitante?.permisos;
    return CATALOGO_PERMISOS.map((definicion) => ({
      ...definicion,
      asignable: permisosSolicitante
        ? puedeAsignarPermisoEnRol(permisosSolicitante, definicion.codigo)
        : true,
    }));
  }

  async listar(
    incluirInactivos = false,
    solicitante?: Pick<UsuarioSesion, 'rolId' | 'permisos'>,
  ): Promise<RolConCapacidades[]> {
    const roles = await this.rolRepo.find({
      where: incluirInactivos ? {} : { activo: true },
      order: { nombre: 'ASC' },
    });

    return roles.map((rol) => ({
      ...rol,
      editable: solicitante
        ? puedeGestionarRol(solicitante, rol)
        : true,
      asignableAUsuarios: solicitante
        ? puedeGestionarUsuarioDeRol(solicitante.permisos ?? [], rol.permisos ?? [])
        : true,
      renombrable: rol.nombre !== ROLES_BASE.SYSADMIN,
    }));
  }

  async crear(
    dto: CrearRolDto,
    solicitante?: Pick<UsuarioSesion, 'rolId' | 'permisos'>,
  ): Promise<Rol> {
    if (solicitante && !tieneAccesoSistemaCompleto(solicitante.permisos ?? [])) {
      throw new ForbiddenException('Solo SYSADMIN puede crear roles.');
    }
    const nombre = dto.nombre.trim().toUpperCase();
    const existente = await this.rolRepo.findOne({ where: { nombre } });
    if (existente) {
      throw new ConflictException(`Ya existe un rol con el nombre "${nombre}".`);
    }
    const permisosUnicos = [...new Set(dto.permisos ?? [])];
    if (solicitante) {
      this.validarPermisosDelegables(solicitante.permisos ?? [], permisosUnicos);
    }

    const rol = this.rolRepo.create({
      nombre,
      descripcion: dto.descripcion?.trim() || null,
      permisos: permisosUnicos,
      activo: true,
    });
    return this.rolRepo.save(rol);
  }

  async actualizar(
    id: string,
    dto: ActualizarRolDto,
    solicitante?: Pick<UsuarioSesion, 'rolId' | 'permisos'>,
  ): Promise<Rol> {
    const rol = await this.rolRepo.findOne({ where: { id } });
    if (!rol) {
      throw new NotFoundException('Rol no encontrado.');
    }

    if (solicitante && !puedeGestionarRol(solicitante, rol)) {
      throw new ForbiddenException(
        'No tenés permisos para modificar este rol.',
      );
    }

    if (dto.nombre !== undefined) {
      const nombre = dto.nombre.trim().toUpperCase();
      if (rol.nombre === ROLES_BASE.SYSADMIN && nombre !== ROLES_BASE.SYSADMIN) {
        throw new BadRequestException('No se puede renombrar el rol SYSADMIN.');
      }
      const duplicado = await this.rolRepo.findOne({ where: { nombre } });
      if (duplicado && duplicado.id !== id) {
        throw new ConflictException(`Ya existe otro rol con el nombre "${nombre}".`);
      }
      rol.nombre = nombre;
    }

    if (dto.descripcion !== undefined) {
      rol.descripcion = dto.descripcion?.trim() || null;
    }

    if (dto.permisos !== undefined) {
      const permisosUnicos = [...new Set(dto.permisos)];
      if (solicitante) {
        this.validarPermisosDelegables(solicitante.permisos ?? [], permisosUnicos);
      }
      if (
        tieneAccesoSistemaCompleto(rol.permisos ?? []) &&
        !tieneAccesoSistemaCompleto(permisosUnicos)
      ) {
        await this.validarQueNoSeaUltimoRolSistema(rol.id);
      }
      if (
        rol.nombre === ROLES_BASE.SYSADMIN &&
        !permisosUnicos.includes(PERMISOS.ADMINISTRAR_SISTEMA)
      ) {
        throw new BadRequestException(
          'El rol SYSADMIN debe conservar siempre el permiso ADMINISTRAR_SISTEMA.',
        );
      }
      rol.permisos = permisosUnicos;
    }

    if (dto.activo !== undefined) {
      if (!dto.activo) {
        await this.validarDesactivacion(rol);
      }
      rol.activo = dto.activo;
    }

    return this.rolRepo.save(rol);
  }

  async desactivar(
    id: string,
    solicitante?: Pick<UsuarioSesion, 'rolId' | 'permisos'>,
  ): Promise<Rol> {
    const rol = await this.rolRepo.findOne({ where: { id } });
    if (!rol) {
      throw new NotFoundException('Rol no encontrado.');
    }
    if (solicitante && !puedeGestionarRol(solicitante, rol)) {
      throw new ForbiddenException(
        'No tenés permisos para desactivar este rol.',
      );
    }
    await this.validarDesactivacion(rol);
    rol.activo = false;
    return this.rolRepo.save(rol);
  }

  private validarPermisosDelegables(
    solicitantePermisos: readonly string[],
    permisosObjetivo: readonly string[],
  ): void {
    const noPermitidos = permisosObjetivo.filter(
      (p) => !puedeAsignarPermisoEnRol(solicitantePermisos, p),
    );
    if (noPermitidos.length > 0) {
      throw new ForbiddenException(
        'No tenés permisos para asignar uno o más de los permisos seleccionados.',
      );
    }
  }

  private async validarQueNoSeaUltimoRolSistema(rolId: string): Promise<void> {
    const rolesActivos = await this.rolRepo.find({ where: { activo: true } });
    const otrosRolesSistema = rolesActivos.filter(
      (r) => r.id !== rolId && tieneAccesoSistemaCompleto(r.permisos ?? []),
    );
    if (otrosRolesSistema.length === 0) {
      throw new BadRequestException(
        'Debe existir al menos un rol activo con el permiso ADMINISTRAR_SISTEMA.',
      );
    }
  }

  private async validarDesactivacion(rol: Rol): Promise<void> {
    if (rol.nombre === ROLES_BASE.SYSADMIN) {
      throw new BadRequestException('No se puede desactivar el rol SYSADMIN.');
    }
    if (tieneAccesoSistemaCompleto(rol.permisos ?? [])) {
      await this.validarQueNoSeaUltimoRolSistema(rol.id);
    }
    const usuariosActivos = await this.usuarioRepo.count({
      where: { rolId: rol.id, activo: true },
    });
    if (usuariosActivos > 0) {
      throw new BadRequestException(
        `No se puede desactivar el rol porque tiene ${usuariosActivos} usuario(s) activo(s) asignado(s).`,
      );
    }
  }
}
