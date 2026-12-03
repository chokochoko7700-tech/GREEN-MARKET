// GREEN MARKET — keshbek kartasi: Telegram botlar + mijoz mini ilovasi + kassa paneli. Tashqi kutubxona yo'q.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const cfg = require('./src/config');
const db = require('./src/db');
const tgs = require('./src/tg');
const bot = require('./src/bot');
const adminBot = require('./src/adminbot');
const cards = require('./src/cards');
const pos = require('./src/pos');

const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.mp4': 'video/mp4',
};

// HTML sahifalar har safar yangidan beriladi, ichiga versiya yoziladi => eski fayl ushlanib qolmaydi
const pages = {};
function page(name) {
  if (!pages[name]) pages[name] = fs.readFileSync(path.join(PUBLIC_DIR, name), 'utf8').replace(/__VERSION__/g, cfg.VERSION).replace(/__BUILD__/g, cfg.BUILD);
  return pages[name];
}

const SEC_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS });
  res.end(JSON.stringify(data));
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Juda katta'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(Object.assign(new Error('JSON noto\'g\'ri'), { code: 400 })); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  const html = { '/': 'index.html', '/index.html': 'index.html', '/kassa': 'kassa.html', '/kassa/': 'kassa.html' }[pathname];
  if (html) {
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store, max-age=0', ...SEC_HEADERS });
    return res.end(page(html));
  }
  const file = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!file.startsWith(PUBLIC_DIR + path.sep) || file.endsWith('.html')) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const versioned = /[?&]v=/.test(req.url);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': versioned ? 'public, max-age=31536000, immutable' : 'no-cache',
      ...SEC_HEADERS,
    });
    res.end(data);
  });
}

const err = (code, message) => Object.assign(new Error(message), { code });

// ---------- Mijoz (Telegram initData) ----------
async function customer(req) {
  const tgUser = tgs.shop.verifyInitData(req.headers['x-init-data']);
  if (!tgUser) throw err(401, 'Ilovani bot orqali oching');
  const user = await db.one('users', `id=eq.${tgUser.id}`);
  if (!user) return { id: tgUser.id, unregistered: true, lang: (tgUser.language_code || '').startsWith('ru') ? 'ru' : 'uz' };
  if (user.blocked) throw err(403, 'Karta bloklangan');
  return user;
}

const publicUser = (u) => ({
  id: u.id, name: u.name || u.tg_name || '', phone: u.phone, card_no: u.card_no,
  balance: Number(u.balance || 0), total_purchases: Number(u.total_purchases || 0),
  lang: u.lang || 'uz', theme: u.theme || 'auto', registered_at: u.registered_at, created_at: u.created_at,
});
const publicTx = (x) => ({ id: x.id, kind: x.kind, amount: Number(x.amount), purchase: x.purchase == null ? null : Number(x.purchase), balance_after: Number(x.balance_after), note: x.note, created_at: x.created_at });

// ---------- Kassa sessiyasi ----------
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const sessionCache = new Map();
async function kassa(req) {
  const token = String(req.headers['x-kassa'] || '');
  if (!/^[a-f0-9]{64}$/.test(token)) throw err(401, 'Kassa paneliga kiring');
  const h = sha(token);
  const c = sessionCache.get(h);
  if (c && c.until > Date.now()) return c.s;
  const s = await db.one('kassa_sessions', `token=eq.${h}&approved_at=not.is.null&expires_at=gt.${new Date().toISOString()}`);
  if (!s || !cfg.isAdmin(s.admin_id)) throw err(401, 'Sessiya tugagan. Qaytadan kiring');
  sessionCache.set(h, { s, until: Date.now() + 60e3 });
  return s;
}

// Oddiy cheklov: bir IP'dan daqiqasiga N ta so'rov
const hits = new Map();
function limit(req, key, max) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const k = key + ':' + ip; const now = Date.now();
  const h = hits.get(k) || { n: 0, reset: now + 60e3 };
  if (now > h.reset) { h.n = 0; h.reset = now + 60e3; }
  h.n++; hits.set(k, h);
  if (h.n > max) throw err(429, 'Juda ko\'p urinish. Birozdan keyin qayta urinib ko\'ring');
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now > v.reset) hits.delete(k); }, 120e3).unref();

// ---------- Katalog (hamma uchun ochiq, 30 soniya keshlanadi) ----------
const P_FIELDS = 'id,category_id,name_uz,name_ru,desc_uz,desc_ru,image,unit,price,old_price,in_stock,popular,sort,barcode';
const P_FIELDS_K = P_FIELDS + ',stock,cost';
let catCache = { at: 0, data: null };
async function catalog(force) {
  if (!force && catCache.data && Date.now() - catCache.at < 30e3) return catCache.data;
  const [categories, products] = await Promise.all([
    db.select('categories', 'active=eq.true&select=id,name_uz,name_ru,grp,image,sort&order=sort.asc,id.asc'),
    db.select('products', `active=eq.true&select=${P_FIELDS}&order=sort.asc,id.asc`),
  ]);
  catCache = { at: Date.now(), data: { categories, products: products.map(({ barcode, ...x }) => x) } };
  return catCache.data;
}
const PRODUCT_KEYS = ['category_id', 'name_uz', 'name_ru', 'desc_uz', 'desc_ru', 'image', 'unit', 'price', 'old_price', 'in_stock', 'popular', 'sort', 'barcode', 'active', 'cost', 'stock', 'supplier'];
function productPatch(b) {
  const out = {};
  for (const k of PRODUCT_KEYS) if (b[k] !== undefined) out[k] = b[k];
  if (out.name_uz !== undefined) { out.name_uz = String(out.name_uz).trim().slice(0, 120); if (out.name_uz.length < 2) throw err(400, 'Mahsulot nomini yozing'); }
  if (out.name_ru !== undefined) out.name_ru = String(out.name_ru || '').trim().slice(0, 120) || null;
  if (out.price !== undefined) { out.price = Math.round(Number(out.price)); if (!(out.price >= 0 && out.price < 1e9)) throw err(400, 'Narx noto\'g\'ri'); }
  if (out.old_price !== undefined) out.old_price = out.old_price ? Math.round(Number(out.old_price)) || null : null;
  if (out.unit !== undefined) out.unit = out.unit === 'kg' ? 'kg' : 'dona';
  if (out.category_id !== undefined) out.category_id = Number(out.category_id) || null;
  if (out.barcode !== undefined) out.barcode = String(out.barcode || '').replace(/\D/g, '').slice(0, 20) || null;
  if (out.supplier !== undefined) out.supplier = String(out.supplier || '').replace(/\s+/g, ' ').trim().slice(0, 60) || null;
  if (out.cost !== undefined) { out.cost = Math.round(Number(out.cost) || 0); if (!(out.cost >= 0 && out.cost < 1e9)) throw err(400, 'Kelish narxi noto\'g\'ri'); }
  if (out.stock !== undefined) { out.stock = Math.round(Number(String(out.stock).replace(',', '.')) * 1000) / 1000; if (!Number.isFinite(out.stock)) throw err(400, 'Qoldiq noto\'g\'ri'); }
  for (const k of ['in_stock', 'popular', 'active']) if (out[k] !== undefined) out[k] = Boolean(out[k]);
  if (out.image !== undefined) out.image = out.image ? String(out.image).slice(0, 600) : null;
  return out;
}

const tzDayStart = (daysAgo = 0) => { const d = new Date(Date.now() + 5 * 3600e3); d.setUTCHours(0, 0, 0, 0); return new Date(d.getTime() - 5 * 3600e3 - daysAgo * 86400e3).toISOString(); };
const cleanCode = (s) => String(s || '').replace(/\D/g, '');
const kassaCustomer = (u) => ({ ...publicUser(u), username: u.username, blocked: Boolean(u.blocked) });

async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/version') return json(res, 200, { version: cfg.VERSION, app: cfg.APP_VERSION, build: cfg.BUILD, built_at: cfg.BUILT_AT });

  if (p === '/api/catalog' && m === 'GET') return json(res, 200, await catalog());

  // ===== Mijoz =====
  if (p === '/api/me' && m === 'GET') {
    const u = await customer(req);
    const s = await cards.settings();
    if (u.unregistered || !u.card_no) return json(res, 200, { registered: false, lang: u.lang, settings: s });
    return json(res, 200, { registered: true, user: publicUser(u), settings: { threshold: s.threshold, percent: s.percent, spendTtl: s.spendTtl } });
  }
  if (p === '/api/me' && m === 'PATCH') {
    const u = await customer(req);
    if (!u.card_no) throw err(403, 'Avval ro\'yxatdan o\'ting');
    const b = await readBody(req);
    const patch = {};
    if (b.name !== undefined) { const n = String(b.name).replace(/\s+/g, ' ').trim(); if (n.length < 3 || n.length > 60) throw err(400, 'Ism 3–60 belgi bo\'lsin'); patch.name = n; }
    if (b.lang !== undefined) patch.lang = b.lang === 'ru' ? 'ru' : 'uz';
    if (b.theme !== undefined) patch.theme = ['light', 'dark', 'auto'].includes(b.theme) ? b.theme : 'auto';
    const upd = Object.keys(patch).length ? await db.update('users', `id=eq.${u.id}`, patch) : u;
    return json(res, 200, { user: publicUser(upd) });
  }
  if (p === '/api/tx' && m === 'GET') {
    const u = await customer(req);
    if (!u.card_no) return json(res, 200, { items: [] });
    const before = Number(url.searchParams.get('before')) || 0;
    const rows = await db.select('cb_tx', `user_id=eq.${u.id}${before ? `&id=lt.${before}` : ''}&order=id.desc&limit=30`);
    return json(res, 200, { items: rows.map(publicTx) });
  }
  if (p === '/api/spend-token' && m === 'POST') {
    const u = await customer(req);
    if (!u.card_no) throw err(403, 'Avval ro\'yxatdan o\'ting');
    limit(req, 'spend', 20);
    return json(res, 200, await cards.newSpendToken(u));
  }
  const st = p.match(/^\/api\/spend-token\/(\d{18})$/);
  if (st && m === 'GET') {
    const u = await customer(req);
    const row = await db.one('spend_tokens', `token=eq.${st[1]}&user_id=eq.${u.id}`);
    if (!row) throw err(404, 'Topilmadi');
    let tx = null;
    if (row.tx_id) tx = publicTx(await db.one('cb_tx', `id=eq.${row.tx_id}`));
    return json(res, 200, { used: Boolean(row.used_at), expired: !row.used_at && new Date(row.expires_at) < new Date(), tx });
  }
  if (p === '/api/support' && m === 'POST') {
    const u = await customer(req);
    limit(req, 'support', 5);
    const b = await readBody(req);
    const text = String(b.text || '').trim();
    if (text.length < 2) throw err(400, 'Xabar juda qisqa');
    await bot.forwardSupport(u, text);
    return json(res, 200, { ok: true });
  }

  // ===== Kassa: kirish =====
  if (p === '/api/kassa/login' && m === 'POST') {
    limit(req, 'login', 10);
    const code = crypto.randomBytes(6).toString('hex');
    const token = crypto.randomBytes(32).toString('hex');
    await db.insert('kassa_sessions', { code, token: sha(token), expires_at: new Date(Date.now() + 5 * 60e3).toISOString() });
    const uname = await adminBot.botUsername().catch(() => null);
    // Token faqat shu brauzerga qaytariladi, bazada faqat uning xeshi saqlanadi
    return json(res, 200, { code, token, link: uname ? `https://t.me/${uname}?start=k_${code}` : null, ttl: 300 });
  }
  const lg = p.match(/^\/api\/kassa\/login\/([a-f0-9]{12})$/);
  if (lg && m === 'GET') {
    limit(req, 'poll', 120);
    const s = await db.one('kassa_sessions', `code=eq.${lg[1]}`);
    if (!s) throw err(404, 'Topilmadi');
    if (!s.approved_at) return json(res, 200, { approved: false, expired: new Date(s.expires_at) < new Date() });
    return json(res, 200, { approved: true });
  }

  if (!p.startsWith('/api/kassa/')) throw err(404, 'Topilmadi');
  const sess = await kassa(req);
  const cashier = sess.admin_id;
  // Xodimlar va POS (sotuv, ombor, qarz, hisobot)
  if (await pos.handle(req, res, url, sess, { json, readBody, limit }) !== false) return;
  const me = await pos.staffOf(req, sess);
  if (p !== '/api/kassa/me' && p !== '/api/kassa/logout') pos.need(me);

  if (p === '/api/kassa/me') return json(res, 200, { admin_id: cashier, settings: await cards.settings(), version: cfg.VERSION, staff: me ? { id: me.id, name: me.name, role: me.role } : null });
  if (p === '/api/kassa/logout' && m === 'POST') {
    await db.update('kassa_sessions', `code=eq.${sess.code}`, { expires_at: new Date().toISOString() });
    sessionCache.clear();
    return json(res, 200, { ok: true });
  }

  if (p === '/api/kassa/scan' && m === 'GET') {
    const code = cleanCode(url.searchParams.get('code'));
    if (cards.isSpendCode(code)) {
      const t = await db.one('spend_tokens', `token=eq.${code}`);
      if (!t) throw err(404, 'QR-kod topilmadi');
      if (t.used_at) throw err(410, 'Bu QR-kod allaqachon ishlatilgan');
      const left = Math.round((new Date(t.expires_at) - Date.now()) / 1000);
      if (left <= 0) throw err(410, 'QR-kod muddati tugagan. Mijoz ilovada yangisini ochsin');
      const u = await db.one('users', `id=eq.${t.user_id}`);
      return json(res, 200, { type: 'spend', token: code, expires_in: left, customer: kassaCustomer(u) });
    }
    if (cards.isCardCode(code)) {
      const u = await db.one('users', `card_no=eq.${code}`);
      if (!u) throw err(404, 'Karta topilmadi');
      if (u.blocked) throw err(403, 'Karta bloklangan');
      return json(res, 200, { type: 'card', customer: kassaCustomer(u) });
    }
    if (code.length >= 8 && code.length <= 14) {
      const prod = await db.one('products', `barcode=eq.${code}&select=${P_FIELDS},active`);
      if (prod) return json(res, 200, { type: 'product', product: prod });
    }
    throw err(400, 'Bu Green Market kartasi emas');
  }
  if (p === '/api/kassa/earn' && m === 'POST') {
    pos.need(me, 'cashback');
    const b = await readBody(req);
    const purchase = Math.round(Number(b.purchase) || 0);
    if (purchase < 1000 || purchase > 1e9) throw err(400, 'Xarid summasini to\'g\'ri kiriting');
    const u = await db.one('users', `id=eq.${Number(b.user_id) || 0}`);
    if (!u || !u.card_no) throw err(404, 'Karta topilmadi');
    try {
      const tx = await cards.earn(u, purchase, cashier, b.key ? String(b.key).slice(0, 64) : null);
      return json(res, 200, { tx: publicTx(tx), customer: kassaCustomer(await db.one('users', `id=eq.${u.id}`)) });
    } catch (e) { throw err(400, cards.dbError(e)); }
  }
  if (p === '/api/kassa/spend' && m === 'POST') {
    pos.need(me, 'cashback');
    const b = await readBody(req);
    const amount = Math.round(Number(b.amount) || 0);
    const token = cleanCode(b.token);
    if (!cards.isSpendCode(token)) throw err(400, 'QR-kod noto\'g\'ri');
    if (amount < 1) throw err(400, 'Summani kiriting');
    try {
      const tx = await cards.spend(token, amount, cashier);
      return json(res, 200, { tx: publicTx(tx), customer: kassaCustomer(await db.one('users', `id=eq.${tx.user_id}`)) });
    } catch (e) { throw err(400, cards.dbError(e)); }
  }
  if (p === '/api/kassa/adjust' && m === 'POST') {
    pos.need(me, 'cashback');
    const b = await readBody(req);
    const delta = Math.round(Number(b.delta) || 0);
    const note = String(b.note || '').trim().slice(0, 200);
    if (!delta) throw err(400, 'Summani kiriting');
    if (note.length < 3) throw err(400, 'Sababini yozing');
    try {
      const r = await db.rpc('cb_adjust', { p_user: Number(b.user_id), p_delta: delta, p_cashier: cashier, p_note: note });
      const tx = Array.isArray(r) ? r[0] : r;
      return json(res, 200, { tx: publicTx(tx), customer: kassaCustomer(await db.one('users', `id=eq.${tx.user_id}`)) });
    } catch (e) { throw err(400, cards.dbError(e)); }
  }
  if (p === '/api/kassa/customers' && m === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().replace(/[(),*%]/g, ' ').slice(0, 40);
    const sort = { balance: 'balance.desc', purchases: 'total_purchases.desc' }[url.searchParams.get('sort')] || 'registered_at.desc.nullslast';
    let filter = 'card_no=not.is.null';
    if (q) {
      const digits = q.replace(/\D/g, '');
      const ors = [`name.ilike.*${encodeURIComponent(q)}*`];
      if (digits.length >= 3) ors.push(`phone.ilike.*${digits}*`, `card_no.ilike.*${digits}*`);
      filter += `&or=(${ors.join(',')})`;
    }
    const rows = await db.select('users', `${filter}&order=${sort}&limit=200`);
    return json(res, 200, { items: rows.map(kassaCustomer) });
  }
  const cu = p.match(/^\/api\/kassa\/customer\/(\d+)$/);
  if (cu && m === 'GET') {
    const u = await db.one('users', `id=eq.${cu[1]}`);
    if (!u) throw err(404, 'Topilmadi');
    const tx = await db.select('cb_tx', `user_id=eq.${u.id}&order=id.desc&limit=100`);
    return json(res, 200, { customer: kassaCustomer(u), tx: tx.map(publicTx) });
  }
  if (p === '/api/kassa/tx' && m === 'GET') {
    const days = Math.min(365, Number(url.searchParams.get('days')) || 0);
    const kind = url.searchParams.get('kind');
    let q = 'order=id.desc&limit=500&select=*,users(name,phone,card_no)';
    if (days) q += `&created_at=gte.${tzDayStart(days - 1)}`;
    if (['earn', 'spend', 'adjust'].includes(kind)) q += `&kind=eq.${kind}`;
    const rows = await db.select('cb_tx', q);
    return json(res, 200, { items: rows.map((x) => ({ ...publicTx(x), user_id: x.user_id, customer: x.users })) });
  }
  if (p === '/api/kassa/stats' && m === 'GET') {
    const from = tzDayStart(0);
    const [tx, fresh, total] = await Promise.all([
      db.select('cb_tx', `created_at=gte.${from}&select=kind,amount,purchase`),
      db.select('users', `registered_at=gte.${from}&select=id`),
      db.select('users', 'card_no=not.is.null&select=balance'),
    ]);
    const earn = tx.filter((x) => x.kind === 'earn');
    return json(res, 200, {
      purchases: earn.length,
      revenue: earn.reduce((s, x) => s + Number(x.purchase || 0), 0),
      earned: earn.reduce((s, x) => s + Number(x.amount), 0),
      spent: -tx.filter((x) => x.kind === 'spend').reduce((s, x) => s + Number(x.amount), 0),
      new_cards: fresh.length,
      cards: total.length,
      liability: total.reduce((s, x) => s + Number(x.balance || 0), 0),
    });
  }
  if (p === '/api/kassa/products' && m === 'GET') {
    const [categories, products] = await Promise.all([
      db.select('categories', 'active=eq.true&select=id,name_uz,grp,image,sort&order=sort.asc,id.asc'),
      db.select('products', `select=${P_FIELDS_K},active&order=active.desc,sort.asc,id.asc&limit=5000`),
    ]);
    return json(res, 200, { categories, products: pos.can(me, 'see_cost') ? products : products.map(({ cost, ...x }) => x) });
  }
  if (p === '/api/kassa/products' && m === 'POST') {
    pos.need(me, 'products');
    const patch = productPatch(await readBody(req));
    if (!pos.can(me, 'see_cost')) delete patch.cost;
    if (!patch.name_uz) throw err(400, 'Mahsulot nomini yozing');
    if (patch.price === undefined) throw err(400, 'Narxni kiriting');
    let row;
    try { row = await db.insert('products', { unit: 'dona', in_stock: true, active: true, sort: 100, ...patch }); }
    catch (e) { if (/products_barcode_uq|23505/.test(e.message)) throw err(400, 'Bu shtrix-kod boshqa mahsulotda bor'); throw e; }
    if (row && Number(row.stock)) await db.insert('stock_log', { product_id: row.id, delta: row.stock, stock_after: row.stock, reason: 'edit', ref: 'Yangi mahsulot', staff_id: me.id }).catch(() => {});
    catCache.at = 0;
    return json(res, 200, { product: row });
  }
  const pr = p.match(/^\/api\/kassa\/products\/(\d+)$/);
  if (pr && m === 'PATCH') {
    pos.need(me, 'products');
    const patch = productPatch(await readBody(req));
    if (!pos.can(me, 'see_cost')) delete patch.cost;
    const before = patch.stock !== undefined ? await db.one('products', `id=eq.${pr[1]}&select=stock`) : null;
    let row;
    try { row = await db.update('products', `id=eq.${pr[1]}`, patch); }
    catch (e) { if (/products_barcode_uq|23505/.test(e.message)) throw err(400, 'Bu shtrix-kod boshqa mahsulotda bor'); throw e; }
    if (!row) throw err(404, 'Mahsulot topilmadi');
    if (before && Number(before.stock) !== Number(row.stock)) await db.insert('stock_log', { product_id: row.id, delta: Number(row.stock) - Number(before.stock), stock_after: row.stock, reason: 'edit', ref: 'Qo\'lda tahrir', staff_id: me.id }).catch(() => {});
    catCache.at = 0;
    return json(res, 200, { product: row });
  }
  if (p === '/api/kassa/upload' && m === 'POST') {
    pos.need(me, 'products');
    const b = await readBody(req, 6 * 1024 * 1024);
    const mm = String(b.data || '').match(/^data:(image\/(png|jpeg|webp));base64,(.+)$/);
    if (!mm) throw err(400, 'Rasm formati noto\'g\'ri (PNG, JPG, WEBP)');
    const buf = Buffer.from(mm[3], 'base64');
    if (buf.length > 4 * 1024 * 1024) throw err(413, 'Rasm 4 MB dan katta');
    const ext = mm[2] === 'jpeg' ? 'jpg' : mm[2];
    const url = await db.upload(`catalog/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`, buf, mm[1]);
    return json(res, 200, { url });
  }
  if (p === '/api/kassa/settings' && m === 'PATCH') {
    pos.need(me, 'settings');
    const b = await readBody(req);
    return json(res, 200, { settings: await cards.saveSettings(b) });
  }
  throw err(404, 'Topilmadi');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/health') return json(res, 200, { ok: true, version: cfg.VERSION });

    if (req.method === 'POST' && url.pathname === `/webhook/${cfg.WEBHOOK_SECRET}`) {
      if (req.headers['x-telegram-bot-api-secret-token'] !== cfg.WEBHOOK_SECRET) { res.writeHead(403); return res.end(); }
      const update = await readBody(req, 1024 * 1024);
      json(res, 200, { ok: true });
      return bot.handleUpdate(update);
    }
    if (req.method === 'POST' && url.pathname === `/webhook-admin/${cfg.ADMIN_WEBHOOK_SECRET}`) {
      if (req.headers['x-telegram-bot-api-secret-token'] !== cfg.ADMIN_WEBHOOK_SECRET) { res.writeHead(403); return res.end(); }
      const update = await readBody(req, 1024 * 1024);
      json(res, 200, { ok: true });
      return adminBot.handleUpdate(update);
    }

    if (url.pathname.startsWith('/api/')) {
      if (!db.enabled && url.pathname !== '/api/version') throw err(503, 'Baza ulanmagan');
      return await api(req, res, url);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    const code = Number.isInteger(e.code) && e.code >= 400 && e.code < 600 ? e.code : 500;
    if (code === 500) console.error(req.method, url.pathname, e);
    return json(res, code, { error: code === 500 ? 'Server xatosi. Qayta urinib ko\'ring' : e.message });
  }
});

server.listen(cfg.PORT, () => {
  console.log(`Green Market ${cfg.VERSION} — port ${cfg.PORT}`);
  if (!db.enabled) console.log('⚠️ SUPABASE_URL / SUPABASE_SERVICE_KEY yo\'q');
  else db.select('settings', 'limit=1').then(() => console.log('Baza: ulandi ✅')).catch((e) => console.error('Baza xatosi:', e.message));
  bot.setup().catch((e) => console.error('Bot setup:', e.message));
  adminBot.setup().catch((e) => console.error('Admin bot setup:', e.message));
});
