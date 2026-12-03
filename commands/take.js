const baileys = require('@whiskeysockets/baileys')
const { downloadMediaMessage, prepareWAMessageMedia, proto } = baileys
const webp = require('node-webpmux')

const crypto = require('crypto')
const { Reader } = require('protobufjs/minimal')

// Baileys 7.0.0-rc14 no reconoce los campos de Sound Sticker:
// Message.audioStickerMessage (134) y StickerMessage.audioMessage (26).
// Se conserva el protobuf original y se extraen esos campos del wire, igual que
// el workaround probado en wa-sound-sticker.
function scanWireFields(input) {
    const data = Buffer.isBuffer(input) ? input : Buffer.from(input)
    const fields = []
    let i = 0
    while (i < data.length) {
        const start = i
        let tag = 0, shift = 0, ok = false
        while (i < data.length && shift <= 35) {
            const b = data[i++]
            tag |= (b & 0x7f) << shift
            if (!(b & 0x80)) { ok = true; break }
            shift += 7
        }
        if (!ok) break
        const fieldNum = tag >>> 3
        const wireType = tag & 7
        if (wireType === 0) {
            let value = 0, s = 0, valid = false
            while (i < data.length && s <= 35) {
                const b = data[i++]
                value |= (b & 0x7f) << s
                if (!(b & 0x80)) { valid = true; break }
                s += 7
            }
            if (!valid) break
            fields.push({ fieldNum, wireType, value: value >>> 0, start, end: i })
        } else if (wireType === 2) {
            let len = 0, s = 0, valid = false
            while (i < data.length && s <= 35) {
                const b = data[i++]
                len |= (b & 0x7f) << s
                if (!(b & 0x80)) { valid = true; break }
                s += 7
            }
            if (!valid || i + len > data.length) break
            const value = data.subarray(i, i + len)
            i += len
            fields.push({ fieldNum, wireType, value, start, end: i })
        } else if (wireType === 1) {
            if (i + 8 > data.length) break
            fields.push({ fieldNum, wireType, value: data.subarray(i, i + 8), start, end: i + 8 })
            i += 8
        } else if (wireType === 5) {
            if (i + 4 > data.length) break
            fields.push({ fieldNum, wireType, value: data.subarray(i, i + 4), start, end: i + 4 })
            i += 4
        } else break
    }
    return fields
}

function ensureAudioStickerProto() {
    const M = proto?.Message
    if (!M || M.__felbotAudioStickerPatched || !M.FutureProofMessage || !M.AudioMessage) return

    // Añadir StickerMessage.audioMessage (campo 26) al mensaje interno.
    const originalStickerEncode = M.StickerMessage.encode
    M.StickerMessage.encode = function (sticker, writer) {
        const w = originalStickerEncode.call(this, sticker, writer)
        if (sticker?.audioMessage != null) {
            w.uint32(192).uint32(sticker.premium ?? 0)
            if (sticker.emojis) w.uint32(202).string(String(sticker.emojis))
            M.AudioMessage.encode(sticker.audioMessage, w.uint32(210).fork()).ldelim()
        }
        return w
    }

    const originalEncode = M.encode
    M.encode = function (message, writer) {
        const w = originalEncode.call(this, message, writer)
        if (message?.audioStickerMessage != null) {
            M.FutureProofMessage.encode(message.audioStickerMessage, w.uint32(1074).fork()).ldelim()
        }
        return w
    }

    const originalDecode = M.decode
    M.decode = function (reader, length, error) {
        let raw = null
        let from = 0
        let to = 0

        if (reader instanceof Uint8Array) {
            raw = reader
            from = 0
            to = length === undefined ? reader.length : length
        } else if (reader && reader.buf instanceof Uint8Array) {
            raw = reader.buf
            from = reader.pos
            to = length === undefined ? reader.len : reader.pos + length
        }

        const decoded = originalDecode.call(this, reader, length, error)

        if (raw && to <= raw.length && to > from) {
            const field134 = scanWireFields(raw.subarray(from, to))
                .find(field => field.fieldNum === 134 && field.wireType === 2)

            if (field134) {
                const field1 = scanWireFields(field134.value)
                    .find(field => field.fieldNum === 1 && field.wireType === 2)

                if (field1) {
                    const innerMessage = originalDecode.call(M, field1.value)
                    const field26 = scanWireFields(field1.value)
                        .find(field => field.fieldNum === 26 && field.wireType === 2)

                    if (field26 && innerMessage?.stickerMessage) {
                        const stickerFields = scanWireFields(field26.value)
                        for (const field of stickerFields) {
                            if (field.fieldNum === 24 && field.wireType === 0) {
                                innerMessage.stickerMessage.premium = field.value
                            } else if (field.fieldNum === 25 && field.wireType === 2) {
                                innerMessage.stickerMessage.emojis = Buffer.from(field.value).toString('utf8')
                            } else if (field.fieldNum === 26 && field.wireType === 2) {
                                innerMessage.stickerMessage.audioMessage = M.AudioMessage.decode(field.value)
                            }
                        }
                    }

                    decoded.audioStickerMessage = M.FutureProofMessage.create
                        ? M.FutureProofMessage.create({ message: innerMessage })
                        : { message: innerMessage }
                }
            }
        }
        return decoded
    }

    M.__felbotAudioStickerPatched = true
}

// Instalar antes de que Baileys procese los mensajes entrantes.
ensureAudioStickerProto()

function unwrapMessageContent(message) {
    let current = message
    for (let i = 0; i < 8 && current; i++) {
        const next =
            current.ephemeralMessage?.message ||
            current.viewOnceMessage?.message ||
            current.viewOnceMessageV2?.message ||
            current.viewOnceMessageV2Extension?.message ||
            current.documentWithCaptionMessage?.message ||
            current.editedMessage?.message
        if (!next) break
        current = next
    }
    return current || {}
}

async function takeCommand(sock, chatId, message, args) {

    try {

        // 📌 Verificar sticker respondido
        const rawQuotedMessage =
            message.message?.extendedTextMessage?.contextInfo?.quotedMessage
        const quotedMessage = unwrapMessageContent(rawQuotedMessage || {})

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

            // 📤 Un Sound Sticker lleva dos medios independientes: WebP y OGG/Opus.
            // Descargamos el audio original y lo subimos otra vez; no reutilizamos sus URL/keys.
            const soundAudioMessage = quotedSticker.audioMessage

            if (soundAudioMessage) {
                ensureAudioStickerProto()

                const audioBuffer = await downloadMediaMessage(
                    {
                        key: {
                            remoteJid: chatId,
                            id: message.message.extendedTextMessage.contextInfo.stanzaId,
                            participant: message.message.extendedTextMessage.contextInfo.participant
                        },
                        message: { audioMessage: soundAudioMessage }
                    },
                    'buffer',
                    {},
                    {
                        logger: undefined,
                        reuploadRequest: sock.updateMediaMessage
                    }
                )

                if (!Buffer.isBuffer(audioBuffer) || !audioBuffer.length) {
                    throw new Error('No se pudo descargar el audio original del sticker.')
                }

                const soundHash = crypto.createHash('sha256').update(audioBuffer).digest('base64')
                json['sound-sha256'] = soundHash
                img.exif = exif
                const soundExif = Buffer.concat([exifAttr, Buffer.from(JSON.stringify(json), 'utf8')])
                soundExif.writeUIntLE(soundExif.length - 22, 14, 4)
                img.exif = soundExif
                const soundStickerBuffer = await img.save(null)

                const prepared = await prepareWAMessageMedia(
                    { sticker: soundStickerBuffer },
                    { upload: sock.waUploadToServer }
                )
                const preparedAudio = await prepareWAMessageMedia(
                    { audio: audioBuffer, mimetype: 'audio/ogg; codecs=opus', ptt: false },
                    { upload: sock.waUploadToServer }
                )

                const stickerMessage = prepared?.stickerMessage
                const audioMessage = preparedAudio?.audioMessage
                if (!stickerMessage || !audioMessage) {
                    throw new Error('No se pudo volver a subir el sticker y su audio.')
                }

                stickerMessage.isAnimated = Boolean(quotedSticker.isAnimated)
                stickerMessage.premium = quotedSticker.premium ?? 0
                stickerMessage.emojis = quotedSticker.emojis || '🔊'
                stickerMessage.audioMessage = {
                    ...audioMessage,
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: false,
                    seconds: soundAudioMessage.seconds || audioMessage.seconds || 0
                }

                await sock.relayMessage(chatId, {
                    audioStickerMessage: {
                        message: { stickerMessage }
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