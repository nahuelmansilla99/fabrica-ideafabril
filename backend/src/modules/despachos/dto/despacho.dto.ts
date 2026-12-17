import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const CANTIDAD_MAXIMA = 2_000_000_000;

export class DespachoItemDto {
  @IsUUID('4', { message: 'El ítem de pedido debe ser un UUID válido.' })
  pedidoItemId!: string;

  @IsInt({ message: 'La cantidad a despachar debe ser un número entero.' })
  @Min(1, { message: 'La cantidad a despachar debe ser mayor a 0.' })
  @Max(CANTIDAD_MAXIMA, {
    message: 'La cantidad a despachar supera el límite permitido.',
  })
  cantidad!: number;
}

export class CrearDespachoDto {
  @IsUUID('4', { message: 'El pedido debe ser un UUID válido.' })
  pedidoId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  numeroRemito?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000, {
    message: 'La observación no puede superar los 1000 caracteres.',
  })
  observacion?: string | null;

  @IsOptional()
  @IsDateString({}, { message: 'Ingresá una fecha de despacho válida.' })
  fechaDespacho?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Indicá al menos un producto a despachar.' })
  @ArrayMaxSize(100, {
    message: 'Un despacho no puede superar los 100 productos.',
  })
  @ValidateNested({ each: true })
  @Type(() => DespachoItemDto)
  items!: DespachoItemDto[];
}
