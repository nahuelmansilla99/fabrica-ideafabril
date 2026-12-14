---
description: Reglas obligatorias de arquitectura, base de datos, frontend Angular, backend NestJS y despliegue para Idea Fabril.
---

# Reglas de Arquitectura · Idea Fabril

Estas reglas son obligatorias en todo el repositorio. Nunca se debe sacrificar calidad arquitectónica por ahorrar líneas de código.

## 1. Base de Datos y Dominio (PostgreSQL + TypeORM)
* **PK y FK siempre `uuid`:** Ninguna tabla usa enteros autoincrementales como clave primaria o foránea. Si se necesita un identificador legible por humanos (como `pedidos.codigo`), se guarda en una columna separada y el `id` permanece `uuid`.
* **Borrado lógico global:** Todas las tablas llevan `activo: boolean` (default `true`). Nunca se hacen borrados físicos (`DELETE` real).
* **Sin enums hardcodeados en DB:** Valores extensibles como `roles` y `estados` viven en sus propias tablas relacionales.
* **Idioma español:** Tablas, columnas, entidades, DTOs, rutas internas y textos de UI en español claro.
* **Migraciones formales:** `synchronize: false` siempre. Todo cambio de esquema se hace mediante una nueva migración versionada de TypeORM.

## 2. Frontend (Angular + Tailwind CSS + Jest)
* **4 archivos obligatorios por componente:** Todo componente (sin excepción) se crea con `.component.ts`, `.component.html`, `.component.css` y `.component.spec.ts`. Nunca usar `template:` inline.
* **Componentes chicos y reutilizables (DRY):** Nunca duplicar bloques de UI (modales, badges, barras de progreso, alertas, tarjetas KPI). Extraer y reutilizar desde `src/app/shared/components/` y descomponer features grandes en subcomponentes.
* **Estilos y colores 100% por variables CSS:** Todos los colores de marca, estados, bordes y superficies viven en `:root` dentro de `src/styles.css` y se mapean en `tailwind.config.js`. Prohibido hardcodear códigos hex (`#...`) dentro de `.html` o `.ts` de componentes. Editar una línea en `styles.css` debe actualizar el color en todo el proyecto.
* **Modales reutilizables:** Todo modal usa el componente genérico `app-modal` con proyección de contenido (`ng-content`).
* **Angular moderno obligatorio:** `standalone: true`, `ChangeDetectionStrategy.OnPush`, Signals (`signal`, `computed`, `input`, `output`), `ReactiveFormsModule` en todos los formularios, `@if`/`@for`, `inject()`, TypeScript estricto (prohibido `any`).
* **Testing con Jest:** Cada componente y servicio nuevo debe tener su `.spec.ts` ejecutándose con Jest.

## 3. Backend (NestJS + TypeORM + Jest)
* Arquitectura modular por dominio (`controller`, `service`, `dto/`, `*.spec.ts`).
* Validación estricta con `class-validator` (`whitelist: true`, `forbidNonWhitelisted: true`) y `ParseUUIDPipe` en todos los parámetros UUID.
* Transacciones explícitas (`dataSource.transaction`) en operaciones que afecten más de una tabla o recalculen estados.
* Seguridad: `argon2` para contraseñas y PINs, `select: false` en columnas de hashes, cookies `HttpOnly`.

## 4. Verificación antes de dar una tarea por terminada
* Backend: `npm run build` y `npm test` deben pasar sin errores.
* Frontend: `npx tsc -p tsconfig.app.json --noEmit`, `npm run build` y `npm test` (Jest) deben pasar sin errores.
* Infraestructura: `docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.local.yml config` válido.
