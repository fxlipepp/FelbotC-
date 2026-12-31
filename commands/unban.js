// commands/unban.js

const User = require('../models/User')
const isAdmin = require('../lib/isAdmin')
const settings = require('../settings')
const { isSudo } = require('../lib/index')

function normalizeOwnerId(id = '') {
    return String(id).split(':')[0].split('@')[0].trim()
}

function isRealOwner(message) {
    const ownerNumber = normalizeOwnerId(settings.ownerNumber || settings.OWNER_NUMBER)
    const ownerLid = normalizeOwnerId(settings.ownerLid)
    const senderIds = [
        message.key?.participant,
        message.key?.participantAlt,
        message.key?.remoteJid,
        message.key?.remoteJidAlt
    ].filter(Boolean).map(normalizeOwnerId)

    return senderIds.some(id =>
        (ownerNumber && id === ownerNumber) ||
        (ownerLid && id === ownerLid)
    )
}

async function unbanCommand(sock, chatId, message) {

    const ownerUsedCommand = isRealOwner(message)
    const isGroup = chatId.endsWith('@g.us')

    // =========================
    // VERIFICAR PERMISOS
    // =========================

    if (isGroup) {

        const senderId =
            message.key.participant || message.key.remoteJid

        const { isSenderAdmin, isBotAdmin } =
            await isAdmin(sock, chatId, senderId)

        if (!isBotAdmin) {
            return await sock.sendMessage(chatId, {
                text: '❌ El bot necesita ser administrador.'
            }, { quoted: message })
        }

        if (!isSenderAdmin && !message.key.fromMe && !ownerUsedCommand) {
            return await sock.sendMessage(chatId, {
                text: '❌ Solo los administradores pueden usar este comando.'
            }, { quoted: message })
        }

    } else {

        const senderId =
            message.key.participant || message.key.remoteJid

        const sudo = await isSudo(senderId)

        if (!sudo && !message.key.fromMe && !ownerUsedCommand) {
            return await sock.sendMessage(chatId, {
                text: '❌ Solo el owner o usuarios sudo pueden usar este comando.'
            }, { quoted: message })
        }
    }

    // =========================
    // OBTENER USUARIO
    // =========================

    let userToUnban

    if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
        userToUnban = message.message.extendedTextMessage.contextInfo.mentionedJid[0]
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        userToUnban = message.message.extendedTextMessage.contextInfo.participant
    }

    if (!userToUnban) {
        return await sock.sendMessage(chatId, {
            text: '❌ Menciona o responde al mensaje del usuario.'
        }, { quoted: message })
    }

    // =========================
    // BUSCAR USUARIO
    // =========================

    const userData = await User.findOne({ userId: userToUnban })

    if (!userData) {
        return await sock.sendMessage(chatId, {
            text: `⚠️ El usuario no existe en la base de datos.\n\n👤 @${userToUnban.split('@')[0]}`,
            mentions: [userToUnban]
        }, { quoted: message })
    }

    if (!userData.banned) {
        return await sock.sendMessage(chatId, {
            text: `⚠️ El usuario no está baneado.\n\n👤 @${userToUnban.split('@')[0]}`,
            mentions: [userToUnban]
        }, { quoted: message })
    }

    // Un ban realizado por el owner solo puede ser retirado por el owner.
    if (userData.ownerBanned && !ownerUsedCommand) {
        return await sock.sendMessage(chatId, {
            text: `🔒 Este usuario fue baneado por el owner.\n\nSolo el owner puede quitarle el ban.\n👤 @${userToUnban.split('@')[0]}`,
            mentions: [userToUnban]
        }, { quoted: message })
    }

    userData.banned = false
    userData.ownerBanned = false
    await userData.save()

    await sock.sendMessage(chatId, {
        text: `✅ Usuario desbaneado correctamente.\n\n👤 Usuario:\n@${userToUnban.split('@')[0]}\n\n🤖 Ahora puede usar comandos nuevamente.`,
        mentions: [userToUnban]
    }, { quoted: message })
}

module.exports = unbanCommand