import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ESTADOS_BASE, ZONA_HORARIA_ARGENTINA } from '../../common/constants/dominio.constants';
import { fechaHoyArgentinaISO } from '../../common/utils/fechas.util';
import { FiltrosReporteDto } from './dto/filtros-reporte.dto';

interface FilaDiaria {
  fecha: string;
  producto_id: string;
  producto_nombre: string;
  total_tapas: string;
  actualizaciones: string;
}

interface FilaEmpleado {
  usuario_id: string;
  nombre: string;
  rol_nombre: string;
  cantidad_actualizaciones: string;
  total_tapas: string;
  ultima_actividad: Date;
}

interface FilaVolumen {
  entidad_id: string;
  entidad_nombre: string;
  pedido: string;
  fabricado: string;
  despachado: string;
}

interface FilaCumplimiento {
  total_despachados: string;
  en_termino: string;
  fuera_de_plazo: string;
  abiertos_totales: string;
  abiertos_vencidos: string;
  abiertos_en_riesgo: string;
}

@Injectable()
export class ReportesService {
  constructor(private readonly dataSource: DataSource) {}

  async obtenerResumen(filtros: FiltrosReporteDto) {
    const hoyISO = fechaHoyArgentinaISO();
    const hasta = (filtros.hasta ?? hoyISO).slice(0, 10);
    const desdeDefault = new Date(Date.parse(`${hasta}T00:00:00Z`) - 29 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const desde = (filtros.desde ?? desdeDefault).slice(0, 10);

    if (desde > hasta) {
      throw new BadRequestException('La fecha "desde" no puede ser posterior a "hasta".');
    }

    const tz = ZONA_HORARIA_ARGENTINA;
    const paramsComunes: Array<string | null> = [
      tz,
      desde,
      hasta,
      filtros.clienteId ?? null,
      filtros.productoId ?? null,
    ];

    const filasDiarias = await this.dataSource.query<FilaDiaria[]>(
      `
      SELECT
        to_char((a.creado_en AT TIME ZONE $1)::date, 'YYYY-MM-DD') AS fecha,
        pr.id AS producto_id,
        pr.nombre AS producto_nombre,
        SUM(a.cantidad)::text AS total_tapas,
        COUNT(a.id)::text AS actualizaciones
      FROM avances_produccion a
      INNER JOIN pedido_items pi ON pi.id = a.pedido_item_id AND pi.activo = true
      INNER JOIN pedidos p ON p.id = pi.pedido_id AND p.activo = true
      INNER JOIN productos pr ON pr.id = pi.producto_id
      WHERE a.activo = true
        AND (a.creado_en AT TIME ZONE $1)::date >= $2::date
        AND (a.creado_en AT TIME ZONE $1)::date <= $3::date
        AND ($4::uuid IS NULL OR p.cliente_id = $4::uuid)
        AND ($5::uuid IS NULL OR pi.producto_id = $5::uuid)
      GROUP BY 1, pr.id, pr.nombre
      ORDER BY 1 ASC, pr.nombre ASC
      `,
      paramsComunes,
    );

    const filasEmpleados = await this.dataSource.query<FilaEmpleado[]>(
      `
      SELECT
        u.id AS usuario_id,
        u.nombre AS nombre,
        r.nombre AS rol_nombre,
        COUNT(a.id)::text AS cantidad_actualizaciones,
        SUM(a.cantidad)::text AS total_tapas,
        MAX(a.creado_en) AS ultima_actividad
      FROM avances_produccion a
      INNER JOIN usuarios u ON u.id = a.usuario_id
      INNER JOIN roles r ON r.id = u.rol_id
      INNER JOIN pedido_items pi ON pi.id = a.pedido_item_id AND pi.activo = true
      INNER JOIN pedidos p ON p.id = pi.pedido_id AND p.activo = true
      WHERE a.activo = true
        AND (a.creado_en AT TIME ZONE $1)::date >= $2::date
        AND (a.creado_en AT TIME ZONE $1)::date <= $3::date
        AND ($4::uuid IS NULL OR p.cliente_id = $4::uuid)
        AND ($5::uuid IS NULL OR pi.producto_id = $5::uuid)
      GROUP BY u.id, u.nombre, r.nombre
      ORDER BY COUNT(a.id) DESC, SUM(a.cantidad) DESC
      `,
      paramsComunes,
    );

    const [cumplimientoFila] = await this.dataSource.query<FilaCumplimiento[]>(
      `
      WITH pedidos_base AS (
        SELECT
          p.id,
          e.nombre AS estado_nombre,
          p.fecha_entrega,
          (
            SELECT MAX((d.fecha_despacho AT TIME ZONE $1)::date)
            FROM despachos d
            INNER JOIN pedido_items pi2 ON pi2.id = d.pedido_item_id AND pi2.activo = true
            WHERE pi2.pedido_id = p.id AND d.activo = true
          ) AS ultima_fecha_despacho
        FROM pedidos p
        INNER JOIN estados e ON e.id = p.estado_id
        WHERE p.activo = true
          AND e.nombre != $4
          AND ($2::uuid IS NULL OR p.cliente_id = $2::uuid)
          AND (
            $3::uuid IS NULL OR EXISTS (
              SELECT 1 FROM pedido_items pix
              WHERE pix.pedido_id = p.id AND pix.producto_id = $3::uuid AND pix.activo = true
            )
          )
      )
      SELECT
        COUNT(*) FILTER (WHERE estado_nombre = $5)::text AS total_despachados,
        COUNT(*) FILTER (WHERE estado_nombre = $5 AND (ultima_fecha_despacho IS NULL OR ultima_fecha_despacho <= fecha_entrega))::text AS en_termino,
        COUNT(*) FILTER (WHERE estado_nombre = $5 AND ultima_fecha_despacho > fecha_entrega)::text AS fuera_de_plazo,
        COUNT(*) FILTER (WHERE estado_nombre != $5)::text AS abiertos_totales,
        COUNT(*) FILTER (WHERE estado_nombre != $5 AND fecha_entrega < $6::date)::text AS abiertos_vencidos,
        COUNT(*) FILTER (WHERE estado_nombre != $5 AND fecha_entrega >= $6::date AND fecha_entrega <= ($6::date + INTERVAL '2 days'))::text AS abiertos_en_riesgo
      FROM pedidos_base
      `,
      [
        tz,
        filtros.clienteId ?? null,
        filtros.productoId ?? null,
        ESTADOS_BASE.CANCELADO,
        ESTADOS_BASE.DESPACHADO,
        hoyISO,
      ],
    );

    const volumenPorCliente = await this.dataSource.query<FilaVolumen[]>(
      `
      SELECT
        c.id AS entidad_id,
        c.nombre AS entidad_nombre,
        COALESCE(SUM(pi.cantidad_pedida), 0)::text AS pedido,
        COALESCE(SUM((
          SELECT COALESCE(SUM(a.cantidad), 0)
          FROM avances_produccion a
          WHERE a.pedido_item_id = pi.id AND a.activo = true
        )), 0)::text AS fabricado,
        COALESCE(SUM((
          SELECT COALESCE(SUM(d.cantidad), 0)
          FROM despachos d
          WHERE d.pedido_item_id = pi.id AND d.activo = true
        )), 0)::text AS despachado
      FROM pedidos p
      INNER JOIN clientes c ON c.id = p.cliente_id
      INNER JOIN estados e ON e.id = p.estado_id
      INNER JOIN pedido_items pi ON pi.pedido_id = p.id AND pi.activo = true
      WHERE p.activo = true
        AND e.nombre != $1
        AND ($2::uuid IS NULL OR p.cliente_id = $2::uuid)
        AND ($3::uuid IS NULL OR pi.producto_id = $3::uuid)
      GROUP BY c.id, c.nombre
      ORDER BY SUM(pi.cantidad_pedida) DESC
      `,
      [ESTADOS_BASE.CANCELADO, filtros.clienteId ?? null, filtros.productoId ?? null],
    );

    const volumenPorProducto = await this.dataSource.query<FilaVolumen[]>(
      `
      SELECT
        pr.id AS entidad_id,
        pr.nombre AS entidad_nombre,
        COALESCE(SUM(pi.cantidad_pedida), 0)::text AS pedido,
        COALESCE(SUM((
          SELECT COALESCE(SUM(a.cantidad), 0)
          FROM avances_produccion a
          WHERE a.pedido_item_id = pi.id AND a.activo = true
        )), 0)::text AS fabricado,
        COALESCE(SUM((
          SELECT COALESCE(SUM(d.cantidad), 0)
          FROM despachos d
          WHERE d.pedido_item_id = pi.id AND d.activo = true
        )), 0)::text AS despachado
      FROM pedidos p
      INNER JOIN estados e ON e.id = p.estado_id
      INNER JOIN pedido_items pi ON pi.pedido_id = p.id AND pi.activo = true
      INNER JOIN productos pr ON pr.id = pi.producto_id
      WHERE p.activo = true
        AND e.nombre != $1
        AND ($2::uuid IS NULL OR p.cliente_id = $2::uuid)
        AND ($3::uuid IS NULL OR pi.producto_id = $3::uuid)
      GROUP BY pr.id, pr.nombre
      ORDER BY SUM(pi.cantidad_pedida) DESC
      `,
      [ESTADOS_BASE.CANCELADO, filtros.clienteId ?? null, filtros.productoId ?? null],
    );

    const fechas = this.construirRangoFechas(desde, hasta);
    const productosMap = new Map<string, string>();
    const celdaMap = new Map<string, number>();
    let totalTapasProducidas = 0;
    let cantidadActualizaciones = 0;

    for (const fila of filasDiarias) {
      const tapas = Number(fila.total_tapas);
      const act = Number(fila.actualizaciones);
      productosMap.set(fila.producto_id, fila.producto_nombre);
      celdaMap.set(`${fila.fecha}::${fila.producto_id}`, tapas);
      totalTapasProducidas += tapas;
      cantidadActualizaciones += act;
    }

    const productos = [...productosMap.entries()].map(([id, nombre]) => ({ id, nombre }));
    const series = productos.map((prod) => ({
      productoId: prod.id,
      productoNombre: prod.nombre,
      datos: fechas.map((f) => celdaMap.get(`${f}::${prod.id}`) ?? 0),
    }));

    const totalesPorDia = fechas.map((_, idx) =>
      series.reduce((acc, s) => acc + s.datos[idx], 0),
    );

    let diaMasProductivo: { fecha: string; total: number } | null = null;
    for (let i = 0; i < fechas.length; i++) {
      if (totalesPorDia[i] > 0 && (!diaMasProductivo || totalesPorDia[i] > diaMasProductivo.total)) {
        diaMasProductivo = { fecha: fechas[i], total: totalesPorDia[i] };
      }
    }

    const diasConProduccion = totalesPorDia.filter((v) => v > 0).length;
    const promedioDiario = diasConProduccion > 0 ? Math.round(totalTapasProducidas / diasConProduccion) : 0;

    const actividadPorEmpleado = filasEmpleados.map((e) => ({
      usuarioId: e.usuario_id,
      nombre: e.nombre,
      rolNombre: e.rol_nombre,
      cantidadActualizaciones: Number(e.cantidad_actualizaciones),
      totalTapas: Number(e.total_tapas),
      ultimaActividad: new Date(e.ultima_actividad).toISOString(),
    }));

    const totalDespachados = Number(cumplimientoFila?.total_despachados ?? 0);
    const enTermino = Number(cumplimientoFila?.en_termino ?? 0);
    const fueraDePlazo = Number(cumplimientoFila?.fuera_de_plazo ?? 0);

    return {
      periodo: { desde, hasta },
      kpis: {
        totalTapasProducidas,
        cantidadActualizaciones,
        diaMasProductivo,
        promedioDiario,
        empleadoMasActivo: actividadPorEmpleado[0] ?? null,
      },
      productividadDiaria: {
        fechas,
        series,
        totalesPorDia,
      },
      actividadPorEmpleado,
      cumplimiento: {
        totalDespachados,
        enTermino,
        fueraDePlazo,
        porcentajeEnTermino:
          totalDespachados > 0 ? Math.round((enTermino / totalDespachados) * 100) : 100,
        abiertosTotales: Number(cumplimientoFila?.abiertos_totales ?? 0),
        abiertosVencidos: Number(cumplimientoFila?.abiertos_vencidos ?? 0),
        abiertosEnRiesgo: Number(cumplimientoFila?.abiertos_en_riesgo ?? 0),
      },
      volumenPorCliente: volumenPorCliente.map((v) => ({
        clienteId: v.entidad_id,
        clienteNombre: v.entidad_nombre,
        pedido: Number(v.pedido),
        fabricado: Number(v.fabricado),
        despachado: Number(v.despachado),
      })),
      volumenPorProducto: volumenPorProducto.map((v) => ({
        productoId: v.entidad_id,
        productoNombre: v.entidad_nombre,
        pedido: Number(v.pedido),
        fabricado: Number(v.fabricado),
        despachado: Number(v.despachado),
      })),
    };
  }

  private construirRangoFechas(desdeISO: string, hastaISO: string): string[] {
    const resultado: string[] = [];
    let actual = Date.parse(`${desdeISO}T00:00:00Z`);
    const fin = Date.parse(`${hastaISO}T00:00:00Z`);
    const maxDias = 366;
    let contador = 0;

    while (actual <= fin && contador < maxDias) {
      resultado.push(new Date(actual).toISOString().slice(0, 10));
      actual += 86_400_000;
      contador++;
    }
    return resultado;
  }
}
