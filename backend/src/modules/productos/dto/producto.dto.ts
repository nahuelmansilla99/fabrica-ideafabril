import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CrearProductoDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre del producto es obligatorio.' })
  @MaxLength(150)
  nombre!: string;

  @IsOptional()
  @IsInt({ message: 'Las unidades por bulto deben ser un número entero.' })
  @Min(1, { message: 'Las unidades por bulto deben ser mayores a 0.' })
  unidadesPorBulto?: number | null;
}

export class ActualizarProductoDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  unidadesPorBulto?: number | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
