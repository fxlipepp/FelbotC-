const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const store = require('../lib/lightweight_store');

// Desenvuelve solo contenedores normales; nunca abre mensajes view-once.
function unwrapQuotedContent(content) {
    let current = content;

    for (let i = 0; i < 10 && current; i++) {
        if (
            current.viewOnceMessage ||
            current.viewOnceMessageV2 ||
            current.viewOnceMessageV2Extension
        ) {
            return { isViewOnce: true };
        }

        const next =
            current.ephemeralMessage?.message ||
            current.documentWithCaptionMessage?.message;

        if (!next) break;
        current = next;
    }

    return { content: current || {}, isViewOnce: false };
}

function getQuotedMedia(content) {
    const unwrapped = unwrapQuotedContent(content);
    if (unwrapped.isViewOnce) return { isViewOnce: true };

    const quoted = unwrapped.content;
    if (quoted.imageMessage) {
        return { media: quoted.imageMessage, mediaType: 'image' };
    }
    if (quoted.videoMessage) {
        return { media: quoted.videoMessage, mediaType: 'video' };
    }

    return null;
}

async function downloadMedia(media, mediaType) {
    if (!media || (!media.url && !media.directPath)) {
        throw new Error('El mensaje no contiene una referencia descargable.');
    }

    const stream = await downloadContentFromMessage(media, mediaType);
    const chunks = [];

    for await (const chunk of stream) {
        chunks.push(chunk);
    }

    const buffer = Buffer.concat(chunks);
    if (!buffer.length) {
        throw new Error('WhatsApp no devolvió datos multimedia.');
    }

    return buffer;
}

async function viewonceCommand(sock, chatId, message) {
    const contextInfo =
        message?.message?.extendedTextMessage?.contextInfo ||
        message?.message?.imageMessage?.contextInfo ||
        message?.message?.videoMessage?.contextInfo;

    const quotedRaw = contextInfo?.quotedMessage;

    if (!quotedRaw) {
        await sock.sendMessage(chatId, {
            text: '⚠️ Responde a una foto o video normal con *.viewonce* o *.vv* para reenviarlo.'
        }, { quoted: message });
        return;
    }

    // El objeto citado puede venir recortado. Primero buscamos el mensaje
    // original en el almacén ligero usando stanzaId; luego usamos el citado.
    let sourceContent = quotedRaw;
    const stanzaId = contextInfo?.stanzaId;

    if (stanzaId && typeof store.loadMessage === 'function') {
        try {
            const storedMessage = await store.loadMessage(chatId, stanzaId);
            if (storedMessage?.message) {
                sourceContent = storedMessage.message;
            }
        } catch (lookupError) {
            console.warn('[VIEWONCE] No se pudo consultar el mensaje guardado:', lookupError?.message || lookupError);
        }
    }

    let target = getQuotedMedia(sourceContent);

    // Si el almacén no tenía el mensaje completo, probamos el contenido citado.
    if (!target && sourceContent !== quotedRaw) {
        target = getQuotedMedia(quotedRaw);
    }

    if (target?.isViewOnce) {
        await sock.sendMessage(chatId, {
            text: '🔒 Ese contenido fue enviado como visualización única. Pídele a quien lo envió que lo comparta como foto o video normal.'
        }, { quoted: message });
        return;
    }

    if (!target) {
        await sock.sendMessage(chatId, {
            text: '❌ No encontré una foto o video normal en el mensaje citado. Comprueba que el mensaje original siga en el historial del bot.'
        }, { quoted: message });
        return;
    }

    try {
        await sock.sendMessage(chatId, {
            react: { text: '⌛️', key: message.key }
        });

        const { media, mediaType } = target;
        const buffer = await downloadMedia(media, mediaType);
        const caption = media.caption || '';

        const payload = mediaType === 'image'
            ? { image: buffer, caption }
            : {
                video: buffer,
                caption,
                mimetype: media.mimetype || 'video/mp4',
                ...(media.gifPlayback ? { gifPlayback: true } : {})
            };

        await sock.sendMessage(chatId, payload, { quoted: message });
        await sock.sendMessage(chatId, {
            react: { text: '✅', key: message.key }
        });
    } catch (error) {
        console.error('[VIEWONCE] Error al reenviar multimedia:', error);
        await sock.sendMessage(chatId, {
            text: '❌ No pude descargar esa foto o video. Puede que el archivo ya no esté disponible o que WhatsApp haya rechazado la descarga.'
        }, { quoted: message });
    }
}

module.exports = viewonceCommand;
module.exports.unwrapQuotedContent = unwrapQuotedContent;
module.exports.getQuotedMedia = getQuotedMedia;
