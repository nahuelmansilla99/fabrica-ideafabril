# Idea Fabril · Sistema Interno (`interno.ideafabril.com`)

Sistema web interno para seguimiento de entregas multi-producto, carga rápida de producción en planta, despachos parciales/totales, vista TV en vivo y reportes de productividad.

## Stack
- **Frontend:** Angular 19 (standalone + Signals) + Tailwind CSS + Chart.js
- **Backend:** NestJS 11 + TypeORM + PostgreSQL 16 + Argon2 + SSE
- **Infraestructura:** Docker Compose + Dokploy + Cloudflare

## Base de datos (9 tablas en español, 100% UUID + borrado lógico `activo`)
`roles`, `estados`, `usuarios`, `clientes`, `productos`, `pedidos`, `pedido_items`, `avances_produccion`, `despachos`.

---

## Levantar toda la app en 1 solo comando (Local con Docker)

Asegurate de tener **Docker Desktop** abierto y ejecutá en la raíz del proyecto:

```bash
npm run up
```

Eso construye y levanta automáticamente **PostgreSQL 16**, aplica las **migraciones**, corre el **seed con datos demo**, inicia **NestJS** y sirve **Angular** en:
- **App / Tablero:** `http://localhost:8080`
- **Vista TV de ejemplo:** `http://localhost:8080/tv?token=tv-demo-ideafabril-2026`

Otros comandos útiles:
- `npm run up:bg`: igual pero en segundo plano.
- `npm run down`: detiene todos los contenedores.
- `npm run reset:db`: borra el volumen de PostgreSQL local para arrancar de cero.

---

## Desarrollo local (hot-reload sin Docker para backend/frontend)

1. Levantar PostgreSQL local:
   ```bash
   docker compose -f docker-compose.dev.yml up -d
   ```

2. Configurar `backend/.env` (copiando `.env.example` con `DB_PASSWORD=ideafabril_dev_password` y `SEED_DEMO_DATA=true` si querés datos de ejemplo):
   ```bash
   cd backend
   npm run migration:run
   npm run seed
   npm run start:dev
   ```

3. Levantar Angular con proxy hacia la API:
   ```bash
   cd frontend
   npx ng serve --proxy-config proxy.conf.json
   ```
   Abrir `http://localhost:4200`.

### Usuarios del seed inicial
- **SYSADMIN:** usuario `sysadmin` / clave `IdeaFabril2026!` (o `SEED_SYSADMIN_PASSWORD`) / PIN `1111`
- **ADMIN:** usuario `admin` / clave `AdminFabril2026!` (o `SEED_ADMIN_PASSWORD`) / PIN `2222`
- **PRODUCCION:** operarios de ejemplo con PINs `1234`, `4321`, `5678`

---

## Despliegue en VPS con Dokploy + Cloudflare

1. En **Dokploy**, creá un nuevo servicio tipo **Compose** apuntando al repositorio del proyecto (`docker-compose.yml`).
2. Cargá las variables de entorno de `.env.example` en Dokploy (generá valores largos y aleatorios para `DB_PASSWORD`, `JWT_SECRET` y `TV_TOKEN`).
3. Desplegá el stack. Al iniciar `backend` con `DB_AUTO_MIGRATE=true`, se aplican las migraciones automáticamente.
4. Ejecutá el seed **una única vez** desde la terminal del contenedor `backend` en Dokploy:
   ```bash
   npm run seed:prod
   ```
5. **Conexión con Cloudflare (`interno.ideafabril.com`):**
   - **Opción A (Cloudflare Tunnel — sin puertos abiertos):** Creá el túnel en Cloudflare Zero Trust apuntando `interno.ideafabril.com` → `http://frontend:80`, poné `CLOUDFLARE_TUNNEL_TOKEN` y `COMPOSE_PROFILES=tunnel` en Dokploy.
   - **Opción B (Traefik de Dokploy + Proxy Cloudflare):** Asigná el dominio `interno.ideafabril.com` al servicio `frontend` (puerto `80`) en Dokploy y creá el registro `A` proxied (nube naranja) en Cloudflare.
6. **Cloudflare Access (opcional, 1 vez al mes):**
   - En Cloudflare Zero Trust → `Access → Applications`, agregá `interno.ideafabril.com` con **Session Duration = `1 month`**.
   - Creá una aplicación/ruta adicional para `interno.ideafabril.com/tv` con política **Bypass** (la pantalla TV queda protegida por `TV_TOKEN`).
7. **Configurar la PC de Planta (1 única vez):**
   - En la PC fija del centro de producción, ingresá como `SYSADMIN` → `Sysadmin` → `PC de Planta y TV` → clic en **Autorizar esta PC**.
   - Cerrá sesión de oficina y dejá abierto `https://interno.ideafabril.com/planta`.
