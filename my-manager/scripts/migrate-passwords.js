/**
 * Одноразовый скрипт миграции данных из my-manager-db в Remnawave DB.
 * Запускать ДО переключения docker-compose на новую БД.
 *
 * Использование (с хоста, пока оба контейнера живы):
 *   docker run --rm --network app-network \
 *     -v $(pwd)/my-manager/scripts:/scripts \
 *     -e OLD_DB_HOST=my-manager-db \
 *     -e OLD_POSTGRES_PASSWORD=<пароль old DB> \
 *     -e POSTGRES_PASSWORD=<пароль remnawave DB> \
 *     node:20-alpine node /scripts/migrate-passwords.js
 */

const { Client } = require('pg');

async function migrate() {
  const oldDb = new Client({
    host: process.env.OLD_DB_HOST || 'my-manager-db',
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
  console.log('Connected to old DB (my-manager-db)');

  await newDb.connect();
  console.log('Connected to new DB (remnawave-db)');

  const { rows } = await oldDb.query(
    'SELECT rmnw_id, password_hash, support_topic_id FROM users',
  );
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
      console.warn(`  WARN: user not found in Remnawave DB: uuid=${row.rmnw_id}`);
    }
  }

  console.log(`Done: migrated ${updated} of ${rows.length} users`);

  await oldDb.end();
  await newDb.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
