const fs = require('fs');
const path = require('path');
const { prepareWAMessageMedia } = require('@whiskeysockets/baileys');
const { Carousel } = require('../lib/airich');

const normalizeJid = value => {
  let jid = String(value || '').trim().replace(/[{}<>\s]/g, '').replace(/:\d+(?=@)/, '');
  if (/^\d+$/.test(jid)) jid += '@s.whatsapp.net';
  if (jid.endsWith('@c.us')) jid = jid.replace('@c.us', '@s.whatsapp.net');
  return jid;
};

async function resolveParticipant(sock, participant) {
  const values = [participant?.phoneNumber, participant?.jid, participant?.id, participant?.lid]
    .filter(Boolean).map(normalizeJid);
  const pn = values.find(x => x.endsWith('@s.whatsapp.net'));
  if (pn) return pn;

  const lid = values.find(x => x.endsWith('@lid'));
  if (lid) {
    try {
      const mapped = await sock.signalRepository?.lidMapping?.getPNForLID?.(lid);
      if (mapped) return normalizeJid(mapped);
      const fallback = await sock.getPNForLID?.(lid);
      if (fallback) return normalizeJid(fallback);
    } catch (error) {
      console.error('[PRUEBACBM] Error resolviendo LID:', error.message);
    }
    return lid;
  }
  return values[0] || '';
}

function getLabel(participant, jid, index) {
  const normalized = normalizeJid(jid);
  if (normalized.endsWith('@s.whatsapp.net')) return '@' + normalized.split('@')[0];
  return String(participant?.notify || participant?.name || participant?.verifiedName || ('Participante ' + (index + 1)))
    .replace(/[{}]/g, '').slice(0, 28);
}

async function pruebacbmCommand(sock, chatId, senderId, message) {
  if (!chatId.endsWith('@g.us')) {
    await sock.sendMessage(chatId, { text: '୨ৎ Este comando solo funciona dentro de un grupo.' }, { quoted: message });
    return;
  }

  const metadata = await sock.groupMetadata(chatId);
  const sender = normalizeJid(senderId);
  const bot = normalizeJid(sock.user?.id);
  const participants = metadata.participants || [];
  const selected = [];

  for (const participant of participants) {
    const jid = await resolveParticipant(sock, participant);
    const aliases = [participant?.id, participant?.jid, participant?.lid, participant?.phoneNumber]
      .filter(Boolean).map(normalizeJid);
    if (!jid || jid === sender || jid === bot || aliases.includes(sender) || aliases.includes(bot)) continue;
    if (selected.some(item => item.jid === jid)) continue;
    selected.push({ jid, participant });
    if (selected.length === 3) break;
  }

  if (!selected.length) {
    await sock.sendMessage(chatId, { text: '❌ Necesito al menos otro participante para probar las menciones.' }, { quoted: message });
    return;
  }

  const mentionIds = selected
    .map(item => item.jid)
    .filter(jid => jid.endsWith('@s.whatsapp.net'));
  const labels = selected.map((item, i) => getLabel(item.participant, item.jid, i));
  const mentionText = selected.map((item, i) => labels[i]).join(' • ');
  const intro = '🧪 PRUEBA DE MENCIONES CBM\n\n' +
    'Participantes detectados: ' + mentionText + '\n' +
    'Si WhatsApp reconoce el @, al tocarlo debe abrir el perfil.';

  const quickButtons = selected.map((item, i) => ({
    buttonId: 'pruebacbm_legacy_' + i,
    buttonText: { displayText: labels[i] },
    type: 1
  }));

  // 1. Botones clásicos (ButtonsMessage / legacy).
  try {
    await sock.sendMessage(chatId, {
      text: intro + '\n\n🟦 FORMATO 1: BOTONES CLÁSICOS',
      mentions: mentionIds,
      footer: 'FELBOT 夜 • Legacy Buttons',
      buttons: quickButtons
    }, { quoted: message });
  } catch (error) {
    console.error('[PRUEBACBM] Legacy:', error.message);
    await sock.sendMessage(chatId, { text: '❌ FORMATO 1 (Legacy) falló: ' + error.message });
  }

  // 2. TemplateMessage con quick replies.
  try {
    await sock.sendMessage(chatId, {
      text: intro + '\n\n🟪 FORMATO 2: TEMPLATE BUTTONS',
      mentions: mentionIds,
      footer: 'FELBOT 夜 • Template',
      templateButtons: selected.map((item, i) => ({
        index: i,
        quickReplyButton: { displayText: labels[i], id: 'pruebacbm_template_' + i }
      }))
    }, { quoted: message });
  } catch (error) {
    console.error('[PRUEBACBM] Template:', error.message);
    await sock.sendMessage(chatId, { text: '❌ FORMATO 2 (Template) falló: ' + error.message });
  }

  // 3. Native Flow quick_reply.
  try {
    await sock.sendMessage(chatId, {
      text: intro + '\n\n🟩 FORMATO 3: NATIVE FLOW QUICK REPLY',
      mentions: mentionIds,
      footer: 'FELBOT 夜 • Native Flow',
      interactiveButtons: selected.map((item, i) => ({
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({
          display_text: labels[i],
          id: 'pruebacbm_native_' + i
        })
      }))
    }, { quoted: message });
  } catch (error) {
    console.error('[PRUEBACBM] Native Flow:', error.message);
    await sock.sendMessage(chatId, { text: '❌ FORMATO 3 (Native Flow) falló: ' + error.message });
  }

  // 4. ListMessage: las filas también muestran el @ en su título.
  try {
    await sock.sendMessage(chatId, {
      text: intro + '\n\n🟧 FORMATO 4: LIST MESSAGE',
      mentions: mentionIds,
      title: 'Prueba de participantes',
      footer: 'FELBOT 夜 • List Message',
      buttonText: 'Ver participantes',
      sections: [{
        title: 'Elige un participante',
        rows: selected.map((item, i) => ({
          title: labels[i],
          description: 'Prueba de mención ' + (i + 1),
          rowId: 'pruebacbm_list_' + i
        }))
      }]
    }, { quoted: message });
  } catch (error) {
    console.error('[PRUEBACBM] List:', error.message);
    await sock.sendMessage(chatId, { text: '❌ FORMATO 4 (List) falló: ' + error.message });
  }

  // 5. Carrusel Native Flow, igual al formato usado por .cbm.
  try {
    const cardsPath = path.join(process.cwd(), 'assets', 'cbm carrusel');
    const images = ['besar.jpg', 'coger.png', 'matar.png'];
    const cards = [];

    for (let i = 0; i < 3; i++) {
      const imagePath = path.join(cardsPath, images[i]);
      if (!fs.existsSync(imagePath)) throw new Error('Falta la imagen: ' + imagePath);
      const media = await prepareWAMessageMedia(
        { image: fs.readFileSync(imagePath) },
        { upload: sock.waUploadToServer }
      );
      cards.push({
        header: { title: ['💋 BESAR', '🔥 COGER', '🔪 MATAR'][i], hasMediaAttachment: true, ...media },
        body: { text: intro + '\n\nTarjetas con @ en los botones:' },
        footer: { text: 'FELBOT 夜 • Prueba CBM' },
        nativeFlowMessage: {
          buttons: selected.map((item, j) => ({
            name: 'quick_reply',
            buttonParamsJson: JSON.stringify({
              display_text: labels[j],
              id: 'pruebacbm_carousel_' + i + '_' + j
            })
          })),
          messageParamsJson: ''
        }
      });
    }

    const carousel = new Carousel(sock)
      .setBody(intro)
      .setContextInfo({ mentionedJid: mentionIds })
      .addCard(cards);
    await carousel.send(chatId, { quoted: message, mentions: mentionIds });
  } catch (error) {
    console.error('[PRUEBACBM] Carousel:', error.message);
    await sock.sendMessage(chatId, { text: '❌ FORMATO 5 (Carrusel) falló: ' + error.message });
  }

  await sock.sendMessage(chatId, {
    text: '✅ PRUEBA ENVIADA.\n\nRevisa cuál formato muestra los @ correctamente y dime el número: 1, 2, 3, 4 o 5. El formato 5 es el mismo tipo de botón que usa el carrusel de .cbm.'
  }, { quoted: message });
}

module.exports = { pruebacbmCommand };
