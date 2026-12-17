import { MigrationInterface, QueryRunner } from 'typeorm';

export class EstacionesPlantaRevocables1734400000000 implements MigrationInterface {
  name = 'EstacionesPlantaRevocables1734400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "estaciones_planta" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "autorizada_por_id" uuid NULL,
        "etiqueta" varchar(120) NULL,
        "activo" boolean NOT NULL DEFAULT true,
        "revocada_en" timestamptz NULL,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_estaciones_planta" PRIMARY KEY ("id"),
        CONSTRAINT "FK_estaciones_planta_autorizada_por"
          FOREIGN KEY ("autorizada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_estaciones_planta_activo" ON "estaciones_planta" ("activo") WHERE "activo" = true`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_estaciones_planta_activo"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "estaciones_planta"`);
  }
}
