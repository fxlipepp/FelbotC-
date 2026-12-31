const settings = require('../settings')

function normalizeOwnerId(id = '') {
   return String(id).split(':')[0].split('@')[0].trim()
}

function isRealOwner(senderId, message) {
   const ownerNumber = normalizeOwnerId(settings.ownerNumber || settings.OWNER_NUMBER)
   const ownerLid = normalizeOwnerId(settings.ownerLid)
   const senderIds = [senderId, message?.key?.participant, message?.key?.participantAlt, message?.key?.remoteJid, message?.key?.remoteJidAlt]
      .filter(Boolean).map(normalizeOwnerId)
   return senderIds.some(id => (ownerNumber && id === ownerNumber) || (ownerLid && id === ownerLid))
}

// commands/mute.js

const User = require('../models/User')
const isAdmin = require('../lib/isAdmin')

const protectedIds = [
   '573001234567',
   '274517599482100',
   '71713186422948',
   '83073928568937',
   '199583456067718',
   '112490277032179'
]

async function muteCommand(sock, chatId, senderId, message) {

   if (!chatId.endsWith('@g.us')) {
      return sock.sendMessage(chatId, {
         text: '❌ Este comando funciona solo dentro de un grupo. Por favor, úsalo allí.'
      }, { quoted: message })
   }

   const ownerUsedCommand = isRealOwner(senderId, message)

   const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderId)

   if (!isBotAdmin) {
      return sock.sendMessage(chatId, {
         text: '❌ El bot debe ser admin.'
      }, { quoted: message })
   }

   if (!isSenderAdmin && !ownerUsedCommand) {
      return sock.sendMessage(chatId, {
         text: '🚫 Solo administradores pueden usar este comando.'
      }, { quoted: message })
   }

   const ctx = message.message?.extendedTextMessage?.contextInfo

   let user

   // mencionar
   if (ctx?.mentionedJid?.length) {
      user = ctx.mentionedJid[0]
   }

   // responder
   else if (ctx?.participant) {
      user = ctx.participant
   }

   if (!user) {
      return sock.sendMessage(chatId, {
         text: '⚠️ Menciona o responde a alguien.'
      }, { quoted: message })
   }

   const senderNumber = senderId.split('@')[0]
   const targetNumber = user.split('@')[0]

   let userData = await User.findOne({ userId: user })

   if (!userData && chatId.endsWith('@g.us')) {
      const metadata = await sock.groupMetadata(chatId)
      const participant = metadata.participants?.find(item =>
         item.id === user || item.phoneNumber === user || item.lid === user
      )
      const targetLid = participant?.lid

      if (targetLid) {
         userData = await User.findOne({ userId: targetLid })
      }
   }

   // anti mute pro 😈
   if (protectedIds.includes(targetNumber) || userData?.protected) {

      let senderData = await User.findOne({ userId: senderId })

      if (!senderData) {
         senderData = await User.create({
            userId: senderId
         })
      }

      senderData.muted = true
      await senderData.save()

      return sock.sendMessage(chatId, {
         text: `💀 Intentaste mutear a un usuario protegido.\n🔇 Ahora tú quedaste muteado.\n\n👤 @${senderNumber}`,
         mentions: [senderId]
      }, { quoted: message })
   }

   if (!userData) {
      userData = await User.create({
         userId: user
      })
   }

   if (userData.muted) {
      if (ownerUsedCommand && !userData.ownerMuted) {
         userData.ownerMuted = true
         await userData.save()
      }

      return sock.sendMessage(chatId, {
         text: userData.ownerMuted
            ? `🔒 @${targetNumber} ya está muteado y protegido por el owner.`
            : `⚠️ @${targetNumber} ya está muteado.`,
         mentions: [user]
      }, { quoted: message })
   }

   userData.muted = true
   userData.ownerMuted = ownerUsedCommand
   await userData.save()

   await sock.sendMessage(chatId, {
      text:
`🔇 *Usuario muteado*

👤 Usuario: @${targetNumber}
🛡️ Admin: @${senderNumber}`,
      mentions: [user, senderId],

      contextInfo: {
         forwardingScore: 999,
         isForwarded: true,
         forwardedNewsletterMessageInfo: {
            newsletterJid: '120363409628624676@newsletter',
            newsletterName: '✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕺𝖋𝖎𝖈𝖎𝖆𝖑 𝕮𝖍𝖆𝖓𝖓𝖊𝖑 ✧'
         }
      }

   }, { quoted: message })
}

module.exports = muteCommand