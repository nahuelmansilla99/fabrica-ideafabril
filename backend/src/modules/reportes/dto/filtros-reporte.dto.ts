import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class FiltrosReporteDto {
  @IsOptional()
  @IsDateString({}, { message: 'La fecha "desde" debe tener formato YYYY-MM-DD.' })
  desde?: string;

  @IsOptional()
  @IsDateString({}, { message: 'La fecha "hasta" debe tener formato YYYY-MM-DD.' })
  hasta?: string;

  @IsOptional()
  @IsUUID('4')
  clienteId?: string;

  @IsOptional()
  @IsUUID('4')
  productoId?: string;
}
