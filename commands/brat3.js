const axios = require('axios')
const fs = require('fs')
const os = require('os')
const path = require('path')
const ffmpeg = require('fluent-ffmpeg')
const FileType = require('file-type')
const sharp = require('sharp')
const { sticker } = require('../lib/sticker2')

async function createGif(images, output) {
    const listPath = path.join(path.dirname(output), 'frames.txt')

    const lines = []
    for (const imagePath of images) {
        lines.push(`file '${imagePath.replace(/'/g, "'\\\\''")}'`)
        lines.push('duration 0.8')
    }
    // El demuxer concat necesita repetir el último fotograma para respetar su duración.
    lines.push(`file '${images[images.length - 1].replace(/'/g, "'\\\\''")}'`)
    fs.writeFileSync(listPath, lines.join('\n'))

    await new Promise((resolve, reject) => {
        ffmpeg()
            .input(listPath)
            .inputOptions(['-f concat', '-safe 0'])
            .outputOptions([
                // Genera una paleta global para todo el GIF. Evita que la conversión
                // cambie los colores de los bordes de las letras entre fotogramas.
                '-filter_complex',
                '[0:v]fps=15,scale=320:320:force_original_aspect_ratio=decrease,pad=320:320:(ow-iw)/2:(oh-ih)/2:color=white@0.0,split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=dither=none:alpha_threshold=128[v]',
                '-map', '[v]',
                '-loop', '0',
                '-y'
            ])
            .on('end', resolve)
            .on('error', reject)
            .toFormat('gif')
            .save(output)
    })

    return fs.readFileSync(output)
}

async function brat3Command(sock, chatId, message, text) {
    let tempDir

    try {
        const quotedMessage =
            message.message?.extendedTextMessage?.contextInfo?.quotedMessage

        const quotedText =
            quotedMessage?.conversation ||
            quotedMessage?.extendedTextMessage?.text ||
            ''

        const input = (text || quotedText).trim()

        if (!input) {
            await sock.sendMessage(chatId, {
                text: '❌ Escribe las palabras o responde a un mensaje. Ejemplo: .bratv hola hola hola'
            }, { quoted: message })
            return
        }

        const words = input.split(/\s+/).filter(Boolean)

        if (words.length > 8) {
            await sock.sendMessage(chatId, {
                text: '⚠️ Puedes animar máximo 8 palabras por sticker.'
            }, { quoted: message })
            return
        }

        await sock.sendMessage(chatId, {
            react: { text: '🕒', key: message.key }
        })

        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'felbot-brat3-'))
        const images = []

        // Cada fotograma conserva todas las palabras anteriores y agrega la siguiente en una línea nueva.
        for (let i = 0; i < words.length; i++) {
            const cumulativeText = words
                .slice(0, i + 1)
                .map((word, index) => index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word)
                .join('\n')

            const response = await axios.get('https://skyzxu-brat.hf.space/brat', {
                params: { text: cumulativeText },
                responseType: 'arraybuffer',
                timeout: 30000
            })

            const imageBuffer = Buffer.from(response.data)
            const type = await FileType.fromBuffer(imageBuffer)
            if (!type || !type.mime.startsWith('image/')) {
                throw new Error('La API no devolvió una imagen válida.')
            }

            // Recorta el espacio sobrante y centra el texto sin cambiar su tamaño.
            const corner = await sharp(imageBuffer)
                .extract({ left: 0, top: 0, width: 1, height: 1 })
                .ensureAlpha()
                .raw()
                .toBuffer()

            const trimmed = await sharp(imageBuffer)
                .trim({ threshold: 12 })
                .png()
                .toBuffer()

            const fitted = await sharp(trimmed)
                .resize(220, 220, {
                    fit: 'inside',
                    withoutEnlargement: false
                })
                .png()
                .toBuffer()
            const fittedMeta = await sharp(fitted).metadata()

            const centered = await sharp({
                create: {
                    width: 320,
                    height: 320,
                    channels: 4,
                    background: {
                        r: corner[0],
                        g: corner[1],
                        b: corner[2],
                        alpha: corner[3] / 255
                    }
                }
            })
                .composite([{
                    input: fitted,
                    left: Math.round((320 - fittedMeta.width) / 2),
                    top: Math.round((320 - fittedMeta.height) / 2)
                }])
                .png()
                .toBuffer()

            const imagePath = path.join(tempDir, `frame-${String(i).padStart(2, '0')}.png`)
            fs.writeFileSync(imagePath, centered)
            images.push(imagePath)
        }

        const gifBuffer = await createGif(images, path.join(tempDir, 'bratv.gif'))
        const stickerBuffer = await sticker(
            gifBuffer,
            false,
            global.packname,
            global.author
        )

        await sock.sendMessage(chatId, {
            sticker: stickerBuffer
        }, { quoted: message })

        await sock.sendMessage(chatId, {
            react: { text: '✅', key: message.key }
        })
    } catch (err) {
        console.error('Brat3 Error:', err)

        await sock.sendMessage(chatId, {
            react: { text: '❌', key: message.key }
        })

        await sock.sendMessage(chatId, {
            text: '❌ Error creando el sticker animado.'
        }, { quoted: message })
    } finally {
        if (tempDir) {
            fs.rmSync(tempDir, { recursive: true, force: true })
        }
    }
}

module.exports = brat3Command
