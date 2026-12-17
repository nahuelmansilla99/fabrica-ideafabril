export const ROLES_BASE = {
  SYSADMIN: 'SYSADMIN',
  ADMIN: 'ADMIN',
  PRODUCCION: 'PRODUCCION',
  ESTACION_PLANTA: 'ESTACION_PLANTA',
} as const;

export const ESTADOS_BASE = {
  ABIERTO: 'ABIERTO',
  PARCIAL: 'PARCIAL',
  DESPACHADO: 'DESPACHADO',
  CANCELADO: 'CANCELADO',
} as const;

export const ZONA_HORARIA_ARGENTINA = 'America/Argentina/Buenos_Aires';
export const COOKIE_AUTH = 'if_session';
export const COOKIE_ESTACION_PLANTA = 'if_planta_station';
export const COOKIE_TV = 'if_tv_session';

export const JWT_TOKEN_TIPO = {
  SESION: 'SESION',
  PIN_PLANTA: 'PIN_PLANTA',
  ESTACION_PLANTA: 'ESTACION_PLANTA',
  TV_SOLO_LECTURA: 'TV_SOLO_LECTURA',
} as const;

export const JWT_AUDIENCE = {
  SESION: 'ideafabril:sesion',
  PIN_PLANTA: 'ideafabril:pin-planta',
  ESTACION_PLANTA: 'ideafabril:estacion-planta',
  TV_SOLO_LECTURA: 'ideafabril:tv',
} as const;
