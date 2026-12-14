import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cliente } from '../../database/entities';
import { EventosService } from '../eventos/eventos.service';
import { ActualizarClienteDto, CrearClienteDto } from './dto/cliente.dto';

@Injectable()
export class ClientesService {
  constructor(
    @InjectRepository(Cliente)
    private readonly clienteRepo: Repository<Cliente>,
    private readonly eventosService: EventosService,
  ) {}

  listar(incluirInactivos = false): Promise<Cliente[]> {
    return this.clienteRepo.find({
      where: incluirInactivos ? {} : { activo: true },
      order: { nombre: 'ASC' },
    });
  }

  async crear(dto: CrearClienteDto): Promise<Cliente> {
    const nombre = dto.nombre.trim();
    const duplicado = await this.clienteRepo
      .createQueryBuilder('c')
      .where('LOWER(c.nombre) = LOWER(:nombre)', { nombre })
      .getOne();
    if (duplicado) {
      throw new ConflictException(`Ya existe un cliente llamado "${nombre}".`);
    }
    const cliente = await this.clienteRepo.save(
      this.clienteRepo.create({
        nombre,
        observaciones: dto.observaciones?.trim() || null,
        activo: true,
      }),
    );
    this.eventosService.emitir('catalogo_actualizado', cliente.id);
    return cliente;
  }

  async actualizar(id: string, dto: ActualizarClienteDto): Promise<Cliente> {
    const cliente = await this.clienteRepo.findOne({ where: { id } });
    if (!cliente) {
      throw new NotFoundException('Cliente no encontrado.');
    }

    if (dto.nombre !== undefined) {
      const nombre = dto.nombre.trim();
      const duplicado = await this.clienteRepo
        .createQueryBuilder('c')
        .where('LOWER(c.nombre) = LOWER(:nombre)', { nombre })
        .andWhere('c.id != :id', { id })
        .getOne();
      if (duplicado) {
        throw new ConflictException(`Ya existe otro cliente llamado "${nombre}".`);
      }
      cliente.nombre = nombre;
    }

    if (dto.observaciones !== undefined) {
      cliente.observaciones = dto.observaciones?.trim() || null;
    }

    if (dto.activo !== undefined) {
      cliente.activo = dto.activo;
    }

    const guardado = await this.clienteRepo.save(cliente);
    this.eventosService.emitir('catalogo_actualizado', guardado.id);
    return guardado;
  }

  async desactivar(id: string): Promise<Cliente> {
    const cliente = await this.clienteRepo.findOne({ where: { id } });
    if (!cliente) {
      throw new NotFoundException('Cliente no encontrado.');
    }
    cliente.activo = false;
    const guardado = await this.clienteRepo.save(cliente);
    this.eventosService.emitir('catalogo_actualizado', guardado.id);
    return guardado;
  }
}
