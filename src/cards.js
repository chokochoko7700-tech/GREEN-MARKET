// Keshbek kartasi: karta raqami, keshbek hisoblash, berish/yechish, mijozga xabar
const crypto = require('crypto');
const db = require('./db');
const tgs = require('./tg');
const t = require('./texts');

const DEFAULTS = { threshold: 100000, percent: 1, spendTtl: 120 };
let cache = { at: 0, value: DEFAULTS };

async function settings() {
  if (Date.now() - cache.at < 30000) return cache.value;
  try {
    const row = await db.one('settings', 'key=eq.cashback');
    cache = { at: Date.now(), value: { ...DEFAULTS, ...(row?.value || {}) } };
  } catch { cache = { at: Date.now(), value: cache.value }; }
  return cache.value;
}

async function saveSettings(patch) {
  const cur = await settings();
  const next = { ...cur };
  if (patch.threshold !== undefined) next.threshold = Math.max(0, Math.round(Number(patch.threshold) || 0));
  if (patch.percent !== undefined) next.percent = Math.min(50, Math.max(0, Math.round(Number(patch.percent) * 100) / 100));
  if (patch.spendTtl !== undefined) next.spendTtl = Math.min(600, Math.max(30, Math.round(Number(patch.spendTtl) || 120)));
  await db.upsert('settings', { key: 'cashback', value: next }, 'key');
  cache = { at: Date.now(), value: next };
  return next;
}

// 100 000 so'mdan oshsa — butun summaga foiz. Kam bo'lsa — keshbek yo'q.
function calc(purchase, s) {
  const p = Math.round(Number(purchase) || 0);
  if (p <= 0 || p < s.threshold) return 0;
  return Math.floor((p * s.percent) / 100);
}

// --- Raqamlar: faqat raqamlardan iborat, shuning uchun USB skaner har qanday klaviatura tilida to'g'ri o'qiydi ---
const randDigits = (n) => Array.from(crypto.randomBytes(n), (b) => String(b % 10)).join('');
function luhnDigit(body) {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    let d = Number(body[body.length - 1 - i]);
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}
const luhnOk = (num) => /^\d{16}$/.test(num) && luhnDigit(num.slice(0, 15)) === num[15];
const CARD_PREFIX = '7070';
const SPEND_PREFIX = '55';
const isCardCode = (c) => c.length === 16 && c.startsWith(CARD_PREFIX) && luhnOk(c);
const isSpendCode = (c) => /^55\d{16}$/.test(c);

async function issueCard(userId) {
  for (let i = 0; i < 6; i++) {
    const body = CARD_PREFIX + randDigits(11);
    const card_no = body + luhnDigit(body);
    try {
      const u = await db.update('users', `id=eq.${userId}&card_no=is.null`, { card_no, registered_at: new Date().toISOString(), reg_step: null });
      if (u) return u;
      return db.one('users', `id=eq.${userId}`); // allaqachon kartasi bor
    } catch (e) { if (!/duplicate|23505/.test(e.message)) throw e; }
  }
  throw new Error('Karta raqamini yaratib bo\'lmadi');
}

async function newSpendToken(user) {
  const s = await settings();
  const token = SPEND_PREFIX + randDigits(16);
  const expires_at = new Date(Date.now() + s.spendTtl * 1000).toISOString();
  // Eski ishlatilmagan QR'lar bekor bo'ladi — bir vaqtda faqat bittasi amal qiladi
  await db.update('spend_tokens', `user_id=eq.${user.id}&used_at=is.null&expires_at=gt.${new Date().toISOString()}`, { expires_at: new Date().toISOString() }).catch(() => {});
  await db.insert('spend_tokens', { token, user_id: user.id, expires_at });
  return { token, expires_at, ttl: s.spendTtl };
}

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/,/g, ' ');

async function notify(user, text) {
  if (!user?.id) return;
  await tgs.shop.call('sendMessage', { chat_id: user.id, text, parse_mode: 'HTML' });
}

async function earn(user, purchase, cashierId, key) {
  const s = await settings();
  const amount = calc(purchase, s);
  const tx = await db.rpc('cb_earn', { p_user: user.id, p_purchase: Math.round(purchase), p_amount: amount, p_cashier: cashierId, p_key: key || null });
  const tx_ = Array.isArray(tx) ? tx[0] : tx;
  const tx2 = t(user.lang);
  notify(user, amount > 0
    ? tx2.earned(fmt(amount), fmt(purchase), fmt(tx_.balance_after))
    : tx2.purchaseNoCb(fmt(purchase), fmt(s.threshold), fmt(tx_.balance_after))).catch(() => {});
  return tx_;
}

async function spend(token, amount, cashierId) {
  const tx = await db.rpc('cb_spend', { p_token: token, p_amount: Math.round(amount), p_cashier: cashierId });
  const tx_ = Array.isArray(tx) ? tx[0] : tx;
  const user = await db.one('users', `id=eq.${tx_.user_id}`);
  notify(user, t(user?.lang).spent(fmt(-tx_.amount), fmt(tx_.balance_after))).catch(() => {});
  return tx_;
}

// Postgres xatosidan foydalanuvchiga tushunarli matnni ajratib olish
function dbError(e) {
  const m = String(e.message || '').match(/"message":"([^"]+)"/);
  return m ? m[1] : e.message;
}

module.exports = { settings, saveSettings, calc, issueCard, newSpendToken, earn, spend, isCardCode, isSpendCode, luhnOk, fmt, dbError };
