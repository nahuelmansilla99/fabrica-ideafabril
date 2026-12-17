import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsBooleanString,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const TIPOS_META = ['HOY', 'DIARIO_HABIL'] as const;
export type TipoMetaPedido = (typeof TIPOS_META)[number];

const CANTIDAD_MAXIMA = 2_000_000_000;

export class FiltrosPedidosDto {
  @IsOptional()
  @IsUUID('4', { message: 'El filtro clienteId debe ser un UUID válido.' })
  clienteId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El filtro productoId debe ser un UUID válido.' })
  productoId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El filtro estadoId debe ser un UUID válido.' })
  estadoId?: string;

  @IsOptional()
  @IsBooleanString({
    message: 'El parámetro incluirInactivos debe ser booleano.',
  })
  incluirInactivos?: string;
}

export class PedidoItemInputDto {
  @IsOptional()
  @IsUUID('4')
  id?: string;

  @IsUUID('4', { message: 'Seleccioná un producto válido.' })
  productoId!: string;

  @IsInt({ message: 'La cantidad pedida debe ser un número entero.' })
  @Min(1, { message: 'La cantidad pedida debe ser mayor a 0.' })
  @Max(CANTIDAD_MAXIMA, {
    message: 'La cantidad pedida supera el límite permitido.',
  })
  cantidadPedida!: number;

  @IsOptional()
  @IsInt({ message: 'El objetivo de cantidad debe ser un número entero.' })
  @Min(1, { message: 'El objetivo de cantidad debe ser mayor a 0.' })
  @Max(CANTIDAD_MAXIMA, {
    message: 'El objetivo de cantidad supera el límite permitido.',
  })
  metaCantidad?: number | null;
}

export class CrearPedidoDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Ingresá un número de pedido válido.' })
  @IsNotEmpty({ message: 'El número de pedido es obligatorio.' })
  @Matches(/^\d+$/, {
    message: 'El número de pedido debe contener solo números.',
  })
  @MaxLength(30, {
    message: 'El número de pedido no puede superar los 30 dígitos.',
  })
  codigo!: string;

  @IsUUID('4', { message: 'Seleccioná un cliente válido.' })
  clienteId!: string;

  @IsDateString(
    {},
    { message: 'Ingresá una fecha de inicio válida (YYYY-MM-DD).' },
  )
  fechaInicio!: string;

  @IsDateString(
    {},
    { message: 'Ingresá una fecha de entrega válida (YYYY-MM-DD).' },
  )
  fechaEntrega!: string;

  @IsOptional()
  @IsIn(TIPOS_META, {
    message: 'El tipo de objetivo debe ser HOY o DIARIO_HABIL.',
  })
  metaTipo?: TipoMetaPedido | null;

  @IsOptional()
  @IsDateString(
    {},
    { message: 'Ingresá una fecha válida para el objetivo (YYYY-MM-DD).' },
  )
  metaFecha?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000, {
    message: 'Las observaciones no pueden superar los 2000 caracteres.',
  })
  observaciones?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'El pedido debe incluir al menos un producto.' })
  @ArrayMaxSize(100, {
    message: 'Un pedido no puede superar los 100 productos.',
  })
  @ValidateNested({ each: true })
  @Type(() => PedidoItemInputDto)
  items!: PedidoItemInputDto[];
}

export class ActualizarPedidoDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Ingresá un número de pedido válido.' })
  @IsNotEmpty({ message: 'El número de pedido no puede quedar vacío.' })
  @Matches(/^\d+$/, {
    message: 'El número de pedido debe contener solo números.',
  })
  @MaxLength(30, {
    message: 'El número de pedido no puede superar los 30 dígitos.',
  })
  codigo?: string;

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
  @IsIn(TIPOS_META, {
    message: 'El tipo de objetivo debe ser HOY o DIARIO_HABIL.',
  })
  metaTipo?: TipoMetaPedido | null;

  @IsOptional()
  @IsDateString()
  metaFecha?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000, {
    message: 'Las observaciones no pueden superar los 2000 caracteres.',
  })
  observaciones?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PedidoItemInputDto)
  items?: PedidoItemInputDto[];
}

export class ActualizarColaPlantaDto {
  @IsArray({ message: 'La cola debe ser una lista de pedidos.' })
  @ArrayMaxSize(200, {
    message: 'La cola de planta no puede superar los 200 pedidos.',
  })
  @IsUUID('4', {
    each: true,
    message: 'Cada elemento de la cola debe ser un UUID válido.',
  })
  pedidoIds!: string[];
}
