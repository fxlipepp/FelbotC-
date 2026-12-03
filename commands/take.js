const baileys = require('@whiskeysockets/baileys')
const { downloadMediaMessage, prepareWAMessageMedia, proto } = baileys
const webp = require('node-webpmux')

const crypto = require('crypto')
const { Reader } = require('protobufjs/minimal')

// Baileys 7 rc14 no reconoce de forma nativa los campos de Sound Sticker.
// Hay que parchear EN ARRANQUE tanto decode como encode: si se parchea al ejecutar
// .wm, el mensaje citado ya llegó y Baileys pudo haber descartado el audio.
function readCustomProtoField(readerInput, length, fieldNumber, decodeValue) {
    const source = Reader.create(readerInput)
    const scan = Reader.create(source.buf)
    scan.pos = source.pos
    const end = length === undefined ? scan.len : scan.pos + length
    let value = null

    while (scan.pos < end) {
        const tag = scan.uint32()
        const field = tag >>> 3
        const wireType = tag & 7

        if (field === fieldNumber && wireType === 2) {
            const valueLength = scan.uint32()
            value = decodeValue(scan, valueLength)
        } else {
            scan.skipType(wireType)
        }
    }

    return value
}

function ensureAudioStickerProto() {
    const M = proto?.Message
    if (!M || M.__felbotAudioStickerPatched || !M.StickerMessage || !M.AudioMessage || !M.FutureProofMessage) return

    // StickerMessage.audioMessage = campo 26.
    const prevStickerDecode = M.StickerMessage.decode
    M.StickerMessage.decode = function (reader, length) {
        const audioMessage = readCustomProtoField(
            reader, length, 26,
            (scan, valueLength) => M.AudioMessage.decode(scan, valueLength)
        )
        const decoded = prevStickerDecode.call(this, reader, length)
        if (audioMessage) decoded.audioMessage = audioMessage
        return decoded
    }

    const prevStickerEncode = M.StickerMessage.encode
    M.StickerMessage.encode = function (message, writer) {
        const w = prevStickerEncode.call(this, message, writer)
        if (message?.audioMessage != null) {
            M.AudioMessage.encode(message.audioMessage, w.uint32(210).fork()).ldelim()
        }
        return w
    }

    // Message.audioStickerMessage = campo 134.
    const prevMessageDecode = M.decode
    M.decode = function (reader, length) {
        const audioStickerMessage = readCustomProtoField(
            reader, length, 134,
            (scan, valueLength) => M.FutureProofMessage.decode(scan, valueLength)
        )
        const decoded = prevMessageDecode.call(this, reader, length)
        if (audioStickerMessage) decoded.audioStickerMessage = audioStickerMessage
        return decoded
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

// Se ejecuta al cargar el módulo, antes de que el bot empiece a recibir mensajes.
ensureAudioStickerProto()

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