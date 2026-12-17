import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { EntidadBase } from './base.entity';
import { Usuario } from './usuario.entity';

@Entity({ name: 'estaciones_planta' })
export class EstacionPlanta extends EntidadBase {
  @Column({ name: 'autorizada_por_id', type: 'uuid', nullable: true })
  autorizadaPorId!: string | null;

  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'autorizada_por_id' })
  autorizadaPor!: Usuario | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  etiqueta!: string | null;

  @Column({ name: 'revocada_en', type: 'timestamptz', nullable: true })
  revocadaEn!: Date | null;
}
