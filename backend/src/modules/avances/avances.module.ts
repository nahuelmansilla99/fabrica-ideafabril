import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AvanceProduccion, PedidoItem, Usuario } from '../../database/entities';
import { AvancesController } from './avances.controller';
import { AvancesService } from './avances.service';

@Module({
  imports: [TypeOrmModule.forFeature([AvanceProduccion, PedidoItem, Usuario])],
  controllers: [AvancesController],
  providers: [AvancesService],
  exports: [AvancesService],
})
export class AvancesModule {}
