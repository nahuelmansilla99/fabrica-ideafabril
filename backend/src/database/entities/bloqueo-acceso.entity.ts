import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'bloqueos_acceso' })
export class BloqueoAcceso {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 180, unique: true })
  clave!: string;

  @Column({ type: 'varchar', length: 20 })
  tipo!: string;

  @Column({ type: 'varchar', length: 160 })
  identificador!: string;

  @Column({ name: 'intentos_fallidos', type: 'int', default: 0 })
  intentosFallidos!: number;

  @Column({ name: 'primera_falla_en', type: 'timestamptz' })
  primeraFallaEn!: Date;

  @Column({ name: 'bloqueado_hasta', type: 'timestamptz', nullable: true })
  bloqueadoHasta!: Date | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn!: Date;
}
