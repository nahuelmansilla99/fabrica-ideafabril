import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ClienteDto,
  DefinicionPermisoDto,
  EstadoDto,
  OperarioPlantaDto,
  PanelAuditoriaDto,
  PedidoDetalleDto,
  PedidoResumenDto,
  ProductoDto,
  ReporteResumenDto,
  RolDto,
  TipoMetaPedido,
  TvTableroDto,
  UsuarioDto,
  VistaPlantaDto,
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Pedidos
  listarPedidos(filtros?: {
    clienteId?: string;
    productoId?: string;
    estadoId?: string;
    incluirInactivos?: boolean;
  }) {
    let params = new HttpParams();
    if (filtros?.clienteId) params = params.set('clienteId', filtros.clienteId);
    if (filtros?.productoId) params = params.set('productoId', filtros.productoId);
    if (filtros?.estadoId) params = params.set('estadoId', filtros.estadoId);
    if (filtros?.incluirInactivos) params = params.set('incluirInactivos', 'true');
    return firstValueFrom(this.http.get<PedidoResumenDto[]>('/api/pedidos', { params }));
  }

  listarPedidosPlanta() {
    return firstValueFrom(this.http.get<PedidoResumenDto[]>('/api/pedidos/planta'));
  }

  obtenerVistaPlanta() {
    return firstValueFrom(this.http.get<VistaPlantaDto>('/api/pedidos/planta/actual'));
  }

  obtenerColaPlanta() {
    return firstValueFrom(this.http.get<VistaPlantaDto>('/api/pedidos/cola-planta'));
  }

  mostrarEnPlanta(id: string) {
    return firstValueFrom(
      this.http.patch<VistaPlantaDto>(`/api/pedidos/${id}/mostrar-en-planta`, {}),
    );
  }

  actualizarColaPlanta(pedidoIds: string[]) {
    return firstValueFrom(
      this.http.put<VistaPlantaDto>('/api/pedidos/cola-planta', { pedidoIds }),
    );
  }

  obtenerPedido(id: string) {
    return firstValueFrom(this.http.get<PedidoDetalleDto>(`/api/pedidos/${id}`));
  }

  crearPedido(payload: {
    codigo: string;
    clienteId: string;
    fechaInicio: string;
    fechaEntrega: string;
    metaTipo?: TipoMetaPedido | null;
    metaFecha?: string | null;
    observaciones?: string | null;
    items: Array<{ productoId: string; cantidadPedida: number; metaCantidad?: number | null }>;
  }) {
    return firstValueFrom(this.http.post<PedidoResumenDto>('/api/pedidos', payload));
  }

  actualizarPedido(
    id: string,
    payload: {
      codigo?: string;
      clienteId?: string;
      estadoId?: string;
      fechaInicio?: string;
      fechaEntrega?: string;
      metaTipo?: TipoMetaPedido | null;
      metaFecha?: string | null;
      observaciones?: string | null;
      activo?: boolean;
      items?: Array<{
        id?: string;
        productoId: string;
        cantidadPedida: number;
        metaCantidad?: number | null;
      }>;
    },
  ) {
    return firstValueFrom(this.http.patch<PedidoResumenDto>(`/api/pedidos/${id}`, payload));
  }

  desactivarPedido(id: string) {
    return firstValueFrom(this.http.delete(`/api/pedidos/${id}`));
  }

  // Avances
  registrarAvancePlanta(payload: { pedidoItemId: string; cantidad: number; pinToken: string }) {
    return firstValueFrom(this.http.post('/api/avances/planta', payload));
  }

  registrarAvanceOficina(payload: { pedidoItemId: string; cantidad: number; usuarioId?: string }) {
    return firstValueFrom(this.http.post('/api/avances', payload));
  }

  anularAvance(id: string) {
    return firstValueFrom(this.http.patch(`/api/avances/${id}/anular`, {}));
  }

  reactivarAvance(id: string) {
    return firstValueFrom(this.http.patch(`/api/avances/${id}/reactivar`, {}));
  }

  // Despachos
  registrarDespacho(payload: {
    pedidoId: string;
    numeroRemito?: string | null;
    observacion?: string | null;
    fechaDespacho?: string;
    items: Array<{ pedidoItemId: string; cantidad: number }>;
  }) {
    return firstValueFrom(this.http.post('/api/despachos', payload));
  }

  anularDespacho(id: string) {
    return firstValueFrom(this.http.patch(`/api/despachos/${id}/anular`, {}));
  }

  reactivarDespacho(id: string) {
    return firstValueFrom(this.http.patch(`/api/despachos/${id}/reactivar`, {}));
  }

  // Clientes
  listarClientes(incluirInactivos = false) {
    const params = incluirInactivos ? new HttpParams().set('incluirInactivos', 'true') : undefined;
    return firstValueFrom(this.http.get<ClienteDto[]>('/api/clientes', { params }));
  }

  crearCliente(payload: { nombre: string; observaciones?: string | null }) {
    return firstValueFrom(this.http.post<ClienteDto>('/api/clientes', payload));
  }

  actualizarCliente(
    id: string,
    payload: { nombre?: string; observaciones?: string | null; activo?: boolean },
  ) {
    return firstValueFrom(this.http.patch<ClienteDto>(`/api/clientes/${id}`, payload));
  }

  desactivarCliente(id: string) {
    return firstValueFrom(this.http.delete(`/api/clientes/${id}`));
  }

  // Productos
  listarProductos(incluirInactivos = false) {
    const params = incluirInactivos ? new HttpParams().set('incluirInactivos', 'true') : undefined;
    return firstValueFrom(this.http.get<ProductoDto[]>('/api/productos', { params }));
  }

  crearProducto(payload: { nombre: string; unidadesPorBulto?: number | null }) {
    return firstValueFrom(this.http.post<ProductoDto>('/api/productos', payload));
  }

  actualizarProducto(
    id: string,
    payload: { nombre?: string; unidadesPorBulto?: number | null; activo?: boolean },
  ) {
    return firstValueFrom(this.http.patch<ProductoDto>(`/api/productos/${id}`, payload));
  }

  desactivarProducto(id: string) {
    return firstValueFrom(this.http.delete(`/api/productos/${id}`));
  }

  // Usuarios
  listarUsuariosPlanta() {
    return firstValueFrom(this.http.get<OperarioPlantaDto[]>('/api/usuarios/planta'));
  }

  listarUsuarios(incluirInactivos = false) {
    const params = incluirInactivos ? new HttpParams().set('incluirInactivos', 'true') : undefined;
    return firstValueFrom(this.http.get<UsuarioDto[]>('/api/usuarios', { params }));
  }

  crearUsuario(payload: {
    nombre: string;
    usuario?: string | null;
    password?: string | null;
    pin?: string | null;
    rolId: string;
  }) {
    return firstValueFrom(this.http.post<UsuarioDto>('/api/usuarios', payload));
  }

  actualizarUsuario(
    id: string,
    payload: {
      nombre?: string;
      usuario?: string | null;
      password?: string;
      pin?: string;
      rolId?: string;
      activo?: boolean;
    },
  ) {
    return firstValueFrom(this.http.patch<UsuarioDto>(`/api/usuarios/${id}`, payload));
  }

  desactivarUsuario(id: string) {
    return firstValueFrom(this.http.delete(`/api/usuarios/${id}`));
  }

  revocarSesionesUsuario(id: string) {
    return firstValueFrom(
      this.http.post<{ ok: true; usuario: string }>(`/api/usuarios/${id}/revocar-sesiones`, {}),
    );
  }

  // Seguridad y auditoría de accesos
  obtenerAuditoriaAccesos(filtros?: {
    soloFallidos?: boolean;
    resultado?: 'exitosos' | 'fallidos';
    tipo?: string;
    busqueda?: string;
    limite?: number;
  }) {
    let params = new HttpParams();
    if (filtros?.resultado) params = params.set('resultado', filtros.resultado);
    else if (filtros?.soloFallidos) params = params.set('soloFallidos', 'true');
    if (filtros?.tipo) params = params.set('tipo', filtros.tipo);
    if (filtros?.busqueda?.trim()) params = params.set('busqueda', filtros.busqueda.trim());
    if (filtros?.limite) params = params.set('limite', String(filtros.limite));
    return firstValueFrom(this.http.get<PanelAuditoriaDto>('/api/auth/auditoria', { params }));
  }

  desbloquearAcceso(bloqueoId: string) {
    return firstValueFrom(
      this.http.post<{ ok: true; identificador: string }>(
        `/api/auth/bloqueos/${bloqueoId}/desbloquear`,
        {},
      ),
    );
  }

  // Roles y Estados
  obtenerPermisosDisponibles() {
    return firstValueFrom(this.http.get<DefinicionPermisoDto[]>('/api/roles/permisos-disponibles'));
  }

  listarRoles(incluirInactivos = false) {
    const params = incluirInactivos ? new HttpParams().set('incluirInactivos', 'true') : undefined;
    return firstValueFrom(this.http.get<RolDto[]>('/api/roles', { params }));
  }

  crearRol(payload: { nombre: string; descripcion?: string | null; permisos?: string[] }) {
    return firstValueFrom(this.http.post<RolDto>('/api/roles', payload));
  }

  actualizarRol(
    id: string,
    payload: { nombre?: string; descripcion?: string | null; permisos?: string[]; activo?: boolean },
  ) {
    return firstValueFrom(this.http.patch<RolDto>(`/api/roles/${id}`, payload));
  }

  desactivarRol(id: string) {
    return firstValueFrom(this.http.delete(`/api/roles/${id}`));
  }

  listarEstados(incluirInactivos = false) {
    const params = incluirInactivos ? new HttpParams().set('incluirInactivos', 'true') : undefined;
    return firstValueFrom(this.http.get<EstadoDto[]>('/api/estados', { params }));
  }

  crearEstado(payload: { nombre: string; descripcion?: string | null }) {
    return firstValueFrom(this.http.post<EstadoDto>('/api/estados', payload));
  }

  actualizarEstado(
    id: string,
    payload: { nombre?: string; descripcion?: string | null; activo?: boolean },
  ) {
    return firstValueFrom(this.http.patch<EstadoDto>(`/api/estados/${id}`, payload));
  }

  desactivarEstado(id: string) {
    return firstValueFrom(this.http.delete(`/api/estados/${id}`));
  }

  // Reportes
  obtenerReporte(filtros: {
    desde?: string;
    hasta?: string;
    clienteId?: string;
    productoId?: string;
  }) {
    let params = new HttpParams();
    if (filtros.desde) params = params.set('desde', filtros.desde);
    if (filtros.hasta) params = params.set('hasta', filtros.hasta);
    if (filtros.clienteId) params = params.set('clienteId', filtros.clienteId);
    if (filtros.productoId) params = params.set('productoId', filtros.productoId);
    return firstValueFrom(this.http.get<ReporteResumenDto>('/api/reportes/resumen', { params }));
  }

  // TV (intercambio por header x-tv-token -> cookie HttpOnly if_tv_session)
  iniciarSesionTv(token: string) {
    const headers = new HttpHeaders({ 'x-tv-token': token });
    return firstValueFrom(this.http.post<{ ok: boolean }>('/api/tv/sesion', {}, { headers }));
  }

  obtenerTableroTv() {
    return firstValueFrom(this.http.get<TvTableroDto>('/api/tv/tablero'));
  }
}
