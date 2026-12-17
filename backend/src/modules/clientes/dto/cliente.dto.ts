import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CrearClienteDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la empresa cliente es obligatorio.' })
  @MaxLength(150)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observaciones?: string | null;
}

export class ActualizarClienteDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  observaciones?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
