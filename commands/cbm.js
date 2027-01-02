const fs = require('fs');
const path = require('path');
const { prepareWAMessageMedia } = require('@whiskeysockets/baileys');
const CBM = require('../models/CBM');
const store = require('../lib/lightweight_store');
const { Carousel } = require('../lib/airich');

const ACTIONS = {
  besar: { label: 'BESAR', emoji: '💋', prompt: '¿A quién quieres besar?', image: 'besar.jpg', folder: 'besar' },
  coger: { label: 'COGER', emoji: '🔥', prompt: '¿Con quién quieres coger?', image: 'coger.png', folder: 'coger' },
  matar: { label: 'MATAR', emoji: '🔪', prompt: '¿A quién quieres matar?', image: 'matar.png', folder: 'matar' }
};

const normalizeJid = jid => {
  let value = String(jid || '').trim().replace(/[{}<>\s]/g, '').replace(/:\d+(?=@)/, '');
  if (/^\d+$/.test(value)) value += '@s.whatsapp.net';
  return value;
};

async function getParticipantJid(sock, participant) {
  const rawCandidates = [participant?.phoneNumber, participant?.jid, participant?.id, participant?.lid]
    .filter(Boolean);
  const candidates = rawCandidates.map(normalizeJid);

  const phoneJid = candidates.find(jid => jid.endsWith('@s.whatsapp.net') || jid.endsWith('@c.us'));
  if (phoneJid) return phoneJid;

  const lid = candidates.find(jid => jid.endsWith('@lid'));
  if (lid) {
    try {
      const mapping = sock.signalRepository?.lidMapping;
      const pn = await mapping?.getPNForLID?.(lid);
      if (pn) return normalizeJid(pn);

      const alternatePn = await sock.getPNForLID?.(lid);
      if (alternatePn) return normalizeJid(alternatePn);
    } catch (error) {
      console.error('[CBM] No se pudo resolver LID:', error.message);
    }
  }

  // Si no existe el mapeo PN, conservar el LID original: descartarlo elimina participantes del juego.
  return candidates.find(jid => jid.endsWith('@lid')) || candidates[0] || '';
}

function participantAliases(participant) {
  return [participant?.id, participant?.jid, participant?.lid, participant?.phoneNumber]
    .filter(Boolean).map(normalizeJid);
}

function hydrateParticipantNamesFromHistory(chatId) {
  // Recuperar pushName públicos de mensajes recientes ya guardados en este grupo.
  // No consulta contacts ni la agenda del teléfono.
  const history = store.messages?.[chatId];
  if (!Array.isArray(history)) return;

  for (const msg of history) {
    const publicName = String(msg?.pushName || '').replace(/[@{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 25);
    if (!publicName || /^\+?[\d\s().-]+$/.test(publicName)) continue;

    const ids = [msg?.key?.participant, msg?.key?.participantAlt].filter(Boolean);
    for (const id of ids) store.participantNames[id] = publicName;
  }
}

async function getParticipantLabel(participant, jid, index) {
  // Usar solo el nombre público recibido desde WhatsApp en el grupo; nunca consultar la agenda.
  const aliases = [...new Set([
    jid,
    ...participantAliases(participant || {})
  ].filter(Boolean).map(normalizeJid))];

  const cachedName = aliases
    .map(alias => store.participantNames?.[alias])
    .find(Boolean);
  const name = participant?.notify || participant?.pushName || participant?.name ||
    participant?.verifiedName || cachedName;

  if (name) {
    const cleanName = String(name).replace(/[@{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 25);
    if (cleanName && !/^\+?[\d\s().-]+$/.test(cleanName)) return '@' + cleanName;
  }

  const normalized = normalizeJid(jid);
  const number = normalized.endsWith('@s.whatsapp.net') || normalized.endsWith('@c.us')
    ? normalized.split('@')[0].replace(/[^0-9]/g, '')
    : '';
  return number ? '@' + number : 'Usuario ' + (index + 1);
}

function getAsset(...parts) {
  return path.join(process.cwd(), 'assets', ...parts);
}

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

async function cbmCommand(sock, chatId, senderId, message) {
  if (!chatId.endsWith('@g.us')) {
    await sock.sendMessage(chatId, { text: '୨ৎ Este juego solo se puede iniciar dentro de un grupo.' }, { quoted: message });
    return;
  }

  const headerPath = getAsset('imagenes', 'cbm.jpg');
  const cardsPath = getAsset('cbm carrusel');
  const missing = [headerPath, ...Object.values(ACTIONS).map(a => path.join(cardsPath, a.image))].filter(file => !fs.existsSync(file));
  if (missing.length) {
    await sock.sendMessage(chatId, { text: '❌ No encuentro todos los recursos del juego en assets. Revisa las rutas de las imágenes de CBM.' }, { quoted: message });
    console.error('[CBM] Recursos faltantes:', missing);
    return;
  }

  const metadata = await sock.groupMetadata(chatId);
  const botId = normalizeJid(sock.user?.id);
  const playerId = normalizeJid(senderId);
  const participants = metadata.participants || [];
  hydrateParticipantNamesFromHistory(chatId);
  const senderParticipant = participants.find(p => participantAliases(p).includes(playerId));
  const resolvedPlayerId = senderParticipant
    ? await getParticipantJid(sock, senderParticipant)
    : playerId;

  const participantByJid = new Map();
  for (const participant of participants) {
    const jid = await getParticipantJid(sock, participant);
    if (!jid) continue;
    participantByJid.set(jid, participant);
  }

  const excludedIds = new Set([playerId, resolvedPlayerId, botId]);
  for (const alias of participantAliases(senderParticipant || {})) excludedIds.add(alias);
  for (const participant of participants) {
    if (participantAliases(participant).some(alias => alias === botId)) {
      for (const alias of participantAliases(participant)) excludedIds.add(alias);
    }
  }
  const unique = [...participantByJid.keys()].filter(id => !excludedIds.has(id));

  if (unique.length < 3) {
    await sock.sendMessage(chatId, { text: '❌ Necesito al menos otros 3 participantes para iniciar la partida.' }, { quoted: message });
    return;
  }

  const selected = [];
  while (selected.length < 3) {
    const candidate = pickRandom(unique);
    if (!selected.includes(candidate)) selected.push(candidate);
  }

  const game = await CBM.create({
    chatId,
    playerId: resolvedPlayerId,
    playerAltId: playerId,
    participants: selected,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000)
  });

  // Igual que .todos: mostrar el identificador real de WhatsApp, no nombres inventados.
  // Los JID siguen siendo los mismos para las menciones y la lógica del juego.
  const selectedLabels = selected.map((jid) => {
    const normalized = normalizeJid(jid);
    const identifier = normalized.split('@')[0].replace(/[^0-9]/g, '');
    return identifier ? '@' + identifier : '@usuario';
  });
  const names = selectedLabels.map((label, i) => (i + 1) + '. ' + label).join('\n');
  const caption =
    '୨ৎ 𝘽𝙀𝙎𝘼𝙍, 𝘾𝙊𝙂𝙀𝙍 𝙊 𝙈𝘼𝙏𝘼𝙍 🔥\n\n' +
    '@' + resolvedPlayerId.split('@')[0] + ', te han tocado estos 3 usuarios. Ahora elige... 👀\n\n' +
    names + '\n\n✧ Desliza el carrusel y decide su destino.';

  await sock.sendMessage(chatId, {
    image: fs.readFileSync(headerPath),
    caption,
    mentions: [resolvedPlayerId, ...selected]
  }, { quoted: message });

  const cards = [];
  for (const [action, data] of Object.entries(ACTIONS)) {
    const imageBuffer = fs.readFileSync(path.join(cardsPath, data.image));
    const media = await prepareWAMessageMedia(
      { image: imageBuffer },
      { upload: sock.waUploadToServer }
    );

    cards.push({
      header: { title: data.emoji + ' ' + data.label, hasMediaAttachment: true, ...media },
      body: { text: data.prompt },
      footer: { text: 'FELBOT 夜 • Elige una sola opción' },
      nativeFlowMessage: {
        buttons: selected.map((target, index) => ({
          name: 'quick_reply',
          buttonParamsJson: JSON.stringify({
            display_text: (index + 1) + '. ' + selectedLabels[index],
            id: 'cbm::' + game._id.toString() + '::' + action + '::' + encodeURIComponent(target)
          })
        })),
        messageParamsJson: ''
      }
    });
  }

  const carousel = new Carousel(sock)
    .setBody('୨ৎ 𝘽𝙀𝙎𝘼𝙍 • 𝘾𝙊𝙂𝙀𝙍 • 𝙈𝘼𝙏𝘼𝙍')
    .addCard(cards);

  await carousel.send(chatId, { quoted: message });
}

async function handleCbmButton(sock, chatId, senderId, buttonId, message) {
  const parts = String(buttonId).split('::');
  if (parts.length !== 4) return true;

  const [, gameId, action, encodedTarget] = parts;
  if (!Object.prototype.hasOwnProperty.call(ACTIONS, action)) return true;

  let targetId;
  try { targetId = decodeURIComponent(encodedTarget); } catch { return true; }

  const playerId = normalizeJid(senderId);
  const game = await CBM.findOne({ _id: gameId, chatId, status: 'active' });

  // Resolver el LID del usuario que pulsa y comprobar también su ID alternativo.
  if (!game) return true;
  const metadata = await sock.groupMetadata(chatId);
  const clickingParticipant = (metadata.participants || []).find(p => participantAliases(p).includes(playerId));
  const clickingJid = clickingParticipant
    ? await getParticipantJid(sock, clickingParticipant)
    : playerId;
  if (
    normalizeJid(game.playerId) !== clickingJid &&
    normalizeJid(game.playerAltId) !== playerId
  ) return true;

  if (game.expiresAt.getTime() <= Date.now()) {
    await CBM.updateOne({ _id: game._id }, { $set: { status: 'expired' } });
    await sock.sendMessage(chatId, { text: '⌛ Esta partida ya terminó o ha expirado. Inicia otra con .cbm.' }, { quoted: message });
    return true;
  }

  if (!game.participants.includes(targetId)) {
    await sock.sendMessage(chatId, { text: '❌ Esa opción no pertenece a esta partida.' }, { quoted: message });
    return true;
  }

  const update = await CBM.findOneAndUpdate(
    { _id: game._id, status: 'active', expiresAt: { $gt: new Date() }, ['choices.' + action]: null },
    { $set: { ['choices.' + action]: targetId } },
    { returnDocument: 'after' }
  );

  if (!update) {
    const latest = await CBM.findById(game._id);
    const text = latest?.status === 'completed'
      ? '🏁 Esta partida ya está completa.'
      : latest?.choices?.[action]
        ? '⚠️ Ya hiciste tu elección de ' + ACTIONS[action].label + '.'
        : '⌛ Esta partida ya no está disponible.';
    // Una elección por tarjeta: los toques posteriores no generan otra respuesta.
    if (!latest?.choices?.[action]) {
      await sock.sendMessage(chatId, { text }, { quoted: message });
    }
    return true;
  }

  const data = ACTIONS[action];
  const resultText =
    '୨ৎ 𝙍𝙀𝙎𝙐𝙇𝙏𝘼𝘿𝙊\n\n' +
    '@' + playerId.split('@')[0] + ' ha elegido ' + data.emoji + ' *' + data.label + '* a @' + targetId.split('@')[0] + '.';

  const gifDir = getAsset('cbm', data.folder);
  let gifs = [];
  try {
    gifs = fs.readdirSync(gifDir).filter(file => /\.(gif|mp4)$/i.test(file));
  } catch (error) {
    console.error('[CBM] No se pudo leer la carpeta GIF:', gifDir, error.message);
  }

  const mentions = [playerId, targetId];
  if (gifs.length) {
    const gifPath = path.join(gifDir, pickRandom(gifs));
    await sock.sendMessage(chatId, {
      video: fs.readFileSync(gifPath),
      gifPlayback: true,
      caption: resultText,
      mentions
    }, { quoted: message });
  } else {
    await sock.sendMessage(chatId, { text: resultText, mentions }, { quoted: message });
  }

  const completed = ['besar', 'coger', 'matar'].every(key => update.choices?.[key]);
  if (completed) {
    await CBM.updateOne({ _id: update._id, status: 'active' }, { $set: { status: 'completed' } });
    await sock.sendMessage(chatId, {
      text: '🏁 ¡Partida terminada! @' + playerId.split('@')[0] + ' completó sus tres elecciones. ♡',
      mentions: [playerId]
    });
  } else {
    const remaining = ['besar', 'coger', 'matar'].filter(key => !update.choices?.[key]).map(key => ACTIONS[key].label.toLowerCase());
    await sock.sendMessage(chatId, {
      text: '୨ৎ Te falta elegir: ' + remaining.join(', ') + '.'
    });
  }

  return true;
}

module.exports = { cbmCommand, handleCbmButton };
