const settings = require('../settings');
const promoterConnection = require('../lib/promoter/connection');
const campaigns = require('../lib/promoter/campaigns');

function normalizeId(value) {
    return String(value || '').replace(/:[^@]+(?=@)/, '').trim().toLowerCase();
}

function idNumber(value) {
    return normalizeId(value).split('@')[0];
}

function isOwner(message, senderId) {
    const ownerNumber = String(settings.ownerNumber || settings.OWNER_NUMBER || '').replace(/\D/g, '');
    const ownerLid = normalizeId(settings.ownerLid);
    const candidates = [
        senderId,
        message?.key?.participant,
        message?.participant,
        message?.key?.participantAlt,
        message?.participantAlt,
        message?.key?.remoteJid,
        message?.key?.remoteJidAlt
    ].filter(Boolean).map(normalizeId);

    return candidates.some(id =>
        (ownerNumber && idNumber(id) === ownerNumber) ||
        (ownerLid && (id === ownerLid || idNumber(id) === idNumber(ownerLid)))
    );
}

function getOwnerJid() {
    const number = String(settings.ownerNumber || settings.OWNER_NUMBER || '').replace(/\D/g, '');
    return number ? number + '@s.whatsapp.net' : '';
}

async function notifyOwner(sock, text) {
    const ownerJid = getOwnerJid();
    if (!ownerJid) throw new Error('No hay ownerNumber configurado.');
    let destination = ownerJid;
    try {
        const result = await sock.onWhatsApp?.(ownerJid.split('@')[0]);
        const match = Array.isArray(result) ? result.find(item => item?.exists && item?.jid) : null;
        if (match?.jid) destination = match.jid;
    } catch {}
    await sock.sendMessage(destination, { text });
}

async function handleSubbotCommand(sock, chatId, message, rawText, senderId) {
    if (!isOwner(message, senderId)) return;
    const args = String(rawText || '').trim().split(/\s+/).slice(1);
    const action = (args[0] || '').toLowerCase();

    if (chatId?.endsWith('@g.us')) {
        await notifyOwner(sock, '✧ Los comandos .subbot se configuran por privado con FELBOT.');
        return;
    }

    if (action === 'status') {
        const status = promoterConnection.getStatus();
        await notifyOwner(sock,
            '୨ৎ *FELBOT PROMOTER*\n\n' +
            'Estado: ' + (status.connected ? '🟢 Conectado' : status.status === 'waiting_pairing' ? '🟡 Esperando vinculación' : '🔴 Desconectado') +
            (status.number ? '\nNúmero: +' + status.number : '') +
            (status.lastError ? '\nDetalle: ' + status.lastError : '')
        );
        return;
    }

    if (action === 'logout') {
        await promoterConnection.logout();
        await notifyOwner(sock, '୨ৎ *FELBOT PROMOTER*\n\n🔴 Sesión cerrada y credenciales secundarias eliminadas de MongoDB.');
        return;
    }

    const phoneNumber = String(args[0] || '').replace(/\D/g, '');
    const phoneValidator = require('awesome-phonenumber');
    if (!phoneNumber || !phoneValidator('+' + phoneNumber).isValid()) {
        await notifyOwner(sock,
            '୨ৎ *FELBOT PROMOTER*\n\n' +
            'Para vincular tu segundo número, usa:\n' +
            '*.subbot 573XXXXXXXXX*\n\n' +
            'También puedes consultar con *.subbot status* o cerrar con *.subbot logout*.'
        );
        return;
    }

    try {
        const result = await promoterConnection.requestPairing(phoneNumber);
        if (!result.code) {
            await notifyOwner(sock, '୨ৎ *FELBOT PROMOTER*\n\nEstado: ' + (result.status?.connected ? '🟢 Ya está conectado.' : '🟡 El subbot está iniciando. Usa *.subbot status* en unos segundos.'));
            return;
        }
        const formattedCode = result.code.match(/.{1,4}/g)?.join('-') || result.code;
        await notifyOwner(sock,
            '୨ৎ *VINCULACIÓN DE FELBOT PROMOTER*\n\n' +
            'Código: *' + formattedCode + '*\n\n' +
            '1. Abre WhatsApp en el segundo número.\n' +
            '2. Entra a Dispositivos vinculados.\n' +
            '3. Pulsa «Vincular un dispositivo».\n' +
            '4. Ingresa el código.\n\n' +
            'Cuando termine, el subbot quedará guardado en MongoDB y se reconectará al reiniciar OrbitX.'
        );
    } catch (error) {
        console.error('[FELBOT PROMOTER] Error solicitando vinculación:', error);
        await notifyOwner(sock, '❌ No pude generar el código de vinculación: ' + String(error?.message || error).slice(0, 300));
    }
}

async function ownerIsGroupAdmin(sock, chatId, message) {
    const metadata = await sock.groupMetadata(chatId);
    const ownerNumber = String(settings.ownerNumber || settings.OWNER_NUMBER || '').replace(/\D/g, '');
    const ownerLid = idNumber(settings.ownerLid);
    const ownerIds = new Set([ownerNumber, ownerLid].filter(Boolean));
    const participants = metadata?.participants || [];
    return {
        metadata,
        isAdmin: participants.some(participant => {
            const ids = [
                participant.id,
                participant.phoneNumber,
                participant.lid,
                participant.jid
            ].filter(Boolean);
            return ids.some(id => {
                const normalized = normalizeId(id);
                return ownerIds.has(idNumber(normalized)) ||
                    ownerIds.has(normalized);
            }) && participants.some(p => p === participant && ['admin', 'superadmin'].includes(p.admin));
        })
    };
}

async function handleSpamCommand(sock, chatId, message, rawText, senderId) {
    if (!isOwner(message, senderId)) return;

    const args = String(rawText || '').trim().split(/\s+/).slice(1);
    const action = (args[0] || '').toLowerCase();
    const isGroup = String(chatId || '').endsWith('@g.us');

    if (action === 'on' || action === 'off') {
        if (!isGroup) {
            await notifyOwner(sock, '✧ Usa *.spam on* o *.spam off* dentro del grupo correspondiente.');
            return;
        }

        if (action === 'on') {
            try {
                const metadata = await sock.groupMetadata(chatId);
                const ownerNumber = String(settings.ownerNumber || settings.OWNER_NUMBER || '').replace(/\D/g, '');
                const ownerLid = idNumber(settings.ownerLid);
                const ownerIsAdmin = (metadata?.participants || []).some(participant => {
                    if (!['admin', 'superadmin'].includes(participant.admin)) return false;
                    const ids = [participant.id, participant.phoneNumber, participant.lid, participant.jid].filter(Boolean);
                    return ids.some(id => {
                        const normalized = normalizeId(id);
                        return (ownerNumber && idNumber(normalized) === ownerNumber) ||
                            (ownerLid && (normalized === normalizeId(settings.ownerLid) || idNumber(normalized) === ownerLid));
                    });
                });

                if (!ownerIsAdmin) {
                    await notifyOwner(sock, '⚠️ No activé la campaña en *' + (metadata?.subject || chatId) + '*. Para autorizar publicidad, tu cuenta debe ser administradora del grupo.');
                    return;
                }

                const result = await campaigns.activate(chatId, metadata?.subject || 'Grupo', senderId);
                await notifyOwner(sock,
                    '୨ৎ *FELBOT PROMOTER*\n\n' +
                    (result.alreadyActive ? '🟡 La campaña ya estaba activa.' : '🟢 Campaña activada.') +
                    '\nGrupo: *' + (metadata?.subject || 'Grupo') + '*' +
                    '\nID: ' + chatId +
                    '\nIntervalo: cada 10 minutos.' +
                    '\n\nLa publicidad se enviará desde el número del subbot.'
                );
            } catch (error) {
                console.error('[FELBOT PROMOTER] No se pudo activar:', error);
                await notifyOwner(sock, '❌ No pude activar la campaña: ' + String(error?.message || error).slice(0, 300));
            }
            return;
        }

        const stopped = await campaigns.deactivate(chatId);
        let groupName = chatId;
        try { groupName = (await sock.groupMetadata(chatId))?.subject || chatId; } catch {}
        await notifyOwner(sock,
            '୨ৎ *FELBOT PROMOTER*\n\n' +
            (stopped ? '🔴 Campaña desactivada.' : '🟡 No había una campaña registrada.') +
            '\nGrupo: *' + groupName + '*' +
            '\nID: ' + chatId
        );
        return;
    }

    if (action === 'status') {
        if (isGroup) {
            const campaign = await campaigns.getStatus(chatId);
            await notifyOwner(sock,
                '୨ৎ *ESTADO DE CAMPAÑA*\n\n' +
                'Grupo: ' + (campaign?.groupName || chatId) +
                '\nEstado: ' + (campaign?.enabled ? '🟢 Activa' : '🔴 Inactiva')
            );
        } else {
            const active = await campaigns.getActiveCampaigns();
            await notifyOwner(sock, active.length
                ? '୨ৎ *CAMPAÑAS ACTIVAS*\n\n' + active.map((item, index) => (index + 1) + '. ' + item.groupName + '\n' + item.chatId).join('\n\n')
                : '୨ৎ No hay campañas activas.');
        }
        return;
    }

    if (action === 'list') {
        const active = await campaigns.getActiveCampaigns();
        await notifyOwner(sock, active.length
            ? '୨ৎ *CAMPAÑAS ACTIVAS*\n\n' + active.map((item, index) => (index + 1) + '. ' + item.groupName + '\n' + item.chatId).join('\n\n')
            : '୨ৎ No hay campañas activas.');
        return;
    }

    await notifyOwner(sock,
        '୨ৎ *FELBOT PROMOTER*\n\n' +
        '*.spam on* — activar en este grupo\n' +
        '*.spam off* — detener en este grupo\n' +
        '*.spam status* — consultar estado\n' +
        '*.spam list* — listar campañas activas'
    );
}

module.exports = { handleSubbotCommand, handleSpamCommand };
