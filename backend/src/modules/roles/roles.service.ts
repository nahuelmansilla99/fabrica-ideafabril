import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ROLES_BASE } from '../../common/constants/dominio.constants';
import { CATALOGO_PERMISOS, PERMISOS } from '../../common/constants/permisos.constants';
import { Rol, Usuario } from '../../database/entities';
import { ActualizarRolDto, CrearRolDto } from './dto/rol.dto';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Rol)
    private readonly rolRepo: Repository<Rol>,
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
  ) {}

  obtenerCatalogoPermisos() {
    return CATALOGO_PERMISOS;
  }

  async listar(incluirInactivos = false): Promise<Rol[]> {
    return this.rolRepo.find({
      where: incluirInactivos ? {} : { activo: true },
      order: { nombre: 'ASC' },
    });
  }

  async crear(dto: CrearRolDto): Promise<Rol> {
    const nombre = dto.nombre.trim().toUpperCase();
    const existente = await this.rolRepo.findOne({ where: { nombre } });
    if (existente) {
      throw new ConflictException(`Ya existe un rol con el nombre "${nombre}".`);
    }
    const permisosUnicos = [...new Set(dto.permisos ?? [])];
    const rol = this.rolRepo.create({
      nombre,
      descripcion: dto.descripcion?.trim() || null,
      permisos: permisosUnicos,
      activo: true,
    });
    return this.rolRepo.save(rol);
  }

  async actualizar(id: string, dto: ActualizarRolDto): Promise<Rol> {
    const rol = await this.rolRepo.findOne({ where: { id } });
    if (!rol) {
      throw new NotFoundException('Rol no encontrado.');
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

  async desactivar(id: string): Promise<Rol> {
    const rol = await this.rolRepo.findOne({ where: { id } });
    if (!rol) {
      throw new NotFoundException('Rol no encontrado.');
    }
    await this.validarDesactivacion(rol);
    rol.activo = false;
    return this.rolRepo.save(rol);
  }

  private async validarDesactivacion(rol: Rol): Promise<void> {
    if (rol.nombre === ROLES_BASE.SYSADMIN) {
      throw new BadRequestException('No se puede desactivar el rol SYSADMIN.');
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
