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
  tg: '<svg viewBox="0 0 24 24"><path d="M21 4L3 11l6 2 2 6 3-4 5 4 2-15z"/><path d="M9 13l9-7"/></svg>',
};
const LOGO = '<svg viewBox="0 0 48 48" class="logo-svg"><rect width="48" height="48" rx="14" fill="#0E9F6E"/><path d="M15 25.5c0-6 4.6-10.5 10.4-10.5 3 0 5.4 1 7.1 2.8l-2.6 2.6c-1.2-1.2-2.7-1.8-4.5-1.8-3.6 0-6.4 2.9-6.4 6.9s2.8 6.9 6.5 6.9c2.9 0 4.8-1.5 5.3-3.9h-5.3v-3.5h9.2c.1.6.2 1.2.2 2 0 5.6-3.8 9-9.4 9C19.6 36 15 31.5 15 25.5z" fill="#fff"/></svg>';

/* ---------- Yordamchilar ---------- */
async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Kassa': S.token },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/api/kassa/login')) { logout(true); throw new Error(data.error || 'Qaytadan kiring'); }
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
    const fast = code.length >= 12 && now - scanBuf.t < 120;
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
  loginScreen();
}

/* ---------- Asosiy ko'rinish ---------- */
const NAV = [['kassa', 'Kassa', I.scan], ['customers', 'Mijozlar', I.users], ['tx', 'Amallar', I.list], ['settings', 'Sozlamalar', I.gear]];
function shell() {
  $('#app').innerHTML = `<div class="shell">
    <aside class="side">
      <div class="brand">${LOGO}<div><b>Green Market</b><small>Kassa</small></div></div>
      <nav>${NAV.map(([k, l, ic]) => `<button data-page="${k}">${ic}<span>${l}</span></button>`).join('')}</nav>
      <div class="side-foot"><button id="lo">${I.out}<span>Chiqish</span></button><small>v${esc(window.APP_VERSION)}</small></div>
    </aside>
    <main class="main" id="main"></main>
    <div class="drawer" id="drawer" hidden><div class="drawer-bg" data-dclose></div><div class="drawer-card" id="drawerCard"></div></div>
  </div>`;
  $$('.side nav button').forEach((b) => b.onclick = () => show(b.dataset.page));
  $('#lo').onclick = () => { if (confirm('Kassa panelidan chiqasizmi?')) logout(); };
  $('#drawer').addEventListener('click', (e) => { if (e.target.closest('[data-dclose]')) closeDrawer(); });
}
function show(page) {
  S.page = page; S.current = null;
  $$('.side nav button').forEach((b) => b.classList.toggle('on', b.dataset.page === page));
  const m = $('#main'); m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter');
  ({ kassa, customers, txPage, settings }[page === 'tx' ? 'txPage' : page])(m);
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

async function onScan(code) {
  if (S.page !== 'kassa') show('kassa');
  if (S.busy) return;
  S.busy = true;
  const p = $('#scanPanel');
  p.classList.add('loading');
  try {
    const r = await api('/api/kassa/scan?code=' + encodeURIComponent(code));
    beep(true);
    S.current = r;
    r.type === 'spend' ? spendView(r) : earnView(r);
  } catch (e) {
    beep(false); toast(esc(e.message), 'err');
    p.classList.add('shake'); setTimeout(() => p.classList.remove('shake'), 500);
  } finally { S.busy = false; p.classList.remove('loading'); }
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
    </div>`;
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

/* ---------- Avtomatik yangilanish ---------- */
setInterval(async () => {
  try {
    const r = await fetch('/api/version', { cache: 'no-store' }).then((x) => x.json());
    if (r.version && r.version !== window.APP_VERSION && !S.current && !S.busy) location.reload();
  } catch {}
}, 30000);

/* ---------- Start ---------- */
async function start() {
  if (!S.token) return loginScreen();
  try {
    const r = await api('/api/kassa/me');
    S.settings = r.settings;
    shell(); show('kassa');
  } catch (e) { if (S.token) { $('#app').innerHTML = `<div class="login"><div class="login-card"><h1>Xatolik</h1><p>${esc(e.message)}</p><button class="btn primary" onclick="location.reload()">Qayta urinish</button></div></div>`; } }
}
start();
})();
