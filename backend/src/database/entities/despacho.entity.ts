import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PedidoItem } from './pedido-item.entity';
import { Usuario } from './usuario.entity';

@Entity({ name: 'despachos' })
export class Despacho {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'pedido_item_id', type: 'uuid' })
  pedidoItemId!: string;

  @ManyToOne(() => PedidoItem, (item) => item.despachos)
  @JoinColumn({ name: 'pedido_item_id' })
  pedidoItem!: PedidoItem;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @ManyToOne(() => Usuario, (usuario) => usuario.despachos)
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @Column({ type: 'int' })
  cantidad!: number;

  @Column({ name: 'numero_remito', type: 'varchar', length: 80, nullable: true })
  numeroRemito!: string | null;

  @Column({ type: 'text', nullable: true })
  observacion!: string | null;

  @Column({ name: 'fecha_despacho', type: 'timestamptz' })
  fechaDespacho!: Date;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;
}
