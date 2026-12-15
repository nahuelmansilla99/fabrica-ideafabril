import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TODOS_LOS_PERMISOS } from '../../../common/constants/permisos.constants';

export class CrearRolDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre del rol es obligatorio.' })
  @MaxLength(50)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string | null;

  @IsOptional()
  @IsArray({ message: 'Los permisos deben enviarse como una lista.' })
  @IsIn(TODOS_LOS_PERMISOS, { each: true, message: 'Alguno de los permisos indicados no es válido.' })
  permisos?: string[];
}

export class ActualizarRolDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string | null;

  @IsOptional()
  @IsArray({ message: 'Los permisos deben enviarse como una lista.' })
  @IsIn(TODOS_LOS_PERMISOS, { each: true, message: 'Alguno de los permisos indicados no es válido.' })
  permisos?: string[];

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
