import { SetMetadata } from '@nestjs/common';
import { PermisoCodigo } from '../constants/permisos.constants';

export const PERMISOS_KEY = 'permisos_requeridos';
export const Permisos = (...permisos: PermisoCodigo[]) => SetMetadata(PERMISOS_KEY, permisos);
