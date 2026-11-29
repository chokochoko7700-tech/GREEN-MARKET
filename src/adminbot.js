// Admin boti: kassa paneliga kirishni tasdiqlash, statistika, mijoz xabarlariga javob
const db = require('./db');
const tgs = require('./tg');
const t = require('./texts');
const cfg = require('./config');
const cards = require('./cards');

const tg = tgs.admin;
const send = (chat_id, text, extra = {}) => tg.call('sendMessage', { chat_id, text, parse_mode: 'HTML', ...extra });
const esc = (s) => String(s ?? '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));

let username = null;
const botUsername = async () => {
  if (!username) { const me = await tg.call('getMe'); username = me?.username || null; }
  return username;
};

const panelButton = () => ({ inline_keyboard: [[{ text: '🖥 Kassa panelini ochish', url: cfg.kassaUrl() }]] });

async function stats() {
  const since = new Date(Date.now() + 5 * 3600e3); since.setUTCHours(0, 0, 0, 0);
  const from = new Date(since.getTime() - 5 * 3600e3).toISOString();
  const tx = await db.select('cb_tx', `created_at=gte.${from}&select=kind,amount,purchase`);
  const earn = tx.filter((x) => x.kind === 'earn');
  const users = await db.select('users', `registered_at=gte.${from}&select=id`);
  const f = cards.fmt;
  return `📊 <b>Bugun</b>\n🧾 Xaridlar: ${earn.length} ta · ${f(earn.reduce((s, x) => s + (x.purchase || 0), 0))} so'm\n✅ Berilgan keshbek: ${f(earn.reduce((s, x) => s + x.amount, 0))} so'm\n💳 Ishlatilgan: ${f(-tx.filter((x) => x.kind === 'spend').reduce((s, x) => s + x.amount, 0))} so'm\n👤 Yangi kartalar: ${users.length}`;
}

async function approveLogin(from, code) {
  const s = await db.one('kassa_sessions', `code=eq.${encodeURIComponent(code)}`);
  if (!s || new Date(s.expires_at) < new Date()) return send(from.id, '⌛️ Kirish kodi eskirgan. Kassa sahifasini yangilang.');
  if (s.approved_at) return send(from.id, '✅ Bu kirish allaqachon tasdiqlangan.');
  await db.update('kassa_sessions', `code=eq.${encodeURIComponent(code)}`, {
    admin_id: from.id, approved_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 30 * 24 * 3600e3).toISOString(),
  });
  return send(from.id, `✅ <b>Kassa paneliga kirish tasdiqlandi</b>\nQurilma 30 kun davomida eslab qolinadi.\n\nKod: <code>${esc(code)}</code>`);
}

async function onMessage(msg) {
  const from = msg.from;
  if (!from || msg.chat.type !== 'private') return;
  if (!cfg.isAdmin(from.id)) {
    return send(from.id, `⛔️ Bu bot faqat do'kon adminlari uchun.\nSizning ID: <code>${from.id}</code>`);
  }

  const m = String(msg.text || '').match(/^\/start\s+k_([A-Za-z0-9]{6,32})$/);
  if (m) return approveLogin(from, m[1]);

  // Mijoz xabariga Reply — javob mijozga do'kon boti orqali boradi
  if (msg.reply_to_message && msg.text) {
    const s = await db.one('support', `admin_msg_id=eq.${msg.reply_to_message.message_id}`);
    if (s) {
      const u = await db.one('users', `id=eq.${s.user_id}`);
      const ok = await tgs.shop.call('sendMessage', { chat_id: s.user_id, parse_mode: 'HTML', text: t(u?.lang).supportReply(esc(msg.text)) });
      return send(from.id, ok ? '✅ Javob mijozga yuborildi' : '❌ Yuborilmadi (mijoz botni bloklagan bo\'lishi mumkin)');
    }
  }

  if (msg.text === '/stats') return send(from.id, await stats(), { reply_markup: panelButton() });

  return send(from.id, `🛠 <b>Green Market — admin</b>\n\nKassa paneli noutbuk yoki monitorda brauzerda ochiladi. Ekrandagi QR-kodni telefon bilan skanerlab kirasiz.\n\n${cfg.kassaUrl()}\n\n/stats — bugungi statistika`, { reply_markup: panelButton(), disable_web_page_preview: true });
}

async function handleUpdate(u) {
  try {
    if (u.message) await onMessage(u.message);
    else if (u.callback_query) await tg.call('answerCallbackQuery', { callback_query_id: u.callback_query.id });
  } catch (e) {
    console.error('Admin bot xatosi:', e);
  }
}

async function setup() {
  if (!tgs.hasAdminBot || cfg.PUBLIC_URL.includes('localhost')) return console.log('Admin bot sozlanmadi');
  await tg.call('setWebhook', {
    url: `${cfg.PUBLIC_URL}/webhook-admin/${cfg.ADMIN_WEBHOOK_SECRET}`,
    secret_token: cfg.ADMIN_WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query'],
  });
  await tg.call('setChatMenuButton', { menu_button: { type: 'default' } });
  await tg.call('setMyCommands', { commands: [{ command: 'start', description: 'Kassa paneli' }, { command: 'stats', description: 'Bugungi statistika' }] });
  await botUsername();
  console.log('Admin bot sozlandi', username ? '@' + username : '');
}

module.exports = { handleUpdate, setup, botUsername };
