#!/bin/sh
set -e

if [ "${DB_AUTO_MIGRATE:-true}" = "true" ]; then
  echo "[Idea Fabril] Aplicando migraciones de PostgreSQL..."
  node ./node_modules/typeorm/cli.js migration:run -d dist/config/typeorm.config.js
fi

if [ "${DB_AUTO_SEED:-false}" = "true" ]; then
  echo "[Idea Fabril] Ejecutando seed idempotente..."
  node dist/database/seeds/seed.js
fi

echo "[Idea Fabril] Iniciando API NestJS..."
exec node dist/main.js
