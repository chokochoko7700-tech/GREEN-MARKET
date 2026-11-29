const crypto = require('crypto');
const pkg = require('../package.json');

const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000').replace(/\/$/, '');

// Har deploy'da yangi build => mijozlarda ilova o'zi yangilanadi
const BUILD = (process.env.RENDER_GIT_COMMIT || '').slice(0, 7) || 'dev' + Date.now().toString(36);
const VERSION = `${pkg.version}-${BUILD}`;
const BUILT_AT = new Date().toISOString();

const ADMIN_IDS = new Set(
  String(process.env.ADMIN_IDS || '').split(/[,\s]+/).filter(Boolean).map(Number)
);

const secretOf = (label, token) =>
  crypto.createHash('sha256').update(`gm-${label}:` + (token || '')).digest('hex').slice(0, 32);

module.exports = {
  PORT: Number(process.env.PORT || 3000),
  PUBLIC_URL,
  APP_VERSION: pkg.version,
  BUILD,
  VERSION,
  BUILT_AT,
  ADMIN_IDS,
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || secretOf('webhook', process.env.BOT_TOKEN),
  ADMIN_WEBHOOK_SECRET: secretOf('admin-webhook', process.env.ADMIN_BOT_TOKEN),
  webAppUrl: (hash = '') => `${PUBLIC_URL}/?v=${BUILD}${hash}`,
  kassaUrl: () => `${PUBLIC_URL}/kassa`,
  isAdmin: (id) => ADMIN_IDS.has(Number(id)),
};
