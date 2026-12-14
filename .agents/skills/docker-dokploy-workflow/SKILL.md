---
name: docker-dokploy-workflow
description: >-
  Estándares para Dockerfiles multi-stage, Nginx con SSE, docker-compose para Dokploy,
  entorno local en un comando y Cloudflare Tunnel/Access. Usar al modificar infra o despliegue.
---

# Estándares de Docker, Dokploy y Cloudflare

## 1. Separación estricta Producción vs. Local
* `docker-compose.yml` es el archivo de **producción para Dokploy**: exige variables críticas (`DB_PASSWORD`, `JWT_SECRET`, `TV_TOKEN`), mantiene `COOKIE_SECURE=true`, `DB_AUTO_SEED=false` y no expone el puerto `5432` de PostgreSQL.
* `docker-compose.local.yml` + `.env.local` se usan **únicamente en desarrollo local** mediante `npm run up`, exponiendo `http://localhost:8080`, `COOKIE_SECURE=false` y `DB_AUTO_SEED=true`.

## 2. Reglas de contenedores
* **Dockerfiles multi-stage** con imagen final mínima (`node:22-alpine` ejecutando como usuario `node`, `nginx:1.27-alpine` para frontend) y `HEALTHCHECK` configurado.
* **Nginx:** Deshabilitar `proxy_buffering` y `proxy_cache` en rutas SSE (`/api/eventos/stream` y `/api/tv/stream`), mantener `X-Robots-Tag: noindex, nofollow` y cabeceras de seguridad.
* **Arranque seguro del backend:** `docker-entrypoint.sh` aplica migraciones antes de ejecutar el seed (si está habilitado) y antes de iniciar `node dist/main.js`.

## 3. Verificación obligatoria
```bash
docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.local.yml config >/dev/null
```
