---
name: nestjs-typeorm-standards
description: >-
  Estándares obligatorios para crear o modificar módulos NestJS, entidades TypeORM,
  migraciones PostgreSQL, DTOs, transacciones y tests Jest en backend/.
---

# Estándares Backend (NestJS + TypeORM + PostgreSQL + Jest)

Aplicá este flujo siempre que agregues o modifiques endpoints, lógica de negocio o esquema de base de datos.

## 1. Reglas de Base de Datos y Entidades
* **UUID obligatorio:** Todas las tablas usan `@PrimaryGeneratedColumn('uuid')` y columnas FK `type: 'uuid'`. Nunca usar PK entero autoincremental.
* **Borrado lógico global:** Todas las entidades incluyen `@Column({ type: 'boolean', default: true }) activo!: boolean;`. Las bajas se resuelven pasando `activo = false` y los listados filtran `activo = true` por defecto.
* **Sin enums hardcodeados en PostgreSQL:** Catálogos extensibles como `roles` y `estados` son tablas independientes con FK `uuid`.
* **Nombres en español:** Nombres de tablas y columnas SQL en `snake_case` español; propiedades TypeScript en `camelCase` español.
* **Credenciales protegidas:** `password_hash` y `pin_hash` llevan `select: false` en la entidad y se hashean siempre con `argon2`.

## 2. Migraciones TypeORM
* `synchronize` permanece **siempre `false`**.
* Nunca editar una migración ya aplicada en producción; crear siempre una nueva migración incremental en `src/database/migrations/` con `up()` y `down()` completos e índices en FKs y columnas de filtro/reporte.
* Mantener `src/database/seeds/seed.ts` **100% idempotente**.

## 3. Estructura de módulos NestJS
```text
src/modules/<modulo>/
├── dto/
│   └── <modulo>.dto.ts
├── <modulo>.controller.ts
├── <modulo>.service.ts
├── <modulo>.service.spec.ts
└── <modulo>.module.ts
```

* Validar todos los params UUID con `ParseUUIDPipe`.
* Validar payloads con DTOs `class-validator` (`whitelist: true`, `forbidNonWhitelisted: true`).
* Envolvé en `this.dataSource.transaction(...)` cualquier operación que escriba en varias tablas o recalcule estados derivados.
* Emití eventos SSE (`EventosService.emitir(...)`) tras mutaciones visibles en tablero, planta o TV.
* Usar consultas parametrizadas (`$1`, `$2`, ...) en cualquier SQL nativo; prohibido interpolar valores de usuario en strings SQL.

## 4. Verificación obligatoria
```bash
npm run build
npm test
```
