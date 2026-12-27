const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const store = require('../lib/lightweight_store');

const CREDIT = '> 🔓 Recuperado por: FELBOT 夜';

// Desenvuelve contenedores normales. Los mensajes de visualización única
// se identifican y rechazan; nunca se intenta extraer su contenido.
function unwrapQuotedContent(content) {
    let current = content;

    for (let i = 0; i < 10 && current; i++) {
        if (
            current.viewOnceMessage ||
            current.viewOnceMessageV2 ||
            current.viewOnceMessageV2Extension
        ) {
            return { isViewOnce: true, content: current };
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
    if (quoted.audioMessage) {
        return { media: quoted.audioMessage, mediaType: 'audio' };
    }

    return null;
}

function getContextInfo(message) {
    const content = message?.message || {};
    return (
        content.extendedTextMessage?.contextInfo ||
        content.imageMessage?.contextInfo ||
        content.videoMessage?.contextInfo ||
        content.audioMessage?.contextInfo ||
        content.documentMessage?.contextInfo ||
        content.documentWithCaptionMessage?.message?.extendedTextMessage?.contextInfo ||
        null
    );
}

async function downloadMedia(media, mediaType) {
    if (!media || (!media.url && !media.directPath)) {
        throw new Error('El mensaje citado no contiene una referencia descargable.');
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
    const contextInfo = getContextInfo(message);
    const quotedRaw = contextInfo?.quotedMessage;

    if (!quotedRaw) {
        await sock.sendMessage(chatId, {
            text: '⚠️ Responde a una foto, video o nota de voz normal con *.ver*, *.vv* o *.viewonce*.'
        }, { quoted: message });
        return;
    }

    // Recupera el mensaje completo del almacén cuando esté disponible.
    let sourceContent = quotedRaw;
    const stanzaId = contextInfo?.stanzaId;
    const remoteJid = contextInfo?.remoteJid || chatId;

    if (stanzaId) {
        try {
            // Primero busca por el JID exacto del chat.
            let storedMessage = null;
            if (typeof store.loadMessage === 'function') {
                storedMessage = await store.loadMessage(remoteJid, stanzaId);
            }

            // En algunos mensajes citados, remoteJid no coincide con la clave
            // usada por el store. El ID de mensaje permite buscar en los chats
            // almacenados sin depender de ese JID.
            if (!storedMessage && store.messages && typeof store.messages === 'object') {
                for (const chatMessages of Object.values(store.messages)) {
                    if (!Array.isArray(chatMessages)) continue;
                    storedMessage = chatMessages.find(item => item?.key?.id === stanzaId) || null;
                    if (storedMessage) break;
                }
            }

            if (storedMessage?.message) {
                sourceContent = storedMessage.message;
            } else {
                console.warn('[VIEWONCE] Mensaje original no encontrado en el store:', {
                    stanzaId,
                    remoteJid,
                    availableChats: Object.keys(store.messages || {}).length
                });
            }
        } catch (lookupError) {
            console.warn('[VIEWONCE] No se pudo consultar el mensaje guardado:', lookupError?.message || lookupError);
        }
    }

    let target = getQuotedMedia(sourceContent);

    // Si el almacén no tiene el mensaje, intenta con el objeto citado.
    if (!target && sourceContent !== quotedRaw) {
        target = getQuotedMedia(quotedRaw);
    }

    if (target?.isViewOnce) {
        await sock.sendMessage(chatId, {
            text: '🔒 Ese contenido fue enviado como visualización única. Pídele a quien lo envió que lo comparta como foto, video o audio normal.'
        }, { quoted: message });
        return;
    }

    if (!target) {
        await sock.sendMessage(chatId, {
            text: '❌ No encontré una foto, video o nota de voz normal en el mensaje citado.'
        }, { quoted: message });
        return;
    }

    try {
        await sock.sendMessage(chatId, {
            react: { text: '⌛️', key: message.key }
        });

        const { media, mediaType } = target;
        const buffer = await downloadMedia(media, mediaType);

        if (mediaType === 'audio') {
            await sock.sendMessage(chatId, {
                audio: buffer,
                mimetype: media.mimetype || 'audio/mpeg',
                ptt: Boolean(media.ptt)
            }, { quoted: message });

            await sock.sendMessage(chatId, {
                text: CREDIT
            }, { quoted: message });
        } else {
            const originalCaption = media.caption || '';
            const caption = [originalCaption, CREDIT].filter(Boolean).join('\n\n');

            const payload = mediaType === 'image'
                ? { image: buffer, caption }
                : {
                    video: buffer,
                    caption,
                    mimetype: media.mimetype || 'video/mp4',
                    ...(media.gifPlayback ? { gifPlayback: true } : {})
                };

            await sock.sendMessage(chatId, payload, { quoted: message });
        }

        await sock.sendMessage(chatId, {
            react: { text: '✅', key: message.key }
        });
    } catch (error) {
        console.error('[VIEWONCE] Error al reenviar multimedia:', error);
        await sock.sendMessage(chatId, {
            text: '❌ No pude descargar ese archivo. Puede que ya no esté disponible o que WhatsApp haya rechazado la descarga.'
        }, { quoted: message });
    }
}

module.exports = viewonceCommand;
module.exports.unwrapQuotedContent = unwrapQuotedContent;
module.exports.getQuotedMedia = getQuotedMedia;
