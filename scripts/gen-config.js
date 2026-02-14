const fs = require('fs');
const path = require('path');
const configTemplate = require('./config.template.json')

const PROJECT_DIR = path.resolve(__dirname, '..');
const ENV_FILE = path.join(PROJECT_DIR, '.env');
const CONFIG_FILE = path.join(PROJECT_DIR, 'xray', 'config.json');

// Parse .env
const env = {};
fs.readFileSync(ENV_FILE, 'utf-8').split('\n').forEach(line => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return;
  const [key, ...rest] = trimmed.split('=');
  env[key.trim()] = rest.join('=').trim();
});

const { REALITY_PRIVATE_KEY, REALITY_SHORT_ID } = env;

if (!REALITY_PRIVATE_KEY || !REALITY_SHORT_ID) {
  console.error('Error: REALITY_PRIVATE_KEY and REALITY_SHORT_ID must be set in .env');
  console.error('Run ./scripts/gen-keys.sh first');
  process.exit(1);
}

const config = configTemplate;

// Preserve existing clients if config already exists
if (fs.existsSync(CONFIG_FILE)) {
  try {
    const existing = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
    const clients = existing.inbounds?.[0]?.settings?.clients;
    if (clients && clients.length > 0) {
      config.inbounds[0].settings.clients = clients;
    }
  } catch { }
}

fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + '\n');
console.log('Config generated:', CONFIG_FILE);
console.log('  privateKey:', REALITY_PRIVATE_KEY.slice(0, 8) + '...');
console.log('  shortId:', REALITY_SHORT_ID);
console.log('  clients:', config.inbounds[0].settings.clients.length);
