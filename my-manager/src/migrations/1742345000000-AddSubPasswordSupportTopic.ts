import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSubPasswordSupportTopic1742345000000 implements MigrationInterface {
  name = 'AddSubPasswordSupportTopic1742345000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sub_password" varchar(64) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "support_topic_id" integer NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "support_topic_id"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "sub_password"`);
  }
}
