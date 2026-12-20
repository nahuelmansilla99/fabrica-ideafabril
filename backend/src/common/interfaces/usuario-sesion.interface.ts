import { JWT_TOKEN_TIPO } from '../constants/dominio.constants';

export interface UsuarioSesion {
  id: string;
  nombre: string;
  usuario: string | null;
  rolId: string;
  rolNombre: string;
  permisos: string[];
}

export interface SesionTokenPayload {
  sub: string;
  rolNombre: string;
  permisos: string[];
  tokenVersion: number;
  tipo: typeof JWT_TOKEN_TIPO.SESION;
}

export interface PinTokenPayload {
  sub: string;
  nombre: string;
  tipo: typeof JWT_TOKEN_TIPO.PIN_PLANTA;
}

export interface EstacionPlantaTokenPayload {
  jti: string;
  tipo: typeof JWT_TOKEN_TIPO.ESTACION_PLANTA;
}
