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
import { Rol } from './rol.entity';
import { Pedido } from './pedido.entity';
import { AvanceProduccion } from './avance-produccion.entity';
import { Despacho } from './despacho.entity';

@Entity({ name: 'usuarios' })
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  nombre!: string;

  @Column({ type: 'varchar', length: 120, unique: true, nullable: true })
  usuario!: string | null;

  @Column({ name: 'password_hash', type: 'text', nullable: true, select: false })
  passwordHash!: string | null;

  @Column({ name: 'pin_hash', type: 'text', nullable: true, select: false })
  pinHash!: string | null;

  @Column({ name: 'rol_id', type: 'uuid' })
  rolId!: string;

  @ManyToOne(() => Rol, (rol) => rol.usuarios, { eager: true })
  @JoinColumn({ name: 'rol_id' })
  rol!: Rol;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @Column({ name: 'token_version', type: 'int', default: 1 })
  tokenVersion!: number;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn!: Date;

  @OneToMany(() => Pedido, (pedido) => pedido.creadoPor)
  pedidosCreados!: Pedido[];

  @OneToMany(() => AvanceProduccion, (avance) => avance.usuario)
  avances!: AvanceProduccion[];

  @OneToMany(() => Despacho, (despacho) => despacho.usuario)
  despachos!: Despacho[];
}
