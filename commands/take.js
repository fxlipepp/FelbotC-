const baileys = require('@whiskeysockets/baileys')
const { downloadMediaMessage, prepareWAMessageMedia, generateWAMessage, proto } = baileys
const webp = require('node-webpmux')

const crypto = require('crypto')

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

const SOUND_STICKER_ATTACHMENT = Symbol.for('felbot.sound_sticker.attachment')
const pendingSoundStickers = new WeakMap()
const pendingSoundStickersByHash = new Map()
// Respaldo limitado al relay actual: Baileys puede clonar StickerMessage
// y perder la referencia WeakMap/symbol antes de serializarlo.
let activeSoundStickerRelayAttachment = null
const SOUND_STICKER_CACHE_TTL = 10 * 60 * 1000

function pruneSoundStickerCache() {
    const now = Date.now()
    for (const [hash, entry] of pendingSoundStickersByHash) {
        if (now - entry.createdAt > SOUND_STICKER_CACHE_TTL) {
            pendingSoundStickersByHash.delete(hash)
        }
    }
    while (pendingSoundStickersByHash.size > 256) {
        pendingSoundStickersByHash.delete(pendingSoundStickersByHash.keys().next().value)
    }
}

function registerPendingSoundSticker(stickerMessage, attachment) {
    if (!stickerMessage || !attachment?.audioBytes?.length) {
        throw new Error('No se pudo asociar el audio al sticker generado.')
    }
    const entry = {
        audioBytes: Buffer.isBuffer(attachment.audioBytes)
            ? attachment.audioBytes
            : Buffer.from(attachment.audioBytes),
        premium: attachment.premium ?? 0,
        emojis: attachment.emojis || '',
        createdAt: Date.now()
    }
    pendingSoundStickers.set(stickerMessage, entry)
    try {
        Object.defineProperty(stickerMessage, SOUND_STICKER_ATTACHMENT, {
            value: entry,
            enumerable: false,
            configurable: true
        })
    } catch {}
    if (stickerMessage.fileEncSha256) {
        pruneSoundStickerCache()
        pendingSoundStickersByHash.set(
            Buffer.from(stickerMessage.fileEncSha256).toString('hex'),
            entry
        )
    }
}

function getPendingSoundSticker(stickerMessage) {
    if (!stickerMessage || typeof stickerMessage !== 'object') return null
    if (stickerMessage[SOUND_STICKER_ATTACHMENT]) {
        return stickerMessage[SOUND_STICKER_ATTACHMENT]
    }
    const direct = pendingSoundStickers.get(stickerMessage)
    if (direct) return direct
    if (stickerMessage.fileEncSha256) {
        const hash = Buffer.from(stickerMessage.fileEncSha256).toString('hex')
        const entry = pendingSoundStickersByHash.get(hash)
        if (entry) {
            if (Date.now() - entry.createdAt <= SOUND_STICKER_CACHE_TTL) return entry
            pendingSoundStickersByHash.delete(hash)
        }
    }
    return null
}

function cloneMessageOmitting(message, omittedKeys) {
    const clone = Object.create(Object.getPrototypeOf(message) || Object.prototype)
    for (const key of Object.keys(message)) {
        if (!omittedKeys.has(key)) clone[key] = message[key]
    }
    return clone
}

function ensureAudioStickerProto() {
    const M = proto?.Message
    if (!M || M.__felbotAudioStickerPatched || !M.FutureProofMessage || !M.AudioMessage) return

    const originalEncode = M.encode
    const originalDecode = M.decode

    // En el envío se parte de un sticker normal ya preparado por Baileys.
    // El audio se registra por referencia y se agrega al wire como field 134.
    M.encode = function (message, writer) {
        const isStickerMessage = Boolean(message?.stickerMessage)
        const attachment = isStickerMessage
            ? (getPendingSoundSticker(message.stickerMessage) || activeSoundStickerRelayAttachment)
            : null
        if (isStickerMessage) {
            console.log('[FELBOT SOUND STICKER][PROTO] encode llamado', {
                hasAttachment: Boolean(attachment),
                attachmentBytes: attachment?.audioBytes?.length || 0,
                hasFileEncSha256: Boolean(message.stickerMessage.fileEncSha256),
                stickerKeys: Object.keys(message.stickerMessage)
            })
        }
        if (attachment) {
            console.log('[FELBOT SOUND STICKER][PROTO] Audio agregado al protobuf', {
                audioBytes: attachment.audioBytes.length,
                premium: attachment.premium,
                emojis: attachment.emojis
            })
            const rest = cloneMessageOmitting(
                message,
                new Set(['stickerMessage', 'audioStickerMessage'])
            )
            const w = originalEncode.call(this, rest, writer)

            // Message.audioStickerMessage = field 134
            w.uint32(1074).fork()
            // FutureProofMessage.message = field 1
            w.uint32(10).fork()
            // Message.stickerMessage = field 26
            w.uint32(210).fork()

            const cleanSticker = cloneMessageOmitting(
                message.stickerMessage,
                new Set(['premium', 'emojis', 'audioMessage'])
            )
            M.StickerMessage.encode(cleanSticker, w)

            // StickerMessage fields 24, 25 and 26.
            w.uint32(192).uint32(attachment.premium ?? 0)
            if (attachment.emojis) {
                w.uint32(202).string(String(attachment.emojis))
            }
            w.uint32(210).bytes(attachment.audioBytes)

            w.ldelim() // StickerMessage
            w.ldelim() // inner Message
            w.ldelim() // field 134
            return w
        }

        // Baileys puede hacer encode -> decode -> encode dentro de
        // patchMessageBeforeSending. En ese ciclo el decoder convierte el
        // field 134 en audioStickerMessage y deja de existir stickerMessage
        // en el nivel superior. Esta segunda ruta vuelve a escribir el
        // envelope completo en lugar de dejar que rc14 descarte el field 134.
        const supportsNativeAudioSticker = Object.prototype.hasOwnProperty.call(
            M.prototype || {},
            'audioStickerMessage'
        )
        const wrappedSticker = message?.audioStickerMessage?.message?.stickerMessage

        if (!supportsNativeAudioSticker && wrappedSticker) {
            const innerMessage = message.audioStickerMessage.message
            const innerSticker = wrappedSticker
            const rest = cloneMessageOmitting(message, new Set(['audioStickerMessage']))
            const w = originalEncode.call(this, rest, writer)

            w.uint32(1074).fork() // Message.audioStickerMessage = 134
            w.uint32(10).fork() // FutureProofMessage.message = 1

            const innerRest = cloneMessageOmitting(innerMessage, new Set(['stickerMessage']))
            originalEncode.call(this, innerRest, w)

            w.uint32(210).fork() // Message.stickerMessage = 26
            const cleanSticker = cloneMessageOmitting(
                innerSticker,
                new Set(['premium', 'emojis', 'audioMessage'])
            )
            M.StickerMessage.encode(cleanSticker, w)

            w.uint32(192).uint32(innerSticker.premium ?? 0)
            if (innerSticker.emojis) {
                w.uint32(202).string(String(innerSticker.emojis))
            }

            const audioBytes = innerSticker.audioMessage
                ? M.AudioMessage.encode(innerSticker.audioMessage).finish()
                : null
            if (audioBytes?.length) {
                w.uint32(210).bytes(audioBytes)
            }

            w.ldelim() // StickerMessage
            w.ldelim() // inner Message
            w.ldelim() // field 134
            console.log('[FELBOT SOUND STICKER][PROTO] Envelope audioStickerMessage reserializado', {
                audioBytes: audioBytes?.length || 0
            })
            return w
        }

        return originalEncode.call(this, message, writer)
    }

    // Recuperar el audio de stickers entrantes, ya que Baileys rc14 aún no
    // conoce el field 134 ni StickerMessage.audioMessage (field 26).
    M.decode = function (reader, length, error) {
        let raw = null
        let from = 0
        let to = 0

        if (reader instanceof Uint8Array) {
            raw = reader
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
                        for (const field of scanWireFields(field26.value)) {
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

                if (!quotedSticker.isAnimated) {
                    throw new Error('Este sticker no es animado. WhatsApp requiere un WebP animado para asociarle sonido.')
                }

                console.log('[FELBOT SOUND STICKER] Sticker detectado', {
                    isAnimated: quotedSticker.isAnimated,
                    hasAudioMessage: Boolean(soundAudioMessage),
                    audioMime: soundAudioMessage.mimetype,
                    audioSeconds: soundAudioMessage.seconds,
                    stickerWidth: quotedSticker.width,
                    stickerHeight: quotedSticker.height,
                    stickerHasFileEncSha256: Boolean(quotedSticker.fileEncSha256)
                })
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
                if (audioBuffer.length > 950 * 1024) {
                    throw new Error('El audio supera el límite seguro de 950 KB para Sound Stickers.')
                }

                console.log('[FELBOT SOUND STICKER] Audio descargado', {
                    bytes: audioBuffer.length,
                    duration: soundAudioMessage.seconds || 0
                })
                const soundHash = crypto.createHash('sha256').update(audioBuffer).digest('base64')
                json['sound-sha256'] = soundHash
                const soundExif = Buffer.concat([exifAttr, Buffer.from(JSON.stringify(json), 'utf8')])
                soundExif.writeUIntLE(soundExif.length - 22, 14, 4)
                img.exif = soundExif
                const soundStickerBuffer = await img.save(null)

                // Subir el OGG/Opus por la ruta normal de audio de Baileys.
                const preparedAudio = await prepareWAMessageMedia(
                    {
                        audio: audioBuffer,
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: false,
                        seconds: soundAudioMessage.seconds || 0
                    },
                    {
                        upload: sock.waUploadToServer,
                        logger: sock.logger,
                        jid: chatId
                    }
                )
                const audioMessage = preparedAudio?.audioMessage
                console.log('[FELBOT SOUND STICKER] Resultado subida audio', {
                    prepared: Boolean(preparedAudio),
                    hasAudioMessage: Boolean(audioMessage),
                    mediaKey: Boolean(audioMessage?.mediaKey),
                    directPath: Boolean(audioMessage?.directPath),
                    mimetype: audioMessage?.mimetype,
                    fileLength: audioMessage?.fileLength
                })
                if (!audioMessage) {
                    throw new Error('Baileys no pudo preparar el audio del sticker.')
                }

                const userJid = sock.authState?.creds?.me?.id || sock.user?.id
                if (!userJid) {
                    throw new Error('No se pudo obtener el JID del bot para generar el sticker.')
                }

                // Generar primero un sticker normal: así Baileys crea el nodo
                // <enc mediatype="sticker"> y el mensaje queda listo para relay.
                const fullMessage = await generateWAMessage(
                    chatId,
                    {
                        sticker: soundStickerBuffer,
                        mimetype: 'image/webp',
                        isAnimated: true,
                        width: quotedSticker.width || 512,
                        height: quotedSticker.height || 512
                    },
                    {
                        userJid,
                        upload: sock.waUploadToServer,
                        logger: sock.logger,
                        quoted: message
                    }
                )

                const outgoingSticker = fullMessage.message?.stickerMessage
                if (!outgoingSticker) {
                    throw new Error('Baileys no generó el mensaje de sticker.')
                }

                const audioBytes = proto.Message.AudioMessage.encode(audioMessage).finish()
                registerPendingSoundSticker(outgoingSticker, {
                    audioBytes,
                    premium: 0,
                    emojis: quotedSticker.emojis || '🔊'
                })
                console.log('[FELBOT SOUND STICKER] Mensaje listo para relay', {
                    messageId: fullMessage.key.id,
                    audioProtoBytes: audioBytes.length,
                    stickerFileEncSha256: Boolean(outgoingSticker.fileEncSha256),
                    attachmentFoundBeforeRelay: Boolean(getPendingSoundSticker(outgoingSticker)),
                    protoPatched: Boolean(proto.Message.__felbotAudioStickerPatched)
                })
                outgoingSticker.stickerSentTs = Date.now()
                const relayAttachment = getPendingSoundSticker(outgoingSticker)
                if (!relayAttachment) {
                    throw new Error('Se perdió la asociación del audio antes del relay.')
                }
                activeSoundStickerRelayAttachment = relayAttachment
                try {
                    await sock.relayMessage(chatId, fullMessage.message, {
                        messageId: fullMessage.key.id
                    })
                } finally {
                    activeSoundStickerRelayAttachment = null
                }
                console.log('[FELBOT SOUND STICKER] relayMessage terminó sin error', {
                    messageId: fullMessage.key.id
                })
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
            console.error('[FELBOT SOUND STICKER] ERROR:', error?.stack || error)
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