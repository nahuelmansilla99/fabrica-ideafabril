import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UsuarioSesion } from '../interfaces/usuario-sesion.interface';

export const UsuarioActual = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UsuarioSesion => {
    const request = ctx.switchToHttp().getRequest<{ user: UsuarioSesion }>();
    return request.user;
  },
);
