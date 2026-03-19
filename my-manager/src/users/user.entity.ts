import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('users')
export class User {
  @PrimaryColumn({ type: 'uuid', name: 'uuid' })
  uuid: string;

  @Column({ type: 'varchar', length: 64, nullable: true, name: 'sub_password' })
  subPassword: string | null;

  @Column({ type: 'bigint', nullable: true, name: 'telegram_id' })
  telegramId: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true, name: 'short_uuid' })
  shortUuid: string | null;

  @Column({ type: 'int', nullable: true, name: 'support_topic_id' })
  supportTopicId: number | null;
}
