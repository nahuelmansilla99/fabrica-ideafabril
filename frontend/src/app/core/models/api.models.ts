export type CategoriaPermiso = 'Oficina' | 'Planta' | 'Administración' | 'Sistemas';

export interface DefinicionPermisoDto {
  codigo: string;
  etiqueta: string;
  descripcion: string;
  categoria: CategoriaPermiso;
  asignable?: boolean;
}

export interface RolDto {
  id: string;
  nombre: string;
  descripcion: string | null;
  permisos: string[];
  activo: boolean;
  creadoEn: string;
  editable?: boolean;
  asignableAUsuarios?: boolean;
  renombrable?: boolean;
}

export interface EstadoDto {
  id: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  creadoEn: string;
  protegido?: boolean;
}

export interface UsuarioSesion {
  id: string;
  nombre: string;
  usuario: string | null;
  rolId: string;
  rolNombre: string;
  permisos: string[];
}

export interface UsuarioDto {
  id: string;
  nombre: string;
  usuario: string | null;
  rolId: string;
  rol: RolDto;
  activo: boolean;
  creadoEn: string;
}

export interface OperarioPlantaDto {
  id: string;
  nombre: string;
  rolNombre: string;
}

export interface ClienteDto {
  id: string;
  nombre: string;
  observaciones: string | null;
  activo: boolean;
  creadoEn: string;
}

export interface ProductoDto {
  id: string;
  nombre: string;
  unidadesPorBulto: number | null;
  activo: boolean;
  creadoEn: string;
}

export type TipoAlertaPedido =
  | 'VENCIDO'
  | 'EN_RIESGO'
  | 'DESPACHO_PROXIMO'
  | 'SIN_ACTUALIZAR'
  | 'LISTO_PARA_DESPACHAR'
  | 'PARCIAL'
  | 'EN_PRODUCCION'
  | 'DESPACHADO'
  | 'CANCELADO';

export type TipoMetaPedido = 'HOY' | 'DIARIO_HABIL';
export type OrigenSeleccionPlanta = 'COLA_MANUAL' | 'RESPALDO_URGENTE';

export interface ObjetivoHoyItemDto {
  tipo: TipoMetaPedido;
  fecha: string;
  cantidadObjetivo: number;
  fabricadoHoy: number;
  faltanteHoy: number;
  cumplido: boolean;
  diasHabilesRestantes: number | null;
}

export interface PedidoItemResumen {
  id: string;
  productoId: string;
  productoNombre: string;
  unidadesPorBulto: number | null;
  cantidadPedida: number;
  metaCantidad: number | null;
  fabricado: number;
  fabricadoHoy: number;
  despachado: number;
  listoEnPlanta: number;
  pendienteFabricar: number;
  porcentajeFabricado: number;
  porcentajeDespachado: number;
  ultimoAvanceEn: string | null;
  objetivoHoy: ObjetivoHoyItemDto | null;
}

export interface PedidoResumenDto {
  id: string;
  codigo: string;
  cliente: { id: string; nombre: string };
  estado: { id: string; nombre: string };
  creadoPor: { id: string; nombre: string };
  fechaInicio: string;
  fechaEntrega: string;
  metaTipo: TipoMetaPedido | null;
  metaFecha: string | null;
  ordenPlanta: number | null;
  observaciones: string | null;
  activo: boolean;
  creadoEn: string;
  actualizadoEn: string;
  items: PedidoItemResumen[];
  resumen: {
    totalPedido: number;
    totalFabricado: number;
    totalFabricadoHoy: number;
    totalDespachado: number;
    totalListoEnPlanta: number;
    totalPendienteFabricar: number;
    porcentajeFabricado: number;
    porcentajeDespachado: number;
    diasRestantes: number;
    ultimoAvanceEn: string | null;
    objetivoHoy: ObjetivoHoyItemDto | null;
    alerta: TipoAlertaPedido;
    etiquetaAlerta: string;
    motivoAlerta: string | null;
    requiereAtencion: boolean;
  };
}

export interface AvanceHistorialDto {
  id: string;
  pedidoItemId: string;
  productoNombre: string;
  usuarioId: string;
  usuarioNombre: string;
  cantidad: number;
  activo: boolean;
  creadoEn: string;
}

export interface DespachoHistorialDto {
  id: string;
  pedidoItemId: string;
  productoNombre: string;
  usuarioId: string;
  usuarioNombre: string;
  cantidad: number;
  numeroRemito: string | null;
  observacion: string | null;
  fechaDespacho: string;
  activo: boolean;
  creadoEn: string;
}

export interface PedidoDetalleDto extends PedidoResumenDto {
  historialAvances: AvanceHistorialDto[];
  historialDespachos: DespachoHistorialDto[];
}

export interface ReporteResumenDto {
  periodo: { desde: string; hasta: string };
  kpis: {
    totalTapasProducidas: number;
    cantidadActualizaciones: number;
    diaMasProductivo: { fecha: string; total: number } | null;
    promedioDiario: number;
    empleadoMasActivo: {
      usuarioId: string;
      nombre: string;
      rolNombre: string;
      cantidadActualizaciones: number;
      totalTapas: number;
      ultimaActividad: string;
    } | null;
  };
  productividadDiaria: {
    fechas: string[];
    series: Array<{ productoId: string; productoNombre: string; datos: number[] }>;
    totalesPorDia: number[];
  };
  actividadPorEmpleado: Array<{
    usuarioId: string;
    nombre: string;
    rolNombre: string;
    cantidadActualizaciones: number;
    totalTapas: number;
    ultimaActividad: string;
  }>;
  cumplimiento: {
    totalDespachados: number;
    enTermino: number;
    fueraDePlazo: number;
    porcentajeEnTermino: number;
    abiertosTotales: number;
    abiertosVencidos: number;
    abiertosEnRiesgo: number;
  };
  volumenPorCliente: Array<{
    clienteId: string;
    clienteNombre: string;
    pedido: number;
    fabricado: number;
    despachado: number;
  }>;
  volumenPorProducto: Array<{
    productoId: string;
    productoNombre: string;
    pedido: number;
    fabricado: number;
    despachado: number;
  }>;
}

export interface VistaPlantaDto {
  actualizadoEn: string;
  origenSeleccion: OrigenSeleccionPlanta | null;
  pedidoActual: PedidoResumenDto | null;
  siguientes: PedidoResumenDto[];
  colaManual: PedidoResumenDto[];
  resumen: {
    abiertos: number;
    atencion: number;
    listos: number;
    enCola: number;
  };
}

export interface TvTableroDto extends VistaPlantaDto {
  pedidos: PedidoResumenDto[];
}

export interface AuditoriaAccesoDto {
  id: string;
  tipo: string;
  identificador: string;
  usuarioId: string | null;
  usuarioNombre: string | null;
  exitoso: boolean;
  motivo: string | null;
  ip: string | null;
  userAgent: string | null;
  creadoEn: string;
}

export interface BloqueoAccesoDto {
  id: string;
  tipo: string;
  identificador: string;
  intentosFallidos: number;
  bloqueadoHasta: string | null;
  actualizadoEn: string;
}

export interface PanelAuditoriaDto {
  eventos: AuditoriaAccesoDto[];
  bloqueosActivos: BloqueoAccesoDto[];
  resumen: {
    ultimas24hExitosos: number;
    ultimas24hFallidos: number;
    bloqueosActivos: number;
  };
}
