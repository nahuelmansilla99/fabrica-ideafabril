import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class DespachoItemDto {
  @IsUUID('4', { message: 'El ítem de pedido debe ser un UUID válido.' })
  pedidoItemId!: string;

  @IsInt({ message: 'La cantidad a despachar debe ser un número entero.' })
  @Min(1, { message: 'La cantidad a despachar debe ser mayor a 0.' })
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
  observacion?: string | null;

  @IsOptional()
  @IsDateString({}, { message: 'Ingresá una fecha de despacho válida.' })
  fechaDespacho?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Indicá al menos un producto a despachar.' })
  @ValidateNested({ each: true })
  @Type(() => DespachoItemDto)
  items!: DespachoItemDto[];
}
