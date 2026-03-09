#!/usr/bin/env node
/**
 * manage-passwords.mjs — управление паролями для auth-proxy
 *
 * Использование:
 *   node manage-passwords.mjs set <token> [password]  — установить/сгенерировать пароль
 *   node manage-passwords.mjs remove <token>          — удалить пароль (открыть доступ)
 *   node manage-passwords.mjs list                    — список всех токенов
 *   node manage-passwords.mjs show <token>            — показать пароль
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const PASSWORDS_FILE = process.env.PASSWORDS_FILE || '/data/passwords.json';
const PLAINTEXT_FILE = process.env.PLAINTEXT_FILE || '/data/passwords_plain.json';

function loadJson(file) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {}
  return {};
}

function saveJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function genPassword(length = 12) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length }, () => chars[crypto.randomInt(chars.length)]).join('');
}

function hashPassword(pw) {
  return crypto.createHash('sha256').update(pw).digest('hex');
}

const [, , cmd, ...args] = process.argv;

if (cmd === 'set') {
  const [token, password = genPassword()] = args;
  if (!token) { console.error('Укажите токен'); process.exit(1); }

  const hashes = loadJson(PASSWORDS_FILE);
  const plain = loadJson(PLAINTEXT_FILE);
  hashes[token] = hashPassword(password);
  plain[token] = password;
  saveJson(PASSWORDS_FILE, hashes);
  saveJson(PLAINTEXT_FILE, plain);
  console.log(`  Токен:  ${token}`);
  console.log(`  Пароль: ${password}`);

} else if (cmd === 'remove') {
  const [token] = args;
  if (!token) { console.error('Укажите токен'); process.exit(1); }

  const hashes = loadJson(PASSWORDS_FILE);
  const plain = loadJson(PLAINTEXT_FILE);
  if (!(token in hashes)) { console.log(`  Токен ${token} не найден`); process.exit(0); }
  delete hashes[token];
  delete plain[token];
  saveJson(PASSWORDS_FILE, hashes);
  saveJson(PLAINTEXT_FILE, plain);
  console.log(`  Пароль для ${token} удалён (страница открыта)`);

} else if (cmd === 'list') {
  const hashes = loadJson(PASSWORDS_FILE);
  const plain = loadJson(PLAINTEXT_FILE);
  if (!Object.keys(hashes).length) { console.log('  Нет защищённых токенов'); process.exit(0); }
  console.log(`  ${'ТОКЕН'.padEnd(35)} ПАРОЛЬ`);
  console.log('  ' + '-'.repeat(55));
  for (const token of Object.keys(hashes)) {
    console.log(`  ${token.padEnd(35)} ${plain[token] ?? '(неизвестен)'}`);
  }

} else if (cmd === 'show') {
  const [token] = args;
  if (!token) { console.error('Укажите токен'); process.exit(1); }
  const plain = loadJson(PLAINTEXT_FILE);
  if (!(token in plain)) { console.log(`  Пароль для ${token} не найден`); process.exit(0); }
  console.log(`  Токен:  ${token}`);
  console.log(`  Пароль: ${plain[token]}`);

} else {
  const scriptName = process.argv[1].split('/').pop();
  console.log(`${scriptName} — управление паролями auth-proxy\n`);
  console.log('Команды:');
  console.log('  set <token> [password]   — установить/сгенерировать пароль');
  console.log('  remove <token>           — удалить пароль (открыть доступ)');
  console.log('  list                     — список всех токенов');
  console.log('  show <token>             — показать пароль');
}
