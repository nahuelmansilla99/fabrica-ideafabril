import { MigrationInterface, QueryRunner } from 'typeorm';
import { PERMISOS } from '../../common/constants/permisos.constants';

const NUEVOS_PERMISOS_ADMIN = [
  PERMISOS.REACTIVAR_REGISTROS,
  PERMISOS.GESTIONAR_USUARIOS,
  PERMISOS.GESTIONAR_ROLES,
  PERMISOS.VER_AUDITORIA,
];

const NUEVOS_PERMISOS_SISTEMA = [
  ...NUEVOS_PERMISOS_ADMIN,
  PERMISOS.GESTIONAR_ESTADOS,
  PERMISOS.ADMINISTRAR_TERMINALES,
];

export class PermisosGranularesAdministracion1734700000000 implements MigrationInterface {
  name = 'PermisosGranularesAdministracion1734700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const roles = (await queryRunner.query(
      `SELECT "id", "nombre", "permisos" FROM "roles"`,
    )) as Array<{ id: string; nombre: string; permisos: string[] }>;

    for (const rol of roles) {
      const actuales = Array.isArray(rol.permisos) ? rol.permisos : [];
      let nuevos: string[] | null = null;

      if (actuales.includes(PERMISOS.ADMINISTRAR_SISTEMA)) {
        nuevos = [...new Set([...actuales, ...NUEVOS_PERMISOS_SISTEMA])];
      } else if (rol.nombre === 'ADMIN') {
        nuevos = [...new Set([...actuales, ...NUEVOS_PERMISOS_ADMIN])];
      }

      if (nuevos && nuevos.length !== actuales.length) {
        await queryRunner.query(
          `UPDATE "roles" SET "permisos" = $1::jsonb WHERE "id" = $2`,
          [JSON.stringify(nuevos), rol.id],
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const remover = new Set<string>(NUEVOS_PERMISOS_SISTEMA);
    const roles = (await queryRunner.query(
      `SELECT "id", "permisos" FROM "roles"`,
    )) as Array<{ id: string; permisos: string[] }>;

    for (const rol of roles) {
      const actuales = Array.isArray(rol.permisos) ? rol.permisos : [];
      const filtrados = actuales.filter((p) => !remover.has(p));
      if (filtrados.length !== actuales.length) {
        await queryRunner.query(
          `UPDATE "roles" SET "permisos" = $1::jsonb WHERE "id" = $2`,
          [JSON.stringify(filtrados), rol.id],
        );
      }
    }
  }
}
