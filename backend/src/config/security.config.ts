import { ConfigService } from '@nestjs/config';

const SECRETOS_INSEGUROS = new Set([
  'dev-secret-cambiar-en-produccion',
  'cambiar_por_clave_larga_aleatoria_de_64_caracteres',
  'secret',
  'changeme',
]);

const LONGITUD_MINIMA_JWT_SECRET = 32;
const DEV_JWT_SECRET_FALLBACK =
  'dev-only-jwt-secret-local-no-usar-en-produccion-32chars';
const SESSION_TTL_DIAS_POR_DEFECTO = 30;
const SESSION_TTL_DIAS_MIN = 1;
const SESSION_TTL_DIAS_MAX = 365;

export function esProduccion(configService?: ConfigService): boolean {
  const nodeEnv =
    configService?.get<string>('NODE_ENV') ?? process.env.NODE_ENV;
  return nodeEnv === 'production';
}

export function obtenerJwtSecret(configService?: ConfigService): string {
  const secret = (
    configService?.get<string>('JWT_SECRET') ??
    process.env.JWT_SECRET ??
    ''
  ).trim();

  if (esProduccion(configService)) {
    if (secret.length < LONGITUD_MINIMA_JWT_SECRET) {
      throw new Error(
        `[Seguridad] JWT_SECRET es obligatorio en producción y debe tener al menos ${LONGITUD_MINIMA_JWT_SECRET} caracteres.`,
      );
    }
    if (SECRETOS_INSEGUROS.has(secret)) {
      throw new Error(
        '[Seguridad] JWT_SECRET contiene un valor de ejemplo inseguro. Definí una clave aleatoria fuerte en el entorno.',
      );
    }
    return secret;
  }

  return secret || DEV_JWT_SECRET_FALLBACK;
}

export function obtenerTrustProxyHops(
  configService?: ConfigService,
): number | false {
  const raw = (
    configService?.get<string>('TRUST_PROXY_HOPS') ??
    process.env.TRUST_PROXY_HOPS ??
    (esProduccion(configService) ? '1' : '0')
  ).trim();

  if (raw === '' || raw === '0' || raw.toLowerCase() === 'false') {
    return false;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
    throw new Error(
      `[Seguridad] TRUST_PROXY_HOPS inválido ("${raw}"). Debe ser un entero entre 0 y 10.`,
    );
  }
  return parsed;
}

export function obtenerSessionTtlDias(configService?: ConfigService): number {
  const raw = (
    configService?.get<string>('SESSION_TTL_DAYS') ??
    process.env.SESSION_TTL_DAYS ??
    ''
  ).trim();

  if (raw === '') {
    return SESSION_TTL_DIAS_POR_DEFECTO;
  }

  const parsed = Number.parseInt(raw, 10);
  if (
    !Number.isInteger(parsed) ||
    String(parsed) !== raw ||
    parsed < SESSION_TTL_DIAS_MIN ||
    parsed > SESSION_TTL_DIAS_MAX
  ) {
    throw new Error(
      `[Seguridad] SESSION_TTL_DAYS inválido ("${raw}"). Debe ser un entero entre ${SESSION_TTL_DIAS_MIN} y ${SESSION_TTL_DIAS_MAX} días.`,
    );
  }
  return parsed;
}

export function validarConfiguracionSeguridad(): void {
  obtenerJwtSecret();
  obtenerTrustProxyHops();
  obtenerSessionTtlDias();

  if (esProduccion()) {
    const dbPassword = (process.env.DB_PASSWORD ?? '').trim();
    if (
      !dbPassword ||
      dbPassword === 'ideafabril' ||
      dbPassword === 'cambiar_por_password_seguro_db'
    ) {
      throw new Error(
        '[Seguridad] DB_PASSWORD es obligatorio en producción y no puede usar valores por defecto.',
      );
    }

    const tvToken = (process.env.TV_TOKEN ?? '').trim();
    if (
      tvToken.length < 16 ||
      tvToken === 'cambiar_por_token_largo_para_tv_de_planta'
    ) {
      throw new Error(
        '[Seguridad] TV_TOKEN es obligatorio en producción y debe tener al menos 16 caracteres.',
      );
    }
  }
}
