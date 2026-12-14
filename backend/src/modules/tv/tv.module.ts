import { Module } from '@nestjs/common';
import { TvTokenGuard } from '../../common/guards/tv-token.guard';
import { PedidosModule } from '../pedidos/pedidos.module';
import { TvController } from './tv.controller';

@Module({
  imports: [PedidosModule],
  controllers: [TvController],
  providers: [TvTokenGuard],
})
export class TvModule {}
