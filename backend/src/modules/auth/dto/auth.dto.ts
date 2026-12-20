import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: 'Ingresá tu nombre de usuario.' })
  usuario!: string;

  @IsString()
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres.' })
  password!: string;
}

export class ValidarPinDto {
  @IsUUID('4', { message: 'El identificador de usuario debe ser un UUID válido.' })
  usuarioId!: string;

  @IsString()
  @Matches(/^\d{4,6}$/, { message: 'El PIN debe tener entre 4 y 6 dígitos numéricos.' })
  pin!: string;
}

export class CerrarEstacionDto {
  @IsOptional()
  @IsString()
  usuario?: string;

  @IsString()
  @IsNotEmpty({ message: 'Ingresá la contraseña para cerrar la estación.' })
  password!: string;
}
