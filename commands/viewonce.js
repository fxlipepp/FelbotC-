const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

/**
 * Desenvuelve los contenedores que Baileys usa para mensajes citados.
 * Los mensajes de una sola visualización vienen dentro de viewOnceMessage,
 * viewOnceMessageV2 o viewOnceMessageV2Extension.
 */
function unwrapQuotedContent(content) {
    let current = content;

    for (let i = 0; i < 10 && current; i++) {
        const next =
            current.ephemeralMessage?.message ||
            current.documentWithCaptionMessage?.message ||
            current.viewOnceMessage?.message ||
            current.viewOnceMessageV2?.message ||
            current.viewOnceMessageV2Extension?.message;

        if (!next) break;
        current = next;
    }

    return current || {};
}

function getViewOnceMedia(content) {
    const quoted = unwrapQuotedContent(content);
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
        throw new Error('El mensaje no contiene multimedia descargable.');
    }

    const stream = await downloadContentFromMessage(media, mediaType);
    const chunks = [];

    for await (const chunk of stream) {
        chunks.push(chunk);
    }

    const buffer = Buffer.concat(chunks);
    if (!buffer.length) {
        throw new Error('La descarga terminó sin contenido multimedia.');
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
            text: '⚠️ Responde directamente a una foto o video de visualización única con *.viewonce* o *.vv*.'
        }, { quoted: message });
        return;
    }

    const target = getViewOnceMedia(quotedRaw);
    if (!target) {
        await sock.sendMessage(chatId, {
            text: '❌ El mensaje citado no contiene una foto o video compatible.'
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
        console.error('[VIEWONCE] No se pudo recuperar el multimedia:', error);
        await sock.sendMessage(chatId, {
            text: '❌ No pude recuperar ese archivo. Es posible que WhatsApp ya no tenga disponible el contenido multimedia.'
        }, { quoted: message });
    }
}

module.exports = viewonceCommand;
module.exports.unwrapQuotedContent = unwrapQuotedContent;
module.exports.getViewOnceMedia = getViewOnceMedia;
