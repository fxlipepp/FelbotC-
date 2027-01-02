const AFK = require('../models/AFK');
const fs = require('fs');
const path = require('path');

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

  const caption =
    '୨ৎ 𝙐𝙎𝙐𝘼𝙍𝙄𝙊 𝘼𝙁𝙆\n\n' +
    '💤 ' + mentionText(userId) + ' se encuentra ausente.\n\n' +
    '✧ 𝙈𝙊𝙏𝙄𝙑𝙊 𝘿𝙀 𝘼𝙐𝙎𝙀𝙉𝘾𝙄𝘼\n\n' +
    '> `' + afk.reason + '`\n\n' +
    '*Hasta pronto, vuelve cuando puedas.* 🌙\n\n' +
    '> Fxlbot 夜';
  const imagePath = path.join(process.cwd(), 'assets', 'imagenes', 'afk.jpg');

  if (fs.existsSync(imagePath)) {
    await sock.sendMessage(chatId, {
      image: fs.readFileSync(imagePath),
      caption,
      mentions: [userId]
    }, { quoted: message });
  } else {
    console.warn('[AFK] No se encontró assets/imagenes/afk.jpg; se enviará solo el texto.');
    await sock.sendMessage(chatId, { text: caption, mentions: [userId] }, { quoted: message });
  }
  return true;
}

async function returnFromAfk(sock, chatId, userId, message) {
  const normalized = normalizeJid(userId);
  if (!chatId?.endsWith('@g.us') || !normalized) return false;
  const afk = await AFK.findOneAndDelete({ chatId, userId: normalized });
  if (!afk) return false;

  const elapsed = durationText(afk.startedAt);
  await sock.sendMessage(chatId, {
    text:
      '୨ৎ 𝙐𝙎𝙐𝘼𝙍𝙄𝙊 𝘼𝙁𝙆\n\n' +
      '👻 ' + mentionText(normalized) + ' está activo nuevamente.\n\n' +
      '✧ 𝙈𝙊𝙏𝙄𝙑𝙊 𝘿𝙀 𝘼𝙐𝙎𝙀𝙉𝘾𝙄𝘼\n\n' +
      '> `' + afk.reason + '`\n\n' +
      '⏱️ Tiempo ausente: ' + elapsed + '.\n\n' +
      '*¡Qué bueno tenerte de vuelta!* ♡\n\n' +
      '> Fxlbot 夜',
    mentions: [normalized]
  }, message ? { quoted: message } : {});
  return true;
}

async function handleAfkMessage(sock, chatId, senderId, rawText, message) {
  if (!chatId?.endsWith('@g.us') || message?.key?.fromMe) return false;
  if (/^\.afk(?:\s|$)/i.test(String(rawText || '').trim())) return false;

  // Solo revisar menciones del mensaje NUEVO. Nunca inspeccionar quotedMessage:
  // al responder a un mensaje, sus menciones antiguas no deben disparar avisos AFK.
  const mentionedJids = [];
  const visited = new Set();
  const scanCurrentMessage = (node) => {
    if (!node || typeof node !== 'object' || visited.has(node)) return;
    visited.add(node);

    if (Array.isArray(node.contextInfo?.mentionedJid)) {
      mentionedJids.push(...node.contextInfo.mentionedJid);
    }

    for (const [key, value] of Object.entries(node)) {
      if (key === 'quotedMessage' || key === 'messageContextInfo') continue;
      if (value && typeof value === 'object') scanCurrentMessage(value);
    }
  };
  scanCurrentMessage(message?.message);

  const mentionedIds = [...new Set(mentionedJids.map(normalizeJid).filter(Boolean))];
  if (mentionedIds.length) {
    const afkUsers = await AFK.find({ chatId, userId: { $in: mentionedIds } });
    for (const afk of afkUsers) {
      await sock.sendMessage(chatId, {
        text:
          '*୨ৎ 𝙐𝙎𝙐𝘼𝙍𝙄𝙊 𝘼𝙁𝙆*\\n\\n' +
          '💤 ' + mentionText(afk.userId) + ' se encuentra *inactivo actualmente*.\\n' +
          '*Espera a que regrese para contactarlo.* 🌙',
        mentions: [afk.userId]
      }, { quoted: message });
    }
  }

  return returnFromAfk(sock, chatId, senderId, message);
}

async function handleAfkReaction(sock, event) {
  try {
    const chatId = event?.key?.remoteJid || event?.remoteJid;
    // No usar event.key.participant: identifica al autor del mensaje reaccionado.
    const reactor = event?.participant || event?.reaction?.participant || event?.reaction?.key?.participant || event?.sender;
    if (!chatId?.endsWith('@g.us') || !reactor) return false;
    return returnFromAfk(sock, chatId, reactor);
  } catch (error) {
    console.error('[AFK] Error procesando reacción:', error?.message || error);
    return false;
  }
}

module.exports = { handleAfkCommand, handleAfkMessage, handleAfkReaction };
