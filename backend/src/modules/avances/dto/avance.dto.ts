import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CrearAvancePlantaDto {
  @IsUUID('4', { message: 'El ítem de pedido debe ser un UUID válido.' })
  pedidoItemId!: string;

  @IsInt({ message: 'La cantidad debe ser un número entero.' })
  @Min(1, { message: 'La cantidad debe ser mayor a 0.' })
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
  cantidad!: number;

  @IsOptional()
  @IsUUID('4')
  usuarioId?: string;
}
