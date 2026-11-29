/* Green Market — mijoz ilovasi: keshbek kartasi */
(() => {
'use strict';

const tg = window.Telegram?.WebApp || null;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('ru-RU').replace(/[ ,]/g, ' ');
const hap = (k = 'light') => { try { if (['success', 'error', 'warning'].includes(k)) tg.HapticFeedback.notificationOccurred(k); else if (k === 'select') tg.HapticFeedback.selectionChanged(); else tg.HapticFeedback.impactOccurred(k); } catch {} };
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('gm2_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('gm2_' + k, JSON.stringify(v)); } catch {} },
};

/* ---------- Matnlar ---------- */
const L = {
  uz: {
    tCard: 'Karta', tCatalog: 'Katalog', tHistory: 'Tarix', tSettings: 'Sozlamalar',
    search: 'Mahsulot qidirish', deals: 'Chegirmalar', popular: 'Ommabop', perKg: 'kg', perPc: 'dona', soldOut: "Sotuvda yo'q", nothing: 'Hech narsa topilmadi', inStore: "Narxlar do'kondagi narx bilan bir xil", cbHint: (p, th) => `${th} so'mdan ortiq xariddan ${p}% keshbek`, products: 'mahsulot', noProducts: "Bu bo'limda hozircha mahsulot yo'q",
    hi: 'Salom', balance: 'Keshbek balansi', sum: "so'm",
    showCard: "Kartani ko'rsatish", useCb: 'Keshbekni ishlatish',
    rule: (th, p) => `${th} so'mdan ortiq har xariddan ${p}% keshbek`,
    totalBuy: 'Jami xaridlar', since: "A'zo", lastOps: "So'nggi amallar", all: 'Hammasi',
    empty: "Hali amallar yo'q", emptySub: "Kassada kartangizni ko'rsating — keshbek shu yerda paydo bo'ladi",
    earn: 'Keshbek', spend: 'Keshbekdan to\'lov', adjust: 'Tuzatish', purchase: 'Xarid',
    cardQrT: 'Kassada skanerlating', cardQrS: "Kassir skanerlaydi — keshbek kartangizga tushadi",
    spendT: 'Keshbekni ishlatish', spendS: "Bu QR-kodni kassirga ko'rsating. Kassir qancha yechishni kiritadi.",
    oneTime: 'Bir martalik kod', expiresIn: 'Amal qiladi', newCode: 'Yangi kod', available: 'Ishlatish mumkin',
    noBalance: "Balansda hali keshbek yo'q", noBalanceS: "Xarid qiling — keshbek yig'ilsin",
    paid: 'Keshbekdan to\'landi', got: "Keshbek tushdi", left: 'Qoldiq', done: 'Tayyor',
    today: 'Bugun', yesterday: 'Kecha',
    profile: 'Profil', name: 'Ism familiya', phone: 'Telefon', cardNo: 'Karta raqami', copy: 'Nusxalandi',
    lang: 'Til', theme: 'Mavzu', th_auto: "Telegram bo'yicha", th_light: "Yorug'", th_dark: "Qorong'i",
    help: 'Yordam', helpS: 'Savol yoki taklif yozing', privacy: 'Maxfiylik siyosati', terms: 'Karta shartlari', about: 'Ilova haqida',
    version: 'Versiya', build: 'Yig\'ilgan', autoUpd: 'Yangilanishlar avtomatik o\'rnatiladi', updated: 'Ilova yangilandi',
    save: 'Saqlash', saved: 'Saqlandi', send: 'Yuborish', sent: 'Yuborildi. Tez orada javob beramiz', msgPh: 'Xabaringiz…',
    regT: 'Karta hali ochilmagan', regS: "Botda telefon raqamingiz, ism familiyangiz va joylashuvingizni yuboring — karta darhol ochiladi.", regBtn: "Botga qaytish",
    err: 'Xatolik', retry: 'Qayta urinish', openInTg: 'Ilovani Telegram bot orqali oching',
    official: 'Faqat Green Market do\'konlarida amal qiladi', holder: 'Karta egasi',
  },
  ru: {
    tCard: 'Карта', tCatalog: 'Каталог', tHistory: 'История', tSettings: 'Настройки',
    search: 'Поиск товаров', deals: 'Скидки', popular: 'Популярное', perKg: 'кг', perPc: 'шт', soldOut: 'Нет в наличии', nothing: 'Ничего не найдено', inStore: 'Цены такие же, как в магазине', cbHint: (p, th) => `${p}% кешбэка с покупки от ${th} сум`, products: 'товаров', noProducts: 'В этом разделе пока нет товаров',
    hi: 'Привет', balance: 'Баланс кешбэка', sum: 'сум',
    showCard: 'Показать карту', useCb: 'Потратить кешбэк',
    rule: (th, p) => `${p}% кешбэка с каждой покупки от ${th} сум`,
    totalBuy: 'Всего покупок', since: 'С нами', lastOps: 'Последние операции', all: 'Все',
    empty: 'Операций пока нет', emptySub: 'Покажите карту на кассе — кешбэк появится здесь',
    earn: 'Кешбэк', spend: 'Оплата кешбэком', adjust: 'Корректировка', purchase: 'Покупка',
    cardQrT: 'Покажите на кассе', cardQrS: 'Кассир отсканирует — кешбэк зачислится на карту',
    spendT: 'Потратить кешбэк', spendS: 'Покажите этот QR кассиру. Кассир введёт сумму списания.',
    oneTime: 'Одноразовый код', expiresIn: 'Действует', newCode: 'Новый код', available: 'Доступно',
    noBalance: 'Кешбэка пока нет', noBalanceS: 'Совершайте покупки — кешбэк накопится',
    paid: 'Оплачено кешбэком', got: 'Кешбэк начислен', left: 'Остаток', done: 'Готово',
    today: 'Сегодня', yesterday: 'Вчера',
    profile: 'Профиль', name: 'Имя и фамилия', phone: 'Телефон', cardNo: 'Номер карты', copy: 'Скопировано',
    lang: 'Язык', theme: 'Тема', th_auto: 'Как в Telegram', th_light: 'Светлая', th_dark: 'Тёмная',
    help: 'Помощь', helpS: 'Напишите вопрос или предложение', privacy: 'Политика конфиденциальности', terms: 'Условия карты', about: 'О приложении',
    version: 'Версия', build: 'Сборка', autoUpd: 'Обновления устанавливаются автоматически', updated: 'Приложение обновлено',
    save: 'Сохранить', saved: 'Сохранено', send: 'Отправить', sent: 'Отправлено. Скоро ответим', msgPh: 'Ваше сообщение…',
    regT: 'Карта ещё не открыта', regS: 'Отправьте в боте номер телефона, имя и местоположение — карта откроется сразу.', regBtn: 'Вернуться в бот',
    err: 'Ошибка', retry: 'Повторить', openInTg: 'Откройте приложение через Telegram-бот',
    official: 'Действует только в магазинах Green Market', holder: 'Владелец карты',
  },
};
const S = { me: null, settings: { threshold: 100000, percent: 1, spendTtl: 120 }, tx: null, lang: store.get('lang', 'uz'), registered: false };
const tr = (k, ...a) => { const v = (L[S.lang] || L.uz)[k] ?? L.uz[k] ?? k; return typeof v === 'function' ? v(...a) : v; };

/* ---------- Ikonkalar (o'zimizniki, chiziqli) ---------- */
const I = {
  qr: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3M21 14v.01M14 21h.01M17 21h4v-4"/></svg>',
  wallet: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M16 13.5h2"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
  tool: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-5-5 8-8z" opacity=".0"/><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
};

/* ---------- Tarmoq ---------- */
async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Init-Data': tg?.initData || '' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || tr('err')), { status: res.status });
  return data;
}

/* ---------- Toast, sheet ---------- */
let toastT;
function toast(msg, kind = '') {
  const el = $('#toast'); el.textContent = msg; el.className = 'toast show ' + kind;
  clearTimeout(toastT); toastT = setTimeout(() => { el.className = 'toast'; }, 2400);
}
let sheetClose = null;
function openSheet(html, onMount, onClose) {
  const sh = $('#sheet'); $('#sheetBody').innerHTML = html; sh.hidden = false;
  requestAnimationFrame(() => sh.classList.add('open'));
  if (sheetClose) sheetClose();
  sheetClose = onClose || null;
  onMount && onMount($('#sheetBody'));
  showBack(true);
}
function closeSheet() {
  const sh = $('#sheet'); if (sh.hidden) return;
  sh.classList.remove('open');
  if (sheetClose) { const f = sheetClose; sheetClose = null; f(); }
  setTimeout(() => { if (!sh.classList.contains('open')) { sh.hidden = true; $('#sheetBody').innerHTML = ''; } }, 320);
  showBack(route().length > 1);
}
$('#sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });
// Pastga surib yopish
(() => {
  const card = $('#sheet .sheet-card'); let y0 = null, dy = 0;
  card.addEventListener('touchstart', (e) => { if (card.scrollTop > 0) return; y0 = e.touches[0].clientY; dy = 0; card.style.transition = 'none'; }, { passive: true });
  card.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); card.style.transform = `translateY(${dy}px)`; }, { passive: true });
  card.addEventListener('touchend', () => { if (y0 == null) return; card.style.transition = ''; card.style.transform = ''; if (dy > 110) closeSheet(); y0 = null; });
})();

/* ---------- QR ---------- */
function qrSvg(text) {
  if (!window.GMQR) return `<div class="qr-fallback">${esc(text)}</div>`;
  const q = window.GMQR(text);
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#0b0f0d"/></svg>`;
}
const groupCard = (no) => String(no || '').replace(/(\d{4})(?=\d)/g, '$1 ');

/* ---------- Mavzu ---------- */
function applyTheme() {
  const pref = S.me?.theme || store.get('theme', 'auto');
  const dark = pref === 'dark' || (pref === 'auto' && (tg?.colorScheme === 'dark' || (!tg && matchMedia('(prefers-color-scheme: dark)').matches)));
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const bg = dark ? '#0f1012' : '#f4f5f7';
  try { tg.setHeaderColor(bg); tg.setBackgroundColor(bg); tg.setBottomBarColor?.(bg); } catch {}
}
function applyLang() { document.documentElement.lang = S.lang; $$('[data-i18n]').forEach((el) => { el.textContent = tr(el.dataset.i18n); }); }

/* ---------- Router ---------- */
const route = () => { const h = location.hash.slice(1); return (h && !/^tgWebApp|=/.test(h) ? h : 'card').split('/'); };
if (/tgWebApp/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch {} }
const go = (h) => { if (location.hash !== '#' + h) location.hash = h; else render(); };
function showBack(on) { try { on ? tg.BackButton.show() : tg.BackButton.hide(); } catch {} }
try { tg.BackButton.onClick(() => { if (!$('#sheet').hidden) return closeSheet(); history.length > 1 ? history.back() : go('card'); }); } catch {}
window.addEventListener('hashchange', () => { closeSheet(); render(true); });
$$('#tabs [data-tab]').forEach((b) => b.addEventListener('click', () => { hap('select'); go(b.dataset.tab); }));

let lastRoute = '';
function render(animate) {
  const r = route(); const page = r[0];
  const v = $('#view');
  const tabs = ['card', 'catalog', 'history', 'settings'];
  $('#tabs').hidden = !S.registered;
  $$('#tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === page));
  showBack(!tabs.includes(page));
  const key = r.join('/');
  if (animate && key !== lastRoute) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
  lastRoute = key;
  if (!S.registered) return unregistered(v);
  ({ card, catalog: catalogPage, cat: catPage, history: historyPage, settings, profile, privacy, terms, about, help }[page] || card)(v, r);
  scrollTo(0, 0);
}

/* ---------- Sahifalar ---------- */
function unregistered(v) {
  v.innerHTML = `<div class="reg">
    <div class="reg-card plastic small">${plasticInner({ card_no: '7070000000000000', name: '' }, true)}</div>
    <h1>${tr('regT')}</h1><p>${tr('regS')}</p>
    <button class="btn primary" id="toBot">${tr('regBtn')}</button></div>`;
  $('#toBot').onclick = () => { hap(); try { tg.close(); } catch {} };
}

function plasticInner(u, ghost) {
  return `<div class="pl-noise"></div><div class="pl-glow"></div>
    <div class="pl-top"><div class="pl-brand"><b>GREEN</b> MARKET</div><div class="pl-cb">CASHBACK ${esc(S.settings.percent)}%</div></div>
    <div class="pl-mid"><svg class="chip" viewBox="0 0 40 30"><rect x=".5" y=".5" width="39" height="29" rx="5" fill="url(#cg)" stroke="rgba(0,0,0,.25)"/><path d="M0 10h13M0 20h13M27 10h13M27 20h13M13 0v30M27 0v30M13 15h14" stroke="rgba(60,40,0,.35)" fill="none"/><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98b"/><stop offset=".5" stop-color="#c9a14a"/><stop offset="1" stop-color="#f0d27e"/></linearGradient></defs></svg>
      <svg class="nfc" viewBox="0 0 24 24"><path d="M8.5 8.5a5 5 0 0 1 0 7M12 6a8.5 8.5 0 0 1 0 12M15.5 3.5a12 12 0 0 1 0 17"/></svg></div>
    <div class="pl-no">${ghost ? '•••• •••• •••• ••••' : groupCard(u.card_no)}</div>
    <div class="pl-bot"><div><small>${tr('holder')}</small><span>${esc((u.name || '').toUpperCase()) || '—'}</span></div><div class="pl-logo"><i></i><i></i></div></div>`;
}

function txRow(x) {
  const ic = x.kind === 'earn' ? (x.amount > 0 ? I.plus : I.bag) : x.kind === 'spend' ? I.minus : I.tool;
  const title = x.kind === 'earn' ? (x.amount > 0 ? tr('earn') : tr('purchase')) : x.kind === 'spend' ? tr('spend') : tr('adjust');
  const sub = x.kind === 'earn' ? `${tr('purchase')}: ${fmt(x.purchase)} ${tr('sum')}` : x.note ? esc(x.note) : timeOf(x.created_at);
  const amt = x.amount === 0 ? '0' : (x.amount > 0 ? '+' : '−') + fmt(Math.abs(x.amount));
  return `<div class="tx"><span class="tx-ic ${x.kind} ${x.amount > 0 ? 'pos' : x.amount < 0 ? 'neg' : ''}">${ic}</span>
    <span class="tx-t"><b>${title}</b><small>${sub}</small></span>
    <span class="tx-a ${x.amount > 0 ? 'pos' : ''}">${amt}<small>${timeOf(x.created_at)}</small></span></div>`;
}
const timeOf = (d) => new Date(d).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
function dayOf(d) {
  const x = new Date(d); const t = new Date(); const y = new Date(Date.now() - 864e5);
  if (x.toDateString() === t.toDateString()) return tr('today');
  if (x.toDateString() === y.toDateString()) return tr('yesterday');
  return x.toLocaleDateString(S.lang === 'ru' ? 'ru-RU' : 'uz-UZ', { day: 'numeric', month: 'long', year: x.getFullYear() === t.getFullYear() ? undefined : 'numeric' });
}

function card(v) {
  const u = S.me; const s = S.settings;
  const first = (u.name || '').split(' ')[0];
  v.innerHTML = `
    <header class="hello"><div><small>${tr('hi')},</small><h1>${esc(first)} 👋</h1></div><button class="ava" data-go="profile">${esc((u.name || '?').charAt(0))}</button></header>
    <div class="plastic" id="plastic">${plasticInner(u)}</div>
    <section class="bal">
      <small>${tr('balance')}</small>
      <div class="bal-v"><span id="balV">${fmt(u.balance)}</span> <em>${tr('sum')}</em></div>
      <p class="rule">${I.info}${tr('rule', fmt(s.threshold), s.percent)}</p>
    </section>
    <div class="actions">
      <button class="act dark" id="btnShow">${I.qr}<span>${tr('showCard')}</span></button>
      <button class="act" id="btnUse">${I.wallet}<span>${tr('useCb')}</span></button>
    </div>
    <div class="stats"><div><small>${tr('totalBuy')}</small><b>${fmt(u.total_purchases)} <em>${tr('sum')}</em></b></div><div><small>${tr('since')}</small><b>${new Date(u.registered_at || u.created_at || Date.now()).toLocaleDateString('ru-RU')}</b></div></div>
    <div class="sec-h"><h2>${tr('lastOps')}</h2><button class="link" data-go="history">${tr('all')}</button></div>
    <div class="list" id="lastTx"><div class="sk"></div><div class="sk"></div></div>`;
  // Karta: barmoq bilan qiyshaytirish effekti
  const pl = $('#plastic');
  pl.addEventListener('pointermove', (e) => { const r = pl.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; pl.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`; pl.style.setProperty('--gx', `${(x + .5) * 100}%`); pl.style.setProperty('--gy', `${(y + .5) * 100}%`); });
  pl.addEventListener('pointerleave', () => { pl.style.transform = ''; });
  pl.onclick = () => { hap(); showCardQr(); };
  $('#btnShow').onclick = () => { hap(); showCardQr(); };
  $('#btnUse').onclick = () => { hap(); spendFlow(); };
  loadTx().then(() => { const box = $('#lastTx'); if (box) box.innerHTML = S.tx.length ? S.tx.slice(0, 4).map(txRow).join('') : emptyTx(); });
}
const emptyTx = () => `<div class="empty">${I.wallet}<b>${tr('empty')}</b><small>${tr('emptySub')}</small></div>`;

async function loadTx(force) {
  if (S.tx && !force) return S.tx;
  try { S.tx = (await api('/api/tx')).items; } catch { S.tx = S.tx || []; }
  return S.tx;
}

function historyPage(v) {
  v.innerHTML = `<header class="page-h"><h1>${tr('tHistory')}</h1></header><div id="txAll" class="list"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>`;
  loadTx(true).then((items) => {
    const box = $('#txAll'); if (!box) return;
    if (!items.length) { box.innerHTML = emptyTx(); return; }
    let html = '', day = '';
    for (const x of items) { const d = dayOf(x.created_at); if (d !== day) { day = d; html += `<div class="day">${d}</div>`; } html += txRow(x); }
    box.innerHTML = html;
  });
}

function row(icon, title, value, attrs = '') {
  return `<button class="row" ${attrs}><span class="r-ic">${icon}</span><span class="r-t">${title}</span>${value ? `<span class="r-v">${value}</span>` : ''}<span class="r-ch">${I.chev}</span></button>`;
}
function settings(v) {
  const u = S.me; const th = u.theme || 'auto';
  v.innerHTML = `<header class="page-h"><h1>${tr('tSettings')}</h1></header>
    <button class="prof" data-go="profile"><span class="ava lg">${esc((u.name || '?').charAt(0))}</span><span><b>${esc(u.name)}</b><small>${esc(u.phone || '')}</small></span><span class="r-ch">${I.chev}</span></button>
    <div class="group">
      ${row(I.globe, tr('lang'), S.lang === 'ru' ? 'Русский' : "O'zbekcha", 'id="rLang"')}
      ${row(I.moon, tr('theme'), tr('th_' + th), 'id="rTheme"')}
    </div>
    <div class="group">
      ${row(I.chat, tr('help'), '', 'data-go="help"')}
      ${row(I.doc, tr('terms'), '', 'data-go="terms"')}
      ${row(I.shield, tr('privacy'), '', 'data-go="privacy"')}
      ${row(I.info, tr('about'), 'v' + esc(window.APP_VERSION.split('-')[0]), 'data-go="about"')}
    </div>
    <p class="ver">Green Market · ${tr('version')} ${esc(window.APP_VERSION)}<br>${tr('autoUpd')}</p>`;
  $('#rLang').onclick = () => choose(tr('lang'), [['uz', "O'zbekcha"], ['ru', 'Русский']], S.lang, async (val) => {
    S.lang = val; store.set('lang', val); applyLang(); render(); api('/api/me', { method: 'PATCH', body: { lang: val } }).catch(() => {});
  });
  $('#rTheme').onclick = () => choose(tr('theme'), ['auto', 'light', 'dark'].map((x) => [x, tr('th_' + x)]), th, async (val) => {
    S.me.theme = val; store.set('theme', val); applyTheme(); render(); api('/api/me', { method: 'PATCH', body: { theme: val } }).catch(() => {});
  });
}
function choose(title, opts, cur, cb) {
  openSheet(`<h3 class="sh-t">${title}</h3><div class="opts">${opts.map(([k, l]) => `<button class="opt ${k === cur ? 'on' : ''}" data-k="${k}"><span>${l}</span><i>${I.check}</i></button>`).join('')}</div>`, (root) => {
    $$('.opt', root).forEach((b) => b.onclick = () => { hap('select'); closeSheet(); if (b.dataset.k !== cur) cb(b.dataset.k); });
  });
}

function profile(v) {
  const u = S.me;
  v.innerHTML = `<header class="page-h"><h1>${tr('profile')}</h1></header>
    <div class="plastic mini">${plasticInner(u)}</div>
    <div class="group">
      <button class="row" id="pName"><span class="r-ic">${I.user}</span><span class="r-t"><small>${tr('name')}</small>${esc(u.name)}</span><span class="r-ch">${I.edit}</span></button>
      <div class="row"><span class="r-ic">${I.chat}</span><span class="r-t"><small>${tr('phone')}</small>${esc(u.phone || '—')}</span></div>
      <button class="row" id="pCard"><span class="r-ic">${I.wallet}</span><span class="r-t"><small>${tr('cardNo')}</small>${groupCard(u.card_no)}</span><span class="r-ch">${I.copy}</span></button>
    </div>`;
  $('#pCard').onclick = () => { navigator.clipboard?.writeText(u.card_no).then(() => { hap('success'); toast(tr('copy')); }).catch(() => {}); };
  $('#pName').onclick = () => openSheet(`<h3 class="sh-t">${tr('name')}</h3><input class="inp" id="nm" maxlength="60" value="${esc(u.name)}"><button class="btn primary" id="nmSave">${tr('save')}</button>`, (root) => {
    const inp = $('#nm', root); setTimeout(() => inp.focus(), 250);
    $('#nmSave', root).onclick = async () => {
      try { const r = await api('/api/me', { method: 'PATCH', body: { name: inp.value } }); S.me = r.user; hap('success'); toast(tr('saved')); closeSheet(); render(); }
      catch (e) { hap('error'); toast(e.message, 'err'); }
    };
  });
}

function help(v) {
  v.innerHTML = `<header class="page-h"><h1>${tr('help')}</h1><p>${tr('helpS')}</p></header>
    <textarea class="inp area" id="msg" maxlength="2000" placeholder="${tr('msgPh')}"></textarea>
    <button class="btn primary" id="sendMsg">${tr('send')}</button>`;
  $('#sendMsg').onclick = async (e) => {
    const b = e.currentTarget; const text = $('#msg').value.trim(); if (text.length < 2) return;
    b.disabled = true;
    try { await api('/api/support', { method: 'POST', body: { text } }); hap('success'); toast(tr('sent')); $('#msg').value = ''; }
    catch (err) { hap('error'); toast(err.message, 'err'); } finally { b.disabled = false; }
  };
}

const DOCS = {
  privacy: {
    uz: `<p><b>Green Market</b> keshbek kartasi (keyingi o'rinlarda — «Karta») do'konimiz mijozlari uchun yaratilgan sodiqlik dasturidir. Ushbu siyosat qanday ma'lumot yig'ilishini va undan qanday foydalanilishini tushuntiradi.</p>
      <h3>1. Qanday ma'lumot yig'iladi</h3><ul><li>Telegram hisobingiz ID raqami va foydalanuvchi nomi;</li><li>Siz yuborgan telefon raqami, ism va familiya;</li><li>Ro'yxatdan o'tishda yuborgan joylashuvingiz;</li><li>Xaridlar summasi, berilgan va ishlatilgan keshbek tarixi.</li></ul>
      <h3>2. Nima uchun ishlatiladi</h3><ul><li>Kartani ochish va kassada sizni aniqlash;</li><li>Keshbekni hisoblash, saqlash va ishlatish;</li><li>Balans o'zgarganda Telegram orqali xabar yuborish;</li><li>Sizga eng yaqin do'konni aniqlash va xizmatni yaxshilash.</li></ul>
      <h3>3. Ma'lumotlarni saqlash</h3><p>Ma'lumotlar himoyalangan serverda saqlanadi va faqat do'kon ma'muriyati foydalanadi. Ular uchinchi shaxslarga sotilmaydi va berilmaydi, qonunda nazarda tutilgan hollar bundan mustasno.</p>
      <h3>4. Sizning huquqlaringiz</h3><p>Ma'lumotlaringizni ko'rish, ismingizni o'zgartirish yoki kartani va ma'lumotlarni butunlay o'chirishni so'rashingiz mumkin — «Yordam» bo'limi orqali yozing.</p>
      <h3>5. O'zgarishlar</h3><p>Siyosat yangilansa, yangi matn shu sahifada e'lon qilinadi.</p>`,
    ru: `<p>Кешбэк-карта <b>Green Market</b> («Карта») — программа лояльности для покупателей нашего магазина. Здесь описано, какие данные собираются и как используются.</p>
      <h3>1. Какие данные собираются</h3><ul><li>ID и имя пользователя Telegram;</li><li>Номер телефона, имя и фамилия, которые вы отправили;</li><li>Местоположение, отправленное при регистрации;</li><li>Суммы покупок, история начисления и списания кешбэка.</li></ul>
      <h3>2. Для чего используются</h3><ul><li>Открытие карты и идентификация на кассе;</li><li>Начисление, хранение и списание кешбэка;</li><li>Уведомления об изменении баланса в Telegram;</li><li>Определение ближайшего магазина и улучшение сервиса.</li></ul>
      <h3>3. Хранение</h3><p>Данные хранятся на защищённом сервере и доступны только администрации магазина. Они не продаются и не передаются третьим лицам, кроме случаев, предусмотренных законом.</p>
      <h3>4. Ваши права</h3><p>Вы можете запросить свои данные, изменить имя или полностью удалить карту и данные — напишите в раздел «Помощь».</p>
      <h3>5. Изменения</h3><p>При обновлении политики новый текст публикуется на этой странице.</p>`,
  },
  terms: {
    uz: () => `<ul><li>Karta <b>bepul</b> va faqat <b>Green Market</b> do'konlarida amal qiladi. U bank kartasi emas va rasmiy to'lov vositasi hisoblanmaydi.</li>
      <li>Bitta xarid summasi <b>${fmt(S.settings.threshold)} so'm</b>dan oshsa, butun summaning <b>${S.settings.percent}%</b>i keshbek sifatida kartaga tushadi.</li>
      <li>Keshbekni keyingi xaridlarda to'liq yoki qisman ishlatish mumkin. Buning uchun ilovada «Keshbekni ishlatish»ni bosing va bir martalik QR-kodni kassirga ko'rsating.</li>
      <li>Bir martalik QR-kod ${Math.round(S.settings.spendTtl / 60)} daqiqa amal qiladi va faqat bir marta ishlatiladi. Uni boshqalarga yubormang.</li>
      <li>Keshbekni naqd pulga almashtirib bo'lmaydi va boshqa shaxsga o'tkazib bo'lmaydi.</li>
      <li>Do'kon dastur shartlarini o'zgartirishi mumkin; o'zgarishlar shu sahifada e'lon qilinadi.</li></ul>`,
    ru: () => `<ul><li>Карта <b>бесплатна</b> и действует только в магазинах <b>Green Market</b>. Это не банковская карта и не официальное платёжное средство.</li>
      <li>Если сумма покупки больше <b>${fmt(S.settings.threshold)} сум</b>, на карту начисляется <b>${S.settings.percent}%</b> от всей суммы.</li>
      <li>Кешбэк можно потратить полностью или частично: нажмите «Потратить кешбэк» и покажите кассиру одноразовый QR-код.</li>
      <li>Одноразовый QR действует ${Math.round(S.settings.spendTtl / 60)} мин. и используется один раз. Не пересылайте его.</li>
      <li>Кешбэк нельзя обменять на наличные или передать другому лицу.</li>
      <li>Магазин может менять условия; изменения публикуются на этой странице.</li></ul>`,
  },
};
function privacy(v) { v.innerHTML = `<header class="page-h"><h1>${tr('privacy')}</h1></header><article class="doc">${DOCS.privacy[S.lang] || DOCS.privacy.uz}</article>`; }
function terms(v) { v.innerHTML = `<header class="page-h"><h1>${tr('terms')}</h1></header><article class="doc">${(DOCS.terms[S.lang] || DOCS.terms.uz)()}</article>`; }
function about(v) {
  const [ver, build] = String(window.APP_VERSION).split('-');
  v.innerHTML = `<header class="page-h"><h1>${tr('about')}</h1></header>
    <div class="about"><div class="splash-logo">${$('#splash .splash-logo').innerHTML}</div><h2>Green Market</h2><p>${tr('official')}</p></div>
    <div class="group">
      <div class="row"><span class="r-t">${tr('version')}</span><span class="r-v">${esc(ver)}</span></div>
      <div class="row"><span class="r-t">${tr('build')}</span><span class="r-v mono">${esc(build || '—')}</span></div>
      <button class="row" id="chk"><span class="r-t">${tr('autoUpd')}</span><span class="r-ch">${I.refresh}</span></button>
    </div>`;
  $('#chk').onclick = () => { hap(); checkVersion(true); };
}

/* ---------- Katalog ---------- */
let CAT = null, catLoading = null;
async function loadCatalog() {
  if (CAT && Date.now() - CAT.at < 60e3) return CAT;
  catLoading = catLoading || api('/api/catalog').then((d) => { CAT = { ...d, at: Date.now() }; return CAT; }).finally(() => { catLoading = null; });
  return catLoading;
}
const pname = (p) => (S.lang === 'ru' && p.name_ru) || p.name_uz;
const cname = (c) => (S.lang === 'ru' && c.name_ru) || c.name_uz;
const fe3d = (n) => `https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/${encodeURIComponent(n)}/3D/${n.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_3d.png`;
const feFlat = (n) => `https://api.iconify.design/fluent-emoji/${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
function catArt(c) {
  const im = String(c.image || '');
  if (im.startsWith('fe:')) return `<span class="art n${Math.min(2, im.slice(3).split('|').length)}">${im.slice(3).split('|').filter(Boolean).slice(0, 2).map((n) => `<img src="${fe3d(n)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${feFlat(n)}'">`).join('')}</span>`;
  return im ? `<span class="art n1"><img src="${esc(im)}" alt="" loading="lazy"></span>` : '';
}
const unitTxt = (p) => (p.unit === 'kg' ? '/' + tr('perKg') : '');
function pcard(p) {
  const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  return `<button class="pc ${p.in_stock ? '' : 'out'}" data-p="${p.id}">
    <span class="pc-img">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : I.bag}${off ? `<i class="off">−${off}%</i>` : ''}</span>
    <span class="pc-pr"><b>${fmt(p.price)}</b> <small>${tr('sum')}${unitTxt(p)}</small>${off ? `<s>${fmt(p.old_price)}</s>` : ''}</span>
    <span class="pc-n">${esc(pname(p))}</span>
    ${p.in_stock ? '' : `<span class="pc-out">${tr('soldOut')}</span>`}</button>`;
}
const skelGrid = (n = 6) => `<div class="pgrid">${'<div class="pc sk-pc"><span class="pc-img"></span><i></i><i class="s"></i></div>'.repeat(n)}</div>`;

async function catalogPage(v) {
  v.innerHTML = `<header class="page-h"><h1>${tr('tCatalog')}</h1></header>
    <label class="search">${I.search}<input id="cq" type="search" placeholder="${tr('search')}" autocomplete="off" enterkeyhint="search"></label>
    <div id="catBody">${skelGrid(4)}</div>`;
  let d;
  try { d = await loadCatalog(); } catch (e) { $('#catBody').innerHTML = `<div class="empty">${I.info}<b>${tr('err')}</b><small>${esc(e.message)}</small></div>`; return; }
  const body = $('#catBody'); if (!body) return;
  const drawHome = () => {
    const deals = d.products.filter((p) => p.in_stock && p.old_price > p.price);
    const pop = d.products.filter((p) => p.in_stock && p.popular && !(p.old_price > p.price));
    const groups = []; const seen = {};
    for (const c of d.categories) {
      if (!d.products.some((p) => p.category_id === c.id)) continue;
      const g = c.grp || ''; if (!seen[g]) { seen[g] = { g, list: [] }; groups.push(seen[g]); } seen[g].list.push(c);
    }
    const spans = (n) => { const out = []; const pat = [[4, 8], [6, 6], [8, 4], [6, 6]]; let r = 0, left = n; while (left > 0) { if (left === 1) { out.push(12); left = 0; } else if (left === 3) { out.push(4, 4, 4); left = 0; } else { out.push(...pat[r++ % 4]); left -= 2; } } return out; };
    body.innerHTML = `
      ${deals.length ? `<div class="sec-h"><h2>${tr('deals')}</h2></div><div class="hrow">${deals.slice(0, 12).map(pcard).join('')}</div>` : ''}
      ${pop.length ? `<div class="sec-h"><h2>${tr('popular')}</h2></div><div class="hrow">${pop.slice(0, 12).map(pcard).join('')}</div>` : ''}
      ${groups.map(({ g, list }) => { const sp = spans(list.length); return `<div class="sec-h"><h2>${esc(g)}</h2></div><div class="tiles">${list.map((c, i) => `<button class="tile ${sp[i] === 12 ? 'full' : ''}" data-go="cat/${c.id}" style="grid-column:span ${sp[i]}"><b>${esc(cname(c))}</b>${catArt(c)}</button>`).join('')}</div>`; }).join('')}
      <p class="note-s">${I.info}${tr('inStore')}</p>`;
  };
  const drawSearch = (q) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const res = d.products.filter((p) => { const t = `${p.name_uz} ${p.name_ru || ''}`.toLowerCase(); return words.every((w) => t.includes(w)); });
    body.innerHTML = res.length ? `<div class="pgrid">${res.map(pcard).join('')}</div>` : `<div class="empty">${I.search}<b>${tr('nothing')}</b></div>`;
  };
  drawHome();
  let tmr; $('#cq').oninput = (e) => { clearTimeout(tmr); const q = e.target.value.trim(); tmr = setTimeout(() => (q ? drawSearch(q) : drawHome()), 180); };
}

async function catPage(v, r) {
  v.innerHTML = `<header class="page-h"><h1>&nbsp;</h1></header>${skelGrid(6)}`;
  let d; try { d = await loadCatalog(); } catch (e) { return; }
  const c = d.categories.find((x) => x.id === Number(r[1]));
  const list = d.products.filter((p) => p.category_id === Number(r[1])).sort((a, b) => (b.in_stock - a.in_stock));
  if (route()[0] !== 'cat') return;
  v.innerHTML = `<header class="page-h"><h1>${esc(c ? cname(c) : tr('tCatalog'))}</h1><p>${list.length} ${tr('products')}</p></header>
    ${list.length ? `<div class="pgrid">${list.map(pcard).join('')}</div>` : `<div class="empty">${I.bag}<b>${tr('noProducts')}</b></div>`}`;
}

function productSheet(id) {
  const p = CAT?.products.find((x) => x.id === id); if (!p) return;
  const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  const desc = (S.lang === 'ru' && p.desc_ru) || p.desc_uz;
  openSheet(`<div class="pp">
    <div class="pp-img">${p.image ? `<img src="${esc(p.image)}" alt="">` : I.bag}${off ? `<i class="off">−${off}%</i>` : ''}</div>
    <h3 class="pp-n">${esc(pname(p))}</h3>
    <div class="pp-pr"><b>${fmt(p.price)}</b> <em>${tr('sum')}${unitTxt(p)}</em>${off ? `<s>${fmt(p.old_price)}</s>` : ''}</div>
    ${p.in_stock ? '' : `<p class="pp-out">${tr('soldOut')}</p>`}
    ${desc ? `<p class="pp-d">${esc(desc)}</p>` : ''}
    <div class="pp-cb">${I.wallet}<span>${tr('cbHint', S.settings.percent, fmt(S.settings.threshold))}</span></div>
    <p class="note-s">${I.info}${tr('inStore')}</p></div>`);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { hap(); productSheet(Number(b.dataset.p)); } });

/* ---------- Karta QR (keshbek yig'ish) ---------- */
let watchT = null;
function stopWatch() { clearInterval(watchT); watchT = null; }
function showCardQr() {
  const u = S.me; let startN = null;
  openSheet(`<div class="qr-sheet">
      <h3 class="sh-t">${tr('cardQrT')}</h3><p class="sh-s">${tr('cardQrS')}</p>
      <div class="qr-box">${qrSvg(u.card_no)}</div>
      <div class="qr-no">${groupCard(u.card_no)}</div>
      <div class="qr-bal"><small>${tr('balance')}</small><b>${fmt(u.balance)} ${tr('sum')}</b></div></div>`, null, stopWatch);
  // Kassir skanerlaganda — natijani darhol ko'rsatamiz
  stopWatch();
  const poll = async () => {
    try {
      const r = await api('/api/tx'); const top = r.items[0];
      if (startN === null) { startN = top?.id || 0; return; }
      if (top && top.id > startN) { stopWatch(); S.tx = r.items; await refreshMe(); success(top); }
    } catch {}
  };
  poll(); watchT = setInterval(poll, 2500);
}

/* ---------- Keshbekni ishlatish (bir martalik QR) ---------- */
let spendT = null, tickT = null;
function stopSpend() { clearInterval(spendT); clearInterval(tickT); spendT = tickT = null; }
async function spendFlow() {
  if (S.me.balance <= 0) {
    return openSheet(`<div class="qr-sheet"><div class="empty big">${I.wallet}<b>${tr('noBalance')}</b><small>${tr('noBalanceS')}</small></div><button class="btn" data-close>${tr('done')}</button></div>`);
  }
  openSheet(`<div class="qr-sheet"><h3 class="sh-t">${tr('spendT')}</h3><p class="sh-s">${tr('spendS')}</p>
    <div class="qr-box spend" id="spQr"><div class="qr-load"></div></div>
    <div class="timer"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16"/><circle id="tRing" cx="18" cy="18" r="16"/></svg><span><small>${tr('oneTime')} · ${tr('expiresIn')}</small><b id="tLeft">—</b></span><button class="icon-btn" id="spNew" title="${tr('newCode')}">${I.refresh}</button></div>
    <div class="qr-bal"><small>${tr('available')}</small><b>${fmt(S.me.balance)} ${tr('sum')}</b></div></div>`, (root) => {
    $('#spNew', root).onclick = () => { hap(); issue(); };
  }, stopSpend);

  async function issue() {
    stopSpend();
    const box = $('#spQr'); if (!box) return;
    box.innerHTML = '<div class="qr-load"></div>';
    let tok;
    try { tok = await api('/api/spend-token', { method: 'POST' }); }
    catch (e) { box.innerHTML = `<div class="qr-err">${esc(e.message)}</div>`; return; }
    if (!$('#spQr')) return;
    box.innerHTML = qrSvg(tok.token) + `<div class="qr-code-txt">${tok.token.replace(/(\d{6})(?=\d)/g, '$1 ')}</div>`;
    const end = Date.parse(tok.expires_at); const total = tok.ttl * 1000;
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      const el = $('#tLeft'); if (!el) return stopSpend();
      el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
      $('#tRing').style.strokeDashoffset = String(100.5 * (1 - left / total));
      if (left <= 0) issue(); // muddati tugadi — avtomatik yangi kod
    };
    tick(); tickT = setInterval(tick, 250);
    spendT = setInterval(async () => {
      try {
        const st = await api('/api/spend-token/' + tok.token);
        if (st.used && st.tx) { stopSpend(); await refreshMe(); S.tx = null; success(st.tx); }
      } catch {}
    }, 1800);
  }
  issue();
}

function success(tx) {
  hap('success');
  const pos = tx.amount > 0;
  openSheet(`<div class="done">
      <div class="done-ic ${pos ? 'pos' : ''}">${I.check}</div>
      <small>${tx.kind === 'spend' ? tr('paid') : tx.amount > 0 ? tr('got') : tr('purchase')}</small>
      <div class="done-v">${tx.amount === 0 ? fmt(tx.purchase) : (pos ? '+' : '−') + fmt(Math.abs(tx.amount))} <em>${tr('sum')}</em></div>
      ${tx.purchase ? `<p>${tr('purchase')}: ${fmt(tx.purchase)} ${tr('sum')}</p>` : ''}
      <p>${tr('left')}: <b>${fmt(tx.balance_after)} ${tr('sum')}</b></p>
      <button class="btn primary" data-close>${tr('done')}</button></div>`);
  if (route()[0] === 'card') render();
}

async function refreshMe() {
  try { const r = await api('/api/me'); if (r.registered) { S.me = r.user; S.settings = r.settings; } } catch {}
}

/* ---------- Avtomatik yangilanish ---------- */
async function checkVersion(manual) {
  try {
    const r = await fetch('/api/version', { cache: 'no-store' }).then((x) => x.json());
    if (r.version && r.version !== window.APP_VERSION) {
      // Ochiq oyna yoki matn kiritilayotgan bo'lsa — kutamiz
      if (!manual && (!$('#sheet').hidden || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || ''))) return;
      store.set('justUpdated', r.version);
      location.replace(location.pathname + '?v=' + encodeURIComponent(r.build) + location.hash);
    } else if (manual) { hap('success'); toast('✓ v' + window.APP_VERSION.split('-')[0]); }
  } catch {}
}
setInterval(checkVersion, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkVersion(); if (S.registered) refreshMe().then(() => { if (route()[0] === 'card' && $('#sheet').hidden) render(); }); } });

document.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) { hap(); go(g.dataset.go); } });

/* ---------- Ishga tushirish ---------- */
async function boot() {
  try { tg.ready(); tg.expand(); tg.disableVerticalSwipes?.(); tg.onEvent('themeChanged', applyTheme); } catch {}
  applyTheme(); applyLang();
  const t0 = Date.now();
  try {
    if (!tg?.initData) throw Object.assign(new Error(tr('openInTg')), { status: 401 });
    const r = await api('/api/me');
    S.registered = r.registered; S.settings = { ...S.settings, ...(r.settings || {}) };
    if (r.registered) { S.me = r.user; if (r.user.lang && r.user.lang !== S.lang) { S.lang = r.user.lang; store.set('lang', S.lang); } }
    else if (r.lang && !store.get('lang')) S.lang = r.lang;
    applyTheme(); applyLang();
    await new Promise((res) => setTimeout(res, Math.max(0, 450 - (Date.now() - t0))));
    render();
    if (r.registered) setTimeout(() => loadCatalog().catch(() => {}), 600);
    const up = store.get('justUpdated', null);
    if (up) { store.set('justUpdated', null); setTimeout(() => toast('✨ ' + tr('updated') + ' · v' + String(up).split('-')[0]), 500); }
  } catch (e) {
    $('#view').innerHTML = `<div class="reg"><div class="empty big">${I.info}<b>${tr('err')}</b><small>${esc(e.message)}</small></div>${e.status === 401 ? '' : `<button class="btn primary" onclick="location.reload()">${tr('retry')}</button>`}</div>`;
  }
  $('#splash').classList.add('out'); setTimeout(() => $('#splash')?.remove(), 500);
  hap('medium');
}
boot();
})();
