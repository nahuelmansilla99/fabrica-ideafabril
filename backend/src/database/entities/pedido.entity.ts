import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Cliente } from './cliente.entity';
import { Usuario } from './usuario.entity';
import { Estado } from './estado.entity';
import { PedidoItem } from './pedido-item.entity';

@Entity({ name: 'pedidos' })
export class Pedido {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30, unique: true })
  codigo!: string;

  @Column({ name: 'cliente_id', type: 'uuid' })
  clienteId!: string;

  @ManyToOne(() => Cliente, (cliente) => cliente.pedidos)
  @JoinColumn({ name: 'cliente_id' })
  cliente!: Cliente;

  @Column({ name: 'creado_por_id', type: 'uuid' })
  creadoPorId!: string;

  @ManyToOne(() => Usuario, (usuario) => usuario.pedidosCreados)
  @JoinColumn({ name: 'creado_por_id' })
  creadoPor!: Usuario;

  @Column({ name: 'estado_id', type: 'uuid' })
  estadoId!: string;

  @ManyToOne(() => Estado, (estado) => estado.pedidos)
  @JoinColumn({ name: 'estado_id' })
  estado!: Estado;

  @Column({ name: 'fecha_inicio', type: 'date' })
  fechaInicio!: string;

  @Column({ name: 'fecha_entrega', type: 'date' })
  fechaEntrega!: string;

  @Column({ name: 'meta_tipo', type: 'varchar', length: 20, nullable: true })
  metaTipo!: string | null;

  @Column({ name: 'meta_fecha', type: 'date', nullable: true })
  metaFecha!: string | null;

  @Column({ name: 'orden_planta', type: 'int', nullable: true })
  ordenPlanta!: number | null;

  @Column({ type: 'text', nullable: true })
  observaciones!: string | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn!: Date;

  @OneToMany(() => PedidoItem, (item) => item.pedido)
  items!: PedidoItem[];
}
