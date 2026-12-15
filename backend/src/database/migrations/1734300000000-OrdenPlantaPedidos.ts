import { MigrationInterface, QueryRunner } from 'typeorm';

export class OrdenPlantaPedidos1734300000000 implements MigrationInterface {
  name = 'OrdenPlantaPedidos1734300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "orden_planta" integer`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_pedidos_orden_planta" ON "pedidos" ("orden_planta") WHERE "orden_planta" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_pedidos_orden_planta"`);
    await queryRunner.query(`ALTER TABLE "pedidos" DROP COLUMN IF EXISTS "orden_planta"`);
  }
}
