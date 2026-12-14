import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Estado, Pedido } from '../../database/entities';
import { EstadosController } from './estados.controller';
import { EstadosService } from './estados.service';

@Module({
  imports: [TypeOrmModule.forFeature([Estado, Pedido])],
  controllers: [EstadosController],
  providers: [EstadosService],
  exports: [EstadosService],
})
export class EstadosModule {}
