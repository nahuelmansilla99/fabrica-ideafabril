import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Producto } from '../../database/entities';
import { EventosService } from '../eventos/eventos.service';
import { ActualizarProductoDto, CrearProductoDto } from './dto/producto.dto';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private readonly productoRepo: Repository<Producto>,
    private readonly eventosService: EventosService,
  ) {}

  listar(incluirInactivos = false): Promise<Producto[]> {
    return this.productoRepo.find({
      where: incluirInactivos ? {} : { activo: true },
      order: { nombre: 'ASC' },
    });
  }

  async crear(dto: CrearProductoDto): Promise<Producto> {
    const nombre = dto.nombre.trim();
    const duplicado = await this.productoRepo
      .createQueryBuilder('p')
      .where('LOWER(p.nombre) = LOWER(:nombre)', { nombre })
      .getOne();
    if (duplicado) {
      throw new ConflictException(`Ya existe un producto llamado "${nombre}".`);
    }

    const producto = await this.productoRepo.save(
      this.productoRepo.create({
        nombre,
        unidadesPorBulto: dto.unidadesPorBulto ?? null,
        activo: true,
      }),
    );
    this.eventosService.emitir('catalogo_actualizado', producto.id);
    return producto;
  }

  async actualizar(id: string, dto: ActualizarProductoDto): Promise<Producto> {
    const producto = await this.productoRepo.findOne({ where: { id } });
    if (!producto) {
      throw new NotFoundException('Producto no encontrado.');
    }

    if (dto.nombre !== undefined) {
      const nombre = dto.nombre.trim();
      const duplicado = await this.productoRepo
        .createQueryBuilder('p')
        .where('LOWER(p.nombre) = LOWER(:nombre)', { nombre })
        .andWhere('p.id != :id', { id })
        .getOne();
      if (duplicado) {
        throw new ConflictException(`Ya existe otro producto llamado "${nombre}".`);
      }
      producto.nombre = nombre;
    }

    if (dto.unidadesPorBulto !== undefined) {
      producto.unidadesPorBulto = dto.unidadesPorBulto;
    }

    if (dto.activo !== undefined) {
      producto.activo = dto.activo;
    }

    const guardado = await this.productoRepo.save(producto);
    this.eventosService.emitir('catalogo_actualizado', guardado.id);
    return guardado;
  }

  async desactivar(id: string): Promise<Producto> {
    const producto = await this.productoRepo.findOne({ where: { id } });
    if (!producto) {
      throw new NotFoundException('Producto no encontrado.');
    }
    producto.activo = false;
    const guardado = await this.productoRepo.save(producto);
    this.eventosService.emitir('catalogo_actualizado', guardado.id);
    return guardado;
  }
}
