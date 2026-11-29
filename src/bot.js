// Mijozlar boti: /start → telefon → ism familiya → joylashuv → karta
const db = require('./db');
const { shop: tg, admin: adminTg } = require('./tg');
const t = require('./texts');
const cfg = require('./config');
const cards = require('./cards');

const send = (chat_id, text, extra = {}) => tg.call('sendMessage', { chat_id, text, parse_mode: 'HTML', ...extra });
const esc = (s) => String(s ?? '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
const firstName = (u) => String(u.name || u.tg_name || '').split(' ')[0];

const openButton = (lang) => ({ inline_keyboard: [[{ text: t(lang).open, web_app: { url: cfg.webAppUrl() } }]] });
const kb = (button) => ({ keyboard: [[button]], resize_keyboard: true, one_time_keyboard: false, is_persistent: true });

async function ensureUser(from) {
  let user = await db.one('users', `id=eq.${from.id}`);
  if (!user) {
    user = await db.insert('users', {
      id: from.id,
      tg_name: [from.first_name, from.last_name].filter(Boolean).join(' '),
      username: from.username || null,
      lang: (from.language_code || '').startsWith('ru') ? 'ru' : 'uz',
    });
  }
  return user;
}

const setStep = (id, reg_step, extra = {}) => db.update('users', `id=eq.${id}`, { reg_step, ...extra });

async function ask(user, step) {
  const x = t(user.lang);
  await setStep(user.id, step);
  if (step === 'phone') return send(user.id, x.askPhone, { reply_markup: kb({ text: x.btnPhone, request_contact: true }) });
  if (step === 'name') return send(user.id, x.askName, { reply_markup: { remove_keyboard: true } });
  if (step === 'loc') return send(user.id, x.askLocation, { reply_markup: kb({ text: x.btnLocation, request_location: true }) });
}

async function finish(user) {
  const u = await cards.issueCard(user.id);
  const x = t(u.lang);
  await send(u.id, '✅', { reply_markup: { remove_keyboard: true } });
  return send(u.id, x.cardReady(esc(firstName(u)), u.card_no.replace(/(\d{4})(?=\d)/g, '$1 ')), { reply_markup: openButton(u.lang) });
}

async function onMessage(msg) {
  const from = msg.from;
  if (!from || msg.chat.type !== 'private') return;
  const user = await ensureUser(from);
  const x = t(user.lang);

  if (msg.text && msg.text.startsWith('/start')) {
    if (user.card_no) return send(from.id, x.welcomeBack(esc(firstName(user))), { reply_markup: openButton(user.lang) });
    await send(from.id, x.hello(esc(from.first_name || '')));
    return ask(user, user.phone ? 'name' : 'phone');
  }

  // Ro'yxatdan o'tish bosqichlari
  if (!user.card_no) {
    const step = user.reg_step || (user.phone ? 'name' : 'phone');
    if (step === 'phone') {
      if (!msg.contact) return send(from.id, x.useButton, { reply_markup: kb({ text: x.btnPhone, request_contact: true }) });
      if (msg.contact.user_id !== from.id) return send(from.id, x.notYourPhone);
      await db.update('users', `id=eq.${from.id}`, { phone: '+' + String(msg.contact.phone_number).replace(/\D/g, '') });
      return ask(user, 'name');
    }
    if (step === 'name') {
      const name = String(msg.text || '').replace(/\s+/g, ' ').trim();
      if (!name || name.startsWith('/') || name.split(' ').length < 2 || name.length > 60 || /\d/.test(name)) return send(from.id, x.badName);
      const pretty = name.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      await db.update('users', `id=eq.${from.id}`, { name: pretty });
      return ask(user, 'loc');
    }
    if (step === 'loc') {
      if (!msg.location) return send(from.id, x.useButton, { reply_markup: kb({ text: x.btnLocation, request_location: true }) });
      const u = await db.update('users', `id=eq.${from.id}`, { lat: msg.location.latitude, lng: msg.location.longitude });
      return finish(u);
    }
  }

  if (msg.location) {
    await db.update('users', `id=eq.${from.id}`, { lat: msg.location.latitude, lng: msg.location.longitude });
    return send(from.id, '📍 ✅');
  }

  // Boshqa har qanday matn — yordam xizmatiga
  if (msg.text) {
    await forwardSupport(user, msg.text);
    return send(from.id, x.supportSent);
  }
}

// Mijoz xabari admin botga boradi; admin "Reply" qilsa — mijozga shu bot orqali qaytadi
async function forwardSupport(user, text) {
  const clean = String(text).slice(0, 2000);
  for (const adminId of cfg.ADMIN_IDS) {
    const m = await adminTg.call('sendMessage', {
      chat_id: adminId, parse_mode: 'HTML',
      text: `💬 <b>Mijoz xabari</b>\n👤 ${esc(user.name || user.tg_name || '')} ${user.username ? '@' + esc(user.username) : ''}\n📞 ${esc(user.phone || '—')}  💳 ${esc(user.card_no || '—')}\n\n${esc(clean)}\n\n<i>Javob berish uchun shu xabarga Reply qiling.</i>`,
    });
    await db.insert('support', { user_id: user.id, text: clean, admin_msg_id: m?.message_id || null }).catch(() => {});
  }
}

async function handleUpdate(u) {
  try {
    if (u.message) await onMessage(u.message);
    else if (u.callback_query) await tg.call('answerCallbackQuery', { callback_query_id: u.callback_query.id });
  } catch (e) {
    console.error('Bot xatosi:', e);
  }
}

async function setup() {
  if (!tg.token || cfg.PUBLIC_URL.includes('localhost')) return console.log('Mijoz boti sozlanmadi');
  await tg.call('setWebhook', {
    url: `${cfg.PUBLIC_URL}/webhook/${cfg.WEBHOOK_SECRET}`,
    secret_token: cfg.WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query'],
  });
  await tg.call('setChatMenuButton', { menu_button: { type: 'web_app', text: '💳 Kartam', web_app: { url: cfg.webAppUrl() } } });
  await tg.call('setMyCommands', { commands: [{ command: 'start', description: 'Kartam / Моя карта' }] });
  await tg.call('setMyDescription', { description: 'Green Market keshbek kartasi. 100 000 so\'mdan ortiq har xariddan 1% keshbek — do\'konimizda ishlating.' });
  console.log('Mijoz boti sozlandi, versiya', cfg.VERSION);
}

module.exports = { handleUpdate, setup, forwardSupport };
