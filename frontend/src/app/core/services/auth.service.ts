import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { UsuarioSesion } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly usuario = signal<UsuarioSesion | null>(null);
  readonly estacionAutorizada = signal<boolean>(false);
  readonly inicializado = signal<boolean>(false);

  readonly estaAutenticado = computed(() => this.usuario() !== null);
  readonly esSysadmin = computed(
    () =>
      this.usuario()?.rolNombre === 'SYSADMIN' ||
      Boolean(this.usuario()?.permisos?.includes('ADMINISTRAR_SISTEMA')),
  );
  readonly esEstacionPlanta = computed(() => {
    const u = this.usuario();
    if (!u) return false;
    const permisos = u.permisos ?? [];
    const tieneOficina = permisos.some((p) =>
      [
        'VER_TABLERO',
        'GESTIONAR_PEDIDOS',
        'REGISTRAR_DESPACHOS',
        'VER_REPORTES',
        'GESTIONAR_CATALOGOS',
        'ADMINISTRAR_SISTEMA',
      ].includes(p),
    );
    return (
      u.rolNombre === 'ESTACION_PLANTA' ||
      (permisos.includes('ACCESO_ESTACION_PLANTA') && !tieneOficina)
    );
  });
  readonly esAdminOSysadmin = computed(() => {
    const u = this.usuario();
    if (!u) return false;
    return (
      u.rolNombre === 'SYSADMIN' ||
      u.rolNombre === 'ADMIN' ||
      Boolean(u.permisos?.includes('VER_TABLERO')) ||
      Boolean(u.permisos?.includes('ADMINISTRAR_SISTEMA'))
    );
  });

  tienePermiso(permiso: string): boolean {
    const u = this.usuario();
    if (!u) return false;
    if (u.rolNombre === 'SYSADMIN') return true;
    return (u.permisos ?? []).includes(permiso);
  }

  async cargarSesion(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ usuario: UsuarioSesion; estacionPlantaAutorizada: boolean }>('/api/auth/me'),
      );
      this.usuario.set(res.usuario);
      this.estacionAutorizada.set(res.estacionPlantaAutorizada);
    } catch {
      this.usuario.set(null);
      try {
        const est = await firstValueFrom(
          this.http.get<{ autorizada: boolean }>('/api/auth/estacion-planta/estado'),
        );
        this.estacionAutorizada.set(est.autorizada);
      } catch {
        this.estacionAutorizada.set(false);
      }
    } finally {
      this.inicializado.set(true);
    }
  }

  async login(usuario: string, password: string): Promise<UsuarioSesion> {
    const res = await firstValueFrom(
      this.http.post<{ usuario: UsuarioSesion }>('/api/auth/login', { usuario, password }),
    );
    this.usuario.set(res.usuario);
    this.inicializado.set(true);
    return res.usuario;
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', {}));
    this.usuario.set(null);
  }

  async cerrarEstacionPlanta(credenciales: {
    password: string;
    usuario?: string;
  }): Promise<void> {
    const payload: { password: string; usuario?: string } = {
      password: credenciales.password,
    };
    const usuarioLimpio = credenciales.usuario?.trim();
    if (usuarioLimpio) {
      payload.usuario = usuarioLimpio;
    }
    await firstValueFrom(this.http.post('/api/auth/estacion-planta/cerrar', payload));
    this.usuario.set(null);
  }

  async autorizarEstacionPlanta(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/estacion-planta/autorizar', {}));
    this.estacionAutorizada.set(true);
  }

  async revocarEstacionPlanta(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/estacion-planta/revocar', {}));
    this.estacionAutorizada.set(false);
  }

  async validarPin(usuarioId: string, pin: string) {
    return firstValueFrom(
      this.http.post<{
        pinToken: string;
        expiraEnSegundos: number;
        usuario: { id: string; nombre: string; rolNombre: string };
      }>('/api/auth/validar-pin', { usuarioId, pin }),
    );
  }
}
