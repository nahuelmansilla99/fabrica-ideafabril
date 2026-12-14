import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Despacho, Pedido, PedidoItem } from '../../database/entities';
import { PedidosModule } from '../pedidos/pedidos.module';
import { DespachosController } from './despachos.controller';
import { DespachosService } from './despachos.service';

@Module({
  imports: [TypeOrmModule.forFeature([Despacho, Pedido, PedidoItem]), PedidosModule],
  controllers: [DespachosController],
  providers: [DespachosService],
  exports: [DespachosService],
})
export class DespachosModule {}
