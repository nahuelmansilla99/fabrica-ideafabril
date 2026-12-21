import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ESTADOS_BASE } from '../../common/constants/dominio.constants';
import { Estado, Pedido } from '../../database/entities';
import { ActualizarEstadoDto, CrearEstadoDto } from './dto/estado.dto';

const NOMBRES_ESTADOS_BASE: ReadonlySet<string> = new Set(Object.values(ESTADOS_BASE));

@Injectable()
export class EstadosService {
  constructor(
    @InjectRepository(Estado)
    private readonly estadoRepo: Repository<Estado>,
    @InjectRepository(Pedido)
    private readonly pedidoRepo: Repository<Pedido>,
  ) {}

  async listar(incluirInactivos = false): Promise<Array<Estado & { protegido: boolean }>> {
    const estados = await this.estadoRepo.find({
      where: incluirInactivos ? {} : { activo: true },
      order: { nombre: 'ASC' },
    });
    return estados.map((estado) => ({
      ...estado,
      protegido: NOMBRES_ESTADOS_BASE.has(estado.nombre),
    }));
  }

  async crear(dto: CrearEstadoDto): Promise<Estado> {
    const nombre = dto.nombre.trim().toUpperCase();
    const existente = await this.estadoRepo.findOne({ where: { nombre } });
    if (existente) {
      throw new ConflictException(`Ya existe un estado llamado "${nombre}".`);
    }
    return this.estadoRepo.save(
      this.estadoRepo.create({
        nombre,
        descripcion: dto.descripcion?.trim() || null,
        activo: true,
      }),
    );
  }

  async actualizar(id: string, dto: ActualizarEstadoDto): Promise<Estado> {
    const estado = await this.estadoRepo.findOne({ where: { id } });
    if (!estado) {
      throw new NotFoundException('Estado no encontrado.');
    }

    if (dto.nombre !== undefined) {
      const nombre = dto.nombre.trim().toUpperCase();
      if (NOMBRES_ESTADOS_BASE.has(estado.nombre) && nombre !== estado.nombre) {
        throw new BadRequestException(
          `No se puede renombrar el estado base "${estado.nombre}" porque lo utiliza el sistema automáticamente.`,
        );
      }
      const duplicado = await this.estadoRepo.findOne({ where: { nombre } });
      if (duplicado && duplicado.id !== id) {
        throw new ConflictException(`Ya existe otro estado llamado "${nombre}".`);
      }
      estado.nombre = nombre;
    }

    if (dto.descripcion !== undefined) {
      estado.descripcion = dto.descripcion?.trim() || null;
    }

    if (dto.activo !== undefined) {
      if (!dto.activo) {
        await this.validarDesactivacion(estado);
      }
      estado.activo = dto.activo;
    }

    return this.estadoRepo.save(estado);
  }

  async desactivar(id: string): Promise<Estado> {
    const estado = await this.estadoRepo.findOne({ where: { id } });
    if (!estado) {
      throw new NotFoundException('Estado no encontrado.');
    }
    await this.validarDesactivacion(estado);
    estado.activo = false;
    return this.estadoRepo.save(estado);
  }

  private async validarDesactivacion(estado: Estado): Promise<void> {
    if (NOMBRES_ESTADOS_BASE.has(estado.nombre)) {
      throw new BadRequestException(
        `No se puede desactivar el estado base "${estado.nombre}" porque lo utiliza el sistema automáticamente.`,
      );
    }
    const enUso = await this.pedidoRepo.count({ where: { estadoId: estado.id, activo: true } });
    if (enUso > 0) {
      throw new BadRequestException(
        `No se puede desactivar el estado porque está asignado a ${enUso} pedido(s) activo(s).`,
      );
    }
  }
}
