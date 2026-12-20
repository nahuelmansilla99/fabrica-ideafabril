import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { buildTypeOrmOptions } from './config/typeorm.config';
import { AuthModule } from './modules/auth/auth.module';
import { AvancesModule } from './modules/avances/avances.module';
import { ClientesModule } from './modules/clientes/clientes.module';
import { DespachosModule } from './modules/despachos/despachos.module';
import { EstadosModule } from './modules/estados/estados.module';
import { EventosModule } from './modules/eventos/eventos.module';
import { HealthModule } from './modules/health/health.module';
import { PedidosModule } from './modules/pedidos/pedidos.module';
import { ProductosModule } from './modules/productos/productos.module';
import { ReportesModule } from './modules/reportes/reportes.module';
import { RolesModule } from './modules/roles/roles.module';
import { TvModule } from './modules/tv/tv.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot({
      errorMessage:
        'Demasiados intentos en poco tiempo. Esperá un minuto antes de volver a intentar.',
      throttlers: [{ ttl: 60_000, limit: 120 }],
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => buildTypeOrmOptions(),
    }),
    EventosModule,
    AuthModule,
    RolesModule,
    EstadosModule,
    UsuariosModule,
    ClientesModule,
    ProductosModule,
    PedidosModule,
    AvancesModule,
    DespachosModule,
    ReportesModule,
    TvModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
