// commands/ban.js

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

async function banCommand(sock, chatId, message) {

    const ownerUsedCommand = isRealOwner(message)

    // Verificar si es grupo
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

        if (!isSenderAdmin && !message.key.fromMe) {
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

    let userToBan

    if (message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length > 0) {
        userToBan = message.message.extendedTextMessage.contextInfo.mentionedJid[0]
    } else if (message.message?.extendedTextMessage?.contextInfo?.participant) {
        userToBan = message.message.extendedTextMessage.contextInfo.participant
    }

    if (!userToBan) {
        return await sock.sendMessage(chatId, {
            text: '❌ Menciona o responde al mensaje de un usuario.'
        }, { quoted: message })
    }

    // =========================
    // EVITAR BANEAR BOT
    // =========================

    const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net'

    if (
        userToBan === botId ||
        userToBan === botId.replace('@s.whatsapp.net', '@lid')
    ) {
        return await sock.sendMessage(chatId, {
            text: '❌ No puedes banear al bot.'
        }, { quoted: message })
    }

    // =========================
    // BUSCAR USUARIO
    // =========================

    let userData = await User.findOne({ userId: userToBan })

    if (!userData) {
        userData = await User.create({ userId: userToBan })
    }

    // Si ya estaba baneado, el owner puede convertirlo en un ban protegido.
    if (userData.banned) {
        if (ownerUsedCommand && !userData.ownerBanned) {
            userData.ownerBanned = true
            await userData.save()
        }

        return await sock.sendMessage(chatId, {
            text: userData.ownerBanned
                ? `🔒 El usuario ya está baneado y su ban está protegido por el owner.\\n\\n👤 @${userToBan.split('@')[0]}`
                : `⚠️ El usuario ya está baneado.\\n\\n👤 @${userToBan.split('@')[0]}`,
            mentions: [userToBan]
        }, { quoted: message })
    }

    // =========================
    // BANEAR
    // =========================

    userData.banned = true
    userData.ownerBanned = ownerUsedCommand
    await userData.save()

    await sock.sendMessage(chatId, {
        text: ownerUsedCommand
            ? `🔒 Usuario baneado y protegido por el owner.\\n\\n👤 Usuario:\\n@${userToBan.split('@')[0]}\\n\\n🤖 Nadie podrá desbanearlo excepto el owner.`
            : `🚫 Usuario baneado correctamente.\\n\\n👤 Usuario:\\n@${userToBan.split('@')[0]}\\n\\n🤖 El bot ignorará sus comandos.`,
        mentions: [userToBan]
    }, { quoted: message })
}

module.exports = banCommand