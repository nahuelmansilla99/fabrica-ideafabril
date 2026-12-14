import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class PedidoItemInputDto {
  @IsOptional()
  @IsUUID('4')
  id?: string;

  @IsUUID('4', { message: 'Seleccioná un producto válido.' })
  productoId!: string;

  @IsInt({ message: 'La cantidad pedida debe ser un número entero.' })
  @Min(1, { message: 'La cantidad pedida debe ser mayor a 0.' })
  cantidadPedida!: number;

  @IsOptional()
  @IsInt({ message: 'La meta de cantidad debe ser un número entero.' })
  @Min(1, { message: 'La meta de cantidad debe ser mayor a 0.' })
  metaCantidad?: number | null;
}

export class CrearPedidoDto {
  @IsUUID('4', { message: 'Seleccioná un cliente válido.' })
  clienteId!: string;

  @IsDateString({}, { message: 'Ingresá una fecha de inicio válida (YYYY-MM-DD).' })
  fechaInicio!: string;

  @IsDateString({}, { message: 'Ingresá una fecha de entrega válida (YYYY-MM-DD).' })
  fechaEntrega!: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ingresá una fecha y hora de meta válida.' })
  metaFechaHora?: string | null;

  @IsOptional()
  @IsString()
  observaciones?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'El pedido debe incluir al menos un producto.' })
  @ValidateNested({ each: true })
  @Type(() => PedidoItemInputDto)
  items!: PedidoItemInputDto[];
}

export class ActualizarPedidoDto {
  @IsOptional()
  @IsUUID('4')
  clienteId?: string;

  @IsOptional()
  @IsUUID('4')
  estadoId?: string;

  @IsOptional()
  @IsDateString()
  fechaInicio?: string;

  @IsOptional()
  @IsDateString()
  fechaEntrega?: string;

  @IsOptional()
  @IsDateString()
  metaFechaHora?: string | null;

  @IsOptional()
  @IsString()
  observaciones?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PedidoItemInputDto)
  items?: PedidoItemInputDto[];
}
