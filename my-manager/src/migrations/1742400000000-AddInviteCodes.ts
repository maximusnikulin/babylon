import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInviteCodes1742400000000 implements MigrationInterface {
  name = 'AddInviteCodes1742400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "invite_codes" (
        "code"        varchar(8)   NOT NULL,
        "assigned_to" varchar(32)  NULL,
        "used_at"     timestamp    NULL,
        "created_at"  timestamp    NOT NULL DEFAULT now(),
        CONSTRAINT "PK_invite_codes" PRIMARY KEY ("code")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "invite_codes"`);
  }
}
