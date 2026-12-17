import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ESTADOS_BASE,
  ROLES_BASE,
} from '../../common/constants/dominio.constants';
import { PERMISOS } from '../../common/constants/permisos.constants';
import type { UsuarioSesion } from '../../common/interfaces/usuario-sesion.interface';
import { AvanceProduccion, PedidoItem, Usuario } from '../../database/entities';
import { AuthService } from '../auth/auth.service';
import { EventosService } from '../eventos/eventos.service';
import { CrearAvanceOficinaDto, CrearAvancePlantaDto } from './dto/avance.dto';

@Injectable()
export class AvancesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly authService: AuthService,
    private readonly eventosService: EventosService,
  ) {}

  async registrarDesdePlanta(
    dto: CrearAvancePlantaDto,
  ): Promise<AvanceProduccion> {
    const pinPayload = this.authService.verificarPinToken(dto.pinToken);
    return this.registrar(dto.pedidoItemId, pinPayload.sub, dto.cantidad);
  }

  async registrarDesdeOficina(
    dto: CrearAvanceOficinaDto,
    usuarioActual: UsuarioSesion,
  ): Promise<AvanceProduccion> {
    const usuarioObjetivoId = dto.usuarioId ?? usuarioActual.id;
    const puedeImputarTerceros =
      usuarioActual.rolNombre === ROLES_BASE.SYSADMIN ||
      usuarioActual.permisos.includes(PERMISOS.ADMINISTRAR_SISTEMA) ||
      usuarioActual.permisos.includes(PERMISOS.GESTIONAR_PEDIDOS);

    if (usuarioObjetivoId !== usuarioActual.id && !puedeImputarTerceros) {
      throw new ForbiddenException(
        'No tenés permisos para registrar avances a nombre de otro usuario.',
      );
    }

    return this.registrar(dto.pedidoItemId, usuarioObjetivoId, dto.cantidad);
  }

  async anular(id: string): Promise<AvanceProduccion> {
    const { guardado, pedidoId } = await this.dataSource.transaction(
      async (manager) => {
        const avance = await manager.findOne(AvanceProduccion, {
          where: { id },
          relations: { pedidoItem: true },
        });
        if (!avance) {
          throw new NotFoundException('Registro de avance no encontrado.');
        }
        avance.activo = false;
        const saved = await manager.save(AvanceProduccion, avance);
        return { guardado: saved, pedidoId: avance.pedidoItem?.pedidoId };
      },
    );

    this.eventosService.emitir('avance_actualizado', pedidoId ?? guardado.id);
    return guardado;
  }

  async reactivar(id: string): Promise<AvanceProduccion> {
    const { guardado, pedidoId } = await this.dataSource.transaction(
      async (manager) => {
        const avance = await manager.findOne(AvanceProduccion, {
          where: { id },
          relations: { pedidoItem: true },
        });
        if (!avance) {
          throw new NotFoundException('Registro de avance no encontrado.');
        }

        if (!avance.activo) {
          // Lock pesimista sobre la fila de pedido_items para serializar concurrencia
          const itemBloqueado = await manager
            .createQueryBuilder(PedidoItem, 'item')
            .setLock('pessimistic_write')
            .where('item.id = :id', { id: avance.pedidoItemId })
            .getOne();

          if (!itemBloqueado) {
            throw new NotFoundException('El ítem del pedido no existe.');
          }

          const item = await manager
            .createQueryBuilder(PedidoItem, 'item')
            .leftJoinAndSelect('item.avances', 'av', 'av.activo = true')
            .where('item.id = :id', { id: avance.pedidoItemId })
            .getOne();

          if (!item) {
            throw new NotFoundException('El ítem del pedido no existe.');
          }

          const yaFabricado = (item.avances ?? []).reduce(
            (acc, a) => acc + a.cantidad,
            0,
          );
          const pendiente = Math.max(0, item.cantidadPedida - yaFabricado);
          if (avance.cantidad > pendiente) {
            throw new BadRequestException(
              `No se puede reactivar este avance de ${avance.cantidad} unidades: solo faltan ${pendiente} para completar el producto.`,
            );
          }
        }

        avance.activo = true;
        const saved = await manager.save(AvanceProduccion, avance);
        return { guardado: saved, pedidoId: avance.pedidoItem?.pedidoId };
      },
    );

    this.eventosService.emitir('avance_actualizado', pedidoId ?? guardado.id);
    return guardado;
  }

  private async registrar(
    pedidoItemId: string,
    usuarioId: string,
    cantidad: number,
  ): Promise<AvanceProduccion> {
    const { avance, pedidoId } = await this.dataSource.transaction(
      async (manager) => {
        // Lock pesimista sobre pedido_items para evitar sobre-fabricación en envíos concurrentes
        const itemBloqueado = await manager
          .createQueryBuilder(PedidoItem, 'item')
          .setLock('pessimistic_write')
          .where('item.id = :id', { id: pedidoItemId })
          .andWhere('item.activo = true')
          .getOne();

        if (!itemBloqueado) {
          throw new NotFoundException(
            'El ítem del pedido no existe o está inactivo.',
          );
        }

        const item = await manager
          .createQueryBuilder(PedidoItem, 'item')
          .innerJoinAndSelect('item.pedido', 'pedido')
          .innerJoinAndSelect('pedido.estado', 'estado')
          .leftJoinAndSelect('item.avances', 'avance', 'avance.activo = true')
          .where('item.id = :id', { id: pedidoItemId })
          .andWhere('item.activo = true')
          .getOne();

        if (!item || !item.pedido?.activo) {
          throw new NotFoundException(
            'El ítem del pedido no existe o está inactivo.',
          );
        }

        const estadoNombre = item.pedido.estado?.nombre;
        if (
          estadoNombre === ESTADOS_BASE.DESPACHADO ||
          estadoNombre === ESTADOS_BASE.CANCELADO
        ) {
          throw new BadRequestException(
            `No se pueden cargar avances en un pedido con estado ${estadoNombre}.`,
          );
        }

        const yaFabricado = (item.avances ?? []).reduce(
          (acc, a) => acc + a.cantidad,
          0,
        );
        const pendiente = Math.max(0, item.cantidadPedida - yaFabricado);
        if (pendiente === 0) {
          throw new BadRequestException(
            'Este producto ya alcanzó el 100% de la cantidad pedida.',
          );
        }
        if (cantidad > pendiente) {
          throw new BadRequestException(
            `No podés cargar ${cantidad} unidades: solo faltan ${pendiente} para completar este producto.`,
          );
        }

        const usuario = await manager.findOne(Usuario, {
          where: { id: usuarioId, activo: true },
        });
        if (!usuario) {
          throw new BadRequestException(
            'El usuario que registra el avance no existe o está inactivo.',
          );
        }

        const creado = await manager.save(
          AvanceProduccion,
          manager.create(AvanceProduccion, {
            pedidoItemId: item.id,
            usuarioId: usuario.id,
            cantidad,
            activo: true,
          }),
        );

        return { avance: creado, pedidoId: item.pedidoId };
      },
    );

    this.eventosService.emitir('avance_registrado', pedidoId);
    return avance;
  }
}
