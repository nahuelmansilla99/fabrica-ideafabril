export interface UsuarioSesion {
  id: string;
  nombre: string;
  usuario: string | null;
  rolId: string;
  rolNombre: string;
  permisos: string[];
}

export interface PinTokenPayload {
  sub: string;
  nombre: string;
  tipo: 'PIN_PLANTA';
}
