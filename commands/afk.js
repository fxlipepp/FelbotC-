const AFK = require('../models/AFK');

function normalizeJid(value) {
  return String(value || '').replace(/:[^@]+(?=@)/, '').trim();
}

function mentionText(jid) {
  return '@' + String(jid || '').split('@')[0].split(':')[0];
}

function durationText(startedAt, endedAt = Date.now()) {
  let seconds = Math.max(0, Math.floor((endedAt - new Date(startedAt).getTime()) / 1000));
  const days = Math.floor(seconds / 86400); seconds %= 86400;
  const hours = Math.floor(seconds / 3600); seconds %= 3600;
  const minutes = Math.floor(seconds / 60); seconds %= 60;
  const parts = [];
  if (days) parts.push(days + ' día' + (days === 1 ? '' : 's'));
  if (hours) parts.push(hours + ' hora' + (hours === 1 ? '' : 's'));
  if (minutes) parts.push(minutes + ' minuto' + (minutes === 1 ? '' : 's'));
  if (seconds || !parts.length) parts.push(seconds + ' segundo' + (seconds === 1 ? '' : 's'));
  return parts.join(', ');
}

async function handleAfkCommand(sock, chatId, senderId, rawText, message) {
  if (!String(rawText || '').trim().toLowerCase().startsWith('.afk')) return false;
  if (!chatId?.endsWith('@g.us')) {
    await sock.sendMessage(chatId, { text: '💤 El comando .afk solo funciona dentro de grupos.' }, { quoted: message });
    return true;
  }
  const userId = normalizeJid(senderId);
  if (!userId) return true;
  const reason = String(rawText).trim().replace(/^\.afk\b/i, '').trim() || 'Sin motivo especificado';
  const afk = await AFK.findOneAndUpdate(
    { chatId, userId },
    { $set: { reason: reason.slice(0, 500), startedAt: new Date() } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await sock.sendMessage(chatId, {
    text: '୨ৎ 𝘼𝙁𝙆 𝙈𝙊𝘿𝙀\n💤 ' + mentionText(userId) + ' se encuentra ausente.\n\n✧ 𝙈𝙊𝙏𝙄𝙑𝙊 𝘿𝙀 𝘼𝙐𝙎𝙀𝙉𝘾𝙄𝘼\n' + afk.reason + '\n\nNo está disponible por el momento. ♡\n\nFELBOT 夜',
    mentions: [userId]
  }, { quoted: message });
  return true;
}

async function returnFromAfk(sock, chatId, userId, message) {
  const normalized = normalizeJid(userId);
  if (!chatId?.endsWith('@g.us') || !normalized) return false;
  const afk = await AFK.findOneAndDelete({ chatId, userId: normalized });
  if (!afk) return false;
  const elapsed = durationText(afk.startedAt);
  await sock.sendMessage(chatId, {
    text: '୨ৎ 𝘼𝙁𝙆 𝙈𝙊𝘿𝙀\n🟢 ' + mentionText(normalized) + ' está activo nuevamente.\n\n✧ 𝙈𝙊𝙏𝙄𝙑𝙊 𝘿𝙀 𝘼𝙐𝙎𝙀𝙉𝘾𝙄𝘼\n' + afk.reason + '\n\n⏱️ Tiempo en AFK: *' + elapsed + '*\n\nFELBOT 夜',
    mentions: [normalized]
  }, message ? { quoted: message } : {});
  return true;
}

async function handleAfkMessage(sock, chatId, senderId, rawText, message) {
  if (!chatId?.endsWith('@g.us') || message?.key?.fromMe) return false;
  if (/^\.afk(?:\s|$)/i.test(String(rawText || '').trim())) return false;
  return returnFromAfk(sock, chatId, senderId, message);
}

async function handleAfkReaction(sock, event) {
  try {
    const chatId = event?.key?.remoteJid || event?.remoteJid;
    // Baileys reaction updates expose the reactor as participant on the update.
    // Do not use event.key.participant: it identifies the author of the reacted-to message.
    const reactor = event?.participant || event?.reaction?.participant || event?.reaction?.key?.participant || event?.sender;
    if (!chatId?.endsWith('@g.us') || !reactor) return false;
    return returnFromAfk(sock, chatId, reactor);
  } catch (error) {
    console.error('[AFK] Error procesando reacción:', error?.message || error);
    return false;
  }
}

module.exports = { handleAfkCommand, handleAfkMessage, handleAfkReaction };
