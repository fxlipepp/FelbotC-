async function lidCommand(sock, chatId, msg) {
    try {
        const contextInfo = msg.message?.extendedTextMessage?.contextInfo || {};
        const mentionedUsers = contextInfo.mentionedJid || [];
        const candidates = [
            ...mentionedUsers,
            contextInfo.participant,
            contextInfo.participantAlt,
            msg.key?.participant,
            msg.key?.participantAlt,
            msg.key?.remoteJidAlt,
            msg.key?.remoteJid
        ].filter(Boolean);

        if (!candidates.length) {
            return await sock.sendMessage(chatId, {
                text: '❌ Menciona o responde al mensaje de la persona para obtener su LID.'
            }, { quoted: msg });
        }

        let participants = [];
        if (chatId.endsWith('@g.us')) {
            const metadata = await sock.groupMetadata(chatId);
            participants = metadata?.participants || [];
        }

        const normalizeJid = jid => String(jid || '').replace(/:[^@]+(?=@)/, '');
        let target = null;
        let targetCandidate = null;

        for (const candidate of candidates) {
            const normalized = normalizeJid(candidate);
            const participant = participants.find(p => {
                const ids = [p.id, p.phoneNumber, p.jid, p.lid]
                    .filter(Boolean)
                    .map(normalizeJid);
                return ids.includes(normalized);
            });

            if (participant) {
                target = participant;
                targetCandidate = candidate;
                break;
            }

            if (String(candidate).endsWith('@lid')) {
                targetCandidate = candidate;
                break;
            }

            if (!targetCandidate) targetCandidate = candidate;
        }

        const lid = [target?.lid, target?.id, target?.jid, targetCandidate]
            .find(value => String(value || '').endsWith('@lid'));

        if (!lid) {
            const fallback = target?.phoneNumber || target?.id || targetCandidate || 'No disponible';
            return await sock.sendMessage(chatId, {
                text: '⚠️ *No encontré el LID de este usuario.*\n\n' +
                    'Identificador disponible: ' + fallback + '\n\n' +
                    'Intenta mencionarlo o responder directamente a uno de sus mensajes.'
            }, { quoted: msg });
        }

        await sock.sendMessage(chatId, {
            text: '🆔 *LID DEL USUARIO*\n\n' + lid
        }, { quoted: msg });
    } catch (error) {
        console.error('[LID COMMAND]', error);
        await sock.sendMessage(chatId, {
            text: '❌ No se pudo obtener el LID del usuario.'
        }, { quoted: msg });
    }
}

module.exports = lidCommand
