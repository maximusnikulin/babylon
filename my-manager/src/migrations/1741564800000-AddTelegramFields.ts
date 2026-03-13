import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTelegramFields1741564800000 implements MigrationInterface {
  name = 'AddTelegramFields1741564800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN "telegram_id" bigint NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_telegram_id" ON "users" ("telegram_id") WHERE "telegram_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN "short_uuid" varchar(32) NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_short_uuid" ON "users" ("short_uuid") WHERE "short_uuid" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_users_short_uuid"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "short_uuid"`);
    await queryRunner.query(`DROP INDEX "UQ_users_telegram_id"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "telegram_id"`);
  }
}
