// Kassa (POS): xodimlar va PIN, sotuv, cheklar, qabul, inventarizatsiya, qarzlar, hisobot
const crypto = require('crypto');
const db = require('./db');
const cards = require('./cards');
const tgs = require('./tg');

const err = (code, message) => Object.assign(new Error(message), { code });
const KEY = crypto.createHash('sha256').update('gm-staff:' + (process.env.SUPABASE_SERVICE_KEY || 'dev')).digest();

// Ruxsatlar. Egasi (owner) — hammasi. Kassir — faqat yoqib qo'yilganlari.
const PERMS = {
  cancel: 'Chekni bekor qilish (qaytarish)',
  products: "Mahsulot qo'shish va tahrirlash",
  see_cost: "Kelish narxi va foydani ko'rish",
  receive: 'Tovar qabul qilish',
  inventory: 'Inventarizatsiya',
  debts: "Qarzlar: to'lov yozish",
  reports: 'Hisobot',
  cashback: 'Keshbek berish va yechish',
  settings: 'Sozlamalar',
  staff: 'Xodimlarni boshqarish',
};
const DEFAULT_CASHIER = { cashback: true, debts: true };
const can = (st, perm) => Boolean(st && (st.role === 'owner' || (st.perms && st.perms[perm])));
function need(st, perm) {
  if (!st) throw err(428, 'PIN bilan kiring');
  if (perm && !can(st, perm)) throw err(403, `Ruxsat yo'q: ${PERMS[perm] || perm}`);
}

// ---------- PIN ----------
const hashPin = (pin) => { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(String(pin), salt, 32).toString('hex'); };
const checkPin = (pin, stored) => {
  const [salt, h] = String(stored || '').split(':'); if (!salt || !h) return false;
  const a = crypto.scryptSync(String(pin), salt, 32), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const validPin = (pin) => /^\d{4,6}$/.test(String(pin || ''));

// Xodim tokeni: shu qurilma sessiyasiga bog'langan, 14 soat amal qiladi
const b64 = (s) => Buffer.from(s).toString('base64url');
function signStaff(staffId, sessCode) {
  const body = b64(JSON.stringify({ s: staffId, c: sessCode, e: Date.now() + 14 * 3600e3 }));
  return body + '.' + crypto.createHmac('sha256', KEY).update(body).digest('base64url');
}
const staffCache = new Map();
async function staffOf(req, sess) {
  const tok = String(req.headers['x-staff'] || '');
  const [body, sig] = tok.split('.');
  if (!body || !sig) return null;
  const good = crypto.createHmac('sha256', KEY).update(body).digest('base64url');
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  let d; try { d = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
  if (!d || d.c !== sess.code || d.e < Date.now()) return null;
  const c = staffCache.get(d.s);
  if (c && c.until > Date.now()) return c.st;
  const st = await db.one('staff', `id=eq.${Number(d.s)}&active=eq.true&select=id,name,role,perms,active`);
  if (st) staffCache.set(d.s, { st, until: Date.now() + 30e3 });
  return st;
}
const publicStaff = (s) => ({ id: s.id, name: s.name, role: s.role, perms: s.role === 'owner' ? Object.fromEntries(Object.keys(PERMS).map((k) => [k, true])) : (s.perms || {}), active: s.active });

const pinFails = new Map();

// ---------- Yordamchi ----------
const tzDayStart = (daysAgo = 0) => { const d = new Date(Date.now() + 5 * 3600e3); d.setUTCHours(0, 0, 0, 0); return new Date(d.getTime() - 5 * 3600e3 - daysAgo * 86400e3).toISOString(); };
const P_FIELDS = 'id,category_id,name_uz,name_ru,image,unit,price,old_price,in_stock,popular,sort,barcode,active,stock,cost';
const clean = (p, st) => (can(st, 'see_cost') ? p : { ...p, cost: undefined });
const money = (v) => { const n = Math.round(Number(v)); if (!(n >= 0 && n < 1e10)) throw err(400, "Summa noto'g'ri"); return n; };
const qtyOf = (v) => { const n = Math.round(Number(String(v).replace(',', '.')) * 1000) / 1000; if (!(n > 0 && n < 1e6)) throw err(400, "Miqdor noto'g'ri"); return n; };
const rpcOne = async (fn, args) => { try { const r = await db.rpc(fn, args); return Array.isArray(r) ? r[0] : r; } catch (e) { throw err(400, cards.dbError(e)); } };

/**
 * /api/kassa/staff* va /api/kassa/pos/* so'rovlari.
 * true qaytarsa — javob berildi.
 */
async function handle(req, res, url, sess, h) {
  const p = url.pathname, m = req.method;
  const { json, readBody, limit } = h;

  // ===== Xodimlar =====
  if (p === '/api/kassa/staff' && m === 'GET') {
    const rows = await db.select('staff', 'active=eq.true&select=id,name,role&order=role.desc,name.asc');
    return json(res, 200, { items: rows, perms: PERMS });
  }
  if (p === '/api/kassa/staff/login' && m === 'POST') {
    limit(req, 'pin', 30);
    const b = await readBody(req);
    const id = Number(b.staff_id) || 0;
    const f = pinFails.get(id) || { n: 0, until: 0 };
    if (f.until > Date.now()) throw err(429, `Ko'p noto'g'ri urinish. ${Math.ceil((f.until - Date.now()) / 60000)} daqiqadan keyin`);
    const st = await db.one('staff', `id=eq.${id}&active=eq.true`);
    if (!st || !checkPin(b.pin, st.pin_hash)) {
      f.n++; if (f.n >= 5) { f.until = Date.now() + 5 * 60e3; f.n = 0; } pinFails.set(id, f);
      throw err(401, "PIN noto'g'ri");
    }
    pinFails.delete(id);
    return json(res, 200, { token: signStaff(st.id, sess.code), staff: publicStaff(st) });
  }
  const st = await staffOf(req, sess);
  if (p === '/api/kassa/staff' && m === 'POST') {
    const b = await readBody(req);
    const any = await db.select('staff', 'select=id&limit=1');
    if (any.length) need(st, 'staff');
    const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (name.length < 2) throw err(400, 'Ismni yozing');
    if (!validPin(b.pin)) throw err(400, "PIN 4–6 ta raqam bo'lsin");
    const role = !any.length ? 'owner' : b.role === 'owner' ? 'owner' : 'cashier';
    const perms = role === 'owner' ? {} : { ...DEFAULT_CASHIER, ...pickPerms(b.perms) };
    const row = await db.insert('staff', { name, pin_hash: hashPin(b.pin), role, perms });
    const out = { staff: publicStaff(row) };
    if (!any.length) out.token = signStaff(row.id, sess.code);   // birinchi xodim — egasi, darhol kiradi
    return json(res, 200, out);
  }
  if (p === '/api/kassa/staff/all' && m === 'GET') {
    need(st, 'staff');
    const rows = await db.select('staff', 'select=id,name,role,perms,active,created_at&order=active.desc,role.desc,name.asc');
    return json(res, 200, { items: rows.map((s) => ({ ...publicStaff(s), created_at: s.created_at })), perms: PERMS });
  }
  const sm = p.match(/^\/api\/kassa\/staff\/(\d+)$/);
  if (sm && m === 'PATCH') {
    need(st, 'staff');
    const b = await readBody(req);
    const target = await db.one('staff', `id=eq.${sm[1]}`);
    if (!target) throw err(404, 'Xodim topilmadi');
    const patch = {};
    if (b.name !== undefined) { const n = String(b.name).replace(/\s+/g, ' ').trim().slice(0, 40); if (n.length < 2) throw err(400, 'Ismni yozing'); patch.name = n; }
    if (b.pin) { if (!validPin(b.pin)) throw err(400, "PIN 4–6 ta raqam bo'lsin"); patch.pin_hash = hashPin(b.pin); }
    if (b.perms !== undefined) patch.perms = pickPerms(b.perms);
    if (b.active !== undefined || b.role !== undefined) {
      const owners = await db.select('staff', 'role=eq.owner&active=eq.true&select=id');
      const losesOwner = target.role === 'owner' && (b.active === false || b.role === 'cashier');
      if (losesOwner && owners.length <= 1) throw err(400, "Kamida bitta faol egasi qolishi kerak");
      if (b.active !== undefined) patch.active = Boolean(b.active);
      if (b.role !== undefined) patch.role = b.role === 'owner' ? 'owner' : 'cashier';
    }
    const row = await db.update('staff', `id=eq.${target.id}`, patch);
    staffCache.delete(target.id);
    return json(res, 200, { staff: publicStaff(row) });
  }
  if (p === '/api/kassa/staff/me') { need(st); return json(res, 200, { staff: publicStaff(st) }); }

  if (!p.startsWith('/api/kassa/pos/')) return false;
  need(st);
  const cashier = sess.admin_id;

  // ===== Mahsulotlar (ombor bilan) =====
  if (p === '/api/kassa/pos/products' && m === 'GET') {
    const rows = await db.select('products', `select=${P_FIELDS}&order=name_uz.asc&limit=5000`);
    return json(res, 200, { items: rows.map((x) => clean(x, st)), at: Date.now() });
  }
  if (p === '/api/kassa/pos/top' && m === 'GET') {
    const rows = await db.select('sale_items', `select=product_id,sales!inner(sold_at,status)&sales.sold_at=gte.${tzDayStart(29)}&sales.status=eq.done&limit=20000`);
    const cnt = new Map(); rows.forEach((r) => r.product_id && cnt.set(r.product_id, (cnt.get(r.product_id) || 0) + 1));
    return json(res, 200, { items: [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([id, n]) => ({ id, n })) });
  }

  // ===== Sotuv =====
  if (p === '/api/kassa/pos/sale' && m === 'POST') {
    const b = await readBody(req, 256 * 1024);
    const client_id = String(b.client_id || '').slice(0, 64);
    if (!/^[\w-]{8,64}$/.test(client_id)) throw err(400, "Chek identifikatori noto'g'ri");
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 300).map((x) => ({ product_id: Number(x.product_id) || 0, qty: qtyOf(x.qty), price: money(x.price), name: String(x.name || '').slice(0, 120) }));
    if (!items.length) throw err(400, "Chek bo'sh");
    const payment = ['cash', 'card', 'qr', 'debt', 'mixed'].includes(b.payment) ? b.payment : 'cash';
    const pays = payment === 'mixed' && b.pays ? { card: money(b.pays.card || 0), qr: money(b.pays.qr || 0), debt: money(b.pays.debt || 0) } : undefined;
    const hasDebt = payment === 'debt' || (pays && pays.debt > 0);
    const debtor = hasDebt ? String(b.debtor || '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    if (hasDebt && !debtor) throw err(400, 'Nasiya uchun mijoz ismini yozing');
    const customer_id = Number(b.customer_id) || null;
    const sold_at = b.sold_at && !Number.isNaN(Date.parse(b.sold_at)) ? new Date(Math.min(Date.parse(b.sold_at), Date.now())).toISOString() : new Date().toISOString();
    const sale = await rpcOne('pos_sale', { p: { client_id, sold_at, staff_id: st.id, cashier_tg: cashier, payment, pays, receipt: Boolean(b.receipt), customer_id, debtor, phone: String(b.phone || '').slice(0, 20), items } });
    // Keshbek kartasi bilan sotuv: keshbek avtomatik (qarzga sotuvda — yo'q)
    let cashback = null;
    if (customer_id && payment !== 'debt' && sale.status === 'done') {
      try {
        const u = await db.one('users', `id=eq.${customer_id}`);
        if (u && u.card_no && !u.blocked) cashback = await cards.earn(u, Number(sale.total), cashier, 'sale-' + client_id);
      } catch (e) { cashback = { error: cards.dbError(e) }; }
    }
    return json(res, 200, { sale, cashback });
  }
  if (p === '/api/kassa/pos/sales' && m === 'GET') {
    const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 1));
    const only = url.searchParams.get('day') === 'yest';
    let q = `select=id,client_id,sold_at,total,cost_total,payment,pay_cash,pay_card,pay_qr,pay_debt,receipt,status,debtor,staff_id,customer_id,staff:staff_id(name),users:customer_id(name)&order=sold_at.desc&limit=1000&sold_at=gte.${tzDayStart(only ? 1 : days - 1)}`;
    if (only) q += `&sold_at=lt.${tzDayStart(0)}`;
    const rows = await db.select('sales', q);
    return json(res, 200, { items: rows.map((r) => (can(st, 'see_cost') ? r : { ...r, cost_total: undefined })) });
  }
  const sd = p.match(/^\/api\/kassa\/pos\/sales\/(\d+)$/);
  if (sd && m === 'GET') {
    const [sale, items] = await Promise.all([
      db.one('sales', `id=eq.${sd[1]}&select=*,staff:staff_id(name),users:customer_id(name,card_no)`),
      db.select('sale_items', `sale_id=eq.${sd[1]}&order=id.asc`),
    ]);
    if (!sale) throw err(404, 'Chek topilmadi');
    return json(res, 200, { sale, items: items.map((x) => (can(st, 'see_cost') ? x : { ...x, cost: undefined })) });
  }
  const sc = p.match(/^\/api\/kassa\/pos\/sales\/(\d+)\/cancel$/);
  if (sc && m === 'POST') {
    need(st, 'cancel');
    const sale = await rpcOne('pos_cancel', { p_id: Number(sc[1]), p_staff: st.id });
    // Shu chek uchun berilgan keshbekni qaytarib olamiz (balans yetsa)
    let note = '';
    try {
      const tx = await db.one('cb_tx', `idem_key=eq.sale-${encodeURIComponent(sale.client_id)}&kind=eq.earn`);
      if (tx && Number(tx.amount) > 0) await db.rpc('cb_adjust', { p_user: tx.user_id, p_delta: -Number(tx.amount), p_cashier: cashier, p_note: `Chek #${sale.id} bekor qilindi` });
    } catch (e) { note = 'Keshbekni avtomatik qaytarib bo\'lmadi: ' + cards.dbError(e); }
    return json(res, 200, { sale, note });
  }

  // ===== Qabul =====
  if (p === '/api/kassa/pos/receive' && m === 'POST') {
    need(st, 'receive');
    const b = await readBody(req, 256 * 1024);
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 500).map((x) => ({ product_id: Number(x.product_id) || 0, qty: qtyOf(x.qty), cost: x.cost ? money(x.cost) : null, price: x.price ? money(x.price) : null }));
    if (!items.length) throw err(400, "Ro'yxat bo'sh");
    const firm = String(b.firm || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const n = await rpcOne('pos_receive', { p_items: items, p_staff: st.id, p_ref: firm ? 'Qabul: ' + firm : 'Qabul' });
    const total = items.reduce((s, x) => s + Math.round(x.qty * (x.cost || 0)), 0);
    if (b.debt && total > 0) await db.insert('debts', { person: firm || 'Optomchi', dir: 'out', kind: 'debt', amount: total, note: `Qabul: ${items.length} xil tovar`, staff_id: st.id });
    return json(res, 200, { updated: Number(n) || 0, total });
  }

  // ===== Inventarizatsiya =====
  if (p === '/api/kassa/pos/count' && m === 'POST') {
    need(st, 'inventory');
    const b = await readBody(req, 512 * 1024);
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 5000).map((x) => ({ product_id: Number(x.product_id) || 0, counted: Math.max(0, Math.round(Number(x.counted) * 1000) / 1000) }));
    if (!items.length) throw err(400, "Hech narsa sanalmagan");
    const r = await db.rpc('pos_count', { p_items: items, p_staff: st.id }).catch((e) => { throw err(400, cards.dbError(e)); });
    return json(res, 200, { items: r });
  }
  if (p === '/api/kassa/pos/stocklog' && m === 'GET') {
    need(st, 'inventory');
    const pid = Number(url.searchParams.get('product')) || 0;
    const rows = await db.select('stock_log', `${pid ? `product_id=eq.${pid}&` : ''}select=*,products(name_uz),staff:staff_id(name)&order=id.desc&limit=300`);
    return json(res, 200, { items: rows });
  }

  // ===== Qarzlar =====
  if (p === '/api/kassa/pos/debts' && m === 'GET') {
    const rows = await db.select('debts', 'select=id,person,phone,dir,kind,amount,note,sale_id,created_at&order=id.desc&limit=10000');
    return json(res, 200, { items: rows });
  }
  if (p === '/api/kassa/pos/debts' && m === 'POST') {
    const b = await readBody(req);
    if (b.kind === 'pay' || b.dir === 'out') need(st, 'debts');
    const person = String(b.person || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!person) throw err(400, 'Ismni yozing');
    const row = await db.insert('debts', {
      person, phone: String(b.phone || '').trim().slice(0, 20) || null, dir: b.dir === 'out' ? 'out' : 'in', kind: b.kind === 'pay' ? 'pay' : 'debt',
      amount: money(b.amount) || (() => { throw err(400, 'Summani yozing'); })(), note: String(b.note || '').trim().slice(0, 200) || null, staff_id: st.id,
    });
    return json(res, 200, { item: row });
  }

  // ===== Hisobot =====
  if (p === '/api/kassa/pos/report' && m === 'GET') {
    need(st, 'reports');
    const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 1));
    const from = tzDayStart(days - 1);
    const [sales, items, stock] = await Promise.all([
      db.select('sales', `sold_at=gte.${from}&status=eq.done&select=id,sold_at,total,cost_total,payment,pay_cash,pay_card,pay_qr,pay_debt,staff:staff_id(name)&limit=20000`),
      db.select('sale_items', `select=product_id,name,qty,price,cost,sales!inner(sold_at,status)&sales.sold_at=gte.${from}&sales.status=eq.done&limit=50000`),
      db.select('products', 'active=eq.true&select=id,name_uz,stock,cost,price,unit&limit=5000'),
    ]);
    const sum = (a, f) => a.reduce((s, x) => s + Number(f(x) || 0), 0);
    const byProd = new Map();
    items.forEach((i) => { const k = i.product_id || i.name; const x = byProd.get(k) || { name: i.name, qty: 0, sum: 0, profit: 0 }; x.qty += Number(i.qty); x.sum += Math.round(i.qty * i.price); x.profit += Math.round(i.qty * (i.price - i.cost)); byProd.set(k, x); });
    const byDay = new Map();
    sales.forEach((s) => { const d = new Date(new Date(s.sold_at).getTime() + 5 * 3600e3).toISOString().slice(0, 10); const x = byDay.get(d) || { day: d, sum: 0, n: 0, cash: 0, card: 0, qr: 0, debt: 0 }; x.sum += Number(s.total); x.n++; x.cash += Number(s.pay_cash); x.card += Number(s.pay_card); x.qr += Number(s.pay_qr); x.debt += Number(s.pay_debt); byDay.set(d, x); });
    const byStaff = new Map();
    sales.forEach((s) => { const k = s.staff?.name || '—'; const x = byStaff.get(k) || { name: k, sum: 0, n: 0, cash: 0 }; x.sum += Number(s.total); x.cash += Number(s.pay_cash); x.n++; byStaff.set(k, x); });
    const seeCost = can(st, 'see_cost');
    return json(res, 200, {
      total: sum(sales, (s) => s.total), count: sales.length,
      profit: seeCost ? sum(sales, (s) => s.total - s.cost_total) : null,
      pay: { cash: sum(sales, (s) => s.pay_cash), card: sum(sales, (s) => s.pay_card), qr: sum(sales, (s) => s.pay_qr), debt: sum(sales, (s) => s.pay_debt) },
      top: [...byProd.values()].sort((a, b) => b.sum - a.sum).slice(0, 20).map((x) => (seeCost ? x : { ...x, profit: undefined })),
      days: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
      staff: [...byStaff.values()],
      stock_value: seeCost ? sum(stock, (x) => Math.max(0, x.stock) * x.cost) : null,
      low: stock.filter((x) => Number(x.stock) <= 3).sort((a, b) => a.stock - b.stock).slice(0, 40).map((x) => ({ id: x.id, name: x.name_uz, stock: Number(x.stock), unit: x.unit })),
      no_cost: seeCost ? stock.filter((x) => !x.cost).length : null,
    });
  }
  // Hisobot PDF'ini kassani tasdiqlagan adminga Telegram orqali yuborish
  if (p === '/api/kassa/pos/report-pdf' && m === 'POST') {
    need(st, 'reports');
    limit(req, 'pdf', 10);
    const b = await readBody(req, 4 * 1024 * 1024);
    const buf = Buffer.from(String(b.data || ''), 'base64');
    if (buf.length < 100 || buf.subarray(0, 4).toString() !== '%PDF') throw err(400, "PDF noto'g'ri");
    const name = String(b.name || 'hisobot.pdf').replace(/[^\w.-]/g, '_').slice(0, 80);
    if (!sess.admin_id) throw err(400, 'Admin topilmadi');
    try { await tgs.admin.sendDocument(sess.admin_id, buf, name, `📊 Hisobot · ${st.name}`); }
    catch (e) { throw err(502, 'Telegramga yuborilmadi: ' + e.message); }
    return json(res, 200, { ok: true });
  }
  throw err(404, 'Topilmadi');
}
function pickPerms(o) {
  const out = {}; if (!o || typeof o !== 'object') return out;
  for (const k of Object.keys(PERMS)) if (o[k]) out[k] = true;
  return out;
}

module.exports = { handle, staffOf, can, need, PERMS };
