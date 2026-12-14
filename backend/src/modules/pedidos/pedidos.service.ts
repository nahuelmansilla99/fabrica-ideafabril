import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { ESTADOS_BASE } from '../../common/constants/dominio.constants';
import { diferenciaDiasISO, fechaHoyArgentinaISO } from '../../common/utils/fechas.util';
import {
  Cliente,
  Estado,
  Pedido,
  PedidoItem,
  Producto,
} from '../../database/entities';
import { EventosService } from '../eventos/eventos.service';
import { ActualizarPedidoDto, CrearPedidoDto } from './dto/pedido.dto';

export type TipoAlertaPedido =
  | 'VENCIDO'
  | 'EN_RIESGO'
  | 'DESPACHO_PROXIMO'
  | 'SIN_ACTUALIZAR'
  | 'LISTO_PARA_DESPACHAR'
  | 'PARCIAL'
  | 'EN_PRODUCCION'
  | 'DESPACHADO'
  | 'CANCELADO';

export interface PedidoItemResumen {
  id: string;
  productoId: string;
  productoNombre: string;
  unidadesPorBulto: number | null;
  cantidadPedida: number;
  metaCantidad: number | null;
  fabricado: number;
  despachado: number;
  listoEnPlanta: number;
  pendienteFabricar: number;
  porcentajeFabricado: number;
  porcentajeDespachado: number;
  ultimoAvanceEn: string | null;
}

export interface PedidoResumenDto {
  id: string;
  codigo: string;
  cliente: { id: string; nombre: string };
  estado: { id: string; nombre: string };
  creadoPor: { id: string; nombre: string };
  fechaInicio: string;
  fechaEntrega: string;
  metaFechaHora: string | null;
  observaciones: string | null;
  activo: boolean;
  creadoEn: string;
  actualizadoEn: string;
  items: PedidoItemResumen[];
  resumen: {
    totalPedido: number;
    totalFabricado: number;
    totalDespachado: number;
    totalListoEnPlanta: number;
    totalPendienteFabricar: number;
    porcentajeFabricado: number;
    porcentajeDespachado: number;
    diasRestantes: number;
    ultimoAvanceEn: string | null;
    alerta: TipoAlertaPedido;
    etiquetaAlerta: string;
    motivoAlerta: string | null;
    requiereAtencion: boolean;
  };
}

@Injectable()
export class PedidosService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Pedido)
    private readonly pedidoRepo: Repository<Pedido>,
    @InjectRepository(Estado)
    private readonly estadoRepo: Repository<Estado>,
    private readonly eventosService: EventosService,
  ) {}

  async listar(filtros?: {
    clienteId?: string;
    productoId?: string;
    estadoId?: string;
    incluirInactivos?: boolean;
    soloActivosOperativos?: boolean;
  }): Promise<PedidoResumenDto[]> {
    const qb = this.pedidoRepo
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.cliente', 'cliente')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .innerJoinAndSelect('pedido.creadoPor', 'creadoPor')
      .leftJoinAndSelect('pedido.items', 'item', 'item.activo = true')
      .leftJoinAndSelect('item.producto', 'producto')
      .leftJoinAndSelect('item.avances', 'avance', 'avance.activo = true')
      .leftJoinAndSelect('item.despachos', 'despacho', 'despacho.activo = true');

    if (!filtros?.incluirInactivos) {
      qb.andWhere('pedido.activo = true');
    }
    if (filtros?.clienteId) {
      qb.andWhere('pedido.clienteId = :clienteId', { clienteId: filtros.clienteId });
    }
    if (filtros?.estadoId) {
      qb.andWhere('pedido.estadoId = :estadoId', { estadoId: filtros.estadoId });
    }
    if (filtros?.productoId) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM pedido_items pi WHERE pi.pedido_id = pedido.id AND pi.producto_id = :productoId AND pi.activo = true)`,
        { productoId: filtros.productoId },
      );
    }
    if (filtros?.soloActivosOperativos) {
      qb.andWhere('estado.nombre NOT IN (:...cerrados)', {
        cerrados: [ESTADOS_BASE.DESPACHADO, ESTADOS_BASE.CANCELADO],
      });
    }

    const pedidos = await qb.getMany();
    const hoyISO = fechaHoyArgentinaISO();

    return pedidos
      .map((p) => this.mapearPedidoResumen(p, hoyISO))
      .sort((a, b) => this.pesoOrden(a) - this.pesoOrden(b) || a.fechaEntrega.localeCompare(b.fechaEntrega));
  }

  async obtenerDetalle(id: string) {
    const pedido = await this.pedidoRepo
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.cliente', 'cliente')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .innerJoinAndSelect('pedido.creadoPor', 'creadoPor')
      .leftJoinAndSelect('pedido.items', 'item', 'item.activo = true')
      .leftJoinAndSelect('item.producto', 'producto')
      .leftJoinAndSelect('item.avances', 'avance')
      .leftJoinAndSelect('avance.usuario', 'avanceUsuario')
      .leftJoinAndSelect('item.despachos', 'despacho')
      .leftJoinAndSelect('despacho.usuario', 'despachoUsuario')
      .where('pedido.id = :id', { id })
      .getOne();

    if (!pedido) {
      throw new NotFoundException('Pedido no encontrado.');
    }

    const hoyISO = fechaHoyArgentinaISO();
    const resumen = this.mapearPedidoResumen(pedido, hoyISO);

    const historialAvances = (pedido.items ?? [])
      .flatMap((item) =>
        (item.avances ?? []).map((av) => ({
          id: av.id,
          pedidoItemId: item.id,
          productoNombre: item.producto?.nombre ?? '',
          usuarioId: av.usuarioId,
          usuarioNombre: av.usuario?.nombre ?? '',
          cantidad: av.cantidad,
          activo: av.activo,
          creadoEn: av.creadoEn.toISOString(),
        })),
      )
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));

    const historialDespachos = (pedido.items ?? [])
      .flatMap((item) =>
        (item.despachos ?? []).map((d) => ({
          id: d.id,
          pedidoItemId: item.id,
          productoNombre: item.producto?.nombre ?? '',
          usuarioId: d.usuarioId,
          usuarioNombre: d.usuario?.nombre ?? '',
          cantidad: d.cantidad,
          numeroRemito: d.numeroRemito,
          observacion: d.observacion,
          fechaDespacho: d.fechaDespacho.toISOString(),
          activo: d.activo,
          creadoEn: d.creadoEn.toISOString(),
        })),
      )
      .sort((a, b) => b.fechaDespacho.localeCompare(a.fechaDespacho));

    return {
      ...resumen,
      historialAvances,
      historialDespachos,
    };
  }

  async crear(dto: CrearPedidoDto, usuarioId: string): Promise<PedidoResumenDto> {
    if (dto.fechaEntrega < dto.fechaInicio) {
      throw new BadRequestException('La fecha de entrega no puede ser anterior a la fecha de inicio.');
    }

    const productoIdsUnicos = new Set(dto.items.map((i) => i.productoId));
    if (productoIdsUnicos.size !== dto.items.length) {
      throw new BadRequestException('No podés repetir el mismo producto dentro del mismo pedido.');
    }

    const pedidoId = await this.dataSource.transaction(async (manager) => {
      const cliente = await manager.findOne(Cliente, {
        where: { id: dto.clienteId, activo: true },
      });
      if (!cliente) {
        throw new BadRequestException('El cliente seleccionado no existe o está inactivo.');
      }

      const productos = await manager.find(Producto, {
        where: { id: In([...productoIdsUnicos]), activo: true },
      });
      if (productos.length !== productoIdsUnicos.size) {
        throw new BadRequestException('Alguno de los productos seleccionados no existe o está inactivo.');
      }

      const estadoAbierto = await manager.findOne(Estado, {
        where: { nombre: ESTADOS_BASE.ABIERTO, activo: true },
      });
      if (!estadoAbierto) {
        throw new BadRequestException('No se encontró el estado ABIERTO en la base de datos.');
      }

      const [{ nextval }] = await manager.query<Array<{ nextval: string }>>(
        `SELECT nextval('pedidos_codigo_seq')`,
      );
      const codigo = `IF-${String(nextval).padStart(4, '0')}`;

      const pedido = manager.create(Pedido, {
        codigo,
        clienteId: cliente.id,
        creadoPorId: usuarioId,
        estadoId: estadoAbierto.id,
        fechaInicio: dto.fechaInicio.slice(0, 10),
        fechaEntrega: dto.fechaEntrega.slice(0, 10),
        metaFechaHora: dto.metaFechaHora ? new Date(dto.metaFechaHora) : null,
        observaciones: dto.observaciones?.trim() || null,
        activo: true,
      });
      const guardado = await manager.save(Pedido, pedido);

      const items = dto.items.map((i) =>
        manager.create(PedidoItem, {
          pedidoId: guardado.id,
          productoId: i.productoId,
          cantidadPedida: i.cantidadPedida,
          metaCantidad: i.metaCantidad ?? null,
          activo: true,
        }),
      );
      await manager.save(PedidoItem, items);

      return guardado.id;
    });

    this.eventosService.emitir('pedido_creado', pedidoId);
    const detalle = await this.obtenerDetalle(pedidoId);
    return detalle;
  }

  async actualizar(id: string, dto: ActualizarPedidoDto): Promise<PedidoResumenDto> {
    await this.dataSource.transaction(async (manager) => {
      const pedido = await manager.findOne(Pedido, {
        where: { id },
        relations: { items: true },
      });
      if (!pedido) {
        throw new NotFoundException('Pedido no encontrado.');
      }

      const fechaInicio = dto.fechaInicio ? dto.fechaInicio.slice(0, 10) : pedido.fechaInicio;
      const fechaEntrega = dto.fechaEntrega ? dto.fechaEntrega.slice(0, 10) : pedido.fechaEntrega;
      if (fechaEntrega < fechaInicio) {
        throw new BadRequestException('La fecha de entrega no puede ser anterior a la fecha de inicio.');
      }

      if (dto.clienteId !== undefined) {
        const cliente = await manager.findOne(Cliente, {
          where: { id: dto.clienteId, activo: true },
        });
        if (!cliente) {
          throw new BadRequestException('El cliente seleccionado no existe o está inactivo.');
        }
        pedido.clienteId = cliente.id;
      }

      if (dto.estadoId !== undefined) {
        const estado = await manager.findOne(Estado, {
          where: { id: dto.estadoId, activo: true },
        });
        if (!estado) {
          throw new BadRequestException('El estado seleccionado no existe o está inactivo.');
        }
        pedido.estadoId = estado.id;
      }

      pedido.fechaInicio = fechaInicio;
      pedido.fechaEntrega = fechaEntrega;

      if (dto.metaFechaHora !== undefined) {
        pedido.metaFechaHora = dto.metaFechaHora ? new Date(dto.metaFechaHora) : null;
      }
      if (dto.observaciones !== undefined) {
        pedido.observaciones = dto.observaciones?.trim() || null;
      }
      if (dto.activo !== undefined) {
        pedido.activo = dto.activo;
      }

      await manager.save(Pedido, pedido);

      if (dto.items) {
        const productoIdsUnicos = new Set(dto.items.map((i) => i.productoId));
        if (productoIdsUnicos.size !== dto.items.length) {
          throw new BadRequestException('No podés repetir el mismo producto dentro del mismo pedido.');
        }

        const productos = await manager.find(Producto, {
          where: { id: In([...productoIdsUnicos]), activo: true },
        });
        if (productos.length !== productoIdsUnicos.size) {
          throw new BadRequestException('Alguno de los productos seleccionados no existe o está inactivo.');
        }

        const actualesPorId = new Map((pedido.items ?? []).map((it) => [it.id, it]));
        const idsConservados = new Set<string>();

        for (const entrada of dto.items) {
          if (entrada.id && actualesPorId.has(entrada.id)) {
            const existente = actualesPorId.get(entrada.id)!;
            existente.productoId = entrada.productoId;
            existente.cantidadPedida = entrada.cantidadPedida;
            existente.metaCantidad = entrada.metaCantidad ?? null;
            existente.activo = true;
            await manager.save(PedidoItem, existente);
            idsConservados.add(existente.id);
          } else {
            const nuevo = manager.create(PedidoItem, {
              pedidoId: pedido.id,
              productoId: entrada.productoId,
              cantidadPedida: entrada.cantidadPedida,
              metaCantidad: entrada.metaCantidad ?? null,
              activo: true,
            });
            const guardado = await manager.save(PedidoItem, nuevo);
            idsConservados.add(guardado.id);
          }
        }

        for (const existente of pedido.items ?? []) {
          if (existente.activo && !idsConservados.has(existente.id)) {
            existente.activo = false;
            await manager.save(PedidoItem, existente);
          }
        }

        if (dto.estadoId === undefined) {
          await this.recalcularEstadoEnTransaccion(manager, pedido.id);
        }
      }
    });

    this.eventosService.emitir('pedido_actualizado', id);
    return this.obtenerDetalle(id);
  }

  async desactivar(id: string): Promise<{ id: string; activo: boolean }> {
    const pedido = await this.pedidoRepo.findOne({ where: { id } });
    if (!pedido) {
      throw new NotFoundException('Pedido no encontrado.');
    }
    pedido.activo = false;
    await this.pedidoRepo.save(pedido);
    this.eventosService.emitir('pedido_eliminado', id);
    return { id: pedido.id, activo: false };
  }

  async recalcularEstadoEnTransaccion(manager: EntityManager, pedidoId: string): Promise<void> {
    const pedido = await manager.findOne(Pedido, {
      where: { id: pedidoId },
      relations: { estado: true },
    });
    if (!pedido || pedido.estado?.nombre === ESTADOS_BASE.CANCELADO) {
      return;
    }

    const items = await manager
      .createQueryBuilder(PedidoItem, 'item')
      .leftJoinAndSelect('item.despachos', 'despacho', 'despacho.activo = true')
      .where('item.pedidoId = :pedidoId', { pedidoId })
      .andWhere('item.activo = true')
      .getMany();

    if (items.length === 0) return;

    let algunDespacho = false;
    let todoDespachado = true;

    for (const item of items) {
      const despachado = (item.despachos ?? []).reduce((acc, d) => acc + d.cantidad, 0);
      if (despachado > 0) algunDespacho = true;
      if (despachado < item.cantidadPedida) todoDespachado = false;
    }

    const nombreObjetivo = todoDespachado
      ? ESTADOS_BASE.DESPACHADO
      : algunDespacho
        ? ESTADOS_BASE.PARCIAL
        : ESTADOS_BASE.ABIERTO;

    if (pedido.estado?.nombre !== nombreObjetivo) {
      const estadoNuevo = await manager.findOne(Estado, {
        where: { nombre: nombreObjetivo, activo: true },
      });
      if (estadoNuevo) {
        pedido.estadoId = estadoNuevo.id;
        await manager.save(Pedido, pedido);
      }
    }
  }

  private mapearPedidoResumen(pedido: Pedido, hoyISO: string): PedidoResumenDto {
    const itemsActivos = (pedido.items ?? []).filter((i) => i.activo);

    const items: PedidoItemResumen[] = itemsActivos.map((item) => {
      const avancesActivos = (item.avances ?? []).filter((a) => a.activo);
      const despachosActivos = (item.despachos ?? []).filter((d) => d.activo);
      const fabricado = avancesActivos.reduce((acc, a) => acc + a.cantidad, 0);
      const despachado = despachosActivos.reduce((acc, d) => acc + d.cantidad, 0);
      const ultimoAvanceDate = avancesActivos.reduce<Date | null>(
        (max, a) => (!max || a.creadoEn > max ? a.creadoEn : max),
        null,
      );

      return {
        id: item.id,
        productoId: item.productoId,
        productoNombre: item.producto?.nombre ?? 'Producto',
        unidadesPorBulto: item.producto?.unidadesPorBulto ?? null,
        cantidadPedida: item.cantidadPedida,
        metaCantidad: item.metaCantidad ?? null,
        fabricado,
        despachado,
        listoEnPlanta: Math.max(0, fabricado - despachado),
        pendienteFabricar: Math.max(0, item.cantidadPedida - fabricado),
        porcentajeFabricado: Math.min(
          100,
          Math.round((fabricado / Math.max(1, item.cantidadPedida)) * 100),
        ),
        porcentajeDespachado: Math.min(
          100,
          Math.round((despachado / Math.max(1, item.cantidadPedida)) * 100),
        ),
        ultimoAvanceEn: ultimoAvanceDate ? ultimoAvanceDate.toISOString() : null,
      };
    });

    const totalPedido = items.reduce((acc, i) => acc + i.cantidadPedida, 0);
    const totalFabricado = items.reduce((acc, i) => acc + i.fabricado, 0);
    const totalDespachado = items.reduce((acc, i) => acc + i.despachado, 0);
    const totalListoEnPlanta = items.reduce((acc, i) => acc + i.listoEnPlanta, 0);
    const totalPendienteFabricar = items.reduce((acc, i) => acc + i.pendienteFabricar, 0);

    const ultimoAvanceISO = items.reduce<string | null>(
      (max, i) => (i.ultimoAvanceEn && (!max || i.ultimoAvanceEn > max) ? i.ultimoAvanceEn : max),
      null,
    );

    const diasRestantes = diferenciaDiasISO(hoyISO, pedido.fechaEntrega);
    const referenciaActualizacion = ultimoAvanceISO
      ? fechaHoyArgentinaISO(new Date(ultimoAvanceISO))
      : fechaHoyArgentinaISO(pedido.creadoEn);
    const diasSinActualizar = diferenciaDiasISO(referenciaActualizacion, hoyISO);

    const estadoNombre = pedido.estado?.nombre ?? ESTADOS_BASE.ABIERTO;
    const alertaInfo = this.calcularAlerta(
      estadoNombre,
      diasRestantes,
      totalPendienteFabricar,
      diasSinActualizar,
    );

    return {
      id: pedido.id,
      codigo: pedido.codigo,
      cliente: { id: pedido.cliente.id, nombre: pedido.cliente.nombre },
      estado: { id: pedido.estado.id, nombre: estadoNombre },
      creadoPor: { id: pedido.creadoPor.id, nombre: pedido.creadoPor.nombre },
      fechaInicio: pedido.fechaInicio,
      fechaEntrega: pedido.fechaEntrega,
      metaFechaHora: pedido.metaFechaHora ? pedido.metaFechaHora.toISOString() : null,
      observaciones: pedido.observaciones,
      activo: pedido.activo,
      creadoEn: pedido.creadoEn.toISOString(),
      actualizadoEn: pedido.actualizadoEn.toISOString(),
      items,
      resumen: {
        totalPedido,
        totalFabricado,
        totalDespachado,
        totalListoEnPlanta,
        totalPendienteFabricar,
        porcentajeFabricado: Math.min(
          100,
          Math.round((totalFabricado / Math.max(1, totalPedido)) * 100),
        ),
        porcentajeDespachado: Math.min(
          100,
          Math.round((totalDespachado / Math.max(1, totalPedido)) * 100),
        ),
        diasRestantes,
        ultimoAvanceEn: ultimoAvanceISO,
        ...alertaInfo,
      },
    };
  }

  private calcularAlerta(
    estadoNombre: string,
    diasRestantes: number,
    totalPendienteFabricar: number,
    diasSinActualizar: number,
  ): {
    alerta: TipoAlertaPedido;
    etiquetaAlerta: string;
    motivoAlerta: string | null;
    requiereAtencion: boolean;
  } {
    if (estadoNombre === ESTADOS_BASE.DESPACHADO) {
      return {
        alerta: 'DESPACHADO',
        etiquetaAlerta: 'Despachado',
        motivoAlerta: null,
        requiereAtencion: false,
      };
    }
    if (estadoNombre === ESTADOS_BASE.CANCELADO) {
      return {
        alerta: 'CANCELADO',
        etiquetaAlerta: 'Cancelado',
        motivoAlerta: null,
        requiereAtencion: false,
      };
    }
    if (diasRestantes < 0) {
      return {
        alerta: 'VENCIDO',
        etiquetaAlerta: 'Vencido',
        motivoAlerta: 'La fecha de entrega comprometida ya pasó.',
        requiereAtencion: true,
      };
    }
    if (diasRestantes <= 2 && totalPendienteFabricar > 0) {
      return {
        alerta: 'EN_RIESGO',
        etiquetaAlerta: 'En riesgo',
        motivoAlerta: `Quedan ${diasRestantes} día(s) y faltan ${totalPendienteFabricar.toLocaleString('es-AR')} unidades por fabricar.`,
        requiereAtencion: true,
      };
    }
    if (diasRestantes <= 2 && totalPendienteFabricar === 0) {
      return {
        alerta: 'DESPACHO_PROXIMO',
        etiquetaAlerta: 'Despacho próximo',
        motivoAlerta: 'Producción completa. Coordinar despacho antes del vencimiento.',
        requiereAtencion: true,
      };
    }
    if (diasSinActualizar >= 2 && totalPendienteFabricar > 0) {
      return {
        alerta: 'SIN_ACTUALIZAR',
        etiquetaAlerta: 'Sin actualizar',
        motivoAlerta: `Hace ${diasSinActualizar} días que no se registran avances.`,
        requiereAtencion: true,
      };
    }
    if (totalPendienteFabricar === 0) {
      return {
        alerta: 'LISTO_PARA_DESPACHAR',
        etiquetaAlerta: 'Listo para despachar',
        motivoAlerta: null,
        requiereAtencion: false,
      };
    }
    if (estadoNombre === ESTADOS_BASE.PARCIAL) {
      return {
        alerta: 'PARCIAL',
        etiquetaAlerta: 'Despacho parcial',
        motivoAlerta: null,
        requiereAtencion: false,
      };
    }
    return {
      alerta: 'EN_PRODUCCION',
      etiquetaAlerta: 'En producción',
      motivoAlerta: null,
      requiereAtencion: false,
    };
  }

  private pesoOrden(p: PedidoResumenDto): number {
    switch (p.resumen.alerta) {
      case 'VENCIDO':
        return 0;
      case 'EN_RIESGO':
        return 1;
      case 'DESPACHO_PROXIMO':
        return 2;
      case 'SIN_ACTUALIZAR':
        return 3;
      case 'PARCIAL':
        return 4;
      case 'EN_PRODUCCION':
        return 5;
      case 'LISTO_PARA_DESPACHAR':
        return 6;
      case 'DESPACHADO':
        return 7;
      case 'CANCELADO':
        return 8;
    }
  }
}
