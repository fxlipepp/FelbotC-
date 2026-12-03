const baileys = require('@whiskeysockets/baileys')
const { downloadMediaMessage, prepareWAMessageMedia, proto } = baileys
const webp = require('node-webpmux')

const crypto = require('crypto')

// Asegura que Baileys codifique los campos especiales de los stickers con sonido.
function ensureAudioStickerProto() {
    const M = proto?.Message
    if (!M || M.__felbotAudioStickerPatched || !M.StickerMessage || !M.AudioMessage || !M.FutureProofMessage) return

    const prevStickerEncode = M.StickerMessage.encode
    M.StickerMessage.encode = function (message, writer) {
        const w = prevStickerEncode.call(this, message, writer)
        if (message?.audioMessage != null) {
            M.AudioMessage.encode(message.audioMessage, w.uint32(210).fork()).ldelim()
        }
        return w
    }

    const prevMessageEncode = M.encode
    M.encode = function (message, writer) {
        const w = prevMessageEncode.call(this, message, writer)
        if (message?.audioStickerMessage != null) {
            M.FutureProofMessage.encode(message.audioStickerMessage, w.uint32(1074).fork()).ldelim()
        }
        return w
    }

    M.__felbotAudioStickerPatched = true
}

async function takeCommand(sock, chatId, message, args) {

    try {

        // 📌 Verificar sticker respondido
        const quotedMessage =
            message.message?.extendedTextMessage?.contextInfo?.quotedMessage

        const quotedSticker =
            quotedMessage?.stickerMessage ||
            quotedMessage?.audioStickerMessage?.message?.stickerMessage

        if (!quotedSticker) {

            await sock.sendMessage(chatId, {

                text:
'❌ Responde a un sticker usando *.take <nombre del pack>*',

                contextInfo: {

                    forwardingScore: 999,
                    isForwarded: true,

                    forwardedNewsletterMessageInfo: {

                        newsletterJid:
'120363409628624676@newsletter',

                        newsletterName:
'✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕮𝖆𝖓𝖆𝖑 𝕺𝖋𝖎𝖈𝖎𝖆𝖑 ✧'
                    }
                }

            }, { quoted: message })

            return
        }

        // 📌 Nombre del pack: argumento personalizado o nombre visible de quien ejecuta
        const executorName =
            message.pushName?.trim() || 'Usuario'
        const rawPackname =
            args.join(' ').trim() || executorName

        // 📌 Limitar longitud para evitar bugs
        const packname =
            rawPackname.length > 32
                ? rawPackname.substring(0, 32)
                : rawPackname

        try {

            // 📥 Descargar sticker
            const stickerBuffer =
                await downloadMediaMessage(

                    {
                        key: {
                            remoteJid: chatId,
                            id:
                                message.message
                                .extendedTextMessage
                                .contextInfo
                                .stanzaId,

                            participant:
                                message.message
                                .extendedTextMessage
                                .contextInfo
                                .participant
                        },

                        // Normalizar el contenedor: el media real vive dentro de stickerMessage.
                        message: { stickerMessage: quotedSticker }

                    },

                    'buffer',

                    {},

                    {
                        logger: undefined,
                        reuploadRequest:
                            sock.updateMediaMessage
                    }
                )

            if (!stickerBuffer) {

                await sock.sendMessage(chatId, {

                    text:
'❌ No pude descargar el sticker.',

                    contextInfo: {

                        forwardingScore: 999,
                        isForwarded: true,

                        forwardedNewsletterMessageInfo: {

                            newsletterJid:
'120363409628624676@newsletter',

                            newsletterName:
'✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕮𝖆𝖓𝖆𝖑 𝕺𝖋𝖎𝖈𝖎𝖆𝖑 ✧'
                        }
                    }

                })

                return
            }

            // 📌 Cargar sticker
            const img = new webp.Image()

            await img.load(stickerBuffer)

            // 📌 Metadata EXIF
            // Conserva el hash del audio para que WhatsApp no separe el sonido.
            let originalMetadata = {}
            try {
                if (Buffer.isBuffer(img.exif) && img.exif.length > 22) {
                    originalMetadata = JSON.parse(img.exif.subarray(22).toString('utf8'))
                }
            } catch {}

            const json = {
                'sticker-pack-id':
                    crypto.randomBytes(32).toString('hex'),

                // Unicode invisible para evitar que WhatsApp quite la primera letra
                'sticker-pack-name':
                    '\u200E' + packname,

                'emojis': ['⚡']
            }

            if (originalMetadata['sound-sha256']) {
                json['sound-sha256'] = originalMetadata['sound-sha256']
            }

            // 📌 Crear EXIF correctamente
            const exifAttr = Buffer.from([
                0x49,0x49,0x2A,0x00,
                0x08,0x00,0x00,0x00,
                0x01,0x00,0x41,0x57,
                0x07,0x00,0x00,0x00,
                0x00,0x00,0x16,0x00,
                0x00,0x00
            ])

            const jsonBuffer =
                Buffer.from(
                    JSON.stringify(json),
                    'utf8'
                )

            const exif =
                Buffer.concat([
                    exifAttr,
                    jsonBuffer
                ])

            exif.writeUIntLE(
                jsonBuffer.length,
                14,
                4
            )

            // 📌 Aplicar metadata
            img.exif = exif

            // 📌 Sticker final
            const finalBuffer =
                await img.save(null)

            // 📤 Si es un sticker con sonido, conservar y reenviar también su audio.
            const soundAudioMessage = quotedSticker.audioMessage

            if (soundAudioMessage) {
                ensureAudioStickerProto()

                if (!originalMetadata['sound-sha256']) {
                    throw new Error('El sticker contiene audio, pero no se encontró su hash de sonido; no lo enviaré como sticker mudo.')
                }

                const prepared = await prepareWAMessageMedia(
                    { sticker: finalBuffer },
                    { upload: sock.waUploadToServer }
                )

                const stickerMessage = prepared?.stickerMessage
                if (!stickerMessage) {
                    throw new Error('No se pudo preparar el sticker con sonido.')
                }

                stickerMessage.isAnimated = Boolean(quotedSticker.isAnimated)
                stickerMessage.audioMessage = { ...soundAudioMessage }

                await sock.relayMessage(chatId, {
                    audioStickerMessage: {
                        message: {
                            stickerMessage
                        }
                    },
                    messageContextInfo: {
                        messageSecret: crypto.randomBytes(32)
                    }
                }, {})
            } else {
                await sock.sendMessage(chatId, {
                    sticker: finalBuffer,
                    contextInfo: {
                        forwardingScore: 999,
                        isForwarded: true,
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: '120363409628624676@newsletter',
                            newsletterName: '✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕮𝖆𝖓𝖆𝖑 𝕺𝖋𝖎𝖈𝖎𝖆𝖑 ✧'
                        }
                    }
                }, {
                    quoted: message
                })
            }

        } catch (error) {

            console.error(
                '❌ Error procesando sticker:',
                error
            )

            await sock.sendMessage(chatId, {

                text:
'❌ Error procesando el sticker.',

                contextInfo: {

                    forwardingScore: 999,
                    isForwarded: true,

                    forwardedNewsletterMessageInfo: {

                        newsletterJid:
'120363409628624676@newsletter',

                        newsletterName:
'✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕮𝖆𝖓𝖆𝖑 𝕺𝖋𝖎𝖈𝖎𝖆𝖑 ✧'
                    }
                }

            })
        }

    } catch (error) {

        console.error(
            '❌ Error en take command:',
            error
        )

        await sock.sendMessage(chatId, {

            text:
'❌ Ocurrió un error usando el comando.',

            contextInfo: {

                forwardingScore: 999,
                isForwarded: true,

                forwardedNewsletterMessageInfo: {

                    newsletterJid:
'120363409628624676@newsletter',

                    newsletterName:
'✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕮𝖆𝖓𝖆𝖑 𝕺𝖋𝖎𝖈𝖎𝖆𝖑 ✧'
                }
            }

        })
    }
}

module.exports = takeCommand