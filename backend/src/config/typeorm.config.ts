import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import {
  AvanceProduccion,
  Cliente,
  Despacho,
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
];

export const MIGRACIONES = [
  EsquemaInicial1734000000000,
  PinHashNullableParaEstacion1734100000000,
  PermisosRolesYObjetivosDiarios1734200000000,
  OrdenPlantaPedidos1734300000000,
];

export function buildTypeOrmOptions(): DataSourceOptions {
  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER ?? 'ideafabril',
    password: process.env.DB_PASSWORD ?? 'ideafabril',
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
