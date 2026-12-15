import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export const TIPOS_META = ['HOY', 'DIARIO_HABIL'] as const;
export type TipoMetaPedido = (typeof TIPOS_META)[number];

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
  @IsInt({ message: 'El objetivo de cantidad debe ser un número entero.' })
  @Min(1, { message: 'El objetivo de cantidad debe ser mayor a 0.' })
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
  @IsIn(TIPOS_META, { message: 'El tipo de objetivo debe ser HOY o DIARIO_HABIL.' })
  metaTipo?: TipoMetaPedido | null;

  @IsOptional()
  @IsDateString({}, { message: 'Ingresá una fecha válida para el objetivo (YYYY-MM-DD).' })
  metaFecha?: string | null;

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
  @IsIn(TIPOS_META, { message: 'El tipo de objetivo debe ser HOY o DIARIO_HABIL.' })
  metaTipo?: TipoMetaPedido | null;

  @IsOptional()
  @IsDateString()
  metaFecha?: string | null;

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

export class ActualizarColaPlantaDto {
  @IsArray({ message: 'La cola debe ser una lista de pedidos.' })
  @IsUUID('4', { each: true, message: 'Cada elemento de la cola debe ser un UUID válido.' })
  pedidoIds!: string[];
}
