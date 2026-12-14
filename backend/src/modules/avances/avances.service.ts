import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ESTADOS_BASE } from '../../common/constants/dominio.constants';
import { AvanceProduccion, PedidoItem, Usuario } from '../../database/entities';
import { AuthService } from '../auth/auth.service';
import { EventosService } from '../eventos/eventos.service';
import { CrearAvanceOficinaDto, CrearAvancePlantaDto } from './dto/avance.dto';

@Injectable()
export class AvancesService {
  constructor(
    @InjectRepository(AvanceProduccion)
    private readonly avanceRepo: Repository<AvanceProduccion>,
    @InjectRepository(PedidoItem)
    private readonly itemRepo: Repository<PedidoItem>,
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
    private readonly authService: AuthService,
    private readonly eventosService: EventosService,
  ) {}

  async registrarDesdePlanta(dto: CrearAvancePlantaDto): Promise<AvanceProduccion> {
    const pinPayload = this.authService.verificarPinToken(dto.pinToken);
    return this.registrar(dto.pedidoItemId, pinPayload.sub, dto.cantidad);
  }

  async registrarDesdeOficina(
    dto: CrearAvanceOficinaDto,
    usuarioActualId: string,
  ): Promise<AvanceProduccion> {
    return this.registrar(dto.pedidoItemId, dto.usuarioId ?? usuarioActualId, dto.cantidad);
  }

  async anular(id: string): Promise<AvanceProduccion> {
    const avance = await this.avanceRepo.findOne({ where: { id } });
    if (!avance) {
      throw new NotFoundException('Registro de avance no encontrado.');
    }
    avance.activo = false;
    const guardado = await this.avanceRepo.save(avance);
    this.eventosService.emitir('avance_actualizado', guardado.id);
    return guardado;
  }

  async reactivar(id: string): Promise<AvanceProduccion> {
    const avance = await this.avanceRepo.findOne({ where: { id } });
    if (!avance) {
      throw new NotFoundException('Registro de avance no encontrado.');
    }
    avance.activo = true;
    const guardado = await this.avanceRepo.save(avance);
    this.eventosService.emitir('avance_actualizado', guardado.id);
    return guardado;
  }

  private async registrar(
    pedidoItemId: string,
    usuarioId: string,
    cantidad: number,
  ): Promise<AvanceProduccion> {
    const item = await this.itemRepo.findOne({
      where: { id: pedidoItemId, activo: true },
      relations: { pedido: { estado: true } },
    });
    if (!item || !item.pedido?.activo) {
      throw new NotFoundException('El ítem del pedido no existe o está inactivo.');
    }

    const estadoNombre = item.pedido.estado?.nombre;
    if (estadoNombre === ESTADOS_BASE.DESPACHADO || estadoNombre === ESTADOS_BASE.CANCELADO) {
      throw new BadRequestException(
        `No se pueden cargar avances en un pedido con estado ${estadoNombre}.`,
      );
    }

    const usuario = await this.usuarioRepo.findOne({ where: { id: usuarioId, activo: true } });
    if (!usuario) {
      throw new BadRequestException('El usuario que registra el avance no existe o está inactivo.');
    }

    const avance = await this.avanceRepo.save(
      this.avanceRepo.create({
        pedidoItemId: item.id,
        usuarioId: usuario.id,
        cantidad,
        activo: true,
      }),
    );

    this.eventosService.emitir('avance_registrado', item.pedidoId);
    return avance;
  }
}
