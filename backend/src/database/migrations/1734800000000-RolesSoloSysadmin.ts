import { MigrationInterface, QueryRunner } from 'typeorm';
import { PERMISOS } from '../../common/constants/permisos.constants';

export class RolesSoloSysadmin1734800000000 implements MigrationInterface {
  name = 'RolesSoloSysadmin1734800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const roles = (await queryRunner.query(
      `SELECT "id", "permisos" FROM "roles"`,
    )) as Array<{ id: string; permisos: string[] }>;

    for (const rol of roles) {
      const actuales = Array.isArray(rol.permisos) ? rol.permisos : [];
      const filtrados = actuales.filter((p) => p !== PERMISOS.GESTIONAR_ROLES);

      if (filtrados.length !== actuales.length) {
        await queryRunner.query(
          `UPDATE "roles" SET "permisos" = $1::jsonb WHERE "id" = $2`,
          [JSON.stringify(filtrados), rol.id],
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const roles = (await queryRunner.query(
      `SELECT "id", "nombre", "permisos" FROM "roles"`,
    )) as Array<{ id: string; nombre: string; permisos: string[] }>;

    for (const rol of roles) {
      const actuales = Array.isArray(rol.permisos) ? rol.permisos : [];
      const corresponde =
        actuales.includes(PERMISOS.ADMINISTRAR_SISTEMA) || rol.nombre === 'ADMIN';

      if (corresponde && !actuales.includes(PERMISOS.GESTIONAR_ROLES)) {
        const restaurados = [...actuales, PERMISOS.GESTIONAR_ROLES];
        await queryRunner.query(
          `UPDATE "roles" SET "permisos" = $1::jsonb WHERE "id" = $2`,
          [JSON.stringify(restaurados), rol.id],
        );
      }
    }
  }
}
