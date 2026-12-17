import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ESTADOS_BASE } from '../../common/constants/dominio.constants';
import { Despacho, Pedido, PedidoItem } from '../../database/entities';
import { EventosService } from '../eventos/eventos.service';
import { PedidosService } from '../pedidos/pedidos.service';
import { CrearDespachoDto } from './dto/despacho.dto';

@Injectable()
export class DespachosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly pedidosService: PedidosService,
    private readonly eventosService: EventosService,
  ) {}

  async registrar(
    dto: CrearDespachoDto,
    usuarioId: string,
  ): Promise<Despacho[]> {
    const despachos = await this.dataSource.transaction(async (manager) => {
      const pedido = await manager.findOne(Pedido, {
        where: { id: dto.pedidoId, activo: true },
        relations: { estado: true },
      });
      if (!pedido) {
        throw new NotFoundException('Pedido no encontrado o inactivo.');
      }
      if (pedido.estado?.nombre === ESTADOS_BASE.CANCELADO) {
        throw new BadRequestException(
          'No se puede despachar un pedido cancelado.',
        );
      }

      const fechaDespacho = dto.fechaDespacho
        ? new Date(dto.fechaDespacho)
        : new Date();
      const creados: Despacho[] = [];

      for (const linea of dto.items) {
        // Lock pesimista sobre la fila del ítem para serializar despachos concurrentes
        const itemBloqueado = await manager
          .createQueryBuilder(PedidoItem, 'item')
          .setLock('pessimistic_write')
          .where('item.id = :id', { id: linea.pedidoItemId })
          .andWhere('item.pedidoId = :pedidoId', { pedidoId: pedido.id })
          .andWhere('item.activo = true')
          .getOne();

        if (!itemBloqueado) {
          throw new BadRequestException(
            'Alguno de los ítems indicados no pertenece al pedido.',
          );
        }

        const item = await manager
          .createQueryBuilder(PedidoItem, 'item')
          .leftJoinAndSelect(
            'item.despachos',
            'despacho',
            'despacho.activo = true',
          )
          .leftJoinAndSelect('item.producto', 'producto')
          .where('item.id = :id', { id: linea.pedidoItemId })
          .andWhere('item.pedidoId = :pedidoId', { pedidoId: pedido.id })
          .andWhere('item.activo = true')
          .getOne();

        if (!item) {
          throw new BadRequestException(
            'Alguno de los ítems indicados no pertenece al pedido.',
          );
        }

        const yaDespachado = (item.despachos ?? []).reduce(
          (acc, d) => acc + d.cantidad,
          0,
        );
        const pendienteDespacho = item.cantidadPedida - yaDespachado;
        if (linea.cantidad > pendienteDespacho) {
          throw new BadRequestException(
            `No podés despachar ${linea.cantidad} de "${item.producto?.nombre ?? 'producto'}": solo faltan despachar ${pendienteDespacho}.`,
          );
        }

        const despacho = manager.create(Despacho, {
          pedidoItemId: item.id,
          usuarioId,
          cantidad: linea.cantidad,
          numeroRemito: dto.numeroRemito?.trim() || null,
          observacion: dto.observacion?.trim() || null,
          fechaDespacho,
          activo: true,
        });
        creados.push(await manager.save(Despacho, despacho));
      }

      await this.pedidosService.recalcularEstadoEnTransaccion(
        manager,
        pedido.id,
      );
      return creados;
    });

    this.eventosService.emitir('despacho_registrado', dto.pedidoId);
    return despachos;
  }

  async anular(id: string): Promise<Despacho> {
    const { despacho, pedidoId } = await this.dataSource.transaction(
      async (manager) => {
        const encontrado = await manager.findOne(Despacho, {
          where: { id },
          relations: { pedidoItem: true },
        });
        if (!encontrado) {
          throw new NotFoundException('Despacho no encontrado.');
        }
        encontrado.activo = false;
        const guardado = await manager.save(Despacho, encontrado);
        await this.pedidosService.recalcularEstadoEnTransaccion(
          manager,
          encontrado.pedidoItem.pedidoId,
        );
        return { despacho: guardado, pedidoId: encontrado.pedidoItem.pedidoId };
      },
    );

    this.eventosService.emitir('despacho_actualizado', pedidoId);
    return despacho;
  }

  async reactivar(id: string): Promise<Despacho> {
    const { despacho, pedidoId } = await this.dataSource.transaction(
      async (manager) => {
        const encontrado = await manager.findOne(Despacho, {
          where: { id },
          relations: { pedidoItem: true },
        });
        if (!encontrado) {
          throw new NotFoundException('Despacho no encontrado.');
        }

        if (!encontrado.activo) {
          const itemBloqueado = await manager
            .createQueryBuilder(PedidoItem, 'item')
            .setLock('pessimistic_write')
            .where('item.id = :id', { id: encontrado.pedidoItemId })
            .getOne();

          if (!itemBloqueado) {
            throw new NotFoundException('El ítem del pedido no existe.');
          }

          const item = await manager
            .createQueryBuilder(PedidoItem, 'item')
            .leftJoinAndSelect(
              'item.despachos',
              'despacho',
              'despacho.activo = true',
            )
            .where('item.id = :id', { id: encontrado.pedidoItemId })
            .getOne();

          if (!item) {
            throw new NotFoundException('El ítem del pedido no existe.');
          }

          const yaDespachado = (item.despachos ?? []).reduce(
            (acc, d) => acc + d.cantidad,
            0,
          );
          const pendienteDespacho = Math.max(
            0,
            item.cantidadPedida - yaDespachado,
          );
          if (encontrado.cantidad > pendienteDespacho) {
            throw new BadRequestException(
              `No se puede reactivar este despacho de ${encontrado.cantidad} unidades: solo faltan despachar ${pendienteDespacho}.`,
            );
          }
        }

        encontrado.activo = true;
        const guardado = await manager.save(Despacho, encontrado);
        await this.pedidosService.recalcularEstadoEnTransaccion(
          manager,
          encontrado.pedidoItem.pedidoId,
        );
        return { despacho: guardado, pedidoId: encontrado.pedidoItem.pedidoId };
      },
    );

    this.eventosService.emitir('despacho_actualizado', pedidoId);
    return despacho;
  }
}
