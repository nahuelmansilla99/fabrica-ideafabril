import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ESTADOS_BASE, ZONA_HORARIA_ARGENTINA } from '../../common/constants/dominio.constants';
import { ReportesService } from './reportes.service';

describe('ReportesService', () => {
  const queryMock = jest.fn();
  const dataSourceMock = {
    query: queryMock,
  } as unknown as DataSource;

  let service: ReportesService;

  beforeEach(() => {
    queryMock.mockReset();
    service = new ReportesService(dataSourceMock);
  });

  it('rechaza rangos de fechas donde desde es posterior a hasta', async () => {
    await expect(
      service.obtenerResumen({ desde: '2026-12-20', hasta: '2026-12-10' }),
    ).rejects.toThrow(BadRequestException);
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('ejecuta las 5 consultas SQL con todos sus parámetros referenciados y calcula KPIs', async () => {
    queryMock
      .mockResolvedValueOnce([
        {
          fecha: '2026-12-10',
          producto_id: 'prod-1',
          producto_nombre: 'Tapa rectangular',
          total_tapas: '350',
          actualizaciones: '3',
        },
        {
          fecha: '2026-12-11',
          producto_id: 'prod-1',
          producto_nombre: 'Tapa rectangular',
          total_tapas: '150',
          actualizaciones: '2',
        },
      ])
      .mockResolvedValueOnce([
        {
          usuario_id: 'user-1',
          nombre: 'Juan',
          rol_nombre: 'PRODUCCION',
          cantidad_actualizaciones: '5',
          total_tapas: '500',
          ultima_actividad: new Date('2026-12-11T15:00:00Z'),
        },
      ])
      .mockResolvedValueOnce([
        {
          total_despachados: '4',
          en_termino: '3',
          fuera_de_plazo: '1',
          abiertos_totales: '2',
          abiertos_vencidos: '1',
          abiertos_en_riesgo: '1',
        },
      ])
      .mockResolvedValueOnce([
        {
          entidad_id: 'cli-1',
          entidad_nombre: 'EDELAP',
          pedido: '1000',
          fabricado: '500',
          despachado: '300',
        },
      ])
      .mockResolvedValueOnce([
        {
          entidad_id: 'prod-1',
          entidad_nombre: 'Tapa rectangular',
          pedido: '1000',
          fabricado: '500',
          despachado: '300',
        },
      ]);

    const resultado = await service.obtenerResumen({
      desde: '2026-12-10',
      hasta: '2026-12-12',
      clienteId: '11111111-1111-4111-8111-111111111111',
      productoId: '22222222-2222-4222-8222-222222222222',
    });

    expect(queryMock).toHaveBeenCalledTimes(5);

    // Verifica que ninguna consulta tenga placeholders faltantes o parámetros huérfanos en PostgreSQL
    for (const [sql, params] of queryMock.mock.calls as Array<[string, unknown[]]>) {
      const indicesUsados = new Set(
        Array.from(sql.matchAll(/\$(\d+)/g), (m) => Number(m[1])),
      );
      for (let i = 1; i <= params.length; i++) {
        expect(indicesUsados.has(i)).toBe(true);
      }
      expect(indicesUsados.size).toBe(params.length);
    }

    // Verifica parámetros exactos de cumplimiento (3ra consulta)
    const [, paramsCumplimiento] = queryMock.mock.calls[2] as [string, unknown[]];
    expect(paramsCumplimiento.slice(0, 5)).toEqual([
      ZONA_HORARIA_ARGENTINA,
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      ESTADOS_BASE.CANCELADO,
      ESTADOS_BASE.DESPACHADO,
    ]);

    expect(resultado.periodo).toEqual({ desde: '2026-12-10', hasta: '2026-12-12' });
    expect(resultado.kpis).toMatchObject({
      totalTapasProducidas: 500,
      cantidadActualizaciones: 5,
      diaMasProductivo: { fecha: '2026-12-10', total: 350 },
      promedioDiario: 250,
    });
    expect(resultado.kpis.empleadoMasActivo?.nombre).toBe('Juan');
    expect(resultado.productividadDiaria.fechas).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
    expect(resultado.productividadDiaria.totalesPorDia).toEqual([350, 150, 0]);
    expect(resultado.cumplimiento).toEqual({
      totalDespachados: 4,
      enTermino: 3,
      fueraDePlazo: 1,
      porcentajeEnTermino: 75,
      abiertosTotales: 2,
      abiertosVencidos: 1,
      abiertosEnRiesgo: 1,
    });
  });
});
