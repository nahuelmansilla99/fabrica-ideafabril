import { MigrationInterface, QueryRunner } from 'typeorm';

export class TokenVersionUsuarios1734500000000 implements MigrationInterface {
  name = 'TokenVersionUsuarios1734500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "usuarios"
      ADD COLUMN IF NOT EXISTS "token_version" integer NOT NULL DEFAULT 1
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "usuarios"
      DROP COLUMN IF EXISTS "token_version"
    `);
  }
}
