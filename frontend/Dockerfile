# Etapa 1: compilación Angular
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY angular.json tsconfig*.json tailwind.config.js postcss.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# Etapa 2: Nginx
FROM nginx:1.27-alpine AS runner
ENV BACKEND_HOST=backend
ENV BACKEND_PORT=3000
ENV NGINX_ENVSUBST_FILTER=^BACKEND_(HOST|PORT)$
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/robots.txt || exit 1
