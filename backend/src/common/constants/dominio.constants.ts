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
