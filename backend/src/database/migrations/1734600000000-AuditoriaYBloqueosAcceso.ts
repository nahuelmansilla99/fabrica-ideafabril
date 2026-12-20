import { MigrationInterface, QueryRunner } from 'typeorm';

export class AuditoriaYBloqueosAcceso1734600000000 implements MigrationInterface {
  name = 'AuditoriaYBloqueosAcceso1734600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "usuarios"
      ALTER COLUMN "usuario" TYPE varchar(120)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bloqueos_acceso" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "clave" varchar(180) NOT NULL,
        "tipo" varchar(20) NOT NULL,
        "identificador" varchar(160) NOT NULL,
        "intentos_fallidos" integer NOT NULL DEFAULT 0,
        "primera_falla_en" timestamptz NOT NULL DEFAULT now(),
        "bloqueado_hasta" timestamptz NULL,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_bloqueos_acceso" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_bloqueos_acceso_clave" UNIQUE ("clave")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bloqueos_acceso_activo_hasta"
      ON "bloqueos_acceso" ("activo", "bloqueado_hasta")
      WHERE "activo" = true
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "auditoria_accesos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tipo" varchar(30) NOT NULL,
        "identificador" varchar(160) NOT NULL,
        "usuario_id" uuid NULL,
        "exitoso" boolean NOT NULL,
        "motivo" varchar(120) NULL,
        "ip" varchar(64) NULL,
        "user_agent" varchar(255) NULL,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_auditoria_accesos" PRIMARY KEY ("id"),
        CONSTRAINT "FK_auditoria_accesos_usuario"
          FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_auditoria_accesos_creado_en"
      ON "auditoria_accesos" ("creado_en" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_auditoria_accesos_identificador"
      ON "auditoria_accesos" ("identificador", "creado_en" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_auditoria_accesos_identificador"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_auditoria_accesos_creado_en"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "auditoria_accesos"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_bloqueos_acceso_activo_hasta"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "bloqueos_acceso"`);
    await queryRunner.query(`
      ALTER TABLE "usuarios"
      ALTER COLUMN "usuario" TYPE varchar(60)
    `);
  }
}
