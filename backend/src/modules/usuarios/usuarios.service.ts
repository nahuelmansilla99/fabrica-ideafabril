import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { Repository } from 'typeorm';
import {
  esRolPrivilegiadoSistema,
  puedeGestionarUsuarioDeRol,
  rolRequiereLogin,
  rolRequierePin,
  tieneAccesoSistemaCompleto,
} from '../../common/constants/permisos.constants';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { Rol, Usuario } from '../../database/entities';
import { AuditoriaAccesoService } from '../auth/auditoria-acceso.service';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './dto/usuario.dto';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
    @InjectRepository(Rol)
    private readonly rolRepo: Repository<Rol>,
    private readonly auditoriaService?: AuditoriaAccesoService,
  ) {}

  async listar(
    incluirInactivos = false,
    solicitante?: Pick<UsuarioSesion, 'permisos'>,
  ): Promise<Usuario[]> {
    const usuarios = await this.usuarioRepo.find({
      where: incluirInactivos ? {} : { activo: true },
      relations: { rol: true },
      order: { nombre: 'ASC' },
    });

    if (solicitante && !tieneAccesoSistemaCompleto(solicitante.permisos ?? [])) {
      return usuarios.filter(
        (u) => !esRolPrivilegiadoSistema(u.rol?.permisos ?? []),
      );
    }

    return usuarios;
  }

  async listarParaPlanta(): Promise<Array<{ id: string; nombre: string; rolNombre: string }>> {
    const usuarios = await this.usuarioRepo
      .createQueryBuilder('u')
      .innerJoinAndSelect('u.rol', 'rol')
      .where('u.activo = true')
      .andWhere('rol.activo = true')
      .andWhere('u.pinHash IS NOT NULL')
      .orderBy('u.nombre', 'ASC')
      .getMany();

    return usuarios
      .filter((u) => rolRequierePin(u.rol?.permisos ?? []))
      .map((u) => ({
        id: u.id,
        nombre: u.nombre,
        rolNombre: u.rol.nombre,
      }));
  }

  async crear(
    dto: CrearUsuarioDto,
    solicitante?: Pick<UsuarioSesion, 'permisos'>,
  ): Promise<Usuario> {
    const rol = await this.rolRepo.findOne({ where: { id: dto.rolId, activo: true } });
    if (!rol) {
      throw new BadRequestException('El rol seleccionado no existe o está inactivo.');
    }

    if (
      solicitante &&
      !puedeGestionarUsuarioDeRol(solicitante.permisos ?? [], rol.permisos ?? [])
    ) {
      throw new ForbiddenException(
        'No tenés permisos para crear usuarios con un rol de sistemas.',
      );
    }

    const permisosRol = rol.permisos ?? [];
    const usuarioNormalizado = dto.usuario?.trim() || null;
    const necesitaLogin = rolRequiereLogin(permisosRol);
    const necesitaPin = rolRequierePin(permisosRol);

    if (necesitaLogin && (!usuarioNormalizado || !dto.password)) {
      throw new BadRequestException(
        `El rol ${rol.nombre} requiere nombre de usuario y contraseña para iniciar sesión.`,
      );
    }

    if (necesitaPin && !dto.pin) {
      throw new BadRequestException(
        `El rol ${rol.nombre} requiere un PIN numérico de 4 a 6 dígitos para cargar avances en planta.`,
      );
    }

    if (usuarioNormalizado) {
      const duplicado = await this.usuarioRepo
        .createQueryBuilder('u')
        .where('LOWER(u.usuario) = LOWER(:usuario)', { usuario: usuarioNormalizado })
        .getOne();
      if (duplicado) {
        throw new ConflictException(`El nombre de usuario "${usuarioNormalizado}" ya está en uso.`);
      }
    }

    const entidad = this.usuarioRepo.create({
      nombre: dto.nombre.trim(),
      usuario: necesitaLogin ? usuarioNormalizado : null,
      passwordHash: necesitaLogin && dto.password ? await argon2.hash(dto.password) : null,
      pinHash: necesitaPin && dto.pin ? await argon2.hash(dto.pin) : null,
      rolId: rol.id,
      activo: true,
    });

    const guardado = await this.usuarioRepo.save(entidad);
    return this.usuarioRepo.findOneOrFail({
      where: { id: guardado.id },
      relations: { rol: true },
    });
  }

  async actualizar(
    id: string,
    dto: ActualizarUsuarioDto,
    solicitante: string | Pick<UsuarioSesion, 'id' | 'permisos'>,
  ): Promise<Usuario> {
    const solicitanteId =
      typeof solicitante === 'string' ? solicitante : solicitante.id;
    const solicitantePermisos =
      typeof solicitante === 'string' ? null : (solicitante.permisos ?? []);

    const usuario = await this.usuarioRepo.findOne({
      where: { id },
      relations: { rol: true },
    });
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    if (
      solicitantePermisos &&
      !puedeGestionarUsuarioDeRol(solicitantePermisos, usuario.rol?.permisos ?? [])
    ) {
      throw new ForbiddenException(
        'No tenés permisos para modificar a un usuario con rol de sistemas.',
      );
    }

    if (dto.activo === false && usuario.id === solicitanteId) {
      throw new BadRequestException('No podés desactivar tu propio usuario.');
    }

    if (dto.nombre !== undefined) {
      usuario.nombre = dto.nombre.trim();
    }

    if (dto.usuario !== undefined) {
      const normalizado = dto.usuario?.trim() || null;
      if (normalizado) {
        const duplicado = await this.usuarioRepo
          .createQueryBuilder('u')
          .where('LOWER(u.usuario) = LOWER(:usuario)', { usuario: normalizado })
          .andWhere('u.id != :id', { id })
          .getOne();
        if (duplicado) {
          throw new ConflictException(`El nombre de usuario "${normalizado}" ya está en uso.`);
        }
      }
      usuario.usuario = normalizado;
    }

    let revocarSesionesActivas = false;

    if (dto.rolId !== undefined) {
      const rol = await this.rolRepo.findOne({ where: { id: dto.rolId, activo: true } });
      if (!rol) {
        throw new BadRequestException('El rol seleccionado no existe o está inactivo.');
      }
      if (
        solicitantePermisos &&
        !puedeGestionarUsuarioDeRol(solicitantePermisos, rol.permisos ?? [])
      ) {
        throw new ForbiddenException(
          'No tenés permisos para asignar un rol de sistemas.',
        );
      }
      if (rol.id !== usuario.rolId) {
        revocarSesionesActivas = true;
      }
      usuario.rolId = rol.id;
      usuario.rol = rol;
    }

    if (dto.password) {
      usuario.passwordHash = await argon2.hash(dto.password);
      revocarSesionesActivas = true;
    }

    if (dto.pin) {
      usuario.pinHash = await argon2.hash(dto.pin);
    }

    if (dto.activo !== undefined) {
      if (dto.activo === false) {
        revocarSesionesActivas = true;
      }
      usuario.activo = dto.activo;
    }

    if (revocarSesionesActivas) {
      usuario.tokenVersion = (usuario.tokenVersion ?? 1) + 1;
    }

    await this.usuarioRepo.save(usuario);
    return this.usuarioRepo.findOneOrFail({
      where: { id: usuario.id },
      relations: { rol: true },
    });
  }

  async desactivar(
    id: string,
    solicitante: string | Pick<UsuarioSesion, 'id' | 'permisos'>,
  ): Promise<Usuario> {
    const solicitanteId =
      typeof solicitante === 'string' ? solicitante : solicitante.id;
    const solicitantePermisos =
      typeof solicitante === 'string' ? null : (solicitante.permisos ?? []);

    if (id === solicitanteId) {
      throw new BadRequestException('No podés desactivar tu propio usuario.');
    }
    const usuario = await this.usuarioRepo.findOne({ where: { id }, relations: { rol: true } });
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    if (
      solicitantePermisos &&
      !puedeGestionarUsuarioDeRol(solicitantePermisos, usuario.rol?.permisos ?? [])
    ) {
      throw new ForbiddenException(
        'No tenés permisos para desactivar a un usuario con rol de sistemas.',
      );
    }
    usuario.activo = false;
    usuario.tokenVersion = (usuario.tokenVersion ?? 1) + 1;
    return this.usuarioRepo.save(usuario);
  }

  async revocarSesiones(
    id: string,
    contexto?: { solicitanteNombre?: string; ip?: string | null; userAgent?: string | null },
    solicitante?: Pick<UsuarioSesion, 'permisos'>,
  ): Promise<{ ok: true; usuario: string }> {
    const usuario = await this.usuarioRepo.findOne({
      where: { id },
      relations: { rol: true },
    });
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado.');
    }
    if (
      solicitante &&
      !puedeGestionarUsuarioDeRol(solicitante.permisos ?? [], usuario.rol?.permisos ?? [])
    ) {
      throw new ForbiddenException(
        'No tenés permisos para cerrar las sesiones de un usuario con rol de sistemas.',
      );
    }
    usuario.tokenVersion = (usuario.tokenVersion ?? 1) + 1;
    await this.usuarioRepo.save(usuario);
    await this.auditoriaService?.registrar({
      tipo: 'REVOCAR_SESIONES',
      identificador: usuario.usuario ?? usuario.nombre,
      usuarioId: usuario.id,
      exitoso: true,
      motivo: contexto?.solicitanteNombre
        ? `REVOCADO_POR_${contexto.solicitanteNombre}`
        : 'SESIONES_REVOCADAS',
      ip: contexto?.ip,
      userAgent: contexto?.userAgent,
    });
    return { ok: true, usuario: usuario.nombre };
  }
}
