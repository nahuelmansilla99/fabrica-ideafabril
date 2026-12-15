export const PERMISOS = {
  VER_TABLERO: 'VER_TABLERO',
  GESTIONAR_PEDIDOS: 'GESTIONAR_PEDIDOS',
  REGISTRAR_DESPACHOS: 'REGISTRAR_DESPACHOS',
  CARGAR_AVANCES_PLANTA: 'CARGAR_AVANCES_PLANTA',
  ANULAR_AVANCES: 'ANULAR_AVANCES',
  VER_REPORTES: 'VER_REPORTES',
  GESTIONAR_CATALOGOS: 'GESTIONAR_CATALOGOS',
  ACCESO_ESTACION_PLANTA: 'ACCESO_ESTACION_PLANTA',
  ADMINISTRAR_SISTEMA: 'ADMINISTRAR_SISTEMA',
} as const;

export type PermisoCodigo = (typeof PERMISOS)[keyof typeof PERMISOS];

export interface DefinicionPermiso {
  codigo: PermisoCodigo;
  etiqueta: string;
  descripcion: string;
  categoria: 'Oficina' | 'Planta' | 'Sistemas';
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
    codigo: PERMISOS.ACCESO_ESTACION_PLANTA,
    etiqueta: 'Acceso como terminal fija de planta',
    descripcion: 'Mantiene abierta la pantalla /planta sin acceso a oficina (sesión larga).',
    categoria: 'Planta',
  },
  {
    codigo: PERMISOS.ADMINISTRAR_SISTEMA,
    etiqueta: 'Administrar sistema (Sysadmin)',
    descripcion: 'Gestionar usuarios, roles, permisos, estados y reactivaciones.',
    categoria: 'Sistemas',
  },
];

export const TODOS_LOS_PERMISOS: PermisoCodigo[] = CATALOGO_PERMISOS.map((p) => p.codigo);

export const PERMISOS_OFICINA: PermisoCodigo[] = [
  PERMISOS.VER_TABLERO,
  PERMISOS.GESTIONAR_PEDIDOS,
  PERMISOS.REGISTRAR_DESPACHOS,
  PERMISOS.VER_REPORTES,
  PERMISOS.GESTIONAR_CATALOGOS,
  PERMISOS.ANULAR_AVANCES,
  PERMISOS.ADMINISTRAR_SISTEMA,
];

export const PERMISOS_POR_ROL_BASE: Record<string, PermisoCodigo[]> = {
  SYSADMIN: [...TODOS_LOS_PERMISOS],
  ADMIN: [
    PERMISOS.VER_TABLERO,
    PERMISOS.GESTIONAR_PEDIDOS,
    PERMISOS.REGISTRAR_DESPACHOS,
    PERMISOS.CARGAR_AVANCES_PLANTA,
    PERMISOS.ANULAR_AVANCES,
    PERMISOS.VER_REPORTES,
    PERMISOS.GESTIONAR_CATALOGOS,
  ],
  PRODUCCION: [PERMISOS.CARGAR_AVANCES_PLANTA],
  ESTACION_PLANTA: [PERMISOS.ACCESO_ESTACION_PLANTA],
};

export function rolRequiereLogin(permisos: string[]): boolean {
  return permisos.some(
    (p) =>
      p === PERMISOS.ACCESO_ESTACION_PLANTA ||
      (PERMISOS_OFICINA as string[]).includes(p),
  );
}

export function rolRequierePin(permisos: string[]): boolean {
  return permisos.includes(PERMISOS.CARGAR_AVANCES_PLANTA);
}
