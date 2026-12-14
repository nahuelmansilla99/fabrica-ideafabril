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
import { Pedido } from './pedido.entity';
import { Producto } from './producto.entity';
import { AvanceProduccion } from './avance-produccion.entity';
import { Despacho } from './despacho.entity';

@Entity({ name: 'pedido_items' })
export class PedidoItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'pedido_id', type: 'uuid' })
  pedidoId!: string;

  @ManyToOne(() => Pedido, (pedido) => pedido.items)
  @JoinColumn({ name: 'pedido_id' })
  pedido!: Pedido;

  @Column({ name: 'producto_id', type: 'uuid' })
  productoId!: string;

  @ManyToOne(() => Producto, (producto) => producto.pedidoItems)
  @JoinColumn({ name: 'producto_id' })
  producto!: Producto;

  @Column({ name: 'cantidad_pedida', type: 'int' })
  cantidadPedida!: number;

  @Column({ name: 'meta_cantidad', type: 'int', nullable: true })
  metaCantidad!: number | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn!: Date;

  @OneToMany(() => AvanceProduccion, (avance) => avance.pedidoItem)
  avances!: AvanceProduccion[];

  @OneToMany(() => Despacho, (despacho) => despacho.pedidoItem)
  despachos!: Despacho[];
}
