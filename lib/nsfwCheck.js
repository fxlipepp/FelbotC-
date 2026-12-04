// ===============================
// 📁 lib/nsfwCheck.js
// ===============================

const fs = require('fs')
const path = require('path')
const settings = require('../settings')
const Group = require('../models/Group')

function normalizeId(id = '') {
    return String(id)
        .split(':')[0]
        .split('@')[0]
        .replace(/\D/g, '')
}

function isOwnerId(id = '') {
    const value = normalizeId(id)
    const ownerNumber = normalizeId(settings.ownerNumber)
    const ownerLid = normalizeId(settings.ownerLid)

    return Boolean(value && (
        value === ownerNumber ||
        value === ownerLid
    ))
}

async function nsfwCheck(sock, chatId, message) {

    const sender =
        message.key.participant ||
        message.participant ||
        message.key.remoteJid

    // 🛡️ PROTECCIÓN DEL OWNER
    // Revisa menciones y respuestas a mensajes del owner.
    const context =
        message.message?.extendedTextMessage?.contextInfo ||
        message.message?.imageMessage?.contextInfo ||
        message.message?.videoMessage?.contextInfo ||
        {}

    const mentioned = context.mentionedJid || []
    const quotedSender = context.participant || context.remoteJid
    const targets = [...mentioned]

    if (quotedSender) targets.push(quotedSender)

    const targetsOwner = targets.some(isOwnerId)

    // El owner puede usar sus propios comandos NSFW normalmente.
    if (targetsOwner && !isOwnerId(sender)) {
        const senderNumber = String(sender || '').split('@')[0].split(':')[0]

        await sock.sendMessage(chatId, {
            text: `🛡️ @${senderNumber} intentó usar un comando NSFW contra el OWNER.

😈 Felbot 夜 bloqueó la jugada y ahora el que tendrá que aguantar la broma eres tú.

👑 Al owner no se le toca.`,
            mentions: sender ? [sender] : []
        }, { quoted: message })

        return false
    }

    // ✅ PRIVADO
    if (!chatId.endsWith('@g.us')) {
        return true
    }

    // 📦 GROUP DATA
    let groupData = await Group.findOne({
        groupId: chatId
    })

    // 🆕 CREATE IF NOT EXISTS
    if (!groupData) {
        groupData = await Group.create({
            groupId: chatId
        })
    }

    // 🔞 CHECK
    if (!groupData?.nsfw?.enabled) {
        const imagePath = path.join(
            __dirname,
            '..',
            'assets',
            'imagenes',
            'admin',
            'admin.png'
        )

        const imageBuffer = fs.readFileSync(imagePath)

        await sock.sendMessage(chatId, {
            image: imageBuffer,
            caption:
`> 🔞 NSFW DESACTIVADO EN ESTE GRUPO
> PÍDELE A UN ADMIN QUE USE:
> .nsfw on`,
            contextInfo: {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363409628624676@newsletter',
                    newsletterName: '✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕺𝖋𝖎𝖈𝖎𝖆𝗅 ✧'
                }
            }
        }, { quoted: message })

        return false
    }

    return true
}

module.exports = nsfwCheck
