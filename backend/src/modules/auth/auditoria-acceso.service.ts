import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditoriaAcceso } from '../../database/entities';

export type TipoEventoAuditoria =
  | 'LOGIN'
  | 'PIN'
  | 'DESBLOQUEO'
  | 'REVOCAR_SESIONES'
  | 'CIERRE_ESTACION';

export interface RegistrarAuditoriaInput {
  tipo: TipoEventoAuditoria;
  identificador: string;
  usuarioId?: string | null;
  exitoso: boolean;
  motivo?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}

export interface FiltrosAuditoria {
  limite?: number;
  soloFallidos?: boolean;
  resultado?: 'exitosos' | 'fallidos';
  tipo?: string;
  busqueda?: string;
  excluirUsuarioIds?: string[];
  excluirIdentificadoresLower?: string[];
}

@Injectable()
export class AuditoriaAccesoService {
  constructor(
    @InjectRepository(AuditoriaAcceso)
    private readonly auditoriaRepo: Repository<AuditoriaAcceso>,
  ) {}

  async registrar(entrada: RegistrarAuditoriaInput): Promise<void> {
    const registro = this.auditoriaRepo.create({
      tipo: entrada.tipo,
      identificador: entrada.identificador.trim().slice(0, 160) || 'desconocido',
      usuarioId: entrada.usuarioId ?? null,
      exitoso: entrada.exitoso,
      motivo: entrada.motivo ? entrada.motivo.slice(0, 120) : null,
      ip: entrada.ip ? entrada.ip.trim().slice(0, 64) : null,
      userAgent: entrada.userAgent ? entrada.userAgent.trim().slice(0, 255) : null,
      activo: true,
    });
    await this.auditoriaRepo.save(registro);
  }

  async consultar(filtros: FiltrosAuditoria = {}) {
    const limite = Math.min(Math.max(filtros.limite ?? 80, 1), 200);
    const excluirUsuarioIds = filtros.excluirUsuarioIds ?? [];
    const excluirIdentificadoresLower = filtros.excluirIdentificadoresLower ?? [];

    const aplicarExclusiones = <T extends { andWhere: (sql: string, params?: Record<string, unknown>) => T }>(
      query: T,
    ): T => {
      if (excluirUsuarioIds.length > 0) {
        query.andWhere('(a.usuarioId IS NULL OR a.usuarioId NOT IN (:...excluirUsuarioIds))', {
          excluirUsuarioIds,
        });
      }
      if (excluirIdentificadoresLower.length > 0) {
        query.andWhere('LOWER(a.identificador) NOT IN (:...excluirIdentificadoresLower)', {
          excluirIdentificadoresLower,
        });
      }
      return query;
    };

    const qb = aplicarExclusiones(
      this.auditoriaRepo
        .createQueryBuilder('a')
        .leftJoinAndSelect('a.usuario', 'u')
        .where('a.activo = true')
        .orderBy('a.creadoEn', 'DESC')
        .take(limite),
    );

    if (filtros.resultado === 'exitosos') {
      qb.andWhere('a.exitoso = true');
    } else if (filtros.resultado === 'fallidos' || filtros.soloFallidos) {
      qb.andWhere('a.exitoso = false');
    }

    if (filtros.tipo) {
      qb.andWhere('a.tipo = :tipo', { tipo: filtros.tipo });
    }

    if (filtros.busqueda?.trim()) {
      const termino = `%${filtros.busqueda.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(a.identificador) LIKE :termino OR LOWER(COALESCE(u.nombre, \'\')) LIKE :termino OR LOWER(COALESCE(a.ip, \'\')) LIKE :termino)',
        { termino },
      );
    }

    const desde24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [eventos, ultimas24hExitosos, ultimas24hFallidos] = await Promise.all([
      qb.getMany(),
      aplicarExclusiones(
        this.auditoriaRepo
          .createQueryBuilder('a')
          .where('a.activo = true')
          .andWhere('a.exitoso = true')
          .andWhere('a.creadoEn >= :desde24h', { desde24h }),
      ).getCount(),
      aplicarExclusiones(
        this.auditoriaRepo
          .createQueryBuilder('a')
          .where('a.activo = true')
          .andWhere('a.exitoso = false')
          .andWhere('a.creadoEn >= :desde24h', { desde24h }),
      ).getCount(),
    ]);

    return {
      eventos: eventos.map((e) => ({
        id: e.id,
        tipo: e.tipo,
        identificador: e.identificador,
        usuarioId: e.usuarioId,
        usuarioNombre: e.usuario?.nombre ?? null,
        exitoso: e.exitoso,
        motivo: e.motivo,
        ip: e.ip,
        userAgent: e.userAgent,
        creadoEn: e.creadoEn,
      })),
      resumen: {
        ultimas24hExitosos,
        ultimas24hFallidos,
      },
    };
  }
}
