import { MigrationInterface, QueryRunner } from 'typeorm';

export class PinHashNullableParaEstacion1734100000000 implements MigrationInterface {
  name = 'PinHashNullableParaEstacion1734100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" ALTER COLUMN "pin_hash" DROP NOT NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "usuarios" SET "pin_hash" = '' WHERE "pin_hash" IS NULL`,
    );
    await queryRunner.query(`ALTER TABLE "usuarios" ALTER COLUMN "pin_hash" SET NOT NULL`);
  }
}
