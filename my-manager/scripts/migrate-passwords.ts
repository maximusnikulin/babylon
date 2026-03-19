/**
 * Одноразовый скрипт миграции данных из my-manager-db в Remnawave DB.
 * Запускать ДО переключения docker-compose на новую БД.
 *
 * Использование:
 *   OLD_DB_HOST=my-manager-db \
 *   OLD_POSTGRES_PASSWORD=<пароль old DB> \
 *   POSTGRES_PASSWORD=<пароль remnawave DB> \
 *   npx ts-node scripts/migrate-passwords.ts
 */

import { Client } from 'pg';

async function migrate() {
  const oldDb = new Client({
    host: process.env.OLD_DB_HOST || 'localhost',
    port: parseInt(process.env.OLD_DB_PORT || '5432'),
    user: process.env.OLD_POSTGRES_USER || 'postgres',
    password: process.env.OLD_POSTGRES_PASSWORD || '',
    database: process.env.OLD_POSTGRES_DB || 'postgres',
  });

  const newDb = new Client({
    host: process.env.DB_HOST || 'remnawave-db',
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || '',
    database: process.env.POSTGRES_DB || 'postgres',
  });

  await oldDb.connect();
  console.log('Connected to old DB');

  await newDb.connect();
  console.log('Connected to new DB');

  const { rows } = await oldDb.query<{
    rmnw_id: string;
    password_hash: string | null;
    support_topic_id: number | null;
  }>('SELECT rmnw_id, password_hash, support_topic_id FROM users');

  console.log(`Found ${rows.length} users in old DB`);

  let updated = 0;
  for (const row of rows) {
    const result = await newDb.query(
      `UPDATE users SET sub_password = $1, support_topic_id = $2 WHERE uuid = $3`,
      [row.password_hash, row.support_topic_id, row.rmnw_id],
    );
    if ((result.rowCount ?? 0) > 0) {
      updated++;
    } else {
      console.warn(`User not found in Remnawave DB: uuid=${row.rmnw_id}`);
    }
  }

  console.log(`Migrated ${updated} of ${rows.length} users`);

  await oldDb.end();
  await newDb.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
