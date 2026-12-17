import * as argon2 from 'argon2';
import AppDataSource from '../../config/typeorm.config';
import {
  AvanceProduccion,
  Cliente,
  Despacho,
  Estado,
  Pedido,
  PedidoItem,
  Producto,
  Rol,
  Usuario,
} from '../entities';
import {
  ESTADOS_BASE,
  ROLES_BASE,
} from '../../common/constants/dominio.constants';
import { PERMISOS_POR_ROL_BASE } from '../../common/constants/permisos.constants';

async function runSeed() {
  await AppDataSource.initialize();

  try {
    const rolRepo = AppDataSource.getRepository(Rol);
    const estadoRepo = AppDataSource.getRepository(Estado);
    const usuarioRepo = AppDataSource.getRepository(Usuario);

    // 1. Catálogo base obligatorio de roles
    const rolesSeed = [
      {
        nombre: ROLES_BASE.SYSADMIN,
        descripcion: 'Administrador de sistemas con acceso total',
        permisos: PERMISOS_POR_ROL_BASE.SYSADMIN,
      },
      {
        nombre: ROLES_BASE.ADMIN,
        descripcion: 'Dirección y gestión de pedidos, despachos y reportes',
        permisos: PERMISOS_POR_ROL_BASE.ADMIN,
      },
      {
        nombre: ROLES_BASE.PRODUCCION,
        descripcion: 'Operario de planta con carga rápida por PIN',
        permisos: PERMISOS_POR_ROL_BASE.PRODUCCION,
      },
      {
        nombre: ROLES_BASE.ESTACION_PLANTA,
        descripcion:
          'Cuenta dedicada para mantener abierta la PC fija del centro de producción',
        permisos: PERMISOS_POR_ROL_BASE.ESTACION_PLANTA,
      },
    ];

    const rolesMap = new Map<string, Rol>();
    for (const r of rolesSeed) {
      let existente = await rolRepo.findOne({ where: { nombre: r.nombre } });
      if (!existente) {
        existente = await rolRepo.save(rolRepo.create(r));
      } else if (!existente.permisos || existente.permisos.length === 0) {
        existente.permisos = r.permisos;
        existente = await rolRepo.save(existente);
      }
      rolesMap.set(r.nombre, existente);
    }

    // 2. Catálogo base obligatorio de estados
    const estadosSeed = [
      {
        nombre: ESTADOS_BASE.ABIERTO,
        descripcion: 'Pedido activo en producción o pendiente de despacho',
      },
      {
        nombre: ESTADOS_BASE.PARCIAL,
        descripcion: 'Pedido con al menos un despacho parcial registrado',
      },
      {
        nombre: ESTADOS_BASE.DESPACHADO,
        descripcion: 'Pedido despachado en su totalidad',
      },
      { nombre: ESTADOS_BASE.CANCELADO, descripcion: 'Pedido cancelado' },
    ];

    const estadosMap = new Map<string, Estado>();
    for (const e of estadosSeed) {
      let existente = await estadoRepo.findOne({ where: { nombre: e.nombre } });
      if (!existente) {
        existente = await estadoRepo.save(estadoRepo.create(e));
      }
      estadosMap.set(e.nombre, existente);
    }

    // 3. Único usuario inicial obligatorio: SYSADMIN
    const esProd = process.env.NODE_ENV === 'production';
    const sysadminPassword = process.env.SEED_SYSADMIN_PASSWORD?.trim();
    const sysadminPin = process.env.SEED_SYSADMIN_PIN?.trim() || null;

    if (sysadminPin && !/^\d{4,6}$/.test(sysadminPin)) {
      throw new Error(
        'SEED_SYSADMIN_PIN debe contener entre 4 y 6 dígitos numéricos.',
      );
    }

    let sysadmin = await usuarioRepo.findOne({
      where: { usuario: 'sysadmin' },
    });
    if (!sysadmin) {
      if (!sysadminPassword) {
        if (esProd) {
          throw new Error(
            'Definí SEED_SYSADMIN_PASSWORD en el entorno antes de ejecutar el seed en producción.',
          );
        }
      }
      const passwordFinal = sysadminPassword || 'IdeaFabril2026!';
      if (esProd && passwordFinal.length < 10) {
        throw new Error(
          'SEED_SYSADMIN_PASSWORD en producción debe tener al menos 10 caracteres.',
        );
      }

      sysadmin = await usuarioRepo.save(
        usuarioRepo.create({
          nombre: 'Sistemas (Sysadmin)',
          usuario: 'sysadmin',
          passwordHash: await argon2.hash(passwordFinal),
          pinHash: sysadminPin ? await argon2.hash(sysadminPin) : null,
          rolId: rolesMap.get(ROLES_BASE.SYSADMIN)!.id,
          activo: true,
        }),
      );
    }

    // 4. Datos demo OPCIONALES (solo si SEED_DEMO_DATA=true)
    const incluirDemo = process.env.SEED_DEMO_DATA === 'true';
    if (incluirDemo) {
      await seedDatosDemo(rolesMap, estadosMap);
    }

    console.log(
      incluirDemo
        ? 'Seed completado correctamente (con datos demo).'
        : 'Seed base completado correctamente (solo roles, estados y SYSADMIN).',
    );
  } finally {
    await AppDataSource.destroy();
  }
}

async function seedDatosDemo(
  rolesMap: Map<string, Rol>,
  estadosMap: Map<string, Estado>,
) {
  const usuarioRepo = AppDataSource.getRepository(Usuario);
  const clienteRepo = AppDataSource.getRepository(Cliente);
  const productoRepo = AppDataSource.getRepository(Producto);
  const pedidoRepo = AppDataSource.getRepository(Pedido);
  const itemRepo = AppDataSource.getRepository(PedidoItem);
  const avanceRepo = AppDataSource.getRepository(AvanceProduccion);
  const despachoRepo = AppDataSource.getRepository(Despacho);

  const esProd = process.env.NODE_ENV === 'production';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (esProd && !adminPassword) {
    throw new Error(
      'Definí SEED_ADMIN_PASSWORD cuando SEED_DEMO_DATA=true en producción.',
    );
  }
  const adminPasswordFinal = adminPassword || 'AdminFabril2026!';
  let admin = await usuarioRepo.findOne({ where: { usuario: 'admin' } });
  if (!admin) {
    admin = await usuarioRepo.save(
      usuarioRepo.create({
        nombre: 'Dirección (Admin)',
        usuario: 'admin',
        passwordHash: await argon2.hash(adminPasswordFinal),
        pinHash: null,
        rolId: rolesMap.get(ROLES_BASE.ADMIN)!.id,
        activo: true,
      }),
    );
  }

  const operariosSeed = [
    { nombre: 'Carlos Gómez', pin: '1234' },
    { nombre: 'Martín López', pin: '4321' },
    { nombre: 'Lucas Fernández', pin: '5678' },
  ];
  const operarios: Usuario[] = [];
  for (const op of operariosSeed) {
    let existente = await usuarioRepo.findOne({ where: { nombre: op.nombre } });
    if (!existente) {
      existente = await usuarioRepo.save(
        usuarioRepo.create({
          nombre: op.nombre,
          usuario: null,
          passwordHash: null,
          pinHash: await argon2.hash(op.pin),
          rolId: rolesMap.get(ROLES_BASE.PRODUCCION)!.id,
          activo: true,
        }),
      );
    }
    operarios.push(existente);
  }

  const productosSeed = [
    { nombre: 'Tapa y marco rectangular', unidadesPorBulto: 50 },
    { nombre: 'Tapa y marco capilla', unidadesPorBulto: 40 },
    { nombre: 'Producto Estrella 3 (editar)', unidadesPorBulto: 50 },
    { nombre: 'Producto Estrella 4 (editar)', unidadesPorBulto: 25 },
  ];
  const productos: Producto[] = [];
  for (const p of productosSeed) {
    let existente = await productoRepo.findOne({ where: { nombre: p.nombre } });
    if (!existente) {
      existente = await productoRepo.save(productoRepo.create(p));
    }
    productos.push(existente);
  }

  const clientesSeed = [
    { nombre: 'EDEMSA', observaciones: 'Distribuidora eléctrica Mendoza' },
    {
      nombre: 'EDEA',
      observaciones: 'Empresa Distribuidora de Energía Atlántica',
    },
    {
      nombre: 'DELAP',
      observaciones: 'Distribuidora de Electricidad La Plata',
    },
  ];
  const clientes: Cliente[] = [];
  for (const c of clientesSeed) {
    let existente = await clienteRepo.findOne({ where: { nombre: c.nombre } });
    if (!existente) {
      existente = await clienteRepo.save(clienteRepo.create(c));
    }
    clientes.push(existente);
  }

  const cantidadPedidos = await pedidoRepo.count();
  if (cantidadPedidos > 0) return;

  const hoy = new Date();
  const isoOffset = (dias: number) =>
    new Date(hoy.getTime() + dias * 86_400_000).toISOString().slice(0, 10);

  const nextCodigo = async () => {
    const [{ nextval }] = await AppDataSource.query<Array<{ nextval: string }>>(
      `SELECT nextval('pedidos_codigo_seq')`,
    );
    return `IF-${String(nextval).padStart(4, '0')}`;
  };

  const p1 = await pedidoRepo.save(
    pedidoRepo.create({
      codigo: await nextCodigo(),
      clienteId: clientes[0].id,
      creadoPorId: admin.id,
      estadoId: estadosMap.get(ESTADOS_BASE.PARCIAL)!.id,
      fechaInicio: isoOffset(-4),
      fechaEntrega: isoOffset(2),
      metaTipo: 'DIARIO_HABIL',
      metaFecha: null,
      observaciones: 'Pedido demo multi-producto',
    }),
  );

  const p1i1 = await itemRepo.save(
    itemRepo.create({
      pedidoId: p1.id,
      productoId: productos[0].id,
      cantidadPedida: 1000,
      metaCantidad: 800,
    }),
  );

  await avanceRepo.save(
    avanceRepo.create({
      pedidoItemId: p1i1.id,
      usuarioId: operarios[0].id,
      cantidad: 600,
      creadoEn: new Date(hoy.getTime() - 86_400_000),
    }),
  );

  await despachoRepo.save(
    despachoRepo.create({
      pedidoItemId: p1i1.id,
      usuarioId: admin.id,
      cantidad: 400,
      numeroRemito: 'R-0001-00001000',
      observacion: 'Envío demo parcial',
      fechaDespacho: new Date(hoy.getTime() - 43_200_000),
    }),
  );
}

runSeed().catch((err) => {
  console.error('Error ejecutando seed:', err);
  process.exit(1);
});
