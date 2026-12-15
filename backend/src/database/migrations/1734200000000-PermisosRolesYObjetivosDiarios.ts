import { MigrationInterface, QueryRunner } from 'typeorm';
import { PERMISOS_POR_ROL_BASE } from '../../common/constants/permisos.constants';

export class PermisosRolesYObjetivosDiarios1734200000000 implements MigrationInterface {
  name = 'PermisosRolesYObjetivosDiarios1734200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "permisos" jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );

    for (const [nombreRol, permisos] of Object.entries(PERMISOS_POR_ROL_BASE)) {
      await queryRunner.query(
        `UPDATE "roles" SET "permisos" = $1::jsonb WHERE "nombre" = $2 AND "permisos" = '[]'::jsonb`,
        [JSON.stringify(permisos), nombreRol],
      );
    }

    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "meta_tipo" varchar(20)`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "meta_fecha" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedidos" DROP COLUMN IF EXISTS "meta_fecha_hora"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "meta_fecha_hora" timestamptz`,
    );
    await queryRunner.query(`ALTER TABLE "pedidos" DROP COLUMN IF EXISTS "meta_fecha"`);
    await queryRunner.query(`ALTER TABLE "pedidos" DROP COLUMN IF EXISTS "meta_tipo"`);
    await queryRunner.query(`ALTER TABLE "roles" DROP COLUMN IF EXISTS "permisos"`);
  }
}
