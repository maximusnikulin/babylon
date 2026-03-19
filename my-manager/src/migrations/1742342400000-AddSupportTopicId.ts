import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSupportTopicId1742342400000 implements MigrationInterface {
  name = 'AddSupportTopicId1742342400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN "support_topic_id" integer NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "support_topic_id"`);
  }
}
