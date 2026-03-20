import { Entity, PrimaryColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('invite_codes')
export class InviteCode {
  @PrimaryColumn({ type: 'varchar', length: 8, name: 'code' })
  code: string;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'assigned_to' })
  assignedTo: string | null;

  @Column({ type: 'timestamp', nullable: true, name: 'used_at' })
  usedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
