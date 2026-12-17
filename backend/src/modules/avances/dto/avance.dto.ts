import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

const CANTIDAD_MAXIMA = 2_000_000_000;

export class CrearAvancePlantaDto {
  @IsUUID('4', { message: 'El ítem de pedido debe ser un UUID válido.' })
  pedidoItemId!: string;

  @IsInt({ message: 'La cantidad debe ser un número entero.' })
  @Min(1, { message: 'La cantidad debe ser mayor a 0.' })
  @Max(CANTIDAD_MAXIMA, { message: 'La cantidad supera el límite permitido.' })
  cantidad!: number;

  @IsString()
  @IsNotEmpty({ message: 'Falta la validación por PIN del operario.' })
  pinToken!: string;
}

export class CrearAvanceOficinaDto {
  @IsUUID('4', { message: 'El ítem de pedido debe ser un UUID válido.' })
  pedidoItemId!: string;

  @IsInt({ message: 'La cantidad debe ser un número entero.' })
  @Min(1, { message: 'La cantidad debe ser mayor a 0.' })
  @Max(CANTIDAD_MAXIMA, { message: 'La cantidad supera el límite permitido.' })
  cantidad!: number;

  @IsOptional()
  @IsUUID('4')
  usuarioId?: string;
}
