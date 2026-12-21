export const PERMISOS = {
  VER_TABLERO: 'VER_TABLERO',
  GESTIONAR_PEDIDOS: 'GESTIONAR_PEDIDOS',
  REGISTRAR_DESPACHOS: 'REGISTRAR_DESPACHOS',
  CARGAR_AVANCES_PLANTA: 'CARGAR_AVANCES_PLANTA',
  ANULAR_AVANCES: 'ANULAR_AVANCES',
  REACTIVAR_REGISTROS: 'REACTIVAR_REGISTROS',
  VER_REPORTES: 'VER_REPORTES',
  GESTIONAR_CATALOGOS: 'GESTIONAR_CATALOGOS',
  ACCESO_ESTACION_PLANTA: 'ACCESO_ESTACION_PLANTA',
  GESTIONAR_USUARIOS: 'GESTIONAR_USUARIOS',
  GESTIONAR_ROLES: 'GESTIONAR_ROLES',
  GESTIONAR_ESTADOS: 'GESTIONAR_ESTADOS',
  VER_AUDITORIA: 'VER_AUDITORIA',
  ADMINISTRAR_TERMINALES: 'ADMINISTRAR_TERMINALES',
  ADMINISTRAR_SISTEMA: 'ADMINISTRAR_SISTEMA',
} as const;

export type PermisoCodigo = (typeof PERMISOS)[keyof typeof PERMISOS];

export type CategoriaPermiso = 'Oficina' | 'Planta' | 'Administración' | 'Sistemas';

export interface DefinicionPermiso {
  codigo: PermisoCodigo;
  etiqueta: string;
  descripcion: string;
  categoria: CategoriaPermiso;
}

export const CATALOGO_PERMISOS: DefinicionPermiso[] = [
  {
    codigo: PERMISOS.VER_TABLERO,
    etiqueta: 'Ver tablero de entregas',
    descripcion: 'Consultar pedidos, plazos, detalle e historial en oficina.',
    categoria: 'Oficina',
  },
  {
    codigo: PERMISOS.GESTIONAR_PEDIDOS,
    etiqueta: 'Crear y editar pedidos',
    descripcion: 'Dar de alta, modificar y archivar pedidos multi-producto.',
    categoria: 'Oficina',
  },
  {
    codigo: PERMISOS.REGISTRAR_DESPACHOS,
    etiqueta: 'Registrar despachos',
    descripcion: 'Registrar y anular despachos parciales o totales con remito.',
    categoria: 'Oficina',
  },
  {
    codigo: PERMISOS.VER_REPORTES,
    etiqueta: 'Ver reportes y gráficos',
    descripcion: 'Acceder a productividad diaria, actividad por operario y cumplimiento.',
    categoria: 'Oficina',
  },
  {
    codigo: PERMISOS.GESTIONAR_CATALOGOS,
    etiqueta: 'Gestionar clientes y productos',
    descripcion: 'Crear, editar y desactivar empresas clientes y tipos de tapas.',
    categoria: 'Oficina',
  },
  {
    codigo: PERMISOS.CARGAR_AVANCES_PLANTA,
    etiqueta: 'Cargar avances en planta (usa PIN)',
    descripcion: 'Permite aparecer en el selector de operarios y sumar tapas con PIN.',
    categoria: 'Planta',
  },
  {
    codigo: PERMISOS.ANULAR_AVANCES,
    etiqueta: 'Anular avances erróneos',
    descripcion: 'Dar de baja lógica cargas de producción incorrectas.',
    categoria: 'Planta',
  },
  {
    codigo: PERMISOS.REACTIVAR_REGISTROS,
    etiqueta: 'Reactivar avances y despachos',
    descripcion: 'Restaurar avances de producción o despachos anulados previamente.',
    categoria: 'Planta',
  },
  {
    codigo: PERMISOS.ACCESO_ESTACION_PLANTA,
    etiqueta: 'Acceso como terminal fija de planta',
    descripcion: 'Mantiene abierta la pantalla /planta sin acceso a oficina (sesión larga).',
    categoria: 'Planta',
  },
  {
    codigo: PERMISOS.GESTIONAR_USUARIOS,
    etiqueta: 'Gestionar usuarios y PINs',
    descripcion: 'Crear, editar, desactivar usuarios y cerrar sesiones activas.',
    categoria: 'Administración',
  },
  {
    codigo: PERMISOS.GESTIONAR_ROLES,
    etiqueta: 'Gestionar roles y permisos',
    descripcion: 'Crear y modificar roles operativos y sus permisos.',
    categoria: 'Administración',
  },
  {
    codigo: PERMISOS.GESTIONAR_ESTADOS,
    etiqueta: 'Gestionar estados de pedidos',
    descripcion: 'Crear, editar y desactivar estados de pedidos en el motor.',
    categoria: 'Sistemas',
  },
  {
    codigo: PERMISOS.VER_AUDITORIA,
    etiqueta: 'Seguridad y auditoría',
    descripcion: 'Consultar historial de accesos y desbloquear cuentas o PINs.',
    categoria: 'Administración',
  },
  {
    codigo: PERMISOS.ADMINISTRAR_TERMINALES,
    etiqueta: 'Administrar PC de planta y TV',
    descripcion: 'Autorizar o revocar terminales fijas por cookie y consultar acceso TV.',
    categoria: 'Sistemas',
  },
  {
    codigo: PERMISOS.ADMINISTRAR_SISTEMA,
    etiqueta: 'Administrar sistema (Sysadmin)',
    descripcion: 'Acceso total de sistemas sobre todos los roles, usuarios y auditoría.',
    categoria: 'Sistemas',
  },
];

export const TODOS_LOS_PERMISOS: PermisoCodigo[] = CATALOGO_PERMISOS.map((p) => p.codigo);

export const PERMISOS_ADMINISTRACION: PermisoCodigo[] = [
  PERMISOS.GESTIONAR_USUARIOS,
  PERMISOS.GESTIONAR_ROLES,
  PERMISOS.VER_AUDITORIA,
];

export const PERMISOS_SISTEMAS: PermisoCodigo[] = [
  PERMISOS.GESTIONAR_ESTADOS,
  PERMISOS.ADMINISTRAR_TERMINALES,
  PERMISOS.ADMINISTRAR_SISTEMA,
];

export const PERMISOS_NO_DELEGABLES_EN_ROLES: PermisoCodigo[] = [
  ...PERMISOS_SISTEMAS,
  PERMISOS.GESTIONAR_ROLES,
];

export const PERMISOS_OFICINA: PermisoCodigo[] = [
  PERMISOS.VER_TABLERO,
  PERMISOS.GESTIONAR_PEDIDOS,
  PERMISOS.REGISTRAR_DESPACHOS,
  PERMISOS.VER_REPORTES,
  PERMISOS.GESTIONAR_CATALOGOS,
  PERMISOS.ANULAR_AVANCES,
  PERMISOS.REACTIVAR_REGISTROS,
  ...PERMISOS_ADMINISTRACION,
  ...PERMISOS_SISTEMAS,
];

export const PERMISOS_POR_ROL_BASE: Record<string, PermisoCodigo[]> = {
  SYSADMIN: [...TODOS_LOS_PERMISOS],
  ADMIN: [
    PERMISOS.VER_TABLERO,
    PERMISOS.GESTIONAR_PEDIDOS,
    PERMISOS.REGISTRAR_DESPACHOS,
    PERMISOS.CARGAR_AVANCES_PLANTA,
    PERMISOS.ANULAR_AVANCES,
    PERMISOS.REACTIVAR_REGISTROS,
    PERMISOS.VER_REPORTES,
    PERMISOS.GESTIONAR_CATALOGOS,
    PERMISOS.GESTIONAR_USUARIOS,
    PERMISOS.GESTIONAR_ROLES,
    PERMISOS.VER_AUDITORIA,
  ],
  PRODUCCION: [PERMISOS.CARGAR_AVANCES_PLANTA],
  ESTACION_PLANTA: [PERMISOS.ACCESO_ESTACION_PLANTA],
};

export function tieneAccesoSistemaCompleto(permisos: readonly string[]): boolean {
  return permisos.includes(PERMISOS.ADMINISTRAR_SISTEMA);
}

export function esRolPrivilegiadoSistema(permisos: readonly string[]): boolean {
  return permisos.some((p) => (PERMISOS_SISTEMAS as readonly string[]).includes(p));
}

export function puedeGestionarUsuarioDeRol(
  solicitantePermisos: readonly string[],
  rolObjetivoPermisos: readonly string[],
): boolean {
  if (tieneAccesoSistemaCompleto(solicitantePermisos)) {
    return true;
  }
  if (!solicitantePermisos.includes(PERMISOS.GESTIONAR_USUARIOS)) {
    return false;
  }
  return !esRolPrivilegiadoSistema(rolObjetivoPermisos);
}

export function puedeGestionarRol(
  solicitante: { rolId: string; permisos: readonly string[] },
  rolObjetivo: { id: string; permisos: readonly string[] },
): boolean {
  if (tieneAccesoSistemaCompleto(solicitante.permisos)) {
    return true;
  }
  if (!solicitante.permisos.includes(PERMISOS.GESTIONAR_ROLES)) {
    return false;
  }
  if (rolObjetivo.id === solicitante.rolId) {
    return false;
  }
  if (esRolPrivilegiadoSistema(rolObjetivo.permisos)) {
    return false;
  }
  if (rolObjetivo.permisos.includes(PERMISOS.GESTIONAR_ROLES)) {
    return false;
  }
  return true;
}

export function puedeAsignarPermisoEnRol(
  solicitantePermisos: readonly string[],
  permiso: string,
): boolean {
  if (tieneAccesoSistemaCompleto(solicitantePermisos)) {
    return true;
  }
  if (!solicitantePermisos.includes(PERMISOS.GESTIONAR_ROLES)) {
    return false;
  }
  if ((PERMISOS_NO_DELEGABLES_EN_ROLES as readonly string[]).includes(permiso)) {
    return false;
  }
  if (permiso === PERMISOS.ACCESO_ESTACION_PLANTA) {
    return true;
  }
  return solicitantePermisos.includes(permiso);
}

export function rolRequiereLogin(permisos: readonly string[]): boolean {
  return permisos.some(
    (p) =>
      p === PERMISOS.ACCESO_ESTACION_PLANTA ||
      (PERMISOS_OFICINA as readonly string[]).includes(p),
  );
}

export function rolRequierePin(permisos: readonly string[]): boolean {
  return permisos.includes(PERMISOS.CARGAR_AVANCES_PLANTA);
}
