import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'uuid', unique: true, name: 'rmnw_id' })
  rmnwId: string;

  @Column({ type: 'varchar', length: 64, nullable: true, name: 'password_hash' })
  passwordHash: string | null;

  @Column({ type: 'bigint', nullable: true, name: 'telegram_id', unique: true })
  telegramId: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'short_uuid', unique: true })
  shortUuid: string | null;

  @Column({ type: 'int', nullable: true, name: 'support_topic_id' })
  supportTopicId: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
