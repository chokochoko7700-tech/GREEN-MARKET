/* Green Market — kassa paneli (noutbuk / monitor, USB skaner) */
(() => {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/[ ,]/g, ' ');
const num = (s) => Number(String(s || '').replace(/\D/g, '')) || 0;
const groupCard = (no) => String(no || '').replace(/(\d{4})(?=\d)/g, '$1 ');
const initials = (n) => String(n || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const dt = (d) => new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const tm = (d) => new Date(d).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const TOKEN_KEY = 'gm_kassa_token';
const S = { token: localStorage.getItem(TOKEN_KEY) || '', settings: { threshold: 100000, percent: 1, spendTtl: 120 }, page: 'kassa', current: null, busy: false };

const I = {
  scan: '<svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/></svg>',
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  out: '<svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  wallet: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M16 13.5h2"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 4v12M6 11l6 6 6-6M4 20h16"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  tool: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  card: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>',
  tg: '<svg viewBox="0 0 24 24"><path d="M21 4L3 11l6 2 2 6 3-4 5 4 2-15z"/><path d="M9 13l9-7"/></svg>',
};
const LOGO = '<svg viewBox="0 0 48 48" class="logo-svg"><rect width="48" height="48" rx="14" fill="#0E9F6E"/><path d="M15 25.5c0-6 4.6-10.5 10.4-10.5 3 0 5.4 1 7.1 2.8l-2.6 2.6c-1.2-1.2-2.7-1.8-4.5-1.8-3.6 0-6.4 2.9-6.4 6.9s2.8 6.9 6.5 6.9c2.9 0 4.8-1.5 5.3-3.9h-5.3v-3.5h9.2c.1.6.2 1.2.2 2 0 5.6-3.8 9-9.4 9C19.6 36 15 31.5 15 25.5z" fill="#fff"/></svg>';

/* ---------- Yordamchilar ---------- */
async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Kassa': S.token, 'X-Staff': S.staffTok || '' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/api/kassa/login')) { logout(true); throw new Error(data.error || 'Qaytadan kiring'); }
  if (res.status === 428 && S.staff) { lockStaff(); throw new Error(data.error || 'PIN bilan kiring'); }
  if (!res.ok) throw new Error(data.error || 'Xatolik');
  return data;
}
let toastT;
function toast(msg, kind = '') {
  const el = $('#toast'); el.innerHTML = msg; el.className = 'toast show ' + kind;
  clearTimeout(toastT); toastT = setTimeout(() => { el.className = 'toast'; }, 3200);
}
// Kassir uchun ovozli signal
let actx;
function beep(ok = true) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.connect(g); g.connect(actx.destination);
    o.frequency.value = ok ? 1320 : 260; o.type = ok ? 'sine' : 'square';
    g.gain.setValueAtTime(.18, actx.currentTime); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + (ok ? .14 : .35));
    o.start(); o.stop(actx.currentTime + (ok ? .15 : .36));
  } catch {}
}
function qrSvg(text) {
  const q = window.GMQR(text);
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#0b0f0d"/></svg>`;
}
// Summa maydoni: yozganda 1 250 000 ko'rinishida formatlanadi
function moneyInput(inp, onChange) {
  inp.addEventListener('input', () => {
    const pos = inp.value.length - inp.selectionStart;
    const v = num(inp.value);
    inp.value = v ? fmt(v) : '';
    const p = Math.max(0, inp.value.length - pos); inp.setSelectionRange(p, p);
    onChange && onChange(v);
  });
}
const calc = (p) => (p >= S.settings.threshold && p > 0 ? Math.floor((p * S.settings.percent) / 100) : 0);

/* ---------- USB skaner: tez kiritilgan raqamlar + Enter ---------- */
// Skaner klaviaturadek ishlaydi. Belgilar orasidagi vaqt < 40ms bo'lsa — bu skaner, odam emas.
const scanBuf = { s: '', t: 0, startVal: null, el: null };
document.addEventListener('keydown', (e) => {
  if (!S.token || e.ctrlKey || e.metaKey || e.altKey) return;
  const now = performance.now();
  if (e.key === 'Enter') {
    const code = scanBuf.s;
    const fast = code.length >= 6 && now - scanBuf.t < 120;
    if (fast && scanBuf.el && scanBuf.el.id === 'pbc') { e.preventDefault(); scanBuf.s = ''; beep(true); return; } // shtrix-kod maydoniga yozilsin
    if (fast) {
      e.preventDefault(); e.stopPropagation();
      if (scanBuf.el && scanBuf.startVal !== null) { scanBuf.el.value = scanBuf.startVal; scanBuf.el.dispatchEvent(new Event('input')); }
      scanBuf.s = ''; scanBuf.startVal = null; scanBuf.el = null;
      onScan(code);
      return;
    }
    scanBuf.s = '';
    return;
  }
  if (e.key === 'Escape') { const d = $('#drawer'); if (d && !d.hidden) closeDrawer(); else if (S.page === 'kassa' && S.current) { e.preventDefault(); resetScan(); } return; }
  if (/^\d$/.test(e.key)) {
    if (now - scanBuf.t > 60) { scanBuf.s = ''; const el = document.activeElement; scanBuf.el = el && /INPUT|TEXTAREA/.test(el.tagName) ? el : null; scanBuf.startVal = scanBuf.el ? scanBuf.el.value : null; }
    scanBuf.s += e.key; scanBuf.t = now;
  } else if (e.key.length === 1) { scanBuf.s = ''; }
}, true);

/* ---------- Kirish ---------- */
let loginT = null;
async function loginScreen() {
  clearInterval(loginT);
  $('#app').innerHTML = `<div class="login"><div class="login-card">
    <div class="brand big">${LOGO}<div><b>Green Market</b><small>Kassa paneli</small></div></div>
    <h1>Kassaga kirish</h1>
    <p>Telefoningiz kamerasi bilan QR-kodni skanerlang va admin botda kirishni tasdiqlang.</p>
    <div class="login-qr" id="lq"><div class="spin"></div></div>
    <a class="btn ghost" id="ll" target="_blank" rel="noopener" hidden>${I.tg} Admin botda ochish</a>
    <div class="login-st" id="ls"><span class="dot"></span>Tasdiqlash kutilmoqda…</div>
  </div><p class="foot">v${esc(window.APP_VERSION)}</p></div>`;
  let r;
  try { r = await fetch('/api/kassa/login', { method: 'POST' }).then(async (x) => { const d = await x.json(); if (!x.ok) throw new Error(d.error); return d; }); }
  catch (e) { $('#lq').innerHTML = `<div class="err">${esc(e.message)}</div>`; setTimeout(loginScreen, 8000); return; }
  if (!r.link) { $('#lq').innerHTML = '<div class="err">Admin bot sozlanmagan (ADMIN_BOT_TOKEN)</div>'; return; }
  $('#lq').innerHTML = qrSvg(r.link);
  const a = $('#ll'); a.href = r.link; a.hidden = false;
  const until = Date.now() + r.ttl * 1000;
  loginT = setInterval(async () => {
    if (Date.now() > until) return loginScreen();
    try {
      const st = await fetch('/api/kassa/login/' + r.code).then((x) => x.json());
      if (st.approved) {
        clearInterval(loginT);
        S.token = r.token; localStorage.setItem(TOKEN_KEY, r.token);
        $('#ls').innerHTML = `<span class="dot ok"></span>Tasdiqlandi`; beep(true);
        setTimeout(start, 400);
      }
    } catch {}
  }, 1500);
}
async function logout(silent) {
  if (!silent) { try { await api('/api/kassa/logout', { method: 'POST' }); } catch {} }
  S.token = ''; localStorage.removeItem(TOKEN_KEY);
  S.staffTok = ''; S.staff = null; localStorage.removeItem('gm_staff_tok');
  loginScreen();
}

/* ---------- Asosiy ko'rinish ---------- */
const NAV_ALL = [['pos', 'Sotuv', I.bag], ['receipts', 'Cheklar', I.list], ['products', 'Mahsulotlar', I.box],
  ['labels', 'Yorliqlar', I.tool, 'products'], ['receive', 'Qabul', I.down, 'receive'], ['inventory', 'Inventarizatsiya', I.check, 'inventory'], ['debts', 'Qarzlar', I.wallet], ['report', 'Hisobot', I.scan, 'reports'],
  ['staff', 'Xodimlar', I.users, 'staff'], ['settings', 'Sozlamalar', I.gear]];
const navList = () => NAV_ALL.filter((x) => !x[3] || can(x[3]));
function shell() {
  $('#app').innerHTML = `<div class="shell">
    <aside class="side">
      <div class="brand">${LOGO}<div><b>Green Market</b><small>Kassa</small></div></div>
      <nav>${navList().map(([k, l, ic]) => `<button data-page="${k}">${ic}<span>${l}</span></button>`).join('')}</nav>
      <div class="side-foot"><div class="ps-me"><i class="ava sm">${esc(initials(S.staff?.name))}</i><span><b>${esc(S.staff?.name || '')}</b><small>${S.staff?.role === 'owner' ? 'Egasi' : 'Kassir'}</small></span></div><button id="sw">${I.users}<span>Kassirni almashtirish</span></button><button id="lo">${I.out}<span>Qurilmadan chiqish</span></button><small>v${esc(window.APP_VERSION)}</small></div>
    </aside>
    <main class="main" id="main"></main>
    <div class="drawer" id="drawer" hidden><div class="drawer-bg" data-dclose></div><div class="drawer-card" id="drawerCard"></div></div>
  </div>`;
  $$('.side nav button').forEach((b) => b.onclick = () => show(b.dataset.page));
  $('#lo').onclick = () => { if (confirm('Bu kompyuterni kassadan chiqarasizmi? Qayta kirish uchun admin botda tasdiqlash kerak bo\'ladi.')) logout(); };
  $('#sw').onclick = () => { if (!PS.cart.length || confirm('Savatda tovar bor. Baribir almashtirasizmi?')) lockStaff(); };
  $('#drawer').addEventListener('click', (e) => { if (e.target.closest('[data-dclose]')) closeDrawer(); });
}
function show(page) {
  S.page = page; S.current = null;
  $$('.side nav button').forEach((b) => b.classList.toggle('on', b.dataset.page === page));
  $('.side nav button.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  const m = $('#main'); m.classList.remove('enter', 'ps-full'); m.onclick = null; void m.offsetWidth; m.classList.add('enter');
  ({ pos: posPage, receipts: receiptsPage, kassa, customers, products, labels: labelsPage, receive: receivePage, inventory: inventoryPage, debts: debtsPage, report: reportPage, tx: txPage, staff: staffPage, settings }[page])(m);
}

/* ---------- KASSA ---------- */
let statsT = null;
function kassa(m) {
  m.innerHTML = `
    <header class="top"><div><h1>Kassa</h1><p>Mijoz kartasini yoki bir martalik QR-kodni skanerlang</p></div><div class="clock" id="clock"></div></header>
    <div class="kpis" id="kpis">${'<div class="kpi sk"></div>'.repeat(5)}</div>
    <div class="kgrid">
      <section class="panel scan-panel" id="scanPanel"></section>
      <section class="panel feed"><div class="panel-h"><h2>Bugungi amallar</h2></div><div id="feed" class="feed-list"><div class="sk-row"></div><div class="sk-row"></div><div class="sk-row"></div></div></section>
    </div>`;
  resetScan();
  loadStats(); clearInterval(statsT); statsT = setInterval(() => { if (S.page === 'kassa') loadStats(); }, 15000);
  tickClock();
}
function tickClock() { const el = $('#clock'); if (!el) return; el.textContent = new Date().toLocaleString('uz-UZ', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); setTimeout(tickClock, 15000); }
async function loadStats() {
  try {
    const [s, t] = await Promise.all([api('/api/kassa/stats'), api('/api/kassa/tx?days=1')]);
    const k = $('#kpis'); if (!k) return;
    k.innerHTML = [
      ['Xaridlar', s.purchases, 'ta'], ['Savdo', fmt(s.revenue), "so'm"], ['Berilgan keshbek', fmt(s.earned), "so'm", 'pos'],
      ['Ishlatilgan keshbek', fmt(s.spent), "so'm", 'neg'], ['Yangi kartalar', s.new_cards, `/ ${s.cards}`],
    ].map(([l, v, u, c]) => `<div class="kpi ${c || ''}"><small>${l}</small><b>${v}<em> ${u}</em></b></div>`).join('');
    const f = $('#feed'); if (!f) return;
    f.innerHTML = t.items.length ? t.items.slice(0, 40).map(feedRow).join('') : '<div class="empty-s">Bugun hali amal yo\'q</div>';
  } catch (e) { /* jim */ }
}
function feedRow(x) {
  const ic = x.kind === 'earn' ? (x.amount > 0 ? I.plus : I.bag) : x.kind === 'spend' ? I.minus : I.tool;
  const label = x.kind === 'earn' ? `Xarid ${fmt(x.purchase)}` : x.kind === 'spend' ? 'Keshbekdan to\'lov' : (x.note || 'Tuzatish');
  return `<button class="frow" data-cust="${x.user_id}"><span class="ic ${x.amount > 0 ? 'pos' : x.amount < 0 ? 'neg' : ''}">${ic}</span>
    <span class="t"><b>${esc(x.customer?.name || '—')}</b><small>${esc(label)}</small></span>
    <span class="a ${x.amount > 0 ? 'pos' : ''}">${x.amount === 0 ? '0' : (x.amount > 0 ? '+' : '−') + fmt(Math.abs(x.amount))}<small>${tm(x.created_at)}</small></span></button>`;
}
document.addEventListener('click', (e) => { const r = e.target.closest('[data-cust]'); if (r) openCustomer(Number(r.dataset.cust)); });

function resetScan() {
  S.current = null; clearInterval(spendTick);
  const p = $('#scanPanel'); if (!p) return;
  p.innerHTML = `<div class="idle">
      <div class="scan-anim"><div class="frame">${I.scan}</div><div class="laser"></div></div>
      <h2>Kartani skanerlang</h2>
      <p>Skaner bilan mijoz ilovasidagi QR-kodni o'qing. Karta — keshbek berish, bir martalik kod — keshbekdan yechish.</p>
      <form class="manual" id="manual"><input id="mcode" inputmode="numeric" autocomplete="off" placeholder="Yoki karta raqamini qo'lda kiriting"><button class="btn">Ochish</button></form>
    </div>`;
  $('#manual').onsubmit = (e) => { e.preventDefault(); const c = $('#mcode').value.replace(/\D/g, ''); if (c) onScan(c); };
}

async function cbScan(code) {
  if (S.busy) return;
  S.busy = true;
  const p = $('#scanPanel') || document.createElement('div');
  p.classList.add('loading');
  try {
    const r = await api('/api/kassa/scan?code=' + encodeURIComponent(code));
    beep(true);
    if (r.type === 'product') { productForm(r.product); return; }
    if (S.page !== 'kassa') { closeDrawer(); show('kassa'); }
    S.current = r;
    r.type === 'spend' ? spendView(r) : earnView(r);
  } catch (e) {
    beep(false);
    if (/^\d{8,14}$/.test(code) && /kartasi emas/.test(e.message)) {
      toast(`Shtrix-kod <b>${code}</b> katalogda yo'q`, 'err');
      if (confirm(`${code} — bu shtrix-kodli mahsulot katalogda yo'q. Yangi mahsulot qo'shasizmi?`)) productForm({ barcode: code });
      return;
    }
    toast(esc(e.message), 'err');
    p.classList.add('shake'); setTimeout(() => p.classList.remove('shake'), 500);
  } finally { S.busy = false; p.classList.remove('loading'); $('#scanPanel')?.classList.remove('loading'); }
}

function custHead(c) {
  return `<div class="cust">
    <div class="ava">${esc(initials(c.name))}</div>
    <div class="cust-t"><b>${esc(c.name)}</b><small>${esc(c.phone || '')} · ${groupCard(c.card_no)}</small></div>
    <button class="icon-btn" data-cust="${c.id}" title="Mijoz tarixi">${I.list}</button>
  </div>
  <div class="cust-kpi"><div><small>Keshbek balansi</small><b>${fmt(c.balance)} <em>so'm</em></b></div><div><small>Jami xaridlar</small><b>${fmt(c.total_purchases)} <em>so'm</em></b></div></div>`;
}

function earnView(r) {
  const c = r.customer;
  const key = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  $('#scanPanel').innerHTML = `<div class="op">
    <div class="op-h"><span class="tag pos">${I.card} Keshbek berish</span><button class="icon-btn" id="cancel" title="Bekor qilish (Esc)">${I.x}</button></div>
    ${custHead(c)}
    <label class="lbl" for="amt">Xarid summasi</label>
    <div class="money"><input id="amt" inputmode="numeric" autocomplete="off" placeholder="0"><span>so'm</span></div>
    <div class="preview" id="prev"></div>
    <button class="btn primary xl" id="ok" disabled>Tasdiqlash <kbd>Enter</kbd></button>
  </div>`;
  const inp = $('#amt'); setTimeout(() => inp.focus(), 50);
  const upd = (v) => {
    const cb = calc(v);
    $('#prev').innerHTML = !v ? `Keshbek ${fmt(S.settings.threshold)} so'mdan ortiq xaridga ${S.settings.percent}% beriladi`
      : cb ? `<b class="pos">+${fmt(cb)} so'm</b> keshbek tushadi · ${S.settings.percent}%`
      : `${fmt(S.settings.threshold)} so'mdan kam — keshbek yo'q, xarid tarixga yoziladi`;
    $('#ok').disabled = v < 1000;
  };
  moneyInput(inp, upd); upd(0);
  $('#cancel').onclick = resetScan;
  const submit = async () => {
    const purchase = num(inp.value);
    if (purchase < 1000 || S.busy) return;
    S.busy = true; $('#ok').disabled = true; $('#ok').innerHTML = '<span class="spin sm"></span>';
    try {
      const res = await api('/api/kassa/earn', { method: 'POST', body: { user_id: c.id, purchase, key } });
      beep(true); doneView(res, purchase);
    } catch (e) { beep(false); toast(esc(e.message), 'err'); $('#ok').disabled = false; $('#ok').innerHTML = 'Tasdiqlash <kbd>Enter</kbd>'; }
    finally { S.busy = false; }
  };
  $('#ok').onclick = submit;
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
}

let spendTick = null;
function spendView(r) {
  const c = r.customer;
  const until = Date.now() + r.expires_in * 1000;
  const chips = [5000, 10000, 20000, 50000].filter((x) => x < c.balance);
  $('#scanPanel').innerHTML = `<div class="op">
    <div class="op-h"><span class="tag neg">${I.wallet} Keshbekdan yechish</span><span class="ttl" id="ttl"></span><button class="icon-btn" id="cancel" title="Bekor qilish (Esc)">${I.x}</button></div>
    ${custHead(c)}
    <label class="lbl" for="amt">Qancha yechamiz?</label>
    <div class="money"><input id="amt" inputmode="numeric" autocomplete="off" placeholder="0"><span>so'm</span></div>
    <div class="chips">${chips.map((x) => `<button data-v="${x}">${fmt(x)}</button>`).join('')}<button data-v="${c.balance}" class="all">Hammasi · ${fmt(c.balance)}</button></div>
    <div class="preview" id="prev"></div>
    <button class="btn danger xl" id="ok" disabled>Yechish <kbd>Enter</kbd></button>
  </div>`;
  const inp = $('#amt'); setTimeout(() => inp.focus(), 50);
  const upd = (v) => {
    const over = v > c.balance;
    $('#prev').innerHTML = !v ? `Mavjud: <b>${fmt(c.balance)} so'm</b>` : over ? `<b class="neg">Balansdan ko'p</b> — maksimal ${fmt(c.balance)} so'm` : `Qoldiq: <b>${fmt(c.balance - v)} so'm</b>`;
    $('#ok').disabled = !v || over;
  };
  moneyInput(inp, upd); upd(0);
  $$('.chips button').forEach((b) => b.onclick = () => { inp.value = fmt(b.dataset.v); upd(Number(b.dataset.v)); inp.focus(); });
  $('#cancel').onclick = resetScan;
  clearInterval(spendTick);
  const tick = () => {
    const left = Math.max(0, until - Date.now()); const el = $('#ttl'); if (!el) return clearInterval(spendTick);
    el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
    el.classList.toggle('warn', left < 20000);
    if (left <= 0) { clearInterval(spendTick); toast('QR-kod muddati tugadi. Mijoz yangisini ochsin', 'err'); beep(false); resetScan(); }
  };
  tick(); spendTick = setInterval(tick, 500);
  const submit = async () => {
    const amount = num(inp.value);
    if (!amount || amount > c.balance || S.busy) return;
    S.busy = true; $('#ok').disabled = true; $('#ok').innerHTML = '<span class="spin sm"></span>';
    try {
      const res = await api('/api/kassa/spend', { method: 'POST', body: { token: r.token, amount } });
      clearInterval(spendTick); beep(true); doneView(res);
    } catch (e) { beep(false); toast(esc(e.message), 'err'); $('#ok').disabled = false; $('#ok').innerHTML = 'Yechish <kbd>Enter</kbd>'; }
    finally { S.busy = false; }
  };
  $('#ok').onclick = submit;
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
}

function doneView(res, purchase) {
  const tx = res.tx; const c = res.customer;
  const spend = tx.kind === 'spend';
  $('#scanPanel').innerHTML = `<div class="done">
    <div class="done-ic ${spend ? 'neg' : 'pos'}">${I.check}</div>
    <small>${spend ? 'Keshbekdan yechildi' : tx.amount > 0 ? 'Keshbek berildi' : 'Xarid yozildi'}</small>
    <div class="done-v">${spend ? '−' : tx.amount > 0 ? '+' : ''}${fmt(Math.abs(tx.amount) || purchase)} <em>so'm</em></div>
    <p><b>${esc(c.name)}</b> · yangi balans <b>${fmt(c.balance)} so'm</b></p>
    ${spend ? `<p class="hint">Mijozdan to'lovning qolgan qismini oling: xarid summasidan <b>${fmt(-tx.amount)} so'm</b> ayiring.</p>` : ''}
    <button class="btn xl" id="next">Keyingi mijoz <kbd>Esc</kbd></button>
  </div>`;
  $('#next').onclick = resetScan;
  S.current = { done: true };
  loadStats();
  clearTimeout(doneView.t); doneView.t = setTimeout(() => { if (S.current?.done) resetScan(); }, 8000);
}

/* ---------- Mijozlar ---------- */
function customers(m) {
  m.innerHTML = `<header class="top"><div><h1>Mijozlar</h1><p id="cCount">&nbsp;</p></div>
      <div class="tools"><label class="search">${I.search}<input id="q" placeholder="Ism, telefon yoki karta raqami" autocomplete="off"></label>
      <select id="sort"><option value="new">Yangilari</option><option value="balance">Balans bo'yicha</option><option value="purchases">Xaridlar bo'yicha</option></select></div></header>
    <section class="panel"><div class="table" id="ctable"><div class="sk-row"></div><div class="sk-row"></div><div class="sk-row"></div></div></section>`;
  let t;
  const load = async () => {
    try {
      const r = await api(`/api/kassa/customers?q=${encodeURIComponent($('#q').value)}&sort=${$('#sort').value}`);
      $('#cCount').textContent = `${r.items.length} ta karta`;
      $('#ctable').innerHTML = r.items.length ? `<div class="tr th"><span>Mijoz</span><span>Telefon</span><span>Karta</span><span class="r">Xaridlar</span><span class="r">Balans</span></div>` +
        r.items.map((c) => `<button class="tr" data-cust="${c.id}"><span class="who"><i class="ava sm">${esc(initials(c.name))}</i><b>${esc(c.name)}</b></span><span>${esc(c.phone || '—')}</span><span class="mono">${groupCard(c.card_no)}</span><span class="r">${fmt(c.total_purchases)}</span><span class="r"><b>${fmt(c.balance)}</b></span></button>`).join('')
        : '<div class="empty-s">Hech narsa topilmadi</div>';
    } catch (e) { toast(esc(e.message), 'err'); }
  };
  $('#q').oninput = () => { clearTimeout(t); t = setTimeout(load, 250); };
  $('#sort').onchange = load;
  load(); setTimeout(() => $('#q')?.focus(), 100);
}

async function openCustomer(id) {
  const d = $('#drawer'); const card = $('#drawerCard');
  d.hidden = false; requestAnimationFrame(() => d.classList.add('open'));
  card.innerHTML = '<div class="spin"></div>';
  try {
    const r = await api('/api/kassa/customer/' + id);
    const c = r.customer;
    card.innerHTML = `<div class="dr-h"><h2>Mijoz</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
      <div class="dr-card"><div class="mini-plastic"><span>GREEN MARKET</span><b>${groupCard(c.card_no)}</b><small>${esc(c.name.toUpperCase())}</small></div></div>
      ${custHead(c)}
      <dl class="meta"><dt>Telefon</dt><dd>${esc(c.phone || '—')}</dd><dt>Telegram</dt><dd>${c.username ? '@' + esc(c.username) : '—'}</dd><dt>Karta ochilgan</dt><dd>${c.registered_at ? dt(c.registered_at) : '—'}</dd></dl>
      <details class="adj"><summary>${I.tool} Balansni tuzatish</summary>
        <form id="adjF"><div class="seg"><label><input type="radio" name="sg" value="1" checked><span>Qo'shish</span></label><label><input type="radio" name="sg" value="-1"><span>Ayirish</span></label></div>
        <div class="money sm"><input id="adjA" inputmode="numeric" placeholder="0"><span>so'm</span></div>
        <input id="adjN" class="inp" placeholder="Sababi (majburiy)" maxlength="200"><button class="btn primary">Saqlash</button></form></details>
      <h3 class="dr-sub">Tarix</h3>
      <div class="feed-list">${r.tx.length ? r.tx.map((x) => feedRow({ ...x, customer: { name: x.kind === 'earn' ? (x.amount > 0 ? 'Keshbek' : 'Xarid') : x.kind === 'spend' ? 'To\'lov' : 'Tuzatish' }, user_id: '' })).join('').replace(/data-cust=""/g, '') : '<div class="empty-s">Amallar yo\'q</div>'}</div>`;
    moneyInput($('#adjA'));
    $('#adjF').onsubmit = async (e) => {
      e.preventDefault();
      const sign = Number($('input[name=sg]:checked', card).value);
      const delta = sign * num($('#adjA').value);
      try { await api('/api/kassa/adjust', { method: 'POST', body: { user_id: c.id, delta, note: $('#adjN').value } }); toast('Balans yangilandi', 'ok'); openCustomer(c.id); if (S.page === 'customers') customers($('#main')); }
      catch (err) { toast(esc(err.message), 'err'); }
    };
  } catch (e) { card.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}
function closeDrawer() { const d = $('#drawer'); if (!d || d.hidden) return; d.classList.remove('open'); setTimeout(() => { d.hidden = true; }, 300); }

/* ---------- Mahsulotlar ---------- */
let PRODS = null;
async function loadProducts(force) { if (!PRODS || force) PRODS = await api('/api/kassa/products'); return PRODS; }
function products(m) {
  m.innerHTML = `<header class="top"><div><h1>Mahsulotlar</h1><p id="pCount">&nbsp;</p></div>
    <div class="tools"><label class="search">${I.search}<input id="pq" placeholder="Nom yoki shtrix-kod (skanerlang)" autocomplete="off"></label>
    <div class="seg"><label><input type="radio" name="pf" value="" checked><span>Hammasi</span></label><label><input type="radio" name="pf" value="low"><span>Kam qolgan</span></label><label><input type="radio" name="pf" value="kg"><span>Kg</span></label></div>
    <select id="psf" class="inp"><option value="">Barcha yetkazuvchilar</option>${suppliers().map((x) => `<option>${esc(x)}</option>`).join('')}</select>
    ${can('products') ? `<button class="btn primary" id="pAdd">${I.plus} Yangi mahsulot</button>` : ''}</div></header>
    <section class="panel"><div class="table ps-pt" id="ptable"><div class="sk-row"></div><div class="sk-row"></div></div></section>`;
  const draw = () => {
    const q = $('#pq').value.trim().toLowerCase(), f = $('input[name=pf]:checked').value;
    let list = PS.prods.filter((p) => !q || `${p.name_uz} ${p.barcode || ''}`.toLowerCase().includes(q));
    if (f === 'low') list = list.filter((p) => Number(p.stock) <= 3); if (f === 'kg') list = list.filter((p) => p.unit === 'kg');
    const sf = $('#psf').value; if (sf) list = list.filter((p) => (p.supplier || '') === sf);
    list.sort((a, b) => (b.active !== false) - (a.active !== false) || a.name_uz.localeCompare(b.name_uz));
    $('#pCount').textContent = `${PS.prods.length} ta mahsulot · ${PS.prods.filter((p) => Number(p.stock) <= 3).length} tasi kam qolgan`;
    const sc = can('see_cost');
    $('#ptable').innerHTML = list.length ? `<div class="tr th"><span>Mahsulot</span><span>Shtrix-kod</span>${sc ? '<span class="r">Kelish</span>' : '<span></span>'}<span class="r">Sotish</span>${sc ? '<span class="r">Marja</span>' : '<span></span>'}<span class="r">Qoldiq</span></div>` +
      list.slice(0, 500).map((p) => { const d = p.price - (p.cost || 0); return `<button class="tr ${p.active === false ? 'off' : ''}" data-prod="${p.id}"><span><b>${esc(p.name_uz)}</b></span><span class="mono">${esc(p.barcode || '—')}</span>${sc ? `<span class="r">${p.cost ? fmt(p.cost) : '—'}</span>` : '<span></span>'}<span class="r"><b>${fmt(p.price)}</b>${p.unit === 'kg' ? ' /kg' : ''}</span>${sc ? `<span class="r ${p.cost ? (d > 0 ? 'pos' : 'neg') : ''}">${p.cost ? (d > 0 ? '+' : '') + Math.round(d / p.cost * 100) + '%' : '—'}</span>` : '<span></span>'}<span class="r">${Number(p.stock) <= 3 ? `<i class="badge spend">${qf(p.stock)} ${p.unit}</i>` : qf(p.stock) + ' ' + p.unit}</span></button>`; }).join('')
      : `<div class="empty-s">${PS.prods.length ? 'Topilmadi' : "Hali mahsulot yo'q. «Yangi mahsulot» ni bosing yoki tovarni skanerlang"}</div>`;
  };
  let t; $('#pq').oninput = () => { clearTimeout(t); t = setTimeout(draw, 120); };
  $$('input[name=pf]').forEach((r) => r.onchange = draw); $('#psf').onchange = draw;
  if ($('#pAdd')) $('#pAdd').onclick = () => productForm({});
  $('#ptable').onclick = (e) => { const b = e.target.closest('[data-prod]'); if (b && can('products')) productForm(byId.get(Number(b.dataset.prod))); };
  PAGE_SCAN.products = (code) => { const p = byBc.get(code); beep(Boolean(p)); if (!can('products')) return p ? toast(esc(p.name_uz) + ' · ' + fmt(p.price), 'ok') : toast("Bazada yo'q: " + code, 'err'); productForm(p || { barcode: code }); };
  window.__drawProd = draw; draw(); posReload();
}

async function productForm(p) {
  openDrawer('<div class="spin"></div>');
  const card = $('#drawerCard');
  const isNew = !p.id;
  const v = { unit: 'dona', active: true, ...p };
  const seeCost = can('see_cost');
  card.innerHTML = `<div class="dr-h"><h2>${isNew ? 'Yangi mahsulot' : 'Mahsulot'}</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
    <form id="pf" class="pform">
      <label class="lbl">Shtrix-kod</label><input class="inp mono" id="pbc" inputmode="numeric" placeholder="Skanerlang. Yo'q bo'lsa — bo'sh qoldiring" value="${esc(v.barcode || '')}">
      <label class="lbl">Nomi</label><input class="inp" id="pnu" required maxlength="120" value="${esc(v.name_uz || '')}">
      <label class="lbl">O'lchov</label><div class="seg" style="margin-bottom:14px"><label><input type="radio" name="pu" value="dona" ${v.unit !== 'kg' ? 'checked' : ''}><span>Dona</span></label><label><input type="radio" name="pu" value="kg" ${v.unit === 'kg' ? 'checked' : ''}><span>Kilogramm</span></label></div>
      <div class="ps-price ${seeCost ? '' : 'one'}">
        ${seeCost ? `<div><label class="lbl">Kelish narxi</label><div class="money sm"><input id="pcost" inputmode="numeric" placeholder="0" value="${v.cost ? fmt(v.cost) : ''}"><span>so'm</span></div></div>
        <div class="ps-marg" id="pmg"><small>Marja</small><b>—</b><em></em></div>` : ''}
        <div><label class="lbl">Sotish narxi</label><div class="money sm"><input id="ppr" inputmode="numeric" placeholder="0" value="${v.price ? fmt(v.price) : ''}"><span>so'm</span></div></div>
      </div>
      <div class="two"><div><label class="lbl">Yetkazib beruvchi</label><input class="inp" id="psup" list="psupl" autocomplete="off" placeholder="Masalan: Coca-Cola agent" value="${esc(v.supplier || '')}" style="width:100%"><datalist id="psupl">${suppliers().map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div><label class="lbl">Ombordagi qoldiq</label><input class="inp" id="pstk" inputmode="decimal" value="${v.stock != null && v.stock !== '' ? Number(v.stock) : ''}" placeholder="0" style="width:100%"></div></div>
      ${isNew ? '' : `<div class="checks"><label><input type="checkbox" id="pact" ${v.active !== false ? 'checked' : ''}><span>Sotuvda (o'chirsangiz kassada chiqmaydi)</span></label></div>`}
      <button class="btn primary xl" id="psave" style="margin-top:14px">${isNew ? "Qo'shish" : 'Saqlash'}</button>
      ${isNew ? '' : `<button class="btn" type="button" id="plbl" style="width:100%;margin-top:10px">${I.tool} Narx yorlig'i chiqarish</button>`}
    </form>`;
  // Marja: kelish va sotish narxi orasidagi farq. Manfiy — qizil, musbat — yashil
  const mg = () => {
    const el = $('#pmg'); if (!el) return;
    const c = num($('#pcost').value), pr = num($('#ppr').value);
    el.className = 'ps-marg';
    if (!c || !pr) { el.innerHTML = '<small>Marja</small><b>—</b><em></em>'; return; }
    const d = pr - c; el.classList.add(d > 0 ? 'good' : d < 0 ? 'bad' : 'zero');
    const pct = Math.round(d / c * 1000) / 10;   // kelish narxiga nisbatan: 13 000 → 18 000 = 38.5%
    el.innerHTML = `<small>Marja</small><b>${pct > 0 ? '+' : ''}${String(pct).replace('.', ',')}%</b>`;
  };
  moneyInput($('#ppr'), mg); if ($('#pcost')) moneyInput($('#pcost'), mg); mg();
  if (isNew && v.barcode && !v.name_uz) fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(v.barcode)}.json?fields=product_name,brands`).then((x) => x.json()).then((j) => { const n = j && j.status === 1 && j.product && (j.product.product_name || '').trim(); if (n && !$('#pnu').value) { $('#pnu').value = [j.product.brands ? j.product.brands.split(',')[0].trim() : '', n].filter(Boolean).join(' '); toast('Nomi topildi: ' + esc($('#pnu').value), 'ok'); } }).catch(() => {});
  setTimeout(() => (isNew ? (v.barcode ? $('#pnu') : $('#pbc')) : null)?.focus(), 80);
  const lb = $('#plbl'); if (lb) lb.onclick = () => { closeDrawer(); show('labels'); setTimeout(() => labelPick(byId.get(p.id) || p), 150); };
  $('#pf').onsubmit = async (e) => {
    e.preventDefault();
    const body = {
      name_uz: $('#pnu').value, price: num($('#ppr').value), unit: $('input[name=pu]:checked', card).value, barcode: $('#pbc').value, supplier: $('#psup').value,
      stock: $('#pstk').value === '' ? undefined : Number(String($('#pstk').value).replace(',', '.')) || 0,
    };
    if ($('#pcost')) body.cost = num($('#pcost').value);
    if ($('#pact')) body.active = $('#pact').checked;
    if (isNew) { body.in_stock = true; body.active = true; }
    if (!body.price) return toast('Sotish narxini kiriting', 'err');
    if (body.cost && body.price < body.cost && !confirm('Sotish narxi kelish narxidan past — zararga sotiladi. Baribir saqlansinmi?')) return;
    $('#psave').disabled = true;
    try {
      await api(isNew ? '/api/kassa/products' : '/api/kassa/products/' + p.id, { method: isNew ? 'POST' : 'PATCH', body });
      toast(isNew ? "Mahsulot qo'shildi" : 'Saqlandi', 'ok'); beep(true); closeDrawer();
      PRODS = null; await posReload(true); if (S.page === 'products') products($('#main'));
      if (S.page === 'pos' && isNew && body.barcode) { const np = byBc.get(body.barcode.replace(/\D/g, '')); if (np) addCart(np); }
    } catch (err) { toast(esc(err.message), 'err'); $('#psave').disabled = false; }
  };
}
// Rasmni 1200px gacha kichraytirib, JPEG qilib yuboramiz
function shrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', .86));
    };
    img.onerror = reject; img.src = url;
  });
}

/* ---------- Amallar ---------- */
function txPage(m) {
  m.innerHTML = `<header class="top"><div><h1>Amallar</h1><p id="tSum">&nbsp;</p></div>
    <div class="tools"><div class="seg" id="days">${[[1, 'Bugun'], [7, '7 kun'], [30, '30 kun'], [0, 'Hammasi']].map(([v, l], i) => `<label><input type="radio" name="d" value="${v}" ${i === 0 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <select id="kind"><option value="">Barchasi</option><option value="earn">Keshbek berish</option><option value="spend">Keshbekdan to'lov</option><option value="adjust">Tuzatish</option></select>
    <button class="btn" id="csv">${I.down} Excel (CSV)</button></div></header>
    <section class="panel"><div class="table tx" id="ttable"><div class="sk-row"></div><div class="sk-row"></div></div></section>`;
  let items = [];
  const load = async () => {
    const days = $('input[name=d]:checked').value; const kind = $('#kind').value;
    try {
      items = (await api(`/api/kassa/tx?days=${days}&kind=${kind}`)).items;
      const earn = items.filter((x) => x.kind === 'earn'); const spend = items.filter((x) => x.kind === 'spend');
      $('#tSum').textContent = `${items.length} ta amal · savdo ${fmt(earn.reduce((s, x) => s + (x.purchase || 0), 0))} · berilgan ${fmt(earn.reduce((s, x) => s + x.amount, 0))} · ishlatilgan ${fmt(-spend.reduce((s, x) => s + x.amount, 0))} so'm`;
      $('#ttable').innerHTML = items.length ? `<div class="tr th"><span>Vaqt</span><span>Mijoz</span><span>Amal</span><span class="r">Xarid</span><span class="r">Keshbek</span><span class="r">Balans</span></div>` +
        items.map((x) => `<button class="tr" data-cust="${x.user_id}"><span>${dt(x.created_at)}</span><span class="who"><b>${esc(x.customer?.name || '—')}</b></span><span><i class="badge ${x.kind}">${{ earn: 'Keshbek', spend: 'To\'lov', adjust: 'Tuzatish' }[x.kind]}</i>${x.note ? ' ' + esc(x.note) : ''}</span><span class="r">${x.purchase ? fmt(x.purchase) : '—'}</span><span class="r ${x.amount > 0 ? 'pos' : x.amount < 0 ? 'neg' : ''}"><b>${x.amount > 0 ? '+' : x.amount < 0 ? '−' : ''}${fmt(Math.abs(x.amount))}</b></span><span class="r">${fmt(x.balance_after)}</span></button>`).join('')
        : '<div class="empty-s">Amallar yo\'q</div>';
    } catch (e) { toast(esc(e.message), 'err'); }
  };
  $$('input[name=d]').forEach((r) => r.onchange = load);
  $('#kind').onchange = load;
  $('#csv').onclick = () => {
    const rows = [['Vaqt', 'Mijoz', 'Telefon', 'Karta', 'Amal', 'Xarid', 'Keshbek', 'Balans', 'Izoh']].concat(items.map((x) => [new Date(x.created_at).toLocaleString('ru-RU'), x.customer?.name || '', x.customer?.phone || '', x.customer?.card_no ? "'" + x.customer.card_no : '', x.kind, x.purchase || '', x.amount, x.balance_after, x.note || '']));
    const csv = '﻿' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `green-market-amallar-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  load();
}

/* ---------- Sozlamalar ---------- */
function settings(m) {
  if (true) { m.innerHTML = `<header class="top"><div><h1>Sozlamalar</h1></div></header><div class="sgrid">${posSettingsPanel()}${devicesPanel()}<section class="panel form"><h2>Kompyuter</h2><dl class="meta"><dt>Versiya</dt><dd class="mono">${esc(window.APP_VERSION)}</dd><dt>Skaner</dt><dd>USB shtrix-kod skaneri</dd></dl><button class="btn" id="lo2">${I.out} Bu kompyuterni kassadan chiqarish</button></section></div>`; bindPosSettings(); bindDevices(); $('#lo2').onclick = () => { if (confirm('Kompyuterni kassadan chiqarasizmi?')) logout(); }; return; }
  const s = S.settings;
  m.innerHTML = `<header class="top"><div><h1>Sozlamalar</h1><p>Keshbek qoidalari barcha mijozlarga darhol qo'llanadi</p></div></header>
    <div class="sgrid">
      <section class="panel form">
        <h2>Keshbek qoidasi</h2>
        <label class="lbl">Minimal xarid summasi</label><div class="money sm"><input id="th" inputmode="numeric" value="${fmt(s.threshold)}"><span>so'm</span></div>
        <label class="lbl">Keshbek foizi</label><div class="money sm"><input id="pc" inputmode="decimal" value="${s.percent}"><span>%</span></div>
        <label class="lbl">Bir martalik QR amal qilish vaqti</label><div class="money sm"><input id="ttlS" inputmode="numeric" value="${s.spendTtl}"><span>soniya</span></div>
        <p class="hint" id="ex"></p>
        <button class="btn primary" id="save">Saqlash</button>
      </section>
      <section class="panel form">
        <h2>Qurilma</h2>
        <dl class="meta"><dt>Versiya</dt><dd class="mono">${esc(window.APP_VERSION)}</dd><dt>Yangilanish</dt><dd>Avtomatik — sahifa o'zi yangilanadi</dd><dt>Skaner</dt><dd>USB / Bluetooth shtrix-kod skaneri (klaviatura rejimi)</dd></dl>
        <div class="test"><b>Skanerni tekshirish</b><p>Mijoz kartasidagi QR-kodni skanerlang — Kassa sahifasi o'zi ochiladi va mijoz chiqadi.</p></div>
        <button class="btn" id="lo2">${I.out} Bu qurilmadan chiqish</button>
      </section>
      ${posSettingsPanel()}
    </div>`;
  bindPosSettings();
  moneyInput($('#th'), () => ex()); moneyInput($('#ttlS'));
  const ex = () => { const th = num($('#th').value), pc = Number(String($('#pc').value).replace(',', '.')) || 0; const sample = Math.max(th, 250000); $('#ex').innerHTML = `Misol: ${fmt(sample)} so'mlik xarid → <b>${fmt(Math.floor(sample * pc / 100))} so'm</b> keshbek. ${fmt(Math.max(0, th - 10000))} so'mlik xarid → keshbek yo'q.`; };
  $('#pc').oninput = ex; ex();
  $('#save').onclick = async () => {
    try {
      const r = await api('/api/kassa/settings', { method: 'PATCH', body: { threshold: num($('#th').value), percent: Number(String($('#pc').value).replace(',', '.')), spendTtl: num($('#ttlS').value) } });
      S.settings = r.settings; toast('Saqlandi', 'ok');
    } catch (e) { toast(esc(e.message), 'err'); }
  };
  $('#lo2').onclick = () => { if (confirm('Kassa panelidan chiqasizmi?')) logout(); };
}

/* =====================================================================
   POS: xodimlar (PIN), sotuv, cheklar, qabul, inventarizatsiya, qarzlar, hisobot
   ===================================================================== */
const STAFF_KEY = 'gm_staff_tok';
const can = (perm) => Boolean(S.staff && (S.staff.role === 'owner' || (S.staff.perms && S.staff.perms[perm])));
const LS = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const qf = (q) => String(Math.round(Number(q) * 1000) / 1000);
const lineSum = (q, p) => Math.round(Number(q) * Number(p));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
const PS = { prods: LS.get('gm_pos_p', []), top: LS.get('gm_pos_top', []), cart: [], cust: null, tab: LS.get('gm_pos_tab', 'top'), receipt: LS.get('gm_pos_rc', true) };
const PSET = () => ({ pw: 80, foot: 'Xaridingiz uchun rahmat!', shop: 'Green Market', ...LS.get('gm_pos_set', {}) });
let byId = new Map(), byBc = new Map();
function indexProds() { byId = new Map(PS.prods.map((p) => [p.id, p])); byBc = new Map(PS.prods.filter((p) => p.barcode).map((p) => [p.barcode, p])); }
indexProds();
const suppliers = () => [...new Set(PS.prods.map((p) => (p.supplier || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
let loadedAt = 0, reloading = null;
// Ma'lumot keshdan darhol chiqadi, serverdan yangilash fonda; 60 soniyada bir martadan ko'p emas (force bo'lmasa)
async function posReload(force) {
  if (!force && Date.now() - loadedAt < 60000) return;
  if (reloading) return reloading;
  reloading = posReloadNow().finally(() => { reloading = null; loadedAt = Date.now(); });
  return reloading;
}
async function posReloadNow() {
  try {
    const r = await api('/api/kassa/pos/products');
    PS.prods = r.items; LS.set('gm_pos_p', PS.prods); indexProds();
    // yuborilmagan cheklardagi miqdorlarni qoldiqdan ayiramiz
    posQ().forEach((s) => s.items.forEach((i) => { const p = byId.get(i.product_id); if (p) p.stock = Number(p.stock) - Number(i.qty); }));
  } catch {}
  try { const t = await api('/api/kassa/pos/top'); if (t.items.length) { PS.top = t.items.map((x) => x.id); LS.set('gm_pos_top', PS.top); } } catch {}
  if (S.page === 'pos') { drawTiles(); }
  if (S.page === 'products' && window.__drawProd) window.__drawProd();
}
setInterval(() => { if (S.staffTok) posReload(); }, 120000);

/* ---------- Oflayn navbat ---------- */
const posQ = () => LS.get('gm_pos_q', []);
const setQ = (q) => { LS.set('gm_pos_q', q); updQ(); };
const posQf = () => LS.get('gm_pos_qf', []);
function updQ() { const n = posQ().length; const el = $('#qbadge'); if (el) { el.hidden = !n; el.textContent = `Yuborilmagan: ${n}`; } }
let flushing = false;
async function flushQ() {
  if (flushing || !S.staffTok) return; flushing = true; let sent = 0;
  try {
    for (;;) {
      const q = posQ(); if (!q.length) break;
      const s = q[0];
      const res = await fetch('/api/kassa/pos/sale', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kassa': S.token, 'X-Staff': S.staffTok }, body: JSON.stringify(s) }).catch(() => null);
      if (!res) break;                               // internet yo'q
      const d = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 428 || res.status >= 500) break;
      if (!res.ok) { const f = posQf(); f.push({ ...s, err: d.error || 'Xato' }); LS.set('gm_pos_qf', f); toast('Chek qabul qilinmadi: ' + esc(d.error || ''), 'err'); }
      else if (d.cashback && d.cashback.amount > 0) toast(`Keshbek: +${fmt(d.cashback.amount)} so'm`, 'ok');
      setQ(posQ().slice(1)); sent++;
    }
  } finally { flushing = false; updQ(); }
  if (sent) posReload(true);
}
setInterval(flushQ, 20000);
addEventListener('online', flushQ);

/* ---------- Chek chop etish ---------- */
// Telegram ichidagi brauzer va ba'zi telefon brauzerlari chop etishni qo'llamaydi — kassirga aniq aytamiz
const IN_TG = () => !!(window.TelegramWebviewProxy || window.Telegram || /Telegram/i.test(navigator.userAgent));
const IS_PHONE = () => matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
function realPrint() {
  if (IN_TG()) return toast("Chop etish Telegram ichida ishlamaydi — kompyuterda Chrome'da oching", 'err');
  try { window.print(); } catch { toast("Bu brauzer chop etishni qo'llamaydi — Chrome'da oching", 'err'); }
}
// Telefonda yoki Telegramda: avval ekranda namunani ko'rsatamiz
function doPrint() {
  if (!IN_TG() && !IS_PHONE()) return realPrint();
  const src = $('#rcpt'); $('#rprev')?.remove();
  const ov = document.createElement('div'); ov.id = 'rprev';
  ov.innerHTML = `<div class="rp-box"><div class="rp-h"><b>Namuna</b><button class="btn ghost" data-x>Yopish</button></div>
    <div class="rp-paper"><div id="rcpt-v" style="${src.style.cssText};display:block">${src.innerHTML}</div></div>
    <button class="btn primary rp-go" data-p>Chop etish</button>
    <small class="rp-n">${IN_TG() ? "Telegram ichida chop etib bo'lmaydi. Printer bilan kompyuterda Chrome'da ishlating." : "Telefondan chop etish printerga ulanmagan bo'lsa PDF bo'lib saqlanadi. Asl chek kompyuterdagi printerdan chiqadi."}</small></div>`;
  document.body.appendChild(ov);
  ov.onclick = (e) => { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); else if (e.target.closest('[data-p]')) { ov.remove(); setTimeout(realPrint, 50); } };
}
function printReceipt(r) {
  const st = PSET(); let el = $('#rcpt');
  if (!el) { el = document.createElement('div'); el.id = 'rcpt'; document.body.appendChild(el); }
  const logo = LS.get('gm_pos_logo', '');
  el.innerHTML = `${logo ? `<div class="c"><img src="${logo}" style="max-width:100%;max-height:28mm;filter:grayscale(1) contrast(1.4)"></div>` : ''}<div class="c"><b style="font-size:15px">${esc(st.shop)}</b><br>${dt(r.at)}<br>Chek: ${esc(r.code)}${r.staff ? '<br>Kassir: ' + esc(r.staff) : ''}${r.canceled ? '<br><b>BEKOR QILINGAN</b>' : ''}${r.debtor ? '<br>Qarzga: ' + esc(r.debtor) : ''}</div><hr>`
    + r.items.map((i) => `<div>${esc(i.name)}</div><div class="r"><span>${qf(i.qty)} x ${fmt(i.price)}</span><span>${fmt(lineSum(i.qty, i.price))}</span></div>`).join('')
    + `<hr><div class="r"><b>JAMI</b><b>${fmt(r.total)} so'm</b></div>${(r.pays || (r.pay ? [[r.pay, r.total]] : [])).map(([l, v]) => `<div class="r"><span>${esc(l)}</span><span>${fmt(v)}</span></div>`).join('')}${r.change ? `<div class="r"><span>Qaytim</span><span>${fmt(r.change)}</span></div>` : ''}<hr><div class="c">${esc(st.foot)}</div>`;
  el.style.cssText = `display:block;position:absolute;left:-9999px;width:${st.pw == 58 ? 48 : 72}mm`;
  const mm = Math.ceil(el.scrollHeight * 25.4 / 96) + 8;
  el.style.cssText = `width:${st.pw == 58 ? 48 : 72}mm`;
  let pg = $('#pgsz'); if (!pg) { pg = document.createElement('style'); pg.id = 'pgsz'; document.head.appendChild(pg); }
  pg.textContent = `@page{size:${st.pw == 58 ? 58 : 80}mm ${mm}mm;margin:0}`;
  setTimeout(doPrint, 60);
}
const PAY = { cash: 'Naqd', card: 'Plastik karta', qr: 'QR (Paynet)', debt: 'Nasiya', mixed: "Bo'lib" };
// Chekdagi to'lov: "QR 30 000 + Naqd 17 300"
const payText = (s) => {
  if (s.payment !== 'mixed') return PAY[s.payment] || '';
  return [['pay_cash', 'Naqd'], ['pay_card', 'Karta'], ['pay_qr', 'QR'], ['pay_debt', 'Nasiya']].filter(([k]) => Number(s[k]) > 0).map(([k, l]) => `${l} ${fmt(s[k])}`).join(' + ');
};

/* ---------- Xodim: PIN bilan kirish ---------- */
async function staffScreen(msg) {
  let r;
  try { r = await api('/api/kassa/staff'); } catch (e) { $('#app').innerHTML = `<div class="login"><div class="login-card"><h1>Xatolik</h1><p>${esc(e.message)}</p><button class="btn primary" onclick="location.reload()">Qayta urinish</button></div></div>`; return; }
  if (!r.items.length) return ownerSetup();
  $('#app').innerHTML = `<div class="login"><div class="login-card wide">
    <div class="brand big">${LOGO}<div><b>Green Market</b><small>Kassa</small></div></div>
    <h1>Kim ishlaydi?</h1><p>${esc(msg || "Ismingizni tanlang va PIN kodni kiriting")}</p>
    <div class="ps-staff">${r.items.map((s) => `<button data-sid="${s.id}"><i class="ava">${esc(initials(s.name))}</i><b>${esc(s.name)}</b><small>${s.role === 'owner' ? 'Egasi' : 'Kassir'}</small></button>`).join('')}</div>
    <button class="btn" id="devOut" style="margin-top:18px">${I.out} Qurilmadan chiqish</button>
  </div></div>`;
  $$('.ps-staff button').forEach((b) => b.onclick = () => pinPad(r.items.find((x) => x.id === Number(b.dataset.sid))));
  $('#devOut').onclick = () => { if (confirm('Bu kompyuterni kassadan chiqarasizmi? Qayta kirish uchun admin bot kerak bo\'ladi.')) logout(); };
}
function pinPad(st) {
  let pin = '';
  $('#app').innerHTML = `<div class="login"><div class="login-card">
    <div class="ava big">${esc(initials(st.name))}</div><h1>${esc(st.name)}</h1><p>PIN kodni kiriting</p>
    <div class="ps-dots" id="dots"></div>
    <div class="ps-pad">${['1','2','3','4','5','6','7','8','9','←','0','OK'].map((k) => `<button data-k="${k}" class="${k === 'OK' ? 'ok' : ''}">${k}</button>`).join('')}</div>
    <button class="btn" id="back" style="margin-top:14px">Orqaga</button></div></div>`;
  const draw = () => { $('#dots').innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join(''); };
  const go = async () => {
    if (pin.length < 4) return;
    try {
      const r = await api('/api/kassa/staff/login', { method: 'POST', body: { staff_id: st.id, pin } });
      S.staffTok = r.token; S.staff = r.staff; localStorage.setItem(STAFF_KEY, r.token); beep(true); enter();
    } catch (e) { beep(false); toast(esc(e.message), 'err'); pin = ''; draw(); $('#dots').classList.add('shake'); setTimeout(() => $('#dots')?.classList.remove('shake'), 500); }
  };
  const key = (k) => { if (k === '←') pin = pin.slice(0, -1); else if (k === 'OK') return go(); else if (pin.length < 6) pin += k; draw(); if (pin.length === 6) go(); };
  $$('.ps-pad button').forEach((b) => b.onclick = () => key(b.dataset.k));
  $('#back').onclick = () => { document.removeEventListener('keydown', kd, true); staffScreen(); };
  const kd = (e) => { if (!$('.ps-pad')) return document.removeEventListener('keydown', kd, true); if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('←'); else if (e.key === 'Enter') key('OK'); };
  document.addEventListener('keydown', kd, true);
  draw();
}
function ownerSetup() {
  $('#app').innerHTML = `<div class="login"><div class="login-card">
    <div class="brand big">${LOGO}<div><b>Green Market</b><small>Kassa</small></div></div>
    <h1>Do'kon egasi</h1><p>Birinchi marta: o'zingizni egasi sifatida yozing. Keyin xodimlarni «Xodimlar» bo'limida qo'shasiz.</p>
    <form id="of" style="text-align:left"><label class="lbl">Ismingiz</label><input class="inp" id="on" required maxlength="40">
    <label class="lbl">PIN kod (4–6 raqam)</label><input class="inp" id="op" inputmode="numeric" type="password" maxlength="6" required>
    <label class="lbl">PIN kodni takrorlang</label><input class="inp" id="op2" inputmode="numeric" type="password" maxlength="6" required>
    <button class="btn primary xl" style="margin-top:14px">Saqlash va kirish</button></form></div></div>`;
  $('#of').onsubmit = async (e) => {
    e.preventDefault();
    if ($('#op').value !== $('#op2').value) return toast('PIN kodlar bir xil emas', 'err');
    try { const r = await api('/api/kassa/staff', { method: 'POST', body: { name: $('#on').value, pin: $('#op').value } }); S.staffTok = r.token; S.staff = r.staff; localStorage.setItem(STAFF_KEY, r.token); enter(); }
    catch (err) { toast(esc(err.message), 'err'); }
  };
}
function lockStaff() { S.staffTok = ''; S.staff = null; localStorage.removeItem(STAFF_KEY); staffScreen(); }
async function enter() {
  shell(); updQ(); show('pos'); posReload(true); flushQ();
}

/* ---------- SOTUV ---------- */
function posPage(m) {
  m.classList.add('ps-full');
  m.innerHTML = `<div class="ps">
    <section class="ps-left">
      <div class="ps-lh">Ko'p sotiladigan tovarlar</div>
      <div class="ps-tiles" id="tiles"></div>
    </section>
    <section class="ps-mid">
      <div class="ps-find"><label class="search">${I.search}<input id="psq" autocomplete="off" placeholder="Skanerlang yoki nomini yozing: «pomidor», «non»...  (F1)"></label><div class="ps-res" id="psres" hidden></div></div>
      <div id="custBar"></div>
      <div class="ps-cart panel" id="cart"></div>
    </section>
    <section class="ps-right">
      <div class="ps-total"><small>JAMI · <span id="pcnt">0</span> xil</small><b id="psum">0</b><em>so'm</em></div>
      <label class="ps-rc"><input type="checkbox" id="rc" ${PS.receipt ? 'checked' : ''}><span>Chek chiqarilsin</span></label>
      <button class="btn primary xl" id="payCash">Naqd <kbd>F9</kbd></button>
      <div class="two"><button class="btn ps-pay" id="payCard">${I.card} Plastik <kbd>F10</kbd></button><button class="btn ps-pay qr" id="payQr">QR Paynet <kbd>F11</kbd></button></div>
      <div class="two"><button class="btn ps-pay ps-debt" id="payDebt">Nasiya</button><button class="btn ps-pay" id="paySplit">Bo'lib to'lash <kbd>F8</kbd></button></div>
      <button class="btn" id="clr" style="color:var(--neg)">${I.x} Savatni tozalash</button>
      <div class="ps-who"><b>${esc(S.staff.name)}</b><span id="qbadge" class="badge spend" hidden></span><button class="btn" id="lock">Kassirni almashtirish</button></div>
    </section></div>`;
  $('#tiles').onclick = (e) => { const b = e.target.closest('[data-pid]'); if (b) addCart(byId.get(Number(b.dataset.pid))); };
  const q = $('#psq');
  q.oninput = () => posSearch(q.value);
  q.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const f = $('#psres [data-pid]'); const v = q.value.trim(); if (/^\d{6,}$/.test(v)) { q.value = ''; posSearch(''); onScan(v); } else if (f) f.click(); } };
  $('#psres').onclick = (e) => { const b = e.target.closest('[data-pid]'); if (b) { addCart(byId.get(Number(b.dataset.pid))); q.value = ''; posSearch(''); q.focus(); } };
  $('#rc').onchange = () => { PS.receipt = $('#rc').checked; LS.set('gm_pos_rc', PS.receipt); };
  $('#payCash').onclick = () => pay('cash');
  $('#payCard').onclick = () => pay('card');
  $('#payQr').onclick = () => pay('qr');
  $('#paySplit').onclick = paySplit;
  $('#payDebt').onclick = payDebt;
  $('#clr').onclick = () => { if (PS.cart.length && confirm('Savat tozalansinmi?')) { PS.cart = []; PS.cust = null; drawCart(); } };
  $('#lock').onclick = () => { if (!PS.cart.length || confirm('Savatda tovar bor. Baribir almashtirasizmi?')) lockStaff(); };
  drawTiles(); drawCart(); updQ();
  setTimeout(() => q.focus(), 60);
}
function tileList() {
  const act = PS.prods.filter((p) => p.active !== false);
  const top = PS.top.map((id) => byId.get(id)).filter((p) => p && p.active !== false);
  if (top.length >= 6) return top;
  // sotuv hali kam: avval ko'p sotilganlar, keyin qolganlari
  return [...top, ...act.filter((p) => !top.includes(p))];
  if (PS.tab === 'nob') return act.filter((p) => !p.barcode && p.unit !== 'kg');
  if (PS.tab === 'kg') return act.filter((p) => p.unit === 'kg');
  return act;
}
function drawTiles() {
  const el = $('#tiles'); if (!el) return;
  const l = tileList().slice(0, 300);
  el.innerHTML = l.length ? l.map((p) => `<button class="ps-tile ${p.unit === 'kg' ? 'kg' : ''} ${Number(p.stock) <= 0 ? 'out' : ''}" data-pid="${p.id}">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : ''}<span>${esc(p.name_uz)}</span><b>${fmt(p.price)}${p.unit === 'kg' ? ' /kg' : ''}</b></button>`).join('')
    : `<div class="empty-s">Hali mahsulot yo'q. «Mahsulotlar» bo'limida qo'shing</div>`;
}
function posSearch(v) {
  const el = $('#psres'); const q = v.trim().toLowerCase();
  if (q.length < 2) { el.hidden = true; return; }
  const l = PS.prods.filter((p) => p.active !== false && (`${p.name_uz} ${p.name_ru || ''}`.toLowerCase().includes(q) || (p.barcode || '').includes(q))).slice(0, 12);
  el.innerHTML = l.length ? l.map((p) => `<button data-pid="${p.id}"><span>${esc(p.name_uz)}</span><small>qoldiq ${qf(p.stock)}</small><b>${fmt(p.price)}${p.unit === 'kg' ? ' /kg' : ''}</b></button>`).join('') : '<div class="empty-s">Topilmadi</div>';
  el.hidden = false;
}
function addCart(p) {
  if (!p) return;
  if (p.unit === 'kg') return weigh(p);
  const c = PS.cart.find((x) => x.product_id === p.id);
  c ? c.qty++ : PS.cart.push({ product_id: p.id, name: p.name_uz, unit: p.unit, price: p.price, qty: 1 });
  if (Number(p.stock) <= 0) toast(`${esc(p.name_uz)}: omborda qoldiq 0`, 'err');
  drawCart();
}
function drawCart() {
  const el = $('#cart'); if (!el) return;
  const total = PS.cart.reduce((s, c) => s + lineSum(c.qty, c.price), 0);
  el.innerHTML = PS.cart.length ? `<div class="ps-row th"><span>Mahsulot</span><span class="r">Narx</span><span class="r">Miqdor</span><span class="r">Summa</span><span></span></div>` + PS.cart.map((c, i) => `<div class="ps-row">
      <span><b>${esc(c.name)}</b></span><span class="r">${fmt(c.price)}</span>
      <span class="r">${c.unit === 'kg' ? `<button class="btn ps-kgq" data-w="${i}">${qf(c.qty)} kg</button>` : `<span class="ps-qty"><button data-d="${i}" data-v="-1">${I.minus}</button><b data-set="${i}">${qf(c.qty)}</b><button data-d="${i}" data-v="1">${I.plus}</button></span>`}</span>
      <span class="r"><b>${fmt(lineSum(c.qty, c.price))}</b></span><span class="r"><button class="icon-btn" data-rm="${i}">${I.x}</button></span></div>`).join('')
    : `<div class="ps-empty">${I.bag}<b>Savat bo'sh</b><span>Tovarni skanerlang, chapdan tanlang yoki nomini yozing</span></div>`;
  $('#psum').textContent = fmt(total); $('#pcnt').textContent = PS.cart.length;
  ['#payCash', '#payCard', '#payQr', '#paySplit', '#payDebt'].forEach((s) => { $(s).disabled = !PS.cart.length; });
  el.onclick = (e) => {
    const d = e.target.closest('[data-d]'), rm = e.target.closest('[data-rm]'), w = e.target.closest('[data-w]'), st = e.target.closest('[data-set]');
    if (d) { const c = PS.cart[d.dataset.d]; c.qty += Number(d.dataset.v); if (c.qty <= 0) PS.cart.splice(d.dataset.d, 1); drawCart(); }
    if (rm) { PS.cart.splice(rm.dataset.rm, 1); drawCart(); }
    if (w) weigh(byId.get(PS.cart[w.dataset.w].product_id) || PS.cart[w.dataset.w]);
    if (st) { const v = Number(String(prompt('Miqdor:', PS.cart[st.dataset.set].qty) || '').replace(',', '.')); if (v > 0) { PS.cart[st.dataset.set].qty = Math.round(v); drawCart(); } }
  };
  const cb = $('#custBar');
  if (cb) cb.innerHTML = false && PS.cust ? `<div class="ps-cust"><i class="ava sm">${esc(initials(PS.cust.name))}</i><span><b>${esc(PS.cust.name)}</b><small>Keshbek kartasi · balans ${fmt(PS.cust.balance)} so'm · ${S.settings.threshold <= total ? `<b class="pos">+${fmt(calc(total))} so'm keshbek</b>` : `${fmt(S.settings.threshold)} so'mdan keshbek`}</small></span><button class="icon-btn" id="custX">${I.x}</button></div>` : '';
  const cx = $('#custX'); if (cx) cx.onclick = () => { PS.cust = null; drawCart(); };
  el.scrollTop = el.scrollHeight;
}

/* ---------- Kg: tarozi ---------- */
function kgPick() {
  openDrawer(`<div class="dr-h"><h2>Kg tovar</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
    <label class="search" style="width:100%">${I.search}<input id="kgq" placeholder="Nomini yozing: pomidor..." autocomplete="off"></label><div class="ps-kgl" id="kgl"></div>`);
  const draw = () => { const q = $('#kgq').value.trim().toLowerCase(); $('#kgl').innerHTML = PS.prods.filter((p) => p.unit === 'kg' && p.active !== false && (!q || p.name_uz.toLowerCase().includes(q))).slice(0, 60).map((p) => `<button class="ps-tile kg" data-pid="${p.id}"><span>${esc(p.name_uz)}</span><b>${fmt(p.price)} /kg</b></button>`).join('') || '<div class="empty-s">Topilmadi</div>'; };
  $('#kgq').oninput = draw; draw(); setTimeout(() => $('#kgq').focus(), 60);
  $('#kgl').onclick = (e) => { const b = e.target.closest('[data-pid]'); if (b) weigh(byId.get(Number(b.dataset.pid))); };
}
// Kiritish: 0.250 yoki 0,25 — kilogramm; 20 dan katta butun son — gramm (250 = 0.250 kg)
function weigh(p) {
  const cur = PS.cart.find((x) => x.product_id === p.id);
  let s = cur ? qf(cur.qty) : '';
  openDrawer(`<div class="dr-h"><h2>${esc(p.name_uz || p.name)}</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
    <p class="muted" style="margin:0 0 10px">${fmt(p.price)} so'm / kg</p>
    <div class="ps-scale"><small>Tarozidagi og'irlik: 0.250 yoki 250 (gramm)</small><b id="wq">0</b><em id="ws"></em></div>
    <div class="ps-pad">${['7','8','9','4','5','6','1','2','3','.','0','←'].map((k) => `<button data-k="${k}">${k}</button>`).join('')}</div>
    <div class="chips">${[['0.1', '100 g'], ['0.25', '250 g'], ['0.5', '500 g'], ['1', '1 kg'], ['2', '2 kg']].map(([v, l]) => `<button data-q="${v}">${l}</button>`).join('')}<button id="bySum">Summa bo'yicha</button></div>
    <button class="btn primary xl" id="wok" style="margin-top:14px">Savatga qo'shish <kbd>Enter</kbd></button>`);
  const qty = () => { const t = String(s).replace(',', '.'); const v = parseFloat(t); if (!(v > 0)) return 0; return /\./.test(t) ? v : v >= 20 ? v / 1000 : v; };
  const draw = () => { const q = qty(); $('#wq').textContent = q ? qf(q) + ' kg' : '0'; $('#ws').textContent = q ? fmt(lineSum(q, p.price)) + " so'm" : ''; };
  const key = (k) => { if (k === '←') s = s.slice(0, -1); else if (k === '.' && s.includes('.')) return; else s += k; draw(); };
  const ok = () => {
    const q = Math.round(qty() * 1000) / 1000; if (!(q > 0)) return toast("Og'irlikni kiriting", 'err');
    const i = PS.cart.findIndex((x) => x.product_id === p.id);
    i >= 0 ? (PS.cart[i].qty = q) : PS.cart.push({ product_id: p.id, name: p.name_uz || p.name, unit: 'kg', price: p.price, qty: q });
    document.removeEventListener('keydown', kd, true); closeDrawer(); drawCart(); $('#psq')?.focus();
  };
  $$('.ps-pad button', $('#drawerCard')).forEach((b) => b.onclick = () => key(b.dataset.k));
  $$('[data-q]', $('#drawerCard')).forEach((b) => b.onclick = () => { s = b.dataset.q.includes('.') ? b.dataset.q : b.dataset.q + '.0'; draw(); });
  $('#bySum').onclick = () => { const v = num(prompt("Mijoz necha so'mlik oladi?") || ''); if (v && p.price) { s = String(Math.round(v / p.price * 1000) / 1000); if (!s.includes('.')) s += '.0'; draw(); } };
  $('#wok').onclick = ok;
  const kd = (e) => {
    if (!$('#wq')) return document.removeEventListener('keydown', kd, true);
    if (/^\d$/.test(e.key)) { e.stopPropagation(); key(e.key); }
    else if (e.key === '.' || e.key === ',') key('.'); else if (e.key === 'Backspace') { e.preventDefault(); key('←'); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ok(); }
  };
  document.addEventListener('keydown', kd, true);
  draw();
}
function openDrawer(html) { const d = $('#drawer'); $('#drawerCard').innerHTML = html; d.hidden = false; requestAnimationFrame(() => d.classList.add('open')); }

/* ---------- To'lov ---------- */
function sell(payment, extra = {}) {
  if (!PS.cart.length) return null;
  const items = PS.cart.map((c) => ({ product_id: c.product_id, name: c.name, qty: c.qty, price: c.price }));
  if (items.some((i) => !(i.price > 0))) { toast("Narxi 0 bo'lgan tovar bor", 'err'); return null; }
  const total = items.reduce((s, i) => s + lineSum(i.qty, i.price), 0);
  const { change: _chg, ...ext } = extra;
  const sale = { client_id: uid(), sold_at: new Date().toISOString(), items, payment, receipt: PS.receipt, ...ext };
  setQ([...posQ(), sale]);
  items.forEach((i) => { const p = byId.get(i.product_id); if (p) p.stock = Number(p.stock) - i.qty; });
  LS.set('gm_pos_p', PS.prods);
  const top = new Map(PS.top.map((id, i) => [id, 1000 - i])); items.forEach((i) => top.set(i.product_id, (top.get(i.product_id) || 0) + 5));
  PS.top = [...top.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 60); LS.set('gm_pos_top', PS.top);
  const lines = payment === 'mixed' ? [['Naqd', total - (extra.pays.card + extra.pays.qr + extra.pays.debt)], ['Plastik karta', extra.pays.card], ['QR (Paynet)', extra.pays.qr], ['Nasiya', extra.pays.debt]].filter((x) => x[1] > 0) : [[PAY[payment], total]];
  if (PS.receipt) printReceipt({ code: sale.client_id.slice(0, 6).toUpperCase(), at: sale.sold_at, items, total, staff: S.staff.name, pays: lines, change: extra.change, debtor: extra.debtor });
  PS.cart = []; PS.cust = null; drawCart(); if (PS.tab === 'top') drawTiles();
  beep(true); toast(`Sotildi: <b>${fmt(total)} so'm</b> · ${lines.map((x) => x[0] + (lines.length > 1 ? ' ' + fmt(x[1]) : '')).join(' + ')}${extra.change ? ` · qaytim <b>${fmt(extra.change)}</b>` : ''}`, 'ok');
  flushQ(); $('#psq')?.focus();
  return sale;
}
const pay = (kind) => sell(kind);
function payDebt() {
  if (!PS.cart.length) return;
  const total = PS.cart.reduce((s, c) => s + lineSum(c.qty, c.price), 0);
  const names = [...new Set(LS.get('gm_pos_debts', []).filter((d) => d.dir === 'in').map((d) => d.person))].sort();
  openDrawer(`<div class="dr-h"><h2>Qarzga yozish</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
    <div class="ps-total sm"><small>Summa</small><b>${fmt(total)}</b><em>so'm</em></div>
    <form id="df"><label class="lbl">Mijoz ismi</label><input class="inp" id="dn" list="dnl" autocomplete="off" required value="${esc(PS.cust ? PS.cust.name : '')}"><datalist id="dnl">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <label class="lbl">Telefon (ixtiyoriy)</label><input class="inp" id="dp" inputmode="tel">
    <button class="btn primary xl" style="margin-top:12px">Qarzga yozish</button></form>`);
  setTimeout(() => $('#dn').focus(), 60);
  $('#df').onsubmit = (e) => { e.preventDefault(); const n = $('#dn').value.replace(/\s+/g, ' ').trim(); if (!n) return; closeDrawer(); sell('debt', { debtor: n, phone: $('#dp').value.trim() }); };
}
// Bo'lib to'lash: masalan bir qismi QR, qolgani naqd. Naqd ko'p berilsa — qaytim.
function paySplit() {
  if (!PS.cart.length) return;
  const total = PS.cart.reduce((s, c) => s + lineSum(c.qty, c.price), 0);
  const F = [['qr', 'QR (Paynet)'], ['card', 'Plastik karta'], ['debt', 'Nasiya'], ['cash', 'Naqd (mijoz bergan)']];
  openDrawer(`<div class="dr-h"><h2>Bo'lib to'lash</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
    <div class="ps-total sm"><small>Chek summasi</small><b>${fmt(total)}</b><em>so'm</em></div>
    <form id="spf">${F.map(([k, l]) => `<label class="lbl">${l}</label><div class="ps-split"><div class="money sm"><input id="sp_${k}" inputmode="numeric" autocomplete="off" placeholder="0"><span>so'm</span></div><button type="button" class="btn" data-rest="${k}">Qolgani</button></div>`).join('')}
    <div id="spn" hidden><label class="lbl">Nasiya — mijoz ismi</label><input class="inp" id="sp_name" autocomplete="off" style="width:100%"></div>
    <div class="ps-split-st" id="spst"></div>
    <button class="btn primary xl" id="spok" disabled>Sotish</button></form>`);
  const v = (k) => num($('#sp_' + k).value);
  const upd = () => {
    const nonCash = v('qr') + v('card') + v('debt'), cash = v('cash'), left = total - nonCash - cash;
    $('#spn').hidden = !v('debt');
    let msg, ok = false;
    if (nonCash > total) msg = `<b class="neg">QR + karta + nasiya chekdan ko'p: ${fmt(nonCash - total)} so'm ortiq</b>`;
    else if (left > 0) msg = `Yana <b class="neg">${fmt(left)} so'm</b> kerak`;
    else { ok = true; msg = left < 0 ? `Qaytim: <b class="pos">${fmt(-left)} so'm</b>` : '<b class="pos">To\'g\'ri ✓</b>'; }
    $('#spst').innerHTML = msg; $('#spok').disabled = !ok || (v('debt') > 0 && !$('#sp_name').value.trim());
  };
  F.forEach(([k]) => moneyInput($('#sp_' + k), upd));
  $('#sp_name').oninput = upd;
  $$('[data-rest]', $('#drawerCard')).forEach((b) => b.onclick = () => {
    const k = b.dataset.rest; $('#sp_' + k).value = '';
    const others = F.filter(([x]) => x !== k).reduce((s, [x]) => s + v(x), 0);
    const r = Math.max(0, total - others); $('#sp_' + k).value = r ? fmt(r) : ''; upd();
  });
  setTimeout(() => $('#sp_qr').focus(), 80); upd();
  $('#spf').onsubmit = (e) => {
    e.preventDefault(); if ($('#spok').disabled) return;
    const pays = { qr: v('qr'), card: v('card'), debt: v('debt') };
    const change = Math.max(0, v('cash') - (total - pays.qr - pays.card - pays.debt));
    closeDrawer();
    const extra = { pays, change };
    if (pays.debt) { extra.debtor = $('#sp_name').value.replace(/\s+/g, ' ').trim(); }
    sell('mixed', extra);
  };
}
document.addEventListener('keydown', (e) => {
  if (S.page !== 'pos' || !$('#psq') || !$('#drawer').hidden) return;
  if (e.key === 'F1') { e.preventDefault(); $('#psq').focus(); }
  if (e.key === 'F9') { e.preventDefault(); pay('cash'); }
  if (e.key === 'F10') { e.preventDefault(); pay('card'); }
  if (e.key === 'F11') { e.preventDefault(); pay('qr'); }
  if (e.key === 'F8') { e.preventDefault(); paySplit(); }
});
// POS sahifasida skanerlangan kod
async function posScan(code) {
  const p = byBc.get(code);
  if (p) { beep(true); return addCart(p); }
  const w = parseLabel(code);
  if (w) {
    const lp = byId.get(w.id);
    if (!lp) { beep(false); return toast(`Yorliqdagi tovar topilmadi (#${w.id})`, 'err'); }
    beep(true);
    const i = PS.cart.findIndex((x) => x.product_id === lp.id && x.unit === 'kg' && w.kg);
    if (w.kg) PS.cart.push({ product_id: lp.id, name: lp.name_uz, unit: 'kg', price: lp.price, qty: w.qty });
    else { const c = PS.cart.find((x) => x.product_id === lp.id); c ? (c.qty += w.qty) : PS.cart.push({ product_id: lp.id, name: lp.name_uz, unit: lp.unit, price: lp.price, qty: w.qty }); }
    return drawCart();
  }
  if (false && /^7070\d{12}$/.test(code)) {
    try { const r = await api('/api/kassa/scan?code=' + code); if (r.type === 'card') { PS.cust = r.customer; beep(true); toast(`Mijoz: <b>${esc(r.customer.name)}</b> — keshbek shu chekka yoziladi`, 'ok'); drawCart(); return; } }
    catch (e) { beep(false); return toast(esc(e.message), 'err'); }
  }
  if (false && /^55\d{16}$/.test(code)) { toast("Keshbekdan to'lash — Keshbek bo'limida", 'ok'); show('kassa'); return cbScan(code); }
  try { const r = await api('/api/kassa/scan?code=' + code); if (r.type === 'product') { await posReload(); const pp = byId.get(r.product.id); beep(true); return addCart(pp || { ...r.product }); } } catch {}
  beep(false);
  if (can('products')) { toast(`Shtrix-kod <b>${code}</b> bazada yo'q — yangi mahsulot`, 'err'); productForm({ barcode: code }); }
  else toast(`Bu tovar bazada yo'q: ${code}`, 'err');
}

/* ---------- CHEKLAR ---------- */
const RCACHE = {};
function receiptsPage(m) {
  m.innerHTML = `<header class="top"><div><h1>Cheklar</h1><p id="rsum">&nbsp;</p></div>
    <div class="tools"><div class="seg">${[['1', 'Bugun'], ['yest', 'Kecha'], ['7', '7 kun'], ['30', '30 kun']].map(([v, l], i) => `<label><input type="radio" name="rd" value="${v}" ${i === 0 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div></header>
    ${posQf().length ? `<section class="panel" style="margin-bottom:14px"><b class="neg">Server qabul qilmagan cheklar: ${posQf().length}</b> <button class="btn" id="retry">Qayta yuborish</button></section>` : ''}
    <section class="panel"><div class="table ps-rt" id="rtab"><div class="sk-row"></div><div class="sk-row"></div></div></section>`;
  const load = async () => {
    const v = $('input[name=rd]:checked').value;
    if (RCACHE[v]) render(v, RCACHE[v]);
    let items = RCACHE[v] || [];
    try { items = (await api(`/api/kassa/pos/sales?${v === 'yest' ? 'day=yest' : 'days=' + v}`)).items; RCACHE[v] = items; } catch (e) { toast(esc(e.message), 'err'); }
    if (S.page !== 'receipts' || $('input[name=rd]:checked')?.value !== v) return;
    render(v, items);
  };
  const render = (v, items) => {
    const pend = v === '1' ? posQ().map((s) => ({ local: true, id: s.client_id, sold_at: s.sold_at, total: s.items.reduce((a, i) => a + lineSum(i.qty, i.price), 0), payment: s.payment, status: 'pending', staff: { name: S.staff.name }, debtor: s.debtor })).reverse() : [];
    const all = [...pend, ...items];
    const done = items.filter((x) => x.status === 'done');
    $('#rsum').textContent = `${done.length} ta chek · ${fmt(done.reduce((s, x) => s + Number(x.total), 0))} so'm${pend.length ? ` · yuborilmagan ${pend.length}` : ''}`;
    $('#rtab').innerHTML = all.length ? `<div class="tr th"><span>Vaqt</span><span>Chek</span><span>Kassir</span><span>To'lov</span><span class="r">Summa</span><span class="r">Holat</span></div>` + all.map((x) => `<button class="tr" ${x.local ? '' : `data-sale="${x.id}"`}><span>${dt(x.sold_at)}</span><span class="mono">${x.local ? '—' : '#' + x.id}</span><span>${esc(x.staff?.name || '—')}</span><span>${x.local ? PAY[x.payment] || '' : esc(payText(x))}${x.debtor ? ' · ' + esc(x.debtor) : ''}${x.users?.name ? ' · ' + esc(x.users.name) : ''}</span><span class="r"><b style="${x.status === 'canceled' ? 'text-decoration:line-through' : ''}">${fmt(x.total)}</b></span><span class="r">${x.status === 'canceled' ? '<i class="badge spend">Bekor</i>' : x.local ? '<i class="badge adjust">Yuborilmagan</i>' : '<i class="badge earn">Sotilgan</i>'}</span></button>`).join('') : '<div class="empty-s">Chek yo\'q</div>';
  };
  $$('input[name=rd]').forEach((r) => r.onchange = () => load());
  $('#rtab').onclick = (e) => { const b = e.target.closest('[data-sale]'); if (b) openSale(Number(b.dataset.sale)); };
  const rt = $('#retry'); if (rt) rt.onclick = () => { setQ([...posQ(), ...posQf().map(({ err, ...s }) => s)]); LS.set('gm_pos_qf', []); flushQ(); receiptsPage(m); };
  load();
}
async function openSale(id) {
  openDrawer('<div class="spin"></div>');
  try {
    const r = await api('/api/kassa/pos/sales/' + id); const s = r.sale;
    const canC = s.status === 'done' && can('cancel');
    $('#drawerCard').innerHTML = `<div class="dr-h"><h2>Chek #${s.id}</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
      <div class="ps-total sm"><small>${dt(s.sold_at)} · ${esc(payText(s))}${s.status === 'canceled' ? ' · BEKOR QILINGAN' : ''}</small><b>${fmt(s.total)}</b><em>so'm</em></div>
      <dl class="meta"><dt>Kassir</dt><dd>${esc(s.staff?.name || '—')}</dd>${s.users ? `<dt>Keshbek mijozi</dt><dd>${esc(s.users.name)}</dd>` : ''}${s.debtor ? `<dt>Qarzdor</dt><dd>${esc(s.debtor)}</dd>` : ''}${can('see_cost') ? `<dt>Foyda</dt><dd>${fmt(s.total - s.cost_total)} so'm</dd>` : ''}</dl>
      <div class="feed-list">${r.items.map((x) => `<div class="frow"><span class="t"><b>${esc(x.name)}</b><small>${qf(x.qty)} × ${fmt(x.price)}</small></span><span class="a">${fmt(lineSum(x.qty, x.price))}</span></div>`).join('')}</div>
      <div class="two" style="margin-top:14px"><button class="btn" id="rp">Chop etish</button>${canC ? `<button class="btn danger" id="rcx">Bekor qilish</button>` : ''}</div>
      ${s.status === 'done' && !can('cancel') ? '<p class="hint">Chekni bekor qilishga ruxsatingiz yo\'q.</p>' : ''}`;
    $('#rp').onclick = () => printReceipt({ code: '#' + s.id, at: s.sold_at, items: r.items, total: s.total, staff: s.staff?.name, pays: [['Naqd', s.pay_cash], ['Plastik karta', s.pay_card], ['QR (Paynet)', s.pay_qr], ['Nasiya', s.pay_debt]].filter((x) => Number(x[1]) > 0), canceled: s.status === 'canceled', debtor: s.debtor });
    if (canC) $('#rcx').onclick = async () => {
      if (!confirm('Chek bekor qilinsinmi? Tovarlar omborga qaytadi.')) return;
      try { const x = await api(`/api/kassa/pos/sales/${s.id}/cancel`, { method: 'POST' }); toast('Chek bekor qilindi' + (x.note ? '. ' + esc(x.note) : ''), x.note ? 'err' : 'ok'); closeDrawer(); posReload(true); if (S.page === 'receipts') receiptsPage($('#main')); }
      catch (e) { toast(esc(e.message), 'err'); }
    };
  } catch (e) { $('#drawerCard').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}

/* ---------- QABUL ---------- */
function receivePage(m) {
  const R = LS.get('gm_recv', { firm: '', rows: [] });
  const save = () => LS.set('gm_recv', R);
  m.innerHTML = `<header class="top"><div><h1>Tovar qabul qilish</h1><p>Yuk kelganda skanerlang, sonini va narxini yozing. «Saqlash»da qoldiq oshadi.</p></div>
    <div class="tools"><input class="inp" id="rf" list="rfl" placeholder="Yetkazib beruvchi" value="${esc(R.firm)}" style="width:240px;margin:0"><datalist id="rfl">${suppliers().map((x) => `<option value="${esc(x)}">`).join('')}</datalist><button class="btn" id="rall">Uning tovarlari</button><label class="search">${I.search}<input id="rq" placeholder="Skanerlang yoki nomini yozing" autocomplete="off"></label></div></header>
    <div class="ps-res inline" id="rres"></div>
    <section class="panel"><div id="rlist"></div></section>`;
  const draw = () => {
    const tot = R.rows.reduce((s, r) => s + (Number(r.qty) || 0) * (Number(r.cost) || 0), 0);
    $('#rlist').innerHTML = R.rows.length ? `<div class="ps-in th"><span>Tovar</span><span class="r">Hozir</span><span class="r">Keldi</span>${can('see_cost') ? '<span class="r">Kelish narxi</span>' : ''}<span class="r">Sotish narxi</span><span></span></div>` + R.rows.map((r, i) => { const p = byId.get(r.product_id) || {}; return `<div class="ps-in"><span><b>${esc(r.name)}</b></span><span class="r muted">${qf(p.stock || 0)}</span>
      <span class="r"><input class="inp" data-i="${i}" data-k="qty" inputmode="decimal" value="${esc(r.qty)}"></span>${can('see_cost') ? `<span class="r"><input class="inp" data-i="${i}" data-k="cost" inputmode="numeric" value="${esc(r.cost)}"></span>` : ''}
      <span class="r"><input class="inp" data-i="${i}" data-k="price" inputmode="numeric" value="${esc(r.price)}"></span><span class="r"><button class="icon-btn" data-rm="${i}">${I.x}</button></span></div>`; }).join('')
      + `<div class="ps-foot">${can('see_cost') ? `<div><small class="muted">Jami (kelish narxida)</small><b class="big">${fmt(tot)} so'm</b></div>` : '<div></div>'}<label class="ps-rc"><input type="checkbox" id="rdebt"><span>Firmaga qarzga yozilsin</span></label><button class="btn" id="rclr">Tozalash</button><button class="btn primary" id="rsave">Saqlash: omborga qo'shish</button></div>`
      : '<div class="empty-s">Ro\'yxat bo\'sh. Kelgan tovarni skanerlang.</div>';
    const rs = $('#rsave'); if (!rs) return;
    rs.onclick = async () => {
      const items = R.rows.filter((r) => Number(String(r.qty).replace(',', '.')) > 0).map((r) => ({ product_id: r.product_id, qty: String(r.qty).replace(',', '.'), cost: num(r.cost) || null, price: num(r.price) || null }));
      if (!items.length) return toast('Miqdorlarni kiriting', 'err');
      if (!confirm(`${items.length} xil tovar omborga qo'shilsinmi?`)) return;
      rs.disabled = true;
      try { const x = await api('/api/kassa/pos/receive', { method: 'POST', body: { items, firm: R.firm, debt: $('#rdebt').checked } }); toast(`${x.updated} xil tovar omborga qo'shildi`, 'ok'); R.rows = []; save(); posReload(true).then(draw); }
      catch (e) { toast(esc(e.message), 'err'); rs.disabled = false; }
    };
    $('#rclr').onclick = () => { if (confirm("Ro'yxat tozalansinmi?")) { R.rows = []; save(); draw(); } };
  };
  $('#rlist').onchange = (e) => { const t = e.target; if (t.dataset.i != null) { R.rows[t.dataset.i][t.dataset.k] = t.value; save(); draw(); } };
  $('#rlist').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { R.rows.splice(b.dataset.rm, 1); save(); draw(); } };
  $('#rf').oninput = () => { R.firm = $('#rf').value; save(); };
  $('#rall').onclick = () => { const f = $('#rf').value.trim(); const l = PS.prods.filter((p) => f && (p.supplier || '') === f); if (!l.length) return toast(f ? "Bu yetkazuvchining tovarlari yo'q" : 'Yetkazib beruvchini tanlang', 'err'); l.forEach((p) => { if (!R.rows.find((x) => x.product_id === p.id)) R.rows.push({ product_id: p.id, name: p.name_uz, qty: '', cost: p.cost || '', price: p.price || '' }); }); save(); draw(); };
  const add = (p) => {
    const r = R.rows.find((x) => x.product_id === p.id);
    if (r) r.qty = (Number(r.qty) || 0) + (p.unit === 'kg' ? 0 : 1);
    else R.rows.unshift({ product_id: p.id, name: p.name_uz, qty: p.unit === 'kg' ? '' : 1, cost: p.cost || '', price: p.price || '' });
    save(); draw();
  };
  $('#rq').oninput = () => { const q = $('#rq').value.trim().toLowerCase(); $('#rres').innerHTML = q.length < 2 ? '' : PS.prods.filter((p) => p.name_uz.toLowerCase().includes(q)).slice(0, 10).map((p) => `<button class="chip" data-pid="${p.id}">${esc(p.name_uz)}</button>`).join(''); };
  $('#rres').onclick = (e) => { const b = e.target.closest('[data-pid]'); if (b) { add(byId.get(Number(b.dataset.pid))); $('#rq').value = ''; $('#rres').innerHTML = ''; } };
  PAGE_SCAN.receive = (code) => { const p = byBc.get(code); if (p) { beep(true); add(p); } else { beep(false); if (can('products')) productForm({ barcode: code }); else toast("Bazada yo'q: " + code, 'err'); } };
  draw();
}

/* ---------- INVENTARIZATSIYA ---------- */
function inventoryPage(m) {
  let INV = LS.get('gm_inv', null);
  const save = () => LS.set('gm_inv', INV);
  if (!INV) {
    m.innerHTML = `<header class="top"><div><h1>Inventarizatsiya</h1><p>Tovarni skanerlab sanaysiz — dastur bazadagi va haqiqiy qoldiqni solishtiradi</p></div></header>
      <section class="panel form" style="max-width:640px"><p>Har skanerlash <b>+1</b>. Kg tovar uchun og'irlikni yozasiz. Oxirida kamomad summasini ko'rasiz va qoldiqlar to'g'rilanadi. Sanalmagan tovarlar o'zgarmaydi.</p>
      <p class="hint">Maslahat: do'kon yopiq paytda qiling, sanash paytida sotuv qilmang.</p><button class="btn primary xl" id="ist">Sanashni boshlash</button></section>`;
    $('#ist').onclick = () => { INV = { start: new Date().toISOString(), c: {} }; save(); inventoryPage(m); };
    PAGE_SCAN.inventory = null; return;
  }
  m.innerHTML = `<header class="top"><div><h1>Sanash</h1><p>${dt(INV.start)} dan boshlangan</p></div>
    <div class="tools"><label class="search">${I.search}<input id="iq" placeholder="Skanerlang yoki nomini yozing" autocomplete="off"></label><button class="btn danger" id="icx">Bekor qilish</button><button class="btn primary" id="ifin">Yakunlash</button></div></header>
    <div class="ps-res inline" id="ires"></div><div class="kpis ps-k3" id="ik"></div><section class="panel"><div id="ilist"></div></section>`;
  const rows = () => Object.entries(INV.c).map(([id, c]) => { const p = byId.get(Number(id)) || { name_uz: '?', stock: 0, cost: 0 }; const d = Math.round((c - Number(p.stock)) * 1000) / 1000; return { id: Number(id), p, c, d, v: Math.round(d * (Number(p.cost) || 0)) }; });
  const draw = () => {
    const r = rows(), short = r.filter((x) => x.d < 0).reduce((s, x) => s + x.v, 0), over = r.filter((x) => x.d > 0).reduce((s, x) => s + x.v, 0);
    $('#ik').innerHTML = `<div class="kpi"><small>Sanalgan</small><b>${r.length}<em> xil</em></b></div><div class="kpi neg"><small>Kamomad (sanalganlar bo'yicha)</small><b>${can('see_cost') ? fmt(-short) : '—'}<em> so'm</em></b></div><div class="kpi pos"><small>Ortiqcha</small><b>${can('see_cost') ? fmt(over) : '—'}<em> so'm</em></b></div>`;
    $('#ilist').innerHTML = r.length ? `<div class="ps-in th"><span>Tovar</span><span class="r">Bazada</span><span class="r">Sanaldi</span><span class="r">Farq</span><span class="r">Summa</span><span></span></div>` + r.sort((a, b) => a.v - b.v).map((x) => `<div class="ps-in"><span><b>${esc(x.p.name_uz)}</b></span><span class="r">${qf(x.p.stock)}</span><span class="r"><input class="inp" data-id="${x.id}" inputmode="decimal" value="${qf(x.c)}"></span><span class="r">${x.d === 0 ? '<i class="badge earn">0</i>' : `<i class="badge ${x.d < 0 ? 'spend' : 'earn'}">${x.d > 0 ? '+' : ''}${qf(x.d)}</i>`}</span><span class="r">${can('see_cost') ? fmt(x.v) : '—'}</span><span class="r"><button class="icon-btn" data-rm="${x.id}">${I.x}</button></span></div>`).join('') : '<div class="empty-s">Hali hech narsa sanalmadi. Tovarni skanerlang.</div>';
  };
  const add = (p) => {
    if (p.unit === 'kg') { const v = Number(String(prompt(`${p.name_uz}: necha kg?`, INV.c[p.id] ?? '') || '').replace(',', '.')); if (!(v >= 0)) return; INV.c[p.id] = v; }
    else INV.c[p.id] = (INV.c[p.id] || 0) + 1;
    save(); draw();
  };
  $('#ilist').onchange = (e) => { const t = e.target; if (t.dataset.id) { const v = Number(String(t.value).replace(',', '.')); if (v >= 0) INV.c[t.dataset.id] = v; save(); draw(); } };
  $('#ilist').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { delete INV.c[b.dataset.rm]; save(); draw(); } };
  $('#iq').oninput = () => { const q = $('#iq').value.trim().toLowerCase(); $('#ires').innerHTML = q.length < 2 ? '' : PS.prods.filter((p) => p.name_uz.toLowerCase().includes(q)).slice(0, 10).map((p) => `<button class="chip" data-pid="${p.id}">${esc(p.name_uz)}</button>`).join(''); };
  $('#ires').onclick = (e) => { const b = e.target.closest('[data-pid]'); if (b) { add(byId.get(Number(b.dataset.pid))); $('#iq').value = ''; $('#ires').innerHTML = ''; } };
  $('#icx').onclick = () => { if (confirm('Sanash bekor qilinsinmi?')) { LS.set('gm_inv', null); inventoryPage(m); } };
  $('#ifin').onclick = async () => {
    const items = Object.entries(INV.c).map(([id, c]) => ({ product_id: Number(id), counted: c }));
    if (!items.length) return toast('Hech narsa sanalmagan', 'err');
    if (!confirm(`${items.length} xil tovarning qoldig'i haqiqiy songa to'g'rilanadi. Davom etilsinmi?`)) return;
    try {
      const r = await api('/api/kassa/pos/count', { method: 'POST', body: { items } });
      const short = r.items.filter((x) => x.diff < 0).reduce((s, x) => s + Number(x.value), 0);
      LS.set('gm_inv', null); await posReload(true);
      m.innerHTML = `<header class="top"><div><h1>Inventarizatsiya yakunlandi</h1><p>${r.items.length} xil tovar · ${r.items.filter((x) => Number(x.diff) !== 0).length} tasida farq bor</p></div></header>
        <div class="kpis ps-k3"><div class="kpi neg"><small>Kamomad</small><b>${can('see_cost') ? fmt(-short) : '—'}<em> so'm</em></b></div></div>
        <section class="panel"><div class="ps-in th"><span>Tovar</span><span class="r">Bazada edi</span><span class="r">Sanaldi</span><span class="r">Farq</span><span class="r">Summa</span><span></span></div>${r.items.filter((x) => Number(x.diff) !== 0).map((x) => `<div class="ps-in"><span><b>${esc(x.name)}</b></span><span class="r">${qf(x.was)}</span><span class="r">${qf(x.counted)}</span><span class="r">${qf(x.diff)}</span><span class="r">${can('see_cost') ? fmt(x.value) : '—'}</span><span></span></div>`).join('') || '<div class="empty-s">Hammasi to\'g\'ri chiqdi</div>'}</section>
        <button class="btn" onclick="this.closest('.main')" id="again" style="margin-top:14px">Yangi sanash</button>`;
      $('#again').onclick = () => inventoryPage(m);
    } catch (e) { toast(esc(e.message), 'err'); }
  };
  PAGE_SCAN.inventory = (code) => { const p = byBc.get(code); if (p) { beep(true); add(p); } else { beep(false); toast("Bazada yo'q: " + code, 'err'); } };
  draw();
}

/* ---------- QARZLAR ---------- */
async function debtsPage(m) {
  m.innerHTML = `<header class="top"><div><h1>Qarzlar</h1><p id="dsum">&nbsp;</p></div>
    <div class="tools"><label class="search">${I.search}<input id="dq" placeholder="Ism bo'yicha" autocomplete="off"></label>${can('debts') ? `<button class="btn primary" id="dadd">${I.plus} Yangi yozuv</button>` : ''}</div></header>
    <div class="sgrid"><section class="panel"><div class="panel-h"><h2>Mijozlar menga qarzdor</h2><b id="din"></b></div><div id="dlin"></div></section>
    <section class="panel"><div class="panel-h"><h2>Men optomchilarga qarzdorman</h2><b id="dout"></b></div><div id="dlout"></div></section></div>`;
  let rows = LS.get('gm_pos_debts', []);
  try { rows = (await api('/api/kassa/pos/debts')).items; LS.set('gm_pos_debts', rows); } catch (e) { toast(esc(e.message), 'err'); }
  const people = () => { const mp = new Map(); rows.forEach((r) => { const k = r.dir + '|' + r.person.trim().toLowerCase(); const p = mp.get(k) || { name: r.person, dir: r.dir, phone: r.phone, bal: 0, last: r.created_at }; p.bal += (r.kind === 'pay' ? -1 : 1) * Number(r.amount); if (!p.phone && r.phone) p.phone = r.phone; mp.set(k, p); }); return [...mp.values()].filter((p) => Math.round(p.bal) !== 0); };
  const draw = () => {
    const q = $('#dq').value.trim().toLowerCase(); const all = people();
    for (const dir of ['in', 'out']) {
      const l = all.filter((p) => p.dir === dir && (!q || p.name.toLowerCase().includes(q))).sort((a, b) => b.bal - a.bal);
      $('#d' + dir).textContent = fmt(l.reduce((s, p) => s + p.bal, 0)) + " so'm";
      $('#dl' + dir).innerHTML = l.length ? l.map((p) => `<div class="frow"><span class="t"><b>${esc(p.name)}</b><small>${esc(p.phone || '')} · ${dt(p.last)}</small></span><span class="a"><b>${fmt(p.bal)}</b>${can('debts') ? `<button class="btn" data-pay="${esc(p.name)}" data-dir="${dir}" style="height:36px;margin-top:4px">${dir === 'in' ? 'Qaytardi' : 'Qaytardim'}</button>` : ''}</span></div>`).join('') : '<div class="empty-s">Yo\'q</div>';
    }
  };
  $('#dq').oninput = draw;
  const form = (v) => {
    openDrawer(`<div class="dr-h"><h2>${v.kind === 'pay' ? (v.dir === 'in' ? 'Qarz qaytarildi' : 'Qarzni qaytardim') : 'Yangi qarz'}</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
      <form id="dfm">${v.kind === 'pay' ? `<p><b>${esc(v.person)}</b></p>` : `<div class="seg" style="margin-bottom:12px"><label><input type="radio" name="dd" value="in" checked><span>Mijoz menga qarz</span></label><label><input type="radio" name="dd" value="out"><span>Men optomchiga qarz</span></label></div>
      <label class="lbl">Ism</label><input class="inp" id="dpn" required><label class="lbl">Telefon</label><input class="inp" id="dph">`}
      <label class="lbl">Summa</label><div class="money sm"><input id="dam" inputmode="numeric" required><span>so'm</span></div>
      <label class="lbl">Izoh</label><input class="inp" id="dnt"><button class="btn primary xl">Saqlash</button></form>`);
    moneyInput($('#dam'));
    $('#dfm').onsubmit = async (e) => {
      e.preventDefault();
      const body = v.kind === 'pay' ? { person: v.person, dir: v.dir, kind: 'pay' } : { person: $('#dpn').value, phone: $('#dph').value, dir: $('input[name=dd]:checked').value, kind: 'debt' };
      body.amount = num($('#dam').value); body.note = $('#dnt').value;
      try { await api('/api/kassa/pos/debts', { method: 'POST', body }); toast('Saqlandi', 'ok'); closeDrawer(); debtsPage(m); } catch (err) { toast(esc(err.message), 'err'); }
    };
  };
  m.onclick = (e) => { const b = e.target.closest('[data-pay]'); if (b) form({ kind: 'pay', person: b.dataset.pay, dir: b.dataset.dir }); };
  const da = $('#dadd'); if (da) da.onclick = () => form({ kind: 'debt' });
  draw();
}

/* ---------- HISOBOT ---------- */
const REPC = {};
async function reportPage(m) {
  m.innerHTML = `<header class="top"><div><h1>Hisobot</h1><p>Sotuv, foyda va ombor</p></div><div class="tools"><button class="btn" id="pdfDl">${I.down} PDF yuklab olish</button><button class="btn" id="pdfTg">${I.tg} Telegramga yuborish</button><div class="seg">${[['1', 'Bugun'], ['7', '7 kun'], ['30', '30 kun']].map(([v, l], i) => `<label><input type="radio" name="rp" value="${v}" ${i === 0 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div></header><div id="rep"><div class="spin"></div></div>`;
  const load = async (cached) => {
    try {
      const days = $('input[name=rp]:checked').value;
      const r = cached || await api('/api/kassa/pos/report?days=' + days); REP = { data: r, days }; REPC[days] = r;
      if (S.page !== 'report' || $('input[name=rp]:checked')?.value !== days) return;
      const max = Math.max(1, ...r.days.map((d) => d.sum));
      $('#rep').innerHTML = `<div class="kpis">
        <div class="kpi"><small>Savdo</small><b>${fmt(r.total)}<em> so'm</em></b></div>
        <div class="kpi pos"><small>Foyda</small><b>${r.profit == null ? '—' : fmt(r.profit)}<em> ${r.profit != null && r.total ? Math.round(r.profit / r.total * 100) + '%' : ''}</em></b></div>
        <div class="kpi"><small>Cheklar</small><b>${r.count}<em> · o'rtacha ${fmt(r.count ? r.total / r.count : 0)}</em></b></div>
        <div class="kpi"><small>Ombordagi tovar (kelish narxida)</small><b>${r.stock_value == null ? '—' : fmt(r.stock_value)}<em> so'm</em></b></div></div>
        <div class="kpis ps-k4">
        <div class="kpi pos"><small>Naqd — kassada bo'lishi kerak</small><b>${fmt(r.pay.cash)}<em> so'm</em></b></div>
        <div class="kpi"><small>Plastik karta (terminal)</small><b>${fmt(r.pay.card)}<em> so'm</em></b></div>
        <div class="kpi"><small>QR (Paynet)</small><b>${fmt(r.pay.qr)}<em> so'm</em></b></div>
        <div class="kpi neg"><small>Nasiyaga berildi</small><b>${fmt(r.pay.debt)}<em> so'm</em></b></div>
        </div>
        <p class="hint">Kun oxirida solishtiring: kassadagi naqd pulni sanang, terminal chekidagi summani «Plastik karta» bilan, Paynet ilovasidagi tushumni «QR (Paynet)» bilan.</p>
        ${r.no_cost ? `<p class="hint">${r.no_cost} ta mahsulotda kelish narxi yozilmagan — foyda to'liq hisoblanmaydi.</p>` : ''}
        <div class="sgrid">
          <section class="panel"><h2>Eng ko'p pul keltirgan tovarlar</h2><div class="ps-in th"><span>Tovar</span><span class="r">Soni</span><span class="r">Savdo</span><span class="r">Foyda</span><span></span><span></span></div>${r.top.map((x) => `<div class="ps-in"><span>${esc(x.name)}</span><span class="r">${qf(x.qty)}</span><span class="r"><b>${fmt(x.sum)}</b></span><span class="r">${x.profit == null ? '—' : fmt(x.profit)}</span><span></span><span></span></div>`).join('') || '<div class="empty-s">Sotuv yo\'q</div>'}</section>
          <section class="panel"><h2>Kunlar</h2><div class="ps-in th ps-days"><span>Kun</span><span class="r">Naqd</span><span class="r">Karta</span><span class="r">QR</span><span class="r">Nasiya</span><span class="r">Jami</span></div>${r.days.slice().reverse().map((d) => `<div class="ps-in ps-days"><span>${d.day.slice(8)}.${d.day.slice(5, 7)}</span><span class="r">${fmt(d.cash)}</span><span class="r">${fmt(d.card)}</span><span class="r">${fmt(d.qr)}</span><span class="r">${fmt(d.debt)}</span><span class="r"><b>${fmt(d.sum)}</b></span></div>`).join('') || '<div class="empty-s">—</div>'}
            <h2 style="margin-top:18px">Kassirlar</h2>${r.staff.map((s) => `<div class="frow"><span class="t"><b>${esc(s.name)}</b><small>${s.n} ta chek</small></span><span class="a">${fmt(s.sum)}</span></div>`).join('')}
            <h2 style="margin-top:18px">Kam qolgan tovarlar</h2>${r.low.map((x) => `<div class="frow"><span class="t"><b>${esc(x.name)}</b></span><span class="a ${x.stock <= 0 ? 'neg' : ''}">${qf(x.stock)} ${x.unit}</span></div>`).join('') || '<div class="empty-s">Yo\'q</div>'}</section></div>`;
    } catch (e) { $('#rep').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  };
  const go = () => { const d = $('input[name=rp]:checked').value; if (REPC[d]) load(REPC[d]); load(); };
  $$('input[name=rp]').forEach((x) => x.onchange = go);
  $('#pdfDl').onclick = async () => { try { const { doc, name } = await reportPdf(); doc.save(name); } catch (e) { toast(esc(e.message), 'err'); } };
  $('#pdfTg').onclick = async () => {
    const b = $('#pdfTg'); b.disabled = true;
    try { const { doc, name } = await reportPdf(); const data = doc.output('datauristring').split(',')[1]; await api('/api/kassa/pos/report-pdf', { method: 'POST', body: { name, data } }); toast('PDF Telegramga yuborildi (admin bot)', 'ok'); }
    catch (e) { toast(esc(e.message), 'err'); } finally { b.disabled = false; }
  };
  go();
}

/* ---------- XODIMLAR ---------- */
async function staffPage(m) {
  m.innerHTML = `<header class="top"><div><h1>Xodimlar</h1><p>Har bir xodim o'z PIN kodi bilan kiradi. Ruxsatlarni shu yerda yoqasiz.</p></div><div class="tools"><button class="btn primary" id="sadd">${I.plus} Yangi xodim</button></div></header><section class="panel"><div class="table" id="stab"><div class="spin"></div></div></section>`;
  let r;
  try { r = await api('/api/kassa/staff/all'); } catch (e) { $('#stab').innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
  $('#stab').innerHTML = r.items.map((s) => `<button class="tr ps-st ${s.active ? '' : 'off'}" data-st="${s.id}"><span class="who"><i class="ava sm">${esc(initials(s.name))}</i><b>${esc(s.name)}</b></span><span>${s.role === 'owner' ? 'Egasi — hamma ruxsat' : Object.keys(s.perms).filter((k) => s.perms[k]).map((k) => r.perms[k]).join(', ') || 'Faqat sotish'}</span><span class="r">${s.active ? '<i class="badge earn">Faol</i>' : '<i class="badge spend">O\'chirilgan</i>'}</span></button>`).join('');
  const form = (s) => {
    const v = s || { name: '', role: 'cashier', perms: { cashback: true, debts: true }, active: true };
    openDrawer(`<div class="dr-h"><h2>${s ? esc(s.name) : 'Yangi xodim'}</h2><button class="icon-btn" data-dclose>${I.x}</button></div>
      <form id="sf"><label class="lbl">Ism</label><input class="inp" id="sn" required maxlength="40" value="${esc(v.name)}">
      <label class="lbl">${s ? 'Yangi PIN (o\'zgartirmasangiz bo\'sh qoldiring)' : 'PIN kod (4–6 raqam)'}</label><input class="inp" id="sp" inputmode="numeric" type="password" maxlength="6" ${s ? '' : 'required'}>
      <label class="lbl">Lavozim</label><div class="seg" style="margin-bottom:12px"><label><input type="radio" name="sr" value="cashier" ${v.role !== 'owner' ? 'checked' : ''}><span>Kassir</span></label><label><input type="radio" name="sr" value="owner" ${v.role === 'owner' ? 'checked' : ''}><span>Egasi</span></label></div>
      <div id="sperm"><label class="lbl">Ruxsatlar (sotish hammaga ochiq)</label><div class="checks col">${Object.entries(r.perms).map(([k, l]) => `<label><input type="checkbox" name="pm" value="${k}" ${v.perms[k] ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></div>
      ${s ? `<div class="checks"><label><input type="checkbox" id="sa" ${v.active ? 'checked' : ''}><span>Faol (kira oladi)</span></label></div>` : ''}
      <button class="btn primary xl" style="margin-top:12px">Saqlash</button></form>`);
    const tog = () => { $('#sperm').hidden = $('input[name=sr]:checked').value === 'owner'; }; $$('input[name=sr]').forEach((x) => x.onchange = tog); tog();
    $('#sf').onsubmit = async (e) => {
      e.preventDefault();
      const body = { name: $('#sn').value, role: $('input[name=sr]:checked').value, perms: Object.fromEntries($$('input[name=pm]:checked').map((x) => [x.value, true])) };
      if ($('#sp').value) body.pin = $('#sp').value;
      if (s) body.active = $('#sa').checked;
      try { await api(s ? '/api/kassa/staff/' + s.id : '/api/kassa/staff', { method: s ? 'PATCH' : 'POST', body }); toast('Saqlandi', 'ok'); closeDrawer(); staffPage(m); } catch (err) { toast(esc(err.message), 'err'); }
    };
  };
  $('#sadd').onclick = () => form(null);
  $('#stab').onclick = (e) => { const b = e.target.closest('[data-st]'); if (b) form(r.items.find((x) => x.id === Number(b.dataset.st))); };
}

/* ---------- Kassa sozlamalari (printer) ---------- */
function posSettingsPanel() {
  const st = PSET();
  return `<section class="panel form"><h2>Chek printeri</h2>
    <label class="lbl">Do'kon nomi (chekda)</label><input class="inp" id="pshop" value="${esc(st.shop)}">
    <label class="lbl">Qog'oz kengligi</label><div class="seg" style="margin-bottom:12px"><label><input type="radio" name="ppw" value="80" ${st.pw != 58 ? 'checked' : ''}><span>80 mm</span></label><label><input type="radio" name="ppw" value="58" ${st.pw == 58 ? 'checked' : ''}><span>58 mm</span></label></div>
    <label class="lbl">Chek pastidagi yozuv</label><input class="inp" id="pfoot" value="${esc(st.foot)}">
    <div class="two"><button class="btn primary" id="psv">Saqlash</button><button class="btn" id="ptest">Sinov chek</button></div>
    <p class="hint">Chek oynasiz chiqishi uchun Chrome'ni <span class="mono">--kiosk-printing</span> bilan oching (README'da yo'riqnoma).</p></section>`;
}
function bindPosSettings() {
  const save = () => { LS.set('gm_pos_set', { shop: $('#pshop').value, pw: Number($('input[name=ppw]:checked').value), foot: $('#pfoot').value }); };
  $('#psv').onclick = () => { save(); toast('Saqlandi', 'ok'); };
  $('#ptest').onclick = () => { save(); printReceipt({ code: 'TEST', at: new Date(), items: [{ name: 'Sinov tovar', qty: 1, price: 1000 }], total: 1000, staff: S.staff?.name }); };
}

/* ---------- Yorliqlar (narx va tarozi yorlig'i, shtrix-kod bilan) ---------- */
// EAN-13. Ichki yorliq kodi: 22 + mahsulot ID (5) + gramm (5) + nazorat — og'irlikli; 23 + ID + dona soni — donali.
// Shu standart tarozilar ham ishlatadi, shuning uchun keyin tarozi ulanganda uning yorlig'i ham o'qiladi.
const EAN = { L: ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],
  G: ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'],
  R: ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'],
  P: ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'] };
const eanCheck = (d12) => String((10 - [...d12].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0) % 10) % 10);
const eanOk = (c) => /^\d{13}$/.test(c) && eanCheck(c.slice(0, 12)) === c[12];
function eanSvg(code, h = 46) {
  const par = EAN.P[code[0]]; let bits = '101';
  for (let i = 1; i <= 6; i++) bits += EAN[par[i - 1]][code[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += EAN.R[code[i]];
  bits += '101';
  let x = 0, d = '';
  for (const b of bits) { if (b === '1') d += `M${x} 0h1v${h}h-1z`; x++; }
  return `<svg viewBox="-6 0 ${bits.length + 12} ${h}" width="100%" preserveAspectRatio="none" style="display:block;height:11mm" shape-rendering="crispEdges"><rect x="-6" width="${bits.length + 12}" height="${h}" fill="#fff"/><path d="${d}" fill="#000" stroke="none"/></svg><div class="lb-c">${code}</div>`;
}
function labelCode(p, qty, kg) {
  const id = String(p.id).padStart(5, '0').slice(-5);
  const v = String(Math.round(kg ? qty * 1000 : qty)).padStart(5, '0').slice(-5);
  const d12 = (kg ? '22' : '23') + id + v; return d12 + eanCheck(d12);
}
function parseLabel(code) {
  if (!/^2[23]\d{11}$/.test(code) || !eanOk(code)) return null;
  const id = Number(code.slice(2, 7)), v = Number(code.slice(7, 12)); if (!v) return null;
  return code[1] === '2' ? { id, kg: true, qty: v / 1000 } : { id, kg: false, qty: v };
}
const LSIZE = () => LS.get('gm_lbl_size', '58x40');
function labelHtml(p, qty, mode) {
  const kg = p.unit === 'kg';
  if (mode === 'shelf') {
    const code = p.barcode && eanOk(p.barcode) ? p.barcode : labelCode(p, 1, false);
    return `<div class="lb"><div class="lb-n">${esc(p.name_uz)}</div><div class="lb-big">${fmt(p.price)}<small> so'm${kg ? '/kg' : ''}</small></div>${eanSvg(code, 40)}</div>`;
  }
  const code = labelCode(p, qty, kg);
  return `<div class="lb"><div class="lb-n">${esc(p.name_uz)}</div><div class="lb-r"><span>${kg ? qf(qty) + ' kg' : qty + ' dona'} × ${fmt(p.price)}</span><b>${fmt(lineSum(qty, p.price))} so'm</b></div>${eanSvg(code, 40)}<div class="lb-d">${esc(PSET().shop)} · ${new Date().toLocaleDateString('ru-RU')}</div></div>`;
}
function printLabels(html, copies) {
  const [w, h] = LSIZE().split('x').map(Number);
  let el = $('#rcpt'); if (!el) { el = document.createElement('div'); el.id = 'rcpt'; document.body.appendChild(el); }
  el.innerHTML = Array.from({ length: copies }, () => `<div class="lbp" style="width:${w - 4}mm;height:${h - 3}mm">${html}</div>`).join('');
  el.style.cssText = '';
  let pg = $('#pgsz'); if (!pg) { pg = document.createElement('style'); pg.id = 'pgsz'; document.head.appendChild(pg); }
  pg.textContent = `@page{size:${w}mm ${h}mm;margin:0} #rcpt{padding:1.5mm 2mm!important}`;
  setTimeout(doPrint, 60);
}
let LBL = null;
function labelsPage(m) {
  m.innerHTML = `<header class="top"><div><h1>Yorliqlar</h1><p>Tuxum, piyoz kabi tovarga og'irligi/soni va shtrix-kodi bilan yorliq. Kassada skanerlansa — o'zi savatga tushadi.</p></div>
    <div class="tools"><label class="search">${I.search}<input id="lq" placeholder="Tovar nomi yoki skanerlang" autocomplete="off"></label></div></header>
    <div class="ps-res inline" id="lres"></div><div class="sgrid" id="lbody"><section class="panel"><div class="empty-s">Tovarni tanlang: nomini yozing yoki skanerlang</div></section></div>`;
  $('#lq').oninput = () => { const q = $('#lq').value.trim().toLowerCase(); $('#lres').innerHTML = q.length < 2 ? '' : PS.prods.filter((p) => p.name_uz.toLowerCase().includes(q)).slice(0, 12).map((p) => `<button class="chip" data-pid="${p.id}">${esc(p.name_uz)}</button>`).join(''); };
  $('#lres').onclick = (e) => { const b = e.target.closest('[data-pid]'); if (b) { labelPick(byId.get(Number(b.dataset.pid))); $('#lq').value = ''; $('#lres').innerHTML = ''; } };
  PAGE_SCAN.labels = (code) => { const p = byBc.get(code) || (parseLabel(code) && byId.get(parseLabel(code).id)); beep(Boolean(p)); p ? labelPick(p) : toast("Bazada yo'q: " + code, 'err'); };
  if (LBL) labelPick(LBL);
}
function labelPick(p) {
  if (!p || !$('#lbody')) return; LBL = p;
  const kg = p.unit === 'kg';
  $('#lbody').innerHTML = `<section class="panel form"><h2>${esc(p.name_uz)}</h2><p class="hint" style="margin-top:2px">${fmt(p.price)} so'm / ${kg ? 'kg' : 'dona'}</p>
    <div class="seg" style="margin:6px 0 14px"><label><input type="radio" name="lm" value="sale" checked><span>${kg ? "Tortilgan tovar" : 'Soni bilan'}</span></label><label><input type="radio" name="lm" value="shelf"><span>Javon narxi</span></label></div>
    <div id="lqty"><label class="lbl">${kg ? "Og'irligi (masalan 1.250 yoki 1250 gramm)" : 'Soni (masalan 10 ta tuxum)'}</label><input class="inp" id="lv" inputmode="decimal" value="${kg ? '' : '10'}" style="width:100%"></div>
    <div class="two" style="margin-top:12px"><div><label class="lbl">Nusxa</label><input class="inp" id="lc" inputmode="numeric" value="1" style="width:100%"></div>
    <div><label class="lbl">Yorliq o'lchami</label><select id="ls" class="inp" style="width:100%">${['58x40', '58x30', '40x30', '50x30', '60x40'].map((x) => `<option ${LSIZE() === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
    <button class="btn primary xl" id="lpr" style="margin-top:16px">Chop etish</button>
    <p class="hint">Yorliq printeri sozlamasi — «Sozlamalar»da.</p></section>
    <section class="panel"><h2>Ko'rinishi</h2><div class="lb-prev" id="lprev"></div></section>`;
  const val = () => { const t = String($('#lv').value).replace(',', '.'); const v = parseFloat(t); if (!(v > 0)) return 0; return kg ? (/\./.test(t) ? v : v >= 20 ? v / 1000 : v) : Math.round(v); };
  const mode = () => $('input[name=lm]:checked').value;
  const draw = () => { $('#lqty').hidden = mode() === 'shelf'; const q = val(); $('#lprev').innerHTML = mode() === 'shelf' || q ? labelHtml(p, q, mode()) : '<div class="empty-s">Og\'irlikni yozing</div>'; const [w, h] = $('#ls').value.split('x'); $('#lprev').style.cssText = `width:${w * 4}px;height:${h * 4}px`; };
  $('#lv').oninput = draw; $$('input[name=lm]').forEach((r) => r.onchange = draw);
  $('#ls').onchange = () => { LS.set('gm_lbl_size', $('#ls').value); draw(); };
  $('#lpr').onclick = () => { if (mode() !== 'shelf' && !val()) return toast(kg ? "Og'irlikni yozing" : 'Sonini yozing', 'err'); printLabels(labelHtml(p, val(), mode()), Math.max(1, Math.min(50, num($('#lc').value) || 1))); };
  draw(); setTimeout(() => $('#lv').focus(), 60);
}

/* ---------- Hisobot PDF ---------- */
let REP = null;
function loadScript(src) { return new Promise((ok, no) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error("PDF kutubxonasi yuklanmadi (internet?)")); document.head.appendChild(s); }); }
async function reportPdf() {
  if (!REP) throw new Error('Avval hisobot yuklansin');
  await loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
  await loadScript('https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js');
  const { jsPDF } = window.jspdf; const d = new jsPDF({ unit: 'mm', format: 'a4' });
  const r = REP.data, f = (n) => fmt(n).replace(/ /g, ' ');
  const per = { 1: 'Bugun', 7: 'Oxirgi 7 kun', 30: 'Oxirgi 30 kun' }[REP.days] || REP.days + ' kun';
  d.setFontSize(18); d.text(`${PSET().shop} — hisobot`, 14, 18);
  d.setFontSize(11); d.setTextColor(110); d.text(`${per} · ${new Date().toLocaleString('ru-RU')} · ${S.staff?.name || ''}`, 14, 25); d.setTextColor(0);
  const T = (y, head, body, opt = {}) => { d.autoTable({ startY: y, head: [head], body, theme: 'grid', styles: { fontSize: 10 }, headStyles: { fillColor: [14, 159, 110] }, ...opt }); return d.lastAutoTable.finalY + 6; };
  let y = T(31, ['Ko\'rsatkich', 'Qiymat'], [['Savdo', f(r.total) + " so'm"], ['Foyda', r.profit == null ? '—' : f(r.profit) + " so'm"], ['Cheklar', `${r.count} ta (o'rtacha ${f(r.count ? r.total / r.count : 0)})`],
    ['Naqd (kassada)', f(r.pay.cash)], ['Plastik karta', f(r.pay.card)], ['QR (Paynet)', f(r.pay.qr || 0)], ['Nasiya', f(r.pay.debt)], ['Ombordagi tovar', r.stock_value == null ? '—' : f(r.stock_value)]], { columnStyles: { 1: { halign: 'right' } } });
  y = T(y, ['Kun', 'Naqd', 'Karta', 'QR', 'Nasiya', 'Jami'], r.days.slice().reverse().map((x) => [x.day, f(x.cash), f(x.card), f(x.qr), f(x.debt), f(x.sum)]), { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } });
  y = T(y, ['Tovar', 'Soni', 'Savdo', 'Foyda'], r.top.map((x) => [x.name, qf(x.qty), f(x.sum), x.profit == null ? '—' : f(x.profit)]));
  y = T(y, ['Kassir', 'Cheklar', 'Savdo'], r.staff.map((x) => [x.name, x.n, f(x.sum)]));
  if (r.low.length) T(y, ['Kam qolgan tovar', 'Qoldiq'], r.low.map((x) => [x.name, qf(x.stock) + ' ' + x.unit]));
  return { doc: d, name: `hisobot-${new Date().toISOString().slice(0, 10)}-${REP.days}kun.pdf` };
}

/* ---------- Qurilmalar va chek logotipi ---------- */
function devicesPanel() {
  const logo = LS.get('gm_pos_logo', '');
  return `<section class="panel form"><h2>Chek logotipi</h2>
    <div class="ps-logo">${logo ? `<img src="${logo}" alt="">` : '<span>Logo yo\'q</span>'}</div>
    <div class="two"><label class="btn">Logo yuklash<input type="file" id="lgf" accept="image/*" hidden></label><button class="btn" id="lgx" ${logo ? '' : 'disabled'}>O'chirish</button></div>
    <p class="hint">Oq fonda qora logo yaxshi chiqadi. Chek printeri rangni oq-qora qilib chiqaradi.</p></section>
    <section class="panel form"><h2>Qurilmalar</h2>
    <dl class="meta"><dt>Skaner</dt><dd>Simli (USB) yoki simsiz (Bluetooth / 2.4G) — ikkalasi ham ishlaydi. Simsizini kompyuterga ulab, «klaviatura» (HID) rejimida qoldiring.</dd>
    <dt>Chek printeri</dt><dd>USB yoki Bluetooth. Windows'da printer qo'shing (Bluetooth — «Qurilmalar» → juftlash), «asosiy printer» qiling.</dd>
    <dt>Yorliq printeri</dt><dd>Xprinter / TSC kabi termo-yorliq printeri, o'lchami «Yorliqlar» bo'limida.</dd></dl>
    <label class="lbl">Skanerni tekshirish — shu yerda skanerlang</label><input class="inp" id="sct" placeholder="Skanerlang..." style="width:100%"><p class="hint" id="sctr"></p>
    <div class="two"><button class="btn" id="ptest2">Sinov chek</button><button class="btn" id="ltest">Sinov yorliq</button></div></section>`;
}
function bindDevices() {
  $('#lgf').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image(); img.src = URL.createObjectURL(f); await img.decode();
    const k = Math.min(1, 384 / img.width); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.filter = 'grayscale(1)'; x.drawImage(img, 0, 0, c.width, c.height);
    LS.set('gm_pos_logo', c.toDataURL('image/png')); toast('Logo saqlandi', 'ok'); show('settings');
  };
  $('#lgx').onclick = () => { LS.set('gm_pos_logo', ''); show('settings'); };
  $('#ptest2').onclick = () => printReceipt({ code: 'TEST', at: new Date(), items: [{ name: 'Sinov tovar', qty: 1, price: 1000 }], total: 1000, staff: S.staff?.name, pays: [['Naqd', 1000]] });
  $('#ltest').onclick = () => printLabels(labelHtml({ id: 1, name_uz: 'Sinov: Piyoz', price: 7000, unit: 'kg' }, 1.25, 'sale'), 1);
  PAGE_SCAN.settings = (code) => { $('#sct').value = code; $('#sctr').innerHTML = `<b class="pos">Skaner ishlayapti ✓</b> · kod: ${esc(code)}`; beep(true); };
}

/* ---------- Skaner: qaysi sahifada bo'lsa, o'shanga ---------- */
const PAGE_SCAN = {};
function onScan(code) {
  if (!S.staff) return;
  if (S.page === 'pos') return posScan(code);
  if (PAGE_SCAN[S.page]) return PAGE_SCAN[S.page](code);
  return cbScan(code);
}

/* ---------- Avtomatik yangilanish ---------- */
setInterval(async () => {
  try {
    const r = await fetch('/api/version', { cache: 'no-store' }).then((x) => x.json());
    if (r.version && r.version !== window.APP_VERSION && !S.current && !S.busy && !PS.cart.length) location.reload();
  } catch {}
}, 30000);

/* ---------- Start ---------- */
async function start() {
  if (!S.token) return loginScreen();
  try {
    S.staffTok = localStorage.getItem(STAFF_KEY) || '';
    const r = await api('/api/kassa/me');
    S.settings = r.settings;
    if (!r.staff) return staffScreen();
    S.staff = (await api('/api/kassa/staff/me')).staff;
    enter();
  } catch (e) { if (S.token) { $('#app').innerHTML = `<div class="login"><div class="login-card"><h1>Xatolik</h1><p>${esc(e.message)}</p><button class="btn primary" onclick="location.reload()">Qayta urinish</button></div></div>`; } }
}
start();
})();
