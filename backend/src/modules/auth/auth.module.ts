import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EstacionPlantaGuard } from '../../common/guards/estacion-planta.guard';
import {
  obtenerJwtSecret,
  obtenerSessionTtlDias,
} from '../../config/security.config';
import {
  AuditoriaAcceso,
  BloqueoAcceso,
  EstacionPlanta,
  Usuario,
} from '../../database/entities';
import { AuditoriaAccesoService } from './auditoria-acceso.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { LoginLockoutService } from './login-lockout.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Usuario,
      EstacionPlanta,
      BloqueoAcceso,
      AuditoriaAcceso,
    ]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: obtenerJwtSecret(configService),
        signOptions: {
          expiresIn: obtenerSessionTtlDias(configService) * 24 * 60 * 60,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    LoginLockoutService,
    AuditoriaAccesoService,
    JwtStrategy,
    EstacionPlantaGuard,
  ],
  exports: [
    AuthService,
    LoginLockoutService,
    AuditoriaAccesoService,
    EstacionPlantaGuard,
    JwtModule,
  ],
})
export class AuthModule {}
