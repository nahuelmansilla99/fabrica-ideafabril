import { MigrationInterface, QueryRunner } from 'typeorm';

export class EsquemaInicial1734000000000 implements MigrationInterface {
  name = 'EsquemaInicial1734000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS pedidos_codigo_seq START WITH 1 INCREMENT BY 1`);

    await queryRunner.query(`
      CREATE TABLE "roles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(50) NOT NULL,
        "descripcion" varchar(255),
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_roles" PRIMARY KEY ("id"),
        CONSTRAINT "uq_roles_nombre" UNIQUE ("nombre")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "estados" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(50) NOT NULL,
        "descripcion" varchar(255),
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_estados" PRIMARY KEY ("id"),
        CONSTRAINT "uq_estados_nombre" UNIQUE ("nombre")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "usuarios" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(120) NOT NULL,
        "usuario" varchar(60),
        "password_hash" text,
        "pin_hash" text NOT NULL,
        "rol_id" uuid NOT NULL,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_usuarios" PRIMARY KEY ("id"),
        CONSTRAINT "uq_usuarios_usuario" UNIQUE ("usuario"),
        CONSTRAINT "fk_usuarios_rol" FOREIGN KEY ("rol_id") REFERENCES "roles"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "clientes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(150) NOT NULL,
        "observaciones" text,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_clientes" PRIMARY KEY ("id"),
        CONSTRAINT "uq_clientes_nombre" UNIQUE ("nombre")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "productos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(150) NOT NULL,
        "unidades_por_bulto" int,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_productos" PRIMARY KEY ("id"),
        CONSTRAINT "uq_productos_nombre" UNIQUE ("nombre"),
        CONSTRAINT "chk_productos_unidades_bulto" CHECK ("unidades_por_bulto" IS NULL OR "unidades_por_bulto" > 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "pedidos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "codigo" varchar(30) NOT NULL,
        "cliente_id" uuid NOT NULL,
        "creado_por_id" uuid NOT NULL,
        "estado_id" uuid NOT NULL,
        "fecha_inicio" date NOT NULL,
        "fecha_entrega" date NOT NULL,
        "meta_fecha_hora" timestamptz,
        "observaciones" text,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_pedidos" PRIMARY KEY ("id"),
        CONSTRAINT "uq_pedidos_codigo" UNIQUE ("codigo"),
        CONSTRAINT "chk_pedidos_fechas" CHECK ("fecha_entrega" >= "fecha_inicio"),
        CONSTRAINT "fk_pedidos_cliente" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_pedidos_creado_por" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_pedidos_estado" FOREIGN KEY ("estado_id") REFERENCES "estados"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "pedido_items" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "pedido_id" uuid NOT NULL,
        "producto_id" uuid NOT NULL,
        "cantidad_pedida" int NOT NULL,
        "meta_cantidad" int,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_pedido_items" PRIMARY KEY ("id"),
        CONSTRAINT "chk_pedido_items_cantidad" CHECK ("cantidad_pedida" > 0),
        CONSTRAINT "chk_pedido_items_meta" CHECK ("meta_cantidad" IS NULL OR "meta_cantidad" > 0),
        CONSTRAINT "fk_pedido_items_pedido" FOREIGN KEY ("pedido_id") REFERENCES "pedidos"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_pedido_items_producto" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "avances_produccion" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "pedido_item_id" uuid NOT NULL,
        "usuario_id" uuid NOT NULL,
        "cantidad" int NOT NULL,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_avances_produccion" PRIMARY KEY ("id"),
        CONSTRAINT "chk_avances_cantidad" CHECK ("cantidad" > 0),
        CONSTRAINT "fk_avances_pedido_item" FOREIGN KEY ("pedido_item_id") REFERENCES "pedido_items"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_avances_usuario" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "despachos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "pedido_item_id" uuid NOT NULL,
        "usuario_id" uuid NOT NULL,
        "cantidad" int NOT NULL,
        "numero_remito" varchar(80),
        "observacion" text,
        "fecha_despacho" timestamptz NOT NULL DEFAULT now(),
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_despachos" PRIMARY KEY ("id"),
        CONSTRAINT "chk_despachos_cantidad" CHECK ("cantidad" > 0),
        CONSTRAINT "fk_despachos_pedido_item" FOREIGN KEY ("pedido_item_id") REFERENCES "pedido_items"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_despachos_usuario" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`CREATE INDEX "idx_usuarios_rol_activo" ON "usuarios" ("rol_id", "activo")`);
    await queryRunner.query(`CREATE INDEX "idx_pedidos_cliente_activo" ON "pedidos" ("cliente_id", "activo")`);
    await queryRunner.query(`CREATE INDEX "idx_pedidos_estado_entrega" ON "pedidos" ("estado_id", "fecha_entrega")`);
    await queryRunner.query(`CREATE INDEX "idx_pedido_items_pedido" ON "pedido_items" ("pedido_id", "activo")`);
    await queryRunner.query(`CREATE INDEX "idx_avances_item_activo" ON "avances_produccion" ("pedido_item_id", "activo")`);
    await queryRunner.query(`CREATE INDEX "idx_avances_creado_en" ON "avances_produccion" ("creado_en")`);
    await queryRunner.query(`CREATE INDEX "idx_avances_usuario" ON "avances_produccion" ("usuario_id", "activo")`);
    await queryRunner.query(`CREATE INDEX "idx_despachos_item_activo" ON "despachos" ("pedido_item_id", "activo")`);
    await queryRunner.query(`CREATE INDEX "idx_despachos_fecha" ON "despachos" ("fecha_despacho")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "despachos"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "avances_produccion"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "pedido_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "pedidos"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "productos"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "clientes"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "usuarios"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "estados"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "roles"`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS pedidos_codigo_seq`);
  }
}
