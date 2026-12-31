import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import {
  AuditoriaAcceso,
  AvanceProduccion,
  BloqueoAcceso,
  Cliente,
  Despacho,
  EstacionPlanta,
  Estado,
  Pedido,
  PedidoItem,
  Producto,
  Rol,
  Usuario,
} from '../database/entities';
import { EsquemaInicial1734000000000 } from '../database/migrations/1734000000000-EsquemaInicial';
import { PinHashNullableParaEstacion1734100000000 } from '../database/migrations/1734100000000-PinHashNullableParaEstacion';
import { PermisosRolesYObjetivosDiarios1734200000000 } from '../database/migrations/1734200000000-PermisosRolesYObjetivosDiarios';
import { OrdenPlantaPedidos1734300000000 } from '../database/migrations/1734300000000-OrdenPlantaPedidos';
import { EstacionesPlantaRevocables1734400000000 } from '../database/migrations/1734400000000-EstacionesPlantaRevocables';
import { TokenVersionUsuarios1734500000000 } from '../database/migrations/1734500000000-TokenVersionUsuarios';
import { AuditoriaYBloqueosAcceso1734600000000 } from '../database/migrations/1734600000000-AuditoriaYBloqueosAcceso';
import { PermisosGranularesAdministracion1734700000000 } from '../database/migrations/1734700000000-PermisosGranularesAdministracion';
import { RolesSoloSysadmin1734800000000 } from '../database/migrations/1734800000000-RolesSoloSysadmin';

export const ENTIDADES = [
  Rol,
  Estado,
  Usuario,
  Cliente,
  Producto,
  Pedido,
  PedidoItem,
  AvanceProduccion,
  Despacho,
  EstacionPlanta,
  BloqueoAcceso,
  AuditoriaAcceso,
];

export const MIGRACIONES = [
  EsquemaInicial1734000000000,
  PinHashNullableParaEstacion1734100000000,
  PermisosRolesYObjetivosDiarios1734200000000,
  OrdenPlantaPedidos1734300000000,
  EstacionesPlantaRevocables1734400000000,
  TokenVersionUsuarios1734500000000,
  AuditoriaYBloqueosAcceso1734600000000,
  PermisosGranularesAdministracion1734700000000,
  RolesSoloSysadmin1734800000000,
];

export function buildTypeOrmOptions(): DataSourceOptions {
  const esProd = process.env.NODE_ENV === 'production';
  const password = process.env.DB_PASSWORD?.trim();
  if (esProd && !password) {
    throw new Error('[Seguridad] DB_PASSWORD es obligatorio en producción.');
  }

  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER ?? 'ideafabril',
    password: password ?? 'ideafabril',
    database: process.env.DB_NAME ?? 'ideafabril_interno',
    entities: ENTIDADES,
    migrations: MIGRACIONES,
    synchronize: false,
    migrationsRun: false,
    logging: process.env.DB_LOGGING === 'true',
  };
}

const AppDataSource = new DataSource(buildTypeOrmOptions());
export default AppDataSource;
