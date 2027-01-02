
const fs = require('fs')
const path = require('path')

const {
    generateWAMessageFromContent,
    prepareWAMessageMedia
} = require('@whiskeysockets/baileys')

function toSmallCaps(value) {
    const chars = {
        a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ',
        h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ',
        o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 's', t: 'ᴛ', u: 'ᴜ',
        v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
        á: 'ᴀ́', é: 'ᴇ́', í: 'ɪ́', ó: 'ᴏ́', ú: 'ᴜ́', ñ: 'ɴ̃'
    }

    return String(value).replace(/[a-záéíóúñ]/gi, char =>
        chars[char.toLowerCase()] || char
    )
}

function toSmallCapsMenu(value, user) {
    const protectedParts = []
    let text = String(value)

    const protect = match => {
        const token = `\uE000${protectedParts.length}\uE001`
        protectedParts.push(match)
        return token
    }

    text = text.replace(`*${user}*`, protect(`*${user}*`))
    text = text.replace(/`[^`]*`/g, protect)
    text = text.replace(/<[^>]+>/g, protect)

    text = toSmallCaps(text)

    return text.replace(/\uE000(\d+)\uE001/g, (_, index) =>
        protectedParts[Number(index)]
    )
}

function formatUptime(seconds) {

    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = Math.floor(seconds % 60)

    return `${h}h ${m}m ${s}s`
}

function buildIntroHeader(uptimeSeconds, version = '2.0.0', pushName = 'Usuario') {

    const hour = Number(new Intl.DateTimeFormat('es-CO', {
        timeZone: 'America/Bogota',
        hour: '2-digit',
        hourCycle: 'h23'
    }).format(new Date()))

    const greeting = hour >= 4 && hour < 12 ? 'Buenos días'
        : hour >= 12 && hour < 19 ? 'Buenas tardes'
        : 'Buenas noches'

    const safeVersion = String(version || '2.0.0').replace(/^v/i, '')
    const uptime = formatUptime(Number(uptimeSeconds) || 0)
    const user = String(pushName || 'Usuario').trim()

    return `╭━━━〔 𝕱𝖊𝖑𝖇𝖔𝖙 夜 〕━━━⬣
┃ 👑 ᴄʀᴇᴀᴅᴏʀ: Fxlipe 夜
┃ 🔑 ᴘʀᴇғɪᴊᴏ: .
┃ 🗂️ ᴄᴀᴛᴇɢᴏʀíᴀs: 12
┃ 📚 ᴄᴏᴍᴀɴᴅᴏs: 123
┃ ⏳ ᴜᴘᴛɪᴍᴇ: ${uptime}
┃ ⚙️ ᴠᴇʀsɪóɴ: v${safeVersion}
┃ 📢 ᴄᴀɴᴀʟ ᴏғɪᴄɪᴀʟ:
┃ ✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕺𝖋𝖋𝖎𝖈𝖎𝖆𝖑 ✧
╰━━━━━━━━━━━━━━━━⬣

¡${toSmallCaps('Hola, ')}${toSmallCaps(user)}! 👋
¿${toSmallCaps('Cómo estás')}?`
}

// Construcción del menú sin invocar propiedades del usuario como funciones.
function buildMenuText(uptimeSeconds, version = '2.0.0', pushName = 'Usuario') {

    const user = String(pushName || 'Usuario').trim()

    const helpMessage = `
*${user}*, ᴀǫᴜí ᴛᴇ ᴘʀᴇsᴇɴᴛᴀᴍᴏs ᴇʟ ᴍᴇɴú ᴄᴏᴍᴘʟᴇᴛᴏ ᴅᴇ Felbot 夜

╭━━〔 👑 ᴏᴡɴᴇʀ 〕━━⬣
> ✦ Comandos de administracion.

୨ৎ \`.felbot on\`
> Activar Felbot en el grupo.

୨ৎ \`.felbot off\`
> Desactivar Felbot en el grupo.

╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🌐 ɢᴇɴᴇʀᴀʟ 〕━━⬣
> ✦ Comandos principales e información del bot.

୨ৎ \`.menu\` › \`.help\`
> Mostrar el menú completo del bot.

୨ৎ \`.ping\`
> Ver la velocidad y respuesta del bot.

୨ৎ \`.alive\`
> Comprobar si el bot está activo.

୨ৎ \`.info\`
> Ver la información de los creadores.

୨ৎ \`.owner\`
> Ver el contacto del creador del bot.

୨ৎ \`.jid\`
> Obtener tu ID de WhatsApp.

୨ৎ \`.groupinfo\`
> Mostrar información del grupo.

୨ৎ \`.staff\` › \`.admins\`
> Ver la lista de administradores.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🛠️ ᴜᴛɪʟɪᴅᴀᴅᴇs 〕━━⬣
> ✦ Herramientas útiles y funciones extras.

୨ৎ \`.tts\` + <texto>
> Convertir texto a voz.

୨ৎ \`.trt\` + <texto>
> Traducir texto automáticamente.

୨ৎ \`.vv\`
> Ver mensajes de visualización única.

୨ৎ \`.8ball\` + <pregunta>
> Respuestas aleatorias tipo bola mágica.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 👮 ᴀᴅᴍɪɴ 〕━━⬣
> ✦ Herramientas de administración para grupos.

୨ৎ \`.ban\` + <@usuario>
> Banear un usuario del bot.

୨ৎ \`.unban\` + <@usuario>
> Desbanear un usuario del bot.

୨ৎ \`.kick\` + <@usuario>
> Expulsar un miembro del grupo.

୨ৎ \`.warn\` + <@usuario>
> Dar advertencias a un usuario.

୨ৎ \`.warnings\` + <@usuario>
> Ver advertencias acumuladas.

୨ৎ \`.mute\`
> Silenciar el grupo temporalmente.

୨ৎ \`.unmute\`
> Volver a activar mensajes del grupo.

୨ৎ \`.promote\` + <@usuario>
> Dar administrador a un usuario.

୨ৎ \`.demote\` + <@usuario>
> Quitar administrador a un usuario.

୨ৎ \`.delete\` › \`.del\`
> Eliminar mensajes enviados.

୨ৎ \`.antilink\` on/off
> Activar o desactivar anti enlaces.

୨ৎ \`.modoadmin\` on/off
> Activar o desactivar modo admin.

୨ৎ \`.welcome\` on/off
> Activar o desactivar bienvenidas.

୨ৎ \`.setwelcome\`
> Audio personalizado de bienvenida.

୨ৎ \`.resetwelcome\`
> Eliminar audio de bienvenida.

୨ৎ \`.setbye\`
> Audio personalizado de despedida.

୨ৎ \`.resetbye\`
> Eliminar audio de despedida.

୨ৎ \`.n\` + <texto>
> Mencionar a todos los miembros.

୨ৎ \`.todos\`
> Etiquetar a todos los participantes.

୨ৎ \`.setgname\` + <texto>
> Cambiar nombre del grupo.

୨ৎ \`.setgpp\` + <imagen>
> Cambiar foto del grupo.

୨ৎ \`.setgdesc\` + <texto>
> Cambiar descripción del grupo.

୨ৎ \`.abrir\`
> Abrir el grupo.

୨ৎ \`.cerrar\`
> Cerrar el grupo.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🔫 ꜰʀᴇᴇ ꜰɪʀᴇ 〕━━⬣
> ✦ Comandos para ff.

୨ৎ \`.2vs2\` + <hora>
> Lista de 2vs2.

୨ৎ \`.4vs4\` + <hora>
> Lista de 4vs4.

୨ৎ \`.6vs6\` + <hora>
> Lista de 6vs6.

୨ৎ \`.int2\`
> Lista de 2vs2 (interna).

୨ৎ \`.int4\`
> Lista de 4vs4 (interna).

୨ৎ \`.int6\`
> Lista de 6vs6 (interna).
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🔞 ɴsꜰᴡ 〕━━⬣
> ✦ Comandos Pornograficos.

୨ৎ \`.xxnx\` + <texto>
> Busqueda porno (Para descarga).

୨ৎ \`.follar\` + <@usuario>
> Follarse a un usuario.

୨ৎ \`.cum\` + <@usuario>
> Cum sobre un usuario.

୨ৎ \`.masturbarsef\` (Femenino)
> Masturbarse.

୨ৎ \`.masturbarsem\` (Masculino)
> Masturbarse.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🎨 sᴛɪᴄᴋᴇʀs 〕━━⬣
> ✦ Herramientas de stickers e imágenes.

୨ৎ \`.s\`
> Convertir imagen o video en sticker.

୨ৎ \`.crop\`
> Imagen-Video a stiker (centrado).

୨ৎ \`.brat\`
> Convertir texto en sticker estático.

୨ৎ \`.bratv\`
> Crear sticker animado palabra por palabra.

୨ৎ \`.brat3\`
> Crear sticker animado acumulando cada palabra en una nueva línea.

୨ৎ \`.wm\`
> Cambiar packname de un sticker.

୨ৎ \`.attp\` + <texto>
> Crear sticker animado con texto.

୨ৎ \`.emojimix\` + <emoji+emoji>
> Combinar emojis en stickers.

୨ৎ \`.removebg\`
> Eliminar fondo de imágenes.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🔤 ᴛᴇxᴛᴍᴀᴋᴇʀ 〕━━⬣
> ✦ Crear textos con estilos épicos.

୨ৎ \`.metallic\` + <texto>
> Texto metálico brillante.

୨ৎ \`.ice\` + <texto>
> Texto congelado estilo hielo.

୨ৎ \`.snow\` + <texto>
> Texto cubierto de nieve.

୨ৎ \`.impressive\` + <texto>
> Texto impresionante decorado.

୨ৎ \`.matrix\` + <texto>
> Texto estilo Matrix hacker.

୨ৎ \`.light\` + <texto>
> Texto iluminado.

୨ৎ \`.neon\` + <texto>
> Texto con efecto neón.

୨ৎ \`.devil\` + <texto>
> Texto estilo demoníaco.

୨ৎ \`.purple\` + <texto>
> Texto morado brillante.

୨ৎ \`.thunder\` + <texto>
> Texto con rayos eléctricos.

୨ৎ \`.parejas\`
> Texto decorado con hojas.

୨ৎ \`.1917\` + <texto>
> Texto estilo película 1917.

୨ৎ \`.arena\` + <texto>
> Texto arena/desierto.

୨ৎ \`.hacker\` + <texto>
> Texto hacker oscuro.

୨ৎ \`.sand\` + <texto>
> Texto de arena caliente.

୨ৎ \`.blackpink\` + <texto>
> Texto estilo BLACKPINK.

୨ৎ \`.glitch\` + <texto>
> Texto con efecto glitch.

୨ৎ \`.fire\` + <texto>
> Texto en llamas 🔥
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🖼️ ᴀɴɪᴍᴇ 〕━━⬣
> ✦ Reacciones y gifs estilo anime.

୨ৎ \`.nom\`
> Comer cariñosamente a alguien.

୨ৎ \`.poke\`
> Picar/molestar a alguien.

୨ৎ \`.cry\`
> Llorar estilo anime.

୨ৎ \`.besar\` + <@usuario>
> Besar a Usuario.

୨ৎ \`.pat\`
> Dar palmadas en la cabeza.

୨ৎ \`.hug\`
> Abrazar a alguien.

୨ৎ \`.wink\`
> Guiñar el ojo.

୨ৎ \`.facepalm\`
> Hacer facepalm anime.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🎮 ᴊᴜᴇɢᴏs 〕━━⬣
> ✦ Juegos y entretenimiento interactivo.

୨ৎ \`.ppt\` + <@usuario>
> Piedra, papel o tijera.

୨ৎ \`.cbm\`
> Besar, coger o matar: elige entre tres usuarios.

୨ৎ \`.dados\`
> Lanzar dos dados.

୨ৎ \`.moneda\` + cara/cruz
> Cara o cruz.

୨ৎ \`.ruleta\` [@usuario]
> Ruleta aleatoria recreativa.

୨ৎ \`.8ball\` + <pregunta>
> Consultar la bola mágica.

୨ৎ \`.adivina\` [categoria]
> Adivinar una palabra.

୨ৎ \`.quiz\`
> Preguntas y respuestas.

୨ৎ \`.duelo\` + <@usuario>
> Duelo entre usuarios.

୨ৎ \`.blackjack\`
> Jugar blackjack.

୨ৎ \`.slots\`
> Maquina tragamonedas recreativa.

୨ৎ \`.memoria\`
> Juego de memoria.

୨ৎ \`.tictactoe\`
> Jugar tres en raya.

୨ৎ \`.hangman\`
> Jugar ahorcado.

୨ৎ \`.guess\`
> Juego de adivinar palabras.

୨ৎ \`.trivia\`
> Responder preguntas de trivia.

୨ৎ \`.truth\`
> Preguntas de verdad.

୨ৎ \`.dare\`
> Retos aleatorios.

୨ৎ \`.perfil\`
> Ver tus estadisticas.

୨ৎ \`.rank\`
> Ranking de jugadores.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 🎯 ᴅɪᴠᴇʀsɪóɴ 〕━━⬣
> ✦ Comandos divertidos y sociales.

୨ৎ \`.Parejas\`
> Top 5 parejas del grupo.

୨ৎ \`.compliment\` + <@usuario>
> Enviar cumplidos a alguien.

୨ৎ \`.propuesta\` + <@usuario>
> Envia propuesta de matrimonio.

୨ৎ \`.divorcio\` + <@usuario>
> Finaliza un matrimonio activo en el grupo.

୨ৎ \`.top\` + <texto>
> Top 5 (categoria).

୨ৎ \`.piropo\` + <@usuario>
> Enviar piropos a alguien.

୨ৎ \`.insult\` + <@usuario>
> Insultar amistosamente a alguien.

୨ৎ \`.flirt\`
> Coquetear con un usuario.

୨ৎ \`.ship\`
> Ver porcentaje de compatibilidad.

୨ৎ \`.simp\` + <@usuario>
> Tarjeta Simp.

୨ৎ \`.stupid\` + <@usuario>
> Estúpido del grupo.
╰━━━━━━━━━━━━━━━━⬣

╭━━〔 📥 ᴅᴇsᴄᴀʀɢᴀs 〕━━⬣
> ✦ Descargar contenido multimedia.

୨ৎ \`.play\` + <nombre>
> Buscar y descargar música.

୨ৎ \`.video\` + <nombre>
> Buscar y video de yt.

୨ৎ \`.song\` + <nombre>
> Descargar canciones en mp3.

୨ৎ \`.spotify\` + <link>
> Descargar audio de Spotify.

୨ৎ \`.tiktok\` + <link>
> Descargar videos de TikTok.

୨ৎ \`.facebook\` + <link>
> Descargar videos de Facebook.

୨ৎ \`.instagram\` + <link>
> Descargar reels y publicaciones.

୨ৎ \`.ytmp4\` + <link>
> Descargar videos de YouTube.
╰━━━━━━━━━━━━━━━━⬣

╭━〔 𝕱𝖊𝖑𝖇𝖔𝖙 夜 〕━⬣
> *🚀 Powered By Fxlipe 夜*
╰━━━━━━━━━━━━⬣`

    return toSmallCapsMenu(helpMessage.trim(), user)
}


// ==========================================
// ACCIONES DE LOS BOTONES
// ==========================================

function getMenuButtonAction(buttonId) {

    switch (buttonId) {

        case 'view_full_menu':
            return {
                type: 'send_full_menu'
            }

        case 'owner':
            return {
                type: 'owner'
            }

        case 'report_error':
            return {
                type: 'report_error'
            }

        case 'request_command':
            return {
                type: 'request_command'
            }

        case 'buy_bot':
            return {
                type: 'buy_bot'
            }

        default:
            return null
    }
}


// ==========================================
// MANEJAR BOTÓN
// ==========================================

async function handleMenuButton(
    sock,
    chatId,
    buttonId,
    message
) {

    const action = getMenuButtonAction(buttonId)

    if (!action) return false


    // ======================================
    // MENU COMPLETO
    // ======================================

    if (action.type === 'send_full_menu') {

        const fullMenu = buildMenuText(
            process.uptime(),
            '2.0.0',
            message?.pushName || 'Usuario'
        )

        try {

            const gifsPath = path.join(
                __dirname,
                '..',
                'assets',
                'gifs',
                'menucompleto',
                'menu.mp4'
            )

            if (!fs.existsSync(gifsPath)) {

                throw new Error(
                    `No existe el archivo: ${gifsPath}`
                )
            }

            const videoBuffer =
                fs.readFileSync(gifsPath)

            await sock.sendMessage(
                chatId,
                {
                    video: videoBuffer,

                    gifPlayback: true,

                    caption: fullMenu
                },
                {
                    quoted: message
                }
            )

        } catch (error) {

            console.error(
                '❌ ERROR EN MENU COMPLETO:',
                error
            )

            await sock.sendMessage(
                chatId,
                {
                    text: fullMenu
                },
                {
                    quoted: message
                }
            )
        }

        return true
    }


    // ======================================
    // LOS DEMÁS BOTONES
    // ======================================

    return false
}


// ==========================================
// COMANDO .MENU
// ==========================================

async function helpCommand(
    sock,
    chatId,
    message
) {

    const introCaption = `${buildIntroHeader(
        process.uptime(),
        '2.0.0',
        message?.pushName || 'Usuario'
    )}

${toSmallCaps('Bienvenido a')} Felbot 夜.
${toSmallCaps('Herramientas, administración y entretenimiento en un solo lugar.')}

👇 ${toSmallCaps('Elige una opción para continuar')}.`


    try {

        const gifsPath = path.join(
            __dirname,
            '..',
            'assets',
            'gifs',
            'menucompleto',
            'menu.mp4'
        )


        if (!fs.existsSync(gifsPath)) {

            throw new Error(
                `No existe el archivo del menú: ${gifsPath}`
            )
        }


        const videoBuffer =
            fs.readFileSync(gifsPath)


        // ======================================
        // PREPARAR VIDEO
        // ======================================

        const preparedVideo =
            await prepareWAMessageMedia(
                {
                    video: videoBuffer,

                    gifPlayback: true
                },
                {
                    upload:
                        sock.waUploadToServer
                }
            )


        // ======================================
        // BOTONES NATIVOS
        // ======================================

        const buttons = [

            {
                name: 'cta_url',
                buttonParamsJson: JSON.stringify({
                    display_text: '🌐 VER WEB OFICIAL',
                    url: 'https://fxlipe.skyultraplus.online/',
                    merchant_url: 'https://fxlipe.skyultraplus.online/'
                })
            },

            ...[
            [
                'VER MENU COMPLETO',
                'view_full_menu'
            ],

            [
                'CONTACTAME 夜',
                'owner'
            ],

            [
                'REPORTAR ERROR ❗',
                'report_error'
            ],

            [
                'SOLICITUD DE COMANDO 🕸️',
                'request_command'
            ],

            [
                'ADQUIRIR BOT 💵',
                'buy_bot'
            ]

        ].map(
            ([display_text, id]) => ({

                name: 'quick_reply',

                buttonParamsJson:
                    JSON.stringify({

                        display_text,

                        id

                    })
            })
        ),
        ]


        // ======================================
        // MENSAJE INTERACTIVO
        // ======================================

        const menuMessage =
            generateWAMessageFromContent(

                chatId,

                {

                    interactiveMessage: {

                        header: {

                            title:
                                '𝕱𝖊𝖑𝖇𝖔𝖙 夜',

                            subtitle:
                                'Menú interactivo',

                            hasMediaAttachment:
                                true,

                            ...preparedVideo
                        },


                        body: {

                            text:
                                introCaption
                        },

                        footer: {

                            text:
                                '𝕱𝖊𝖑𝖇𝖔𝖙 夜 • Menú interactivo'
                        },


                        nativeFlowMessage: {

                            buttons
                        }
                    }

                },

                {

                    quoted: message
                }
            )


        // ======================================
        // ENVIAR
        // ======================================

        await sock.relayMessage(

            menuMessage.key.remoteJid,

            menuMessage.message,

            {

                messageId:
                    menuMessage.key.id,

                additionalNodes: [

                    {

                        tag: 'biz',

                        attrs: {},

                        content: [

                            {

                                tag:
                                    'interactive',

                                attrs: {

                                    type:
                                        'native_flow',

                                    v: '1'
                                },

                                content: [

                                    {

                                        tag:
                                            'native_flow',

                                        attrs: {

                                            v: '9',

                                            name:
                                                'mixed'
                                        }
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        )


    } catch (error) {

        console.error(
            '❌ ERROR EN MENU:',
            error
        )


        // ======================================
        // FALLBACK
        // ======================================

        await sock.sendMessage(

            chatId,

            {

                text:
                    introCaption

            },

            {

                quoted:
                    message
            }
        )
    }
}


// ==========================================
// EXPORTACIONES
// ==========================================

helpCommand.buildMenuText =
    buildMenuText

helpCommand.getMenuButtonAction =
    getMenuButtonAction

helpCommand.handleMenuButton =
    handleMenuButton

module.exports =
    helpCommand

module.exports.buildMenuText =
    buildMenuText

module.exports.getMenuButtonAction =
    getMenuButtonAction

module.exports.handleMenuButton =
    handleMenuButton
