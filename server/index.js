const express = require('express')
const path = require('path')

const app = express()

const PORT = process.env.PORT || 25708
const START_TIME = Date.now()

const VERSION = '2.0.0'
const BOT_NAME = '𝕱𝖊𝖑𝖇𝖔𝖙 夜'
const CREATOR = 'Fxlipe 夜'
const PREFIX = '.'

app.use(express.json({ limit: '6mb' }))

// Sitio y panel independientes del proceso de WhatsApp.
const controlCenter = require('./admin')
app.use('/assets', express.static(path.join(__dirname, '..', 'assets'), { maxAge: '7d', fallthrough: true }))
app.use('/uploads/flyers', express.static(path.join(__dirname, 'public', 'flyers'), { maxAge: '7d', fallthrough: true }))
app.use(controlCenter.router)

/* =========================================================
   COMANDOS REALES DE FELBOT
========================================================= */

const COMMANDS = [
    {
        "category": "OWNER",
        "icon": "👑",
        "commands": [
            [
                ".felbot on",
                "Activar Felbot en el grupo.",
                ".felbot on"
            ],
            [
                ".felbot off",
                "Desactivar Felbot en el grupo.",
                ".felbot off"
            ]
        ]
    },
    {
        "category": "GENERAL",
        "icon": "🌐",
        "commands": [
            [
                ".menu / .help",
                "Mostrar el menú completo del bot.",
                ".menu"
            ],
            [
                ".ping",
                "Ver la velocidad y respuesta del bot.",
                ".ping"
            ],
            [
                ".alive",
                "Comprobar si el bot está activo.",
                ".alive"
            ],
            [
                ".info",
                "Ver la información de los creadores.",
                ".info"
            ],
            [
                ".owner",
                "Ver el contacto del creador del bot.",
                ".owner"
            ],
            [
                ".jid",
                "Obtener tu ID de WhatsApp.",
                ".jid"
            ],
            [
                ".groupinfo",
                "Mostrar información del grupo.",
                ".groupinfo"
            ],
            [
                ".staff / .admins",
                "Ver la lista de administradores.",
                ".staff"
            ]
        ]
    },
    {
        "category": "UTILIDADES",
        "icon": "🛠️",
        "commands": [
            [
                ".tts + <texto>",
                "Convertir texto a voz.",
                ".tts"
            ],
            [
                ".trt + <texto>",
                "Traducir texto automáticamente.",
                ".trt"
            ],
            [
                ".vv",
                "Ver mensajes de visualización única.",
                ".vv"
            ],
            [
                ".8ball + <pregunta>",
                "Respuestas aleatorias tipo bola mágica.",
                ".8ball"
            ]
        ]
    },
    {
        "category": "ADMIN",
        "icon": "👮",
        "commands": [
            [
                ".ban + <@usuario>",
                "Banear un usuario del bot.",
                ".ban"
            ],
            [
                ".unban + <@usuario>",
                "Desbanear un usuario del bot.",
                ".unban"
            ],
            [
                ".kick + <@usuario>",
                "Expulsar un miembro del grupo.",
                ".kick"
            ],
            [
                ".warn + <@usuario>",
                "Dar advertencias a un usuario.",
                ".warn"
            ],
            [
                ".warnings + <@usuario>",
                "Ver advertencias acumuladas.",
                ".warnings"
            ],
            [
                ".mute",
                "Silenciar el grupo temporalmente.",
                ".mute"
            ],
            [
                ".unmute",
                "Volver a activar mensajes del grupo.",
                ".unmute"
            ],
            [
                ".promote + <@usuario>",
                "Dar administrador a un usuario.",
                ".promote"
            ],
            [
                ".demote + <@usuario>",
                "Quitar administrador a un usuario.",
                ".demote"
            ],
            [
                ".delete / .del",
                "Eliminar mensajes enviados.",
                ".delete"
            ],
            [
                ".antilink on/off",
                "Activar o desactivar anti enlaces.",
                ".antilink"
            ],
            [
                ".modoadmin on/off",
                "Activar o desactivar modo admin.",
                ".modoadmin"
            ],
            [
                ".welcome on/off",
                "Activar o desactivar bienvenidas.",
                ".welcome"
            ],
            [
                ".setwelcome",
                "Audio personalizado de bienvenida.",
                ".setwelcome"
            ],
            [
                ".resetwelcome",
                "Eliminar audio de bienvenida.",
                ".resetwelcome"
            ],
            [
                ".setbye",
                "Audio personalizado de despedida.",
                ".setbye"
            ],
            [
                ".resetbye",
                "Eliminar audio de despedida.",
                ".resetbye"
            ],
            [
                ".n + <texto>",
                "Mencionar a todos los miembros.",
                ".n"
            ],
            [
                ".todos",
                "Etiquetar a todos los participantes.",
                ".todos"
            ],
            [
                ".setgname + <texto>",
                "Cambiar nombre del grupo.",
                ".setgname"
            ],
            [
                ".setgpp + <imagen>",
                "Cambiar foto del grupo.",
                ".setgpp"
            ],
            [
                ".setgdesc + <texto>",
                "Cambiar descripción del grupo.",
                ".setgdesc"
            ],
            [
                ".abrir",
                "Abrir el grupo.",
                ".abrir"
            ],
            [
                ".cerrar",
                "Cerrar el grupo.",
                ".cerrar"
            ]
        ]
    },
    {
        "category": "FREE FIRE",
        "icon": "🔫",
        "commands": [
            [
                ".2vs2 + <hora>",
                "Lista de 2vs2.",
                ".2vs2"
            ],
            [
                ".4vs4 + <hora>",
                "Lista de 4vs4.",
                ".4vs4"
            ],
            [
                ".6vs6 + <hora>",
                "Lista de 6vs6.",
                ".6vs6"
            ],
            [
                ".int2",
                "Lista de 2vs2 (interna).",
                ".int2"
            ],
            [
                ".int4",
                "Lista de 4vs4 (interna).",
                ".int4"
            ],
            [
                ".int6",
                "Lista de 6vs6 (interna).",
                ".int6"
            ]
        ]
    },
    {
        "category": "NSFW",
        "icon": "🔞",
        "commands": [
            [
                ".xxnx + <texto>",
                "Busqueda porno (Para descarga).",
                ".xxnx"
            ],
            [
                ".follar + <@usuario>",
                "Follarse a un usuario.",
                ".follar"
            ],
            [
                ".cum + <@usuario>",
                "Cum sobre un usuario.",
                ".cum"
            ],
            [
                ".masturbarsef (Femenino)",
                "Masturbarse.",
                ".masturbarsef"
            ],
            [
                ".masturbarsem (Masculino)",
                "Masturbarse.",
                ".masturbarsem"
            ]
        ]
    },
    {
        "category": "STICKERS",
        "icon": "🎨",
        "commands": [
            [
                ".s",
                "Convertir imagen o video en sticker.",
                ".s"
            ],
            [
                ".crop",
                "Imagen-Video a stiker (centrado).",
                ".crop"
            ],
            [
                ".brat",
                "Convertir texto en sticker estático.",
                ".brat"
            ],
            [
                ".bratv",
                "Crear sticker animado palabra por palabra.",
                ".bratv"
            ],
            [
                ".brat3",
                "Crear sticker animado acumulando cada palabra en una nueva línea.",
                ".brat3"
            ],
            [
                ".wm",
                "Cambiar packname de un sticker.",
                ".wm"
            ],
            [
                ".attp + <texto>",
                "Crear sticker animado con texto.",
                ".attp"
            ],
            [
                ".emojimix + <emoji+emoji>",
                "Combinar emojis en stickers.",
                ".emojimix"
            ],
            [
                ".removebg",
                "Eliminar fondo de imágenes.",
                ".removebg"
            ]
        ]
    },
    {
        "category": "TEXTMAKER",
        "icon": "🔤",
        "commands": [
            [
                ".metallic + <texto>",
                "Texto metálico brillante.",
                ".metallic"
            ],
            [
                ".ice + <texto>",
                "Texto congelado estilo hielo.",
                ".ice"
            ],
            [
                ".snow + <texto>",
                "Texto cubierto de nieve.",
                ".snow"
            ],
            [
                ".impressive + <texto>",
                "Texto impresionante decorado.",
                ".impressive"
            ],
            [
                ".matrix + <texto>",
                "Texto estilo Matrix hacker.",
                ".matrix"
            ],
            [
                ".light + <texto>",
                "Texto iluminado.",
                ".light"
            ],
            [
                ".neon + <texto>",
                "Texto con efecto neón.",
                ".neon"
            ],
            [
                ".devil + <texto>",
                "Texto estilo demoníaco.",
                ".devil"
            ],
            [
                ".purple + <texto>",
                "Texto morado brillante.",
                ".purple"
            ],
            [
                ".thunder + <texto>",
                "Texto con rayos eléctricos.",
                ".thunder"
            ],
            [
                ".parejas",
                "Texto decorado con hojas.",
                ".parejas"
            ],
            [
                ".1917 + <texto>",
                "Texto estilo película 1917.",
                ".1917"
            ],
            [
                ".arena + <texto>",
                "Texto arena/desierto.",
                ".arena"
            ],
            [
                ".hacker + <texto>",
                "Texto hacker oscuro.",
                ".hacker"
            ],
            [
                ".sand + <texto>",
                "Texto de arena caliente.",
                ".sand"
            ],
            [
                ".blackpink + <texto>",
                "Texto estilo BLACKPINK.",
                ".blackpink"
            ],
            [
                ".glitch + <texto>",
                "Texto con efecto glitch.",
                ".glitch"
            ],
            [
                ".fire + <texto>",
                "Texto en llamas 🔥",
                ".fire"
            ]
        ]
    },
    {
        "category": "ANIME",
        "icon": "🖼️",
        "commands": [
            [
                ".nom",
                "Comer cariñosamente a alguien.",
                ".nom"
            ],
            [
                ".poke",
                "Picar/molestar a alguien.",
                ".poke"
            ],
            [
                ".cry",
                "Llorar estilo anime.",
                ".cry"
            ],
            [
                ".besar + <@usuario>",
                "Besar a Usuario.",
                ".besar"
            ],
            [
                ".pat",
                "Dar palmadas en la cabeza.",
                ".pat"
            ],
            [
                ".hug",
                "Abrazar a alguien.",
                ".hug"
            ],
            [
                ".wink",
                "Guiñar el ojo.",
                ".wink"
            ],
            [
                ".facepalm",
                "Hacer facepalm anime.",
                ".facepalm"
            ]
        ]
    },
    {
        "category": "JUEGOS",
        "icon": "🎮",
        "commands": [
            [
                ".ppt + <@usuario>",
                "Piedra, papel o tijera.",
                ".ppt"
            ],
            [
                ".dados",
                "Lanzar dos dados.",
                ".dados"
            ],
            [
                ".moneda + cara/cruz",
                "Cara o cruz.",
                ".moneda"
            ],
            [
                ".ruleta [@usuario]",
                "Ruleta aleatoria recreativa.",
                ".ruleta"
            ],
            [
                ".8ball + <pregunta>",
                "Consultar la bola mágica.",
                ".8ball"
            ],
            [
                ".adivina [categoria]",
                "Adivinar una palabra.",
                ".adivina"
            ],
            [
                ".quiz",
                "Preguntas y respuestas.",
                ".quiz"
            ],
            [
                ".duelo + <@usuario>",
                "Duelo entre usuarios.",
                ".duelo"
            ],
            [
                ".blackjack",
                "Jugar blackjack.",
                ".blackjack"
            ],
            [
                ".slots",
                "Maquina tragamonedas recreativa.",
                ".slots"
            ],
            [
                ".memoria",
                "Juego de memoria.",
                ".memoria"
            ],
            [
                ".tictactoe",
                "Jugar tres en raya.",
                ".tictactoe"
            ],
            [
                ".hangman",
                "Jugar ahorcado.",
                ".hangman"
            ],
            [
                ".guess",
                "Juego de adivinar palabras.",
                ".guess"
            ],
            [
                ".trivia",
                "Responder preguntas de trivia.",
                ".trivia"
            ],
            [
                ".truth",
                "Preguntas de verdad.",
                ".truth"
            ],
            [
                ".dare",
                "Retos aleatorios.",
                ".dare"
            ],
            [
                ".perfil",
                "Ver tus estadisticas.",
                ".perfil"
            ],
            [
                ".rank",
                "Ranking de jugadores.",
                ".rank"
            ]
        ]
    },
    {
        "category": "DIVERSIÓN",
        "icon": "🎯",
        "commands": [
            [
                ".Parejas",
                "Top 5 parejas del grupo.",
                ".Parejas"
            ],
            [
                ".compliment + <@usuario>",
                "Enviar cumplidos a alguien.",
                ".compliment"
            ],
            [
                ".propuesta + <@usuario>",
                "Envia propuesta de matrimonio.",
                ".propuesta"
            ],
            [
                ".divorcio + <@usuario>",
                "Finaliza un matrimonio activo en el grupo.",
                ".divorcio"
            ],
            [
                ".top + <texto>",
                "Top 5 (categoria).",
                ".top"
            ],
            [
                ".piropo + <@usuario>",
                "Enviar piropos a alguien.",
                ".piropo"
            ],
            [
                ".insult + <@usuario>",
                "Insultar amistosamente a alguien.",
                ".insult"
            ],
            [
                ".flirt",
                "Coquetear con un usuario.",
                ".flirt"
            ],
            [
                ".ship",
                "Ver porcentaje de compatibilidad.",
                ".ship"
            ],
            [
                ".simp + <@usuario>",
                "Tarjeta Simp.",
                ".simp"
            ],
            [
                ".stupid + <@usuario>",
                "Estúpido del grupo.",
                ".stupid"
            ]
        ]
    },
    {
        "category": "DESCARGAS",
        "icon": "📥",
        "commands": [
            [
                ".play + <nombre>",
                "Buscar y descargar música.",
                ".play"
            ],
            [
                ".video + <nombre>",
                "Buscar y video de yt.",
                ".video"
            ],
            [
                ".song + <nombre>",
                "Descargar canciones en mp3.",
                ".song"
            ],
            [
                ".spotify + <link>",
                "Descargar audio de Spotify.",
                ".spotify"
            ],
            [
                ".tiktok + <link>",
                "Descargar videos de TikTok.",
                ".tiktok"
            ],
            [
                ".facebook + <link>",
                "Descargar videos de Facebook.",
                ".facebook"
            ],
            [
                ".instagram + <link>",
                "Descargar reels y publicaciones.",
                ".instagram"
            ],
            [
                ".ytmp4 + <link>",
                "Descargar videos de YouTube.",
                ".ytmp4"
            ]
        ]
    }
]

/* =========================================================
   PREPARAR COMANDOS
========================================================= */

const ALL_COMMANDS = []

for (const section of COMMANDS) {
    for (const command of section.commands) {
        ALL_COMMANDS.push({
            command: command[0],
            description: command[1],
            category: section.category,
            icon: section.icon,
            copyCommand: command[2] || command[0]
        })
    }
}

const TOTAL_COMMANDS = ALL_COMMANDS.length
const TOTAL_CATEGORIES = COMMANDS.length

/* =========================================================
   UTILIDADES
========================================================= */

function formatUptime(seconds) {
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    if (days > 0) {
        return `${days}d ${hours}h ${minutes}m`
    }

    return `${hours}h ${minutes}m ${secs}s`
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;')
}

/* =========================================================
   API
========================================================= */

app.get('/api/commands', (req, res) => {
    res.json({
        bot: BOT_NAME,
        creator: CREATOR,
        version: VERSION,
        prefix: PREFIX,
        total: TOTAL_COMMANDS,
        categories: TOTAL_CATEGORIES,
        data: COMMANDS
    })
})

/* =========================================================
   BROWSER
========================================================= */

let browser = null
let browserPage = null

async function getBrowserPage() {
    throw new Error('El navegador está desactivado temporalmente.')
}

/* =========================================================
   STATUS
========================================================= */

app.get('/status', async (req, res) => {
    let browserStatus = 'offline'

    try {
        browserStatus =
            browserPage && !browserPage.isClosed()
                ? 'online'
                : 'offline'
    } catch {
        browserStatus = 'offline'
    }

    res.json({
        status: 'online',
        bot: BOT_NAME,
        creator: CREATOR,
        version: VERSION,
        uptime: Math.floor((Date.now() - START_TIME) / 1000),
        uptimeFormatted: formatUptime(
            Math.floor((Date.now() - START_TIME) / 1000)
        ),
        commands: TOTAL_COMMANDS,
        categories: TOTAL_CATEGORIES,
        browser: browserStatus,
        time: new Date().toISOString()
    })
})

/* =========================================================
   BROWSER - SCREENSHOT
========================================================= */

app.get('/browser/screenshot', async (req, res) => {
    try {
        const page = await getBrowserPage()

        const image = await page.screenshot({
            type: 'jpeg',
            quality: 82,
            fullPage: false
        })

        res.setHeader('Content-Type', 'image/jpeg')
        res.send(image)
    } catch (error) {
        console.error('BROWSER SCREENSHOT:', error)
        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   BROWSER - NAVIGATE
========================================================= */

app.post('/browser/navigate', async (req, res) => {
    try {
        const page = await getBrowserPage()

        let url = String(req.body.url || '').trim()

        if (!url) {
            return res.status(400).json({
                error: 'URL requerida'
            })
        }

        if (!/^https?:\/\//i.test(url)) {
            url = `https://${url}`
        }

        await page.goto(url, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        })

        res.json({
            ok: true,
            url: page.url()
        })
    } catch (error) {
        console.error('BROWSER NAVIGATE:', error)

        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   BROWSER - CLICK
========================================================= */

app.post('/browser/click', async (req, res) => {
    try {
        const page = await getBrowserPage()

        const x = Number(req.body.x)
        const y = Number(req.body.y)

        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return res.status(400).json({
                error: 'Coordenadas inválidas'
            })
        }

        await page.mouse.click(x, y)

        res.json({
            ok: true
        })
    } catch (error) {
        console.error('BROWSER CLICK:', error)

        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   BROWSER - TYPE
========================================================= */

app.post('/browser/type', async (req, res) => {
    try {
        const page = await getBrowserPage()

        const text = String(req.body.text || '')

        await page.keyboard.type(text, {
            delay: 10
        })

        res.json({
            ok: true
        })
    } catch (error) {
        console.error('BROWSER TYPE:', error)

        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   BROWSER - KEY
========================================================= */

app.post('/browser/key', async (req, res) => {
    try {
        const page = await getBrowserPage()

        const key = String(req.body.key || '')

        if (!key) {
            return res.status(400).json({
                error: 'Tecla requerida'
            })
        }

        await page.keyboard.press(key)

        res.json({
            ok: true
        })
    } catch (error) {
        console.error('BROWSER KEY:', error)

        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   BROWSER - RELOAD
========================================================= */

app.post('/browser/reload', async (req, res) => {
    try {
        const page = await getBrowserPage()

        await page.reload({
            waitUntil: 'domcontentloaded',
            timeout: 30000
        })

        res.json({
            ok: true,
            url: page.url()
        })
    } catch (error) {
        console.error('BROWSER RELOAD:', error)

        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   BROWSER - BACK
========================================================= */

app.post('/browser/back', async (req, res) => {
    try {
        const page = await getBrowserPage()

        await page.goBack({
            waitUntil: 'domcontentloaded',
            timeout: 30000
        }).catch(() => {})

        res.json({
            ok: true,
            url: page.url()
        })
    } catch (error) {
        console.error('BROWSER BACK:', error)

        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   BROWSER - FORWARD
========================================================= */

app.post('/browser/forward', async (req, res) => {
    try {
        const page = await getBrowserPage()

        await page.goForward({
            waitUntil: 'domcontentloaded',
            timeout: 30000
        }).catch(() => {})

        res.json({
            ok: true,
            url: page.url()
        })
    } catch (error) {
        console.error('BROWSER FORWARD:', error)

        res.status(500).json({
            error: error.message
        })
    }
})

/* =========================================================
   PÁGINA BROWSER
========================================================= */

app.get('/browser', (req, res) => {
    res.send(`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${BOT_NAME} — Browser</title>

<style>
* {
    box-sizing: border-box;
}

html,
body {
    margin: 0;
    padding: 0;
    background: #080808;
    color: #fff;
    font-family: Arial, Helvetica, sans-serif;
}

body {
    min-height: 100vh;
}

.browser-top {
    position: sticky;
    top: 0;
    z-index: 50;
    padding: 14px;
    background: rgba(8,8,8,.92);
    backdrop-filter: blur(18px);
    border-bottom: 1px solid rgba(255,255,255,.08);
}

.browser-bar {
    display: flex;
    gap: 8px;
    max-width: 1400px;
    margin: auto;
}

.browser-bar button,
.browser-bar input {
    border: 1px solid rgba(255,255,255,.12);
    background: #111;
    color: white;
    border-radius: 10px;
    height: 42px;
}

.browser-bar button {
    width: 44px;
    cursor: pointer;
}

.browser-bar button:hover {
    background: #1b1b1b;
}

.browser-bar input {
    flex: 1;
    padding: 0 14px;
    outline: none;
}

.browser-frame {
    max-width: 1400px;
    margin: 20px auto;
    padding: 0 14px 40px;
}

.browser-screen {
    width: 100%;
    min-height: 70vh;
    object-fit: contain;
    display: block;
    background: #111;
    border: 1px solid rgba(255,255,255,.1);
    border-radius: 16px;
}
</style>
</head>

<body>

<div class="browser-top">
    <div class="browser-bar">
        <button onclick="goBack()">‹</button>
        <button onclick="goForward()">›</button>
        <button onclick="reloadPage()">↻</button>

        <input
            id="url"
            placeholder="https://..."
            onkeydown="if(event.key==='Enter') navigate()"
        >

        <button onclick="navigate()">GO</button>
    </div>
</div>

<div class="browser-frame">
    <img
        id="screen"
        class="browser-screen"
        src="/browser/screenshot"
        alt="Browser"
    >
</div>

<script>
const screen = document.getElementById('screen')
const urlInput = document.getElementById('url')

function refreshScreen() {
    screen.src = '/browser/screenshot?t=' + Date.now()
}

async function navigate() {
    const url = urlInput.value.trim()

    if (!url) return

    await fetch('/browser/navigate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ url })
    })

    refreshScreen()
}

async function goBack() {
    await fetch('/browser/back', {
        method: 'POST'
    })

    refreshScreen()
}

async function goForward() {
    await fetch('/browser/forward', {
        method: 'POST'
    })

    refreshScreen()
}

async function reloadPage() {
    await fetch('/browser/reload', {
        method: 'POST'
    })

    refreshScreen()
}

setInterval(refreshScreen, 5000)

/* CONTENIDO PUBLICADO DESDE EL PANEL PRIVADO */
async function loadPublicContent() {
    try {
        const response = await fetch('/api/public/site')
        const content = await response.json()
        const announcements = document.getElementById('siteAnnouncements')
        announcements.innerHTML = ''
        for (const item of (content.announcements || [])) {
            const card = document.createElement('div')
            card.style.cssText = 'margin:0 auto 10px;padding:15px 18px;border:1px solid rgba(190,120,255,.28);border-radius:12px;background:rgba(35,19,49,.92);max-width:1180px'
            const title = document.createElement('strong')
            title.style.cssText = 'display:block;color:#e4c7ff;margin-bottom:5px'
            title.textContent = item.title
            const message = document.createElement('span')
            message.style.cssText = 'color:#c5b4d2;font-size:12px;line-height:1.6'
            message.textContent = item.message
            card.append(title, message)
            announcements.appendChild(card)
        }
        const flyers = content.flyers || []
        if (flyers.length) {
            const section = document.getElementById('managedFlyers')
            const grid = document.getElementById('managedFlyerGrid')
            section.style.display = 'block'
            grid.innerHTML = ''
            for (const item of flyers) {
                const card = document.createElement('article')
                card.className = 'poster'
                card.style.cssText = 'min-height:320px;padding:0;overflow:hidden'
                const img = document.createElement('img')
                img.src = item.image
                img.alt = item.title
                img.loading = 'lazy'
                img.style.cssText = 'width:100%;height:100%;min-height:320px;object-fit:cover'
                card.appendChild(img)
                const label = document.createElement('div')
                label.textContent = item.title
                label.style.cssText = 'position:absolute;left:14px;right:14px;bottom:14px;padding:10px;background:rgba(8,6,13,.8);color:#f4e5ff;font-size:12px'
                card.appendChild(label)
                grid.appendChild(card)
            }
        }
    } catch (error) {
        console.error('PUBLIC CONTENT:', error)
    }
}
loadPublicContent()

</script>

</body>
</html>`)
})

/* =========================================================
   SITIO PRINCIPAL
========================================================= */

app.get('/', (req, res) => {

    const categoryButtons = COMMANDS.map(section => `
        <button
            class="category-filter"
            data-category="${escapeHtml(section.category)}"
            onclick="filterCategory('${escapeHtml(section.category)}')"
        >
            <span>${section.icon}</span>
            ${escapeHtml(section.category)}
        </button>
    `).join('')

    const commandCards = ALL_COMMANDS.map(item => `
        <article
            class="command-card"
            data-category="${escapeHtml(item.category)}"
            data-search="${escapeHtml(
                `${item.command} ${item.description} ${item.category}`
            ).toLowerCase()}"
        >
            <div class="command-top">
                <div class="command-icon">
                    ${item.icon}
                </div>

                <div class="command-category">
                    ${escapeHtml(item.category)}
                </div>
            </div>

            <div class="command-name">
                ${escapeHtml(item.command)}
            </div>

            <div class="command-description">
                ${escapeHtml(item.description)}
            </div>

            <button
                class="copy-command"
                onclick="copyCommand('${escapeHtml(item.copyCommand)}', this)"
            >
                COPIAR
            </button>
        </article>
    `).join('')

    res.send(`<!DOCTYPE html>
<html lang="es">
<head>

<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta name="theme-color" content="#090710">
<meta property="og:title" content="FELBOT 夜 — Sitio oficial">
<meta property="og:description" content="Automatización, comunidad y entretenimiento para WhatsApp.">

<title>${BOT_NAME} — Oficial</title>

<meta
    name="description"
    content="Sitio oficial de ${BOT_NAME}. Comandos, funciones y estado del bot."
>

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>

<link
    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700;800&display=swap"
    rel="stylesheet"
>

<style>

:root {
    --bg: #070707;
    --bg-soft: #0d0d0d;
    --card: #101010;
    --card-hover: #151515;
    --text: #f5f5f5;
    --muted: #909090;
    --line: rgba(255,255,255,.09);
    --line-strong: rgba(255,255,255,.16);
}

* {
    box-sizing: border-box;
}

html {
    scroll-behavior: smooth;
}

body {
    margin: 0;
    background:
        linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px),
        var(--bg);
    background-size: 45px 45px;
    color: var(--text);
    font-family: Inter, Arial, sans-serif;
    overflow-x: hidden;
}

body::before {
    content: "";
    position: fixed;
    inset: 0;
    pointer-events: none;
    background:
        radial-gradient(
            circle at 50% 0%,
            rgba(255,255,255,.08),
            transparent 34%
        );
    z-index: -1;
}

a {
    color: inherit;
    text-decoration: none;
}

.container {
    width: min(1180px, calc(100% - 40px));
    margin: auto;
}

/* NAV */

nav {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 100;

    background: rgba(7,7,7,.76);
    backdrop-filter: blur(20px);

    border-bottom: 1px solid var(--line);
}

.nav-inner {
    height: 72px;

    display: flex;
    align-items: center;
    justify-content: space-between;
}

.brand {
    font-family: "Playfair Display", serif;
    font-size: 21px;
    font-weight: 800;
    letter-spacing: .02em;
}

.brand span {
    color: #999;
}

.nav-links {
    display: flex;
    align-items: center;
    gap: 28px;
}

.nav-links a {
    color: #aaa;
    font-size: 13px;
    transition: .2s;
}

.nav-links a:hover {
    color: white;
}

.nav-button {
    padding: 10px 16px;
    border: 1px solid var(--line-strong);
    border-radius: 8px;
}

/* HERO */

.hero {
    min-height: 100vh;
    display: flex;
    align-items: center;
    padding-top: 100px;
    position: relative;
}

.hero::after {
    content: "";
    position: absolute;
    width: 500px;
    height: 500px;
    border: 1px solid rgba(255,255,255,.035);
    border-radius: 50%;
    right: -220px;
    top: 25%;
}

.hero-content {
    max-width: 850px;
}

.eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 9px;

    border: 1px solid var(--line);
    background: rgba(255,255,255,.025);

    padding: 8px 13px;
    border-radius: 999px;

    color: #aaa;
    font-size: 11px;
    letter-spacing: .13em;
    margin-bottom: 25px;
}

.status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 0 12px rgba(255,255,255,.8);
}

.hero h1 {
    margin: 0;
    font-family: "Playfair Display", serif;
    font-size: clamp(65px, 12vw, 145px);
    line-height: .9;
    letter-spacing: -.055em;
}

.hero h1 span {
    color: #777;
}

.hero-subtitle {
    margin-top: 24px;
    color: #aaa;
    font-size: 18px;
    letter-spacing: .25em;
    text-transform: uppercase;
}

.hero-text {
    max-width: 650px;
    color: #888;
    line-height: 1.8;
    font-size: 16px;
    margin-top: 28px;
}

.hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 32px;
}

.btn {
    padding: 14px 20px;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 600;
    transition: .25s;
}

.btn-primary {
    background: #fff;
    color: #050505;
}

.btn-primary:hover {
    transform: translateY(-2px);
    background: #ddd;
}

.btn-secondary {
    border: 1px solid var(--line-strong);
    color: #ddd;
}

.btn-secondary:hover {
    background: rgba(255,255,255,.06);
}

/* SECTIONS */

section {
    padding: 110px 0;
}

.section-kicker {
    color: #777;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: .18em;
    margin-bottom: 16px;
}

.section-title {
    font-family: "Playfair Display", serif;
    font-size: clamp(38px, 6vw, 70px);
    line-height: 1;
    letter-spacing: -.04em;
    margin: 0;
}

.section-description {
    color: #858585;
    max-width: 650px;
    line-height: 1.8;
    margin-top: 22px;
}

/* FEATURES */

.features {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin-top: 45px;
}

.feature {
    border: 1px solid var(--line);
    background: rgba(255,255,255,.025);
    border-radius: 14px;
    padding: 27px;
    transition: .25s;
}

.feature:hover {
    transform: translateY(-4px);
    background: rgba(255,255,255,.045);
    border-color: var(--line-strong);
}

.feature-icon {
    font-size: 25px;
    margin-bottom: 22px;
}

.feature-title {
    font-size: 16px;
    font-weight: 700;
}

.feature-text {
    color: #777;
    font-size: 13px;
    line-height: 1.7;
    margin-top: 10px;
}

/* COMMANDS */

.commands-header {
    display: flex;
    justify-content: space-between;
    gap: 30px;
    align-items: end;
}

.commands-counter {
    color: #777;
    font-size: 12px;
    white-space: nowrap;
}

.command-tools {
    margin-top: 38px;
}

.search-box {
    width: 100%;
    height: 54px;

    background: rgba(255,255,255,.035);
    border: 1px solid var(--line);
    border-radius: 11px;

    color: white;
    outline: none;

    padding: 0 18px;
    font-size: 14px;
}

.search-box:focus {
    border-color: rgba(255,255,255,.25);
}

.categories {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 14px;
}

.category-filter {
    border: 1px solid var(--line);
    background: rgba(255,255,255,.025);
    color: #888;

    border-radius: 999px;
    padding: 9px 13px;

    cursor: pointer;
    font-size: 11px;

    transition: .2s;
}

.category-filter:hover,
.category-filter.active {
    background: white;
    color: black;
    border-color: white;
}

.commands-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin-top: 22px;
}

.command-card {
    min-height: 210px;

    border: 1px solid var(--line);
    background:
        linear-gradient(
            145deg,
            rgba(255,255,255,.045),
            rgba(255,255,255,.012)
        );

    border-radius: 13px;
    padding: 20px;

    display: flex;
    flex-direction: column;

    transition:
        transform .2s,
        border-color .2s,
        background .2s;
}

.command-card:hover {
    transform: translateY(-3px);
    border-color: var(--line-strong);
    background: var(--card-hover);
}

.command-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.command-icon {
    font-size: 19px;
}

.command-category {
    font-size: 9px;
    color: #666;
    letter-spacing: .13em;
}

.command-name {
    font-family: "Playfair Display", serif;
    font-size: 25px;
    font-weight: 700;
    margin-top: 24px;
}

.command-description {
    color: #777;
    font-size: 12px;
    line-height: 1.6;
    margin-top: 8px;
    flex: 1;
}

.copy-command {
    margin-top: 18px;

    width: 100%;
    height: 36px;

    background: transparent;
    border: 1px solid var(--line);

    color: #999;
    border-radius: 7px;

    font-size: 10px;
    font-weight: 700;
    letter-spacing: .12em;

    cursor: pointer;
    transition: .2s;
}

.copy-command:hover {
    background: white;
    color: black;
    border-color: white;
}

/* STATUS */

.status-section {
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    background: rgba(255,255,255,.015);
}

.status-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1px;
    background: var(--line);
    margin-top: 45px;
}

.status-card {
    background: #090909;
    padding: 30px;
}

.status-label {
    color: #666;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: .15em;
}

.status-value {
    margin-top: 12px;
    font-family: "Playfair Display", serif;
    font-size: 25px;
}

.online {
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.online::before {
    content: "";
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: white;
    box-shadow: 0 0 10px rgba(255,255,255,.7);
}

/* CREATOR */

.creator {
    display: grid;
    grid-template-columns: 1fr 380px;
    gap: 70px;
    align-items: center;
}

.creator-card {
    border: 1px solid var(--line);
    background: rgba(255,255,255,.025);
    padding: 32px;
    border-radius: 15px;
}

.creator-name {
    font-family: "Playfair Display", serif;
    font-size: 30px;
}

.creator-role {
    color: #666;
    margin-top: 7px;
    font-size: 12px;
}

.socials {
    display: flex;
    gap: 8px;
    margin-top: 28px;
    flex-wrap: wrap;
}

.social {
    border: 1px solid var(--line);
    padding: 10px 13px;
    border-radius: 8px;
    font-size: 11px;
    color: #aaa;
    transition: .2s;
}

.social:hover {
    background: white;
    color: black;
}

/* FOOTER */

footer {
    border-top: 1px solid var(--line);
    padding: 30px 0;
}

.footer-inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 20px;
}

.footer-brand {
    font-family: "Playfair Display", serif;
    font-size: 17px;
}

.footer-info {
    color: #555;
    font-size: 10px;
    margin-top: 5px;
}

.footer-socials {
    display: flex;
    gap: 20px;
}

.footer-socials a {
    color: #666;
    font-size: 11px;
}

.footer-socials a:hover {
    color: white;
}

/* MOBILE SIDE NAV */
.mobile-menu-toggle{display:none;width:42px;height:42px;border:1px solid rgba(190,120,255,.32);border-radius:10px;background:rgba(28,17,39,.8);color:#ead8ff;font-size:20px;line-height:1;align-items:center;justify-content:center}
.sidebar-backdrop{position:fixed;inset:0;z-index:190;background:rgba(0,0,0,.68);backdrop-filter:blur(5px);opacity:0;visibility:hidden;transition:opacity .25s,visibility .25s}
.mobile-sidebar{position:fixed;z-index:200;top:0;right:0;width:min( min(340px,88vw), 340px);height:100dvh;padding:24px 20px 30px;background:linear-gradient(155deg,#1b1028,#09070f 65%);border-left:1px solid rgba(190,120,255,.25);box-shadow:-25px 0 80px rgba(0,0,0,.55);transform:translateX(105%);transition:transform .28s ease;display:flex;flex-direction:column;overflow-y:auto}
.mobile-sidebar.open{transform:translateX(0)}
.sidebar-backdrop.open{opacity:1;visibility:visible}
.sidebar-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:22px;border-bottom:1px solid var(--line);margin-bottom:18px}
.sidebar-brand{font:800 21px "Playfair Display",serif}.sidebar-brand span{color:#c38aff}
.sidebar-close{width:36px;height:36px;border:1px solid var(--line);border-radius:9px;background:#171020;color:#fff;font-size:20px}
.sidebar-label{color:#9276a7;font-size:9px;letter-spacing:.2em;text-transform:uppercase;margin:8px 0 12px}
.sidebar-links{display:grid;gap:7px}
.sidebar-links a{display:flex;align-items:center;gap:12px;padding:13px 12px;border:1px solid transparent;border-radius:10px;color:#d8c9e2;font-size:13px;transition:.2s}
.sidebar-links a:hover,.sidebar-links a:focus{background:rgba(181,108,255,.12);border-color:rgba(190,120,255,.22);color:#fff}
.sidebar-links a span{width:22px;text-align:center;color:#c38aff}
.sidebar-note{margin-top:auto;padding-top:22px;color:#74657e;font-size:10px;line-height:1.7}
body.sidebar-open{overflow:hidden}

/* TOAST */

.toast {
    position: fixed;
    left: 50%;
    bottom: 28px;

    transform: translate(-50%, 20px);

    background: white;
    color: black;

    padding: 12px 18px;
    border-radius: 8px;

    font-size: 12px;
    font-weight: 600;

    opacity: 0;
    pointer-events: none;

    transition: .25s;
    z-index: 500;
}

.toast.show {
    opacity: 1;
    transform: translate(-50%, 0);
}

/* RESPONSIVE */

@media (max-width: 900px) {

    .features {
        grid-template-columns: 1fr;
    }

    .commands-grid {
        grid-template-columns: repeat(2, 1fr);
    }

    .status-grid {
        grid-template-columns: repeat(2, 1fr);
    }

    .creator {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 650px) {

    .container {
        width: min(100% - 28px, 1180px);
    }

    .nav-links {
        display: none;
    }

    .mobile-menu-toggle {
        display: inline-flex;
    }

    .hero {
        min-height: 90vh;
    }

    .hero h1 {
        font-size: 67px;
    }

    .commands-header {
        display: block;
    }

    .commands-counter {
        margin-top: 15px;
    }

    .commands-grid {
        grid-template-columns: 1fr;
    }

    .status-grid {
        grid-template-columns: 1fr;
    }

    .footer-inner {
        flex-direction: column;
        align-items: flex-start;
    }

    .footer-socials {
        flex-wrap: wrap;
    }
}


/* PUBLIC VISITOR COUNTER */
.public-stats{padding:76px 0;border-top:1px solid rgba(190,120,255,.16);border-bottom:1px solid rgba(190,120,255,.16);background:radial-gradient(ellipse at 50% 0%,rgba(137,74,183,.14),transparent 62%),rgba(255,255,255,.012)}
.public-stats-head{display:flex;justify-content:space-between;align-items:end;gap:24px}
.public-stats-head .section-description{max-width:360px;margin:0}
.public-stats-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:34px}
.public-stat{position:relative;overflow:hidden;padding:25px;border:1px solid rgba(205,169,230,.17);border-radius:15px;background:linear-gradient(145deg,rgba(36,22,49,.82),rgba(12,10,17,.9))}
.public-stat:after{content:"";position:absolute;width:120px;height:120px;right:-55px;top:-65px;border-radius:50%;background:rgba(184,111,244,.15);filter:blur(8px)}
.public-stat-label{color:#b69ac8;font-size:9px;letter-spacing:.18em;text-transform:uppercase}
.public-stat-value{margin-top:13px;color:#fff;font-size:clamp(30px,5vw,43px);font-weight:800;letter-spacing:-.05em;font-variant-numeric:tabular-nums}
.public-stat-foot{margin-top:7px;color:#85758f;font-size:10px}
.public-stats-chart{display:flex;align-items:end;gap:10px;height:105px;margin-top:28px;padding:18px 18px 0;border:1px solid rgba(205,169,230,.12);border-radius:13px;background:rgba(255,255,255,.018)}
.public-day{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:end;gap:8px;height:100%;min-width:0}
.public-day-bar{width:min(100%,34px);min-height:3px;border-radius:5px 5px 0 0;background:linear-gradient(180deg,#e6c4ff,#9250c8);box-shadow:0 0 18px rgba(181,108,255,.18)}
.public-day-label{padding-bottom:9px;color:#84748f;font-size:8px}
.public-stats-note{margin-top:12px;color:#6f6478;font-size:9px;text-align:right}
@media(max-width:700px){.public-stats-head{display:block}.public-stats-head .section-description{margin-top:14px}.public-stats-grid{grid-template-columns:1fr}.public-stat{padding:20px}.public-stats-chart{gap:6px}}

/* FELBOT NOCTURNE — VISUAL UPGRADE */
:root{--accent:#b56cff;--accent2:#f08bd8;--glow:rgba(181,108,255,.22)}
body{background:radial-gradient(ellipse at 78% 18%,rgba(91,35,125,.18),transparent 35%),radial-gradient(ellipse at 12% 58%,rgba(73,35,100,.12),transparent 34%),linear-gradient(rgba(255,255,255,.018) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.018) 1px,transparent 1px),#07060b;background-size:auto,auto,48px 48px,48px 48px,auto}
body::before{background:radial-gradient(circle at 75% 28%,rgba(173,93,255,.12),transparent 30%),radial-gradient(circle at 18% 76%,rgba(241,110,202,.07),transparent 28%)}
.brand span,.hero h1 span{color:#c38aff;text-shadow:0 0 28px rgba(190,120,255,.45)}
.nav-links a:hover{color:#d9b4ff}.nav-button{border-color:rgba(190,120,255,.35);color:#d9b4ff!important}
.hero{overflow:hidden;min-height:850px}.hero .container{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(320px,.8fr);gap:52px;align-items:center}
.hero-content{max-width:690px;position:relative;z-index:2}.hero h1{font-size:clamp(62px,8.8vw,116px);text-shadow:0 12px 70px rgba(0,0,0,.45)}
.eyebrow{border-color:rgba(190,120,255,.28);color:#d6b7f2}.status-dot{background:#b7ffdb;box-shadow:0 0 14px #73ffc0}
.btn-primary{background:linear-gradient(110deg,#f7eaff,#cda1ff);box-shadow:0 8px 28px rgba(166,92,235,.18)}.btn-primary:hover{background:#fff;box-shadow:0 10px 36px rgba(166,92,235,.3)}
.btn-secondary:hover{border-color:rgba(190,120,255,.55);color:#ead8ff;background:rgba(160,90,220,.09)}
.hero-art{position:relative;max-width:470px;width:100%;justify-self:end;transform:none;filter:drop-shadow(0 28px 70px rgba(0,0,0,.58))}
.flyer-frame{position:relative;overflow:hidden;border:1px solid rgba(218,173,255,.42);border-radius:18px;background:linear-gradient(145deg,#1c1029,#090711);box-shadow:0 0 0 8px rgba(255,255,255,.018),0 0 90px rgba(157,76,220,.22)}
.hero-illustration{display:none;width:100%;height:auto;min-height:500px;object-fit:contain}
.hero-clip{display:block;width:100%;height:auto;max-height:min(78vh,760px);object-fit:contain;object-position:center;background:#100b18}
.hero-art-note{display:flex;align-items:center;gap:12px;margin-top:18px;color:#a996b8;font-size:10px;letter-spacing:.1em;text-transform:uppercase}
.art-line{height:1px;width:38px;background:#b56cff}
.flyer-gallery{background:linear-gradient(180deg,rgba(34,18,47,.15),rgba(7,7,10,.1));border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.gallery-heading{display:flex;justify-content:space-between;align-items:end;gap:32px}.gallery-heading .section-description{max-width:390px;margin:0 0 4px}
.gallery-heading em,.support-panel em{color:#c58cff;font-style:normal}
.poster-grid{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:14px;margin-top:42px}
.poster{position:relative;min-height:390px;overflow:hidden;padding:22px;border:1px solid rgba(255,255,255,.13);border-radius:4px;display:flex;flex-direction:column;justify-content:space-between;isolation:isolate;transition:transform .3s,border-color .3s}
.poster:hover{transform:translateY(-7px);border-color:rgba(205,151,255,.55)}
.poster:before{content:"";position:absolute;inset:0;z-index:-2;background:linear-gradient(145deg,#1c1129,#090811 75%)}
.poster:after{content:"";position:absolute;inset:0;z-index:-1;opacity:.6;background:repeating-linear-gradient(135deg,transparent 0 18px,rgba(255,255,255,.025) 19px 20px)}
.poster-main:before{background:radial-gradient(circle at 68% 35%,rgba(219,149,255,.48),transparent 23%),linear-gradient(150deg,#49205d,#120d20 60%,#08080e)}
.poster-violet:before{background:radial-gradient(circle at 70% 25%,rgba(160,91,255,.5),transparent 28%),linear-gradient(145deg,#24133b,#0a0912 75%)}
.poster-rose:before{background:radial-gradient(circle at 65% 25%,rgba(255,126,193,.42),transparent 27%),linear-gradient(145deg,#401c3b,#0b0911 75%)}
.poster-meta,.poster-foot{display:flex;justify-content:space-between;gap:12px;color:#e6c9fa;font-size:8px;letter-spacing:.18em}.poster-meta span{color:#a58ab7}
.poster-kanji{position:absolute;right:18px;top:70px;font-family:Georgia,serif;font-size:190px;color:rgba(255,255,255,.12);line-height:1}
.poster-copy{position:relative;z-index:1}.poster-copy small{font-size:8px;letter-spacing:.2em;color:#d9b5f5}
.poster-copy h3{font-family:Georgia,serif;font-size:clamp(36px,4vw,58px);line-height:.95;margin:14px 0;color:#fff}
.poster-copy p{max-width:220px;color:#b6a5c0;font-size:12px;line-height:1.6}
.poster-orbit{position:absolute;width:230px;height:230px;border:1px solid rgba(219,170,255,.48);border-radius:50%;right:-58px;top:75px;box-shadow:0 0 0 24px rgba(205,148,255,.04),0 0 0 50px rgba(205,148,255,.025)}
.poster-orbit:before,.poster-orbit:after{content:"";position:absolute;border:1px solid rgba(255,255,255,.25);border-radius:50%;inset:28px}
.poster-orbit:after{inset:62px;background:radial-gradient(circle,#d4a3ff,transparent 70%);opacity:.35}
.poster-star{position:absolute;right:20px;top:58px;font-size:150px;color:rgba(255,198,229,.18)}
.plans-section{position:relative;overflow:hidden;border-bottom:1px solid var(--line);background:radial-gradient(ellipse at 50% 55%,rgba(119,57,158,.13),transparent 58%)}
.plans-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:48px;align-items:stretch}
.plan-card{position:relative;min-height:330px;padding:30px;border:1px solid rgba(205,169,230,.16);background:linear-gradient(155deg,rgba(29,20,39,.92),rgba(12,10,17,.96));border-radius:18px;display:flex;flex-direction:column;align-items:flex-start;overflow:hidden;transition:transform .28s,border-color .28s,box-shadow .28s}
.plan-card:before{content:"";position:absolute;width:210px;height:210px;right:-105px;top:-110px;border-radius:50%;background:rgba(173,103,231,.13);filter:blur(12px);pointer-events:none}
.plan-card:hover{transform:translateY(-8px);border-color:rgba(204,150,255,.5);box-shadow:0 24px 60px rgba(0,0,0,.28)}
.plan-featured{border-color:rgba(190,120,255,.58);background:linear-gradient(150deg,rgba(74,39,98,.72),rgba(15,10,22,.98));box-shadow:0 18px 55px rgba(127,66,171,.13)}
.plan-index{font-size:9px;letter-spacing:.19em;color:#b79acb}
.plan-card h3{font-family:Georgia,serif;font-size:36px;letter-spacing:-.03em;margin:32px 0 8px;color:#fff}
.plan-card p{font-size:12px;color:#b4a6bd;line-height:1.7;margin:0}
.plan-price{margin:17px 0 8px;color:#fff;font-size:clamp(25px,3vw,34px);font-weight:800;letter-spacing:-.04em}
.plan-price small{font-size:11px;font-weight:500;letter-spacing:.04em;color:#bda8ca}
.plan-perks{display:flex;flex-wrap:wrap;gap:7px;margin:15px 0 22px}
.plan-perks span{padding:7px 9px;border:1px solid rgba(206,167,232,.16);border-radius:999px;color:#c9b5d5;font-size:9px}
.plan-link{margin-top:auto;padding:14px 16px;width:100%;display:flex;justify-content:space-between;align-items:center;color:#160d20;font-size:12px;font-weight:800;border:0;border-radius:10px;background:linear-gradient(110deg,#f0ddff,#c38af2);transition:filter .2s,transform .2s}
.plan-link:hover{filter:brightness(1.12);transform:translateY(-2px)}
.plan-tag{position:absolute;right:18px;top:18px;color:#f1ddff;background:rgba(198,137,255,.14);border:1px solid rgba(216,171,255,.45);border-radius:20px;padding:7px 10px;font-size:8px;letter-spacing:.13em}
.plans-note{margin-top:22px;color:#9b8aa6;font-size:11px;text-align:center}
.support-panel{padding:48px;border:1px solid rgba(190,120,255,.25);border-radius:14px;background:radial-gradient(ellipse at 80% 20%,rgba(157,81,205,.17),transparent 45%),rgba(255,255,255,.025);display:flex;justify-content:space-between;align-items:center;gap:30px}
.support-actions{display:flex;flex-direction:column;gap:10px;min-width:210px}.support-actions .btn{text-align:center}
.feature,.command-card,.status-card,.creator-card{border-color:rgba(198,156,228,.13)}
.feature:hover,.command-card:hover{border-color:rgba(190,120,255,.38);box-shadow:0 14px 36px rgba(0,0,0,.2)}
.command-card{background:linear-gradient(145deg,rgba(125,77,157,.09),rgba(255,255,255,.012))}.command-name{color:#e4caff}
.category-filter.active{background:linear-gradient(110deg,#f4e5ff,#c99af6);border-color:#c99af6}
.status-value.online{color:#a9f4cf}.creator-card{background:linear-gradient(145deg,rgba(122,70,155,.12),rgba(255,255,255,.02))}
@media(max-width:950px){.hero .container{grid-template-columns:1fr minmax(260px,.75fr);gap:25px}.poster-grid{grid-template-columns:1fr 1fr}.poster-main{grid-row:span 2}.gallery-heading{align-items:flex-start;flex-direction:column}.gallery-heading .section-description{margin-top:0}}
@media(max-width:700px){.hero{padding:125px 0 65px;min-height:auto}.hero .container{grid-template-columns:1fr}.hero-art{justify-self:center;max-width:360px;margin-top:28px}.hero-illustration{min-height:420px}.hero h1{font-size:clamp(58px,17vw,88px)}.poster-grid,.plans-grid{grid-template-columns:1fr}.poster-main{grid-row:auto}.poster{min-height:330px}.support-panel{padding:28px;display:block}.support-actions{margin-top:28px}.gallery-heading{display:block}.gallery-heading .section-description{margin-top:18px}.nav-links{gap:12px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*:before,*:after{transition:none!important;animation:none!important}}

</style>
</head>

<body>

<!-- NAV -->

<nav>
    <div class="container nav-inner">

        <a href="/" class="brand">
            𝕱𝖊𝖑𝖇𝖔𝖙 <span>夜</span>
        </a>

        <button class="mobile-menu-toggle" id="mobileMenuToggle" type="button" aria-label="Abrir navegación" aria-expanded="false" aria-controls="mobileSidebar">☰</button>

        <div class="nav-links">
            <a href="#funciones">Funciones</a>
            <a href="#galeria">Flyers</a>
            <a href="#comandos">Comandos</a>
            <a href="#planes">Planes</a>
            <a href="#estado">Estado</a>
            <a href="#creador">Creador</a>
            <a href="#soporte" class="nav-button">Soporte</a>
        </div>

    </div>
</nav>

<!-- NAVEGACIÓN MÓVIL -->
<div class="sidebar-backdrop" id="sidebarBackdrop"></div>
<aside class="mobile-sidebar" id="mobileSidebar" aria-label="Navegación del sitio" aria-hidden="true">
    <div class="sidebar-head">
        <div class="sidebar-brand">𝕱𝖊𝖑𝖇𝖔𝖙 <span>夜</span></div>
        <button class="sidebar-close" id="mobileSidebarClose" type="button" aria-label="Cerrar navegación">×</button>
    </div>
    <div class="sidebar-label">Explorar el sitio</div>
    <nav class="sidebar-links">
        <a href="#inicio"><span>✦</span> Inicio</a>
        <a href="#funciones"><span>◈</span> Funciones</a>
        <a href="#galeria"><span>▧</span> Flyers</a>
        <a href="#comandos"><span>⌘</span> Comandos</a>
        <a href="#planes"><span>◇</span> Planes</a>
        <a href="#estado"><span>◉</span> Estado del sistema</a>
        <a href="#creador"><span>夜</span> Creador</a>
        <a href="#soporte"><span>✉</span> Soporte</a>
        <a href="#visitas"><span>↗</span> Visitas de la web</a>
    </nav>
    <div class="sidebar-note">FELBOT 夜 · Una experiencia para WhatsApp.</div>
</aside>

<!-- HERO -->

<main>

<div id="siteAnnouncements" class="container" style="position:relative;z-index:5"></div>

<section id="inicio" class="hero">

    <div class="container">

        <div class="hero-content">

            <div class="eyebrow">
                <span class="status-dot"></span>
                SISTEMA ONLINE
            </div>

            <h1>
                𝕱𝖊𝖑𝖇𝖔𝖙
                <span>夜</span>
            </h1>

            <div class="hero-subtitle">
                WhatsApp Bot
            </div>

            <p class="hero-text">
                Un bot de WhatsApp creado para ofrecer
                herramientas, administración, entretenimiento,
                utilidades y mucho más directamente desde tus grupos.
            </p>

            <div class="hero-actions">

                <a href="#comandos" class="btn btn-primary">
                    Explorar comandos
                </a>

                <a href="#funciones" class="btn btn-secondary">
                    Conocer Felbot
                </a>

            </div>

            <div class="hero-actions" style="margin-top:14px;">

                <a
                    href="https://wa.me/573117354305"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn btn-secondary"
                >
                    WhatsApp
                </a>

                <a
                    href="https://instagram.com/fxzlp7_"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn btn-secondary"
                >
                    Instagram
                </a>

            </div>

        </div>

        <div class="hero-art" aria-label="Arte oficial de Felbot">
            <div class="flyer-frame">
                <video class="hero-clip" autoplay muted loop playsinline preload="metadata" aria-label="Menú completo animado de Felbot"><source src="/assets/gifs/menucompleto/menu.mp4" type="video/mp4"></video>
                <svg class="hero-illustration" viewBox="0 0 560 680" role="img" aria-label="Ilustración original de una guardiana nocturna de Tokio">
                    <defs>
                        <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#17102d"/><stop offset=".52" stop-color="#49205f"/><stop offset="1" stop-color="#090914"/></linearGradient>
                        <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#171222"/><stop offset=".55" stop-color="#654080"/><stop offset="1" stop-color="#171222"/></linearGradient>
                        <linearGradient id="coat" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#252039"/><stop offset="1" stop-color="#090a13"/></linearGradient>
                        <radialGradient id="moon"><stop stop-color="#f6d9ff"/><stop offset="1" stop-color="#b56be7" stop-opacity=".08"/></radialGradient>
                    </defs>
                    <rect width="560" height="680" fill="url(#sky)"/><circle cx="390" cy="170" r="112" fill="url(#moon)"/><circle cx="390" cy="170" r="62" fill="#f4dfff" opacity=".8"/>
                    <path d="M0 420 70 355 112 392 175 310 225 390 282 330 350 405 420 340 490 400 560 330V680H0Z" fill="#100d1b"/><path d="M0 490h560v190H0z" fill="#090a12"/>
                    <g fill="#f18bff" opacity=".7"><rect x="42" y="420" width="9" height="42"/><rect x="72" y="400" width="7" height="62"/><rect x="480" y="414" width="8" height="50"/><rect x="510" y="390" width="6" height="74"/></g>
                    <g stroke="#d8a1ff" stroke-width="2" opacity=".45"><path d="M0 515h560M0 548h560M0 581h560"/><path d="M90 390v290M470 380v300"/></g>
                    <path d="M195 680c4-100 14-177 65-218 20-16 44-24 72-24 45 0 84 27 108 73 20 38 28 99 31 169Z" fill="url(#coat)" stroke="#a66bd0" stroke-opacity=".65" stroke-width="3"/>
                    <path d="M265 270c-11-66 20-125 83-133 61-8 100 34 100 103 0 69-30 121-87 132-48 9-85-37-96-102Z" fill="#e9c5d7"/>
                    <path d="M246 285c-24-96 13-191 101-208 87-17 146 45 136 151-4 42-17 78-38 103 8-63-7-113-35-144-17 49-64 77-140 82 11 36 12 68 0 96-20-20-34-47-24-80Z" fill="url(#hair)" stroke="#b77bdd" stroke-width="3"/>
                    <path d="M279 300c18-9 35-10 49-4M366 297c17-9 34-8 47 1" stroke="#38263f" stroke-width="6" stroke-linecap="round"/><path d="M319 345c18 10 37 10 54-1" fill="none" stroke="#9b527e" stroke-width="4" stroke-linecap="round"/>
                    <path d="M268 242c-18 22-24 65-13 102M426 236c22 29 22 75 5 110" fill="none" stroke="#d69af4" stroke-width="8" stroke-linecap="round"/>
                    <path d="M253 423 194 502l53 20 67-76M417 425l67 80-52 25-68-82" fill="#171322" stroke="#8f58b6" stroke-width="3"/><path d="M300 470 280 680M385 470l45 210" stroke="#a56acb" stroke-width="2" opacity=".65"/>
                    <path d="M30 80h115M30 95h70M415 565h110" stroke="#f0c6ff" stroke-width="2" opacity=".55"/><text x="30" y="625" fill="#fff" font-size="19" letter-spacing="7" font-family="Arial">TOKYO / AFTER DARK</text>
                </svg>
            </div>
            <div class="hero-art-note"><span class="art-line"></span><span>Una nueva experiencia para WhatsApp</span><span>✦</span></div>
        </div>

    </div>

</section>

<!-- FUNCIONES -->

<section id="funciones">

    <div class="container">

        <div class="section-kicker">
            Felbot
        </div>

        <h2 class="section-title">
            Todo desde<br>
            WhatsApp.
        </h2>

        <p class="section-description">
            Felbot reúne diferentes herramientas para que puedas
            administrar grupos, jugar, crear contenido, usar
            utilidades y disfrutar de funciones sociales desde
            un mismo bot.
        </p>

        <div class="features">

            <div class="feature">
                <div class="feature-icon">👮</div>
                <div class="feature-title">
                    Administración
                </div>
                <div class="feature-text">
                    Herramientas para administrar grupos,
                    usuarios, permisos, advertencias y configuración.
                </div>
            </div>

            <div class="feature">
                <div class="feature-icon">🎮</div>
                <div class="feature-title">
                    Entretenimiento
                </div>
                <div class="feature-text">
                    Juegos, dinámicas, rankings, compatibilidad,
                    retos y funciones sociales.
                </div>
            </div>

            <div class="feature">
                <div class="feature-icon">🛠️</div>
                <div class="feature-title">
                    Utilidades
                </div>
                <div class="feature-text">
                    Stickers, herramientas de texto, traducción,
                    voz y diferentes funciones prácticas.
                </div>
            </div>

        </div>

    </div>

</section>


<!-- GALERÍA / FLYERS -->
<section id="galeria" class="flyer-gallery">
    <div class="container">
        <div class="section-kicker">Visual identity / 夜</div>
        <div class="gallery-heading"><h2 class="section-title">El universo<br><em>Felbot.</em></h2><p class="section-description">Una identidad nocturna, creada para destacar. Cada detalle lleva el sello de Felbot 夜.</p></div>
        <div class="poster-grid">
            <article class="poster poster-main"><div class="poster-meta">FELBOT 夜 <span>01 — TOKYO</span></div><div class="poster-kanji">夜</div><div class="poster-copy"><small>YOUR WHATSAPP, REIMAGINED</small><h3>La noche<br>es nuestra.</h3></div><div class="poster-foot">AUTOMATION / COMMUNITY / EXPERIENCE</div></article>
            <article class="poster poster-violet"><div class="poster-meta">FELBOT SYSTEM <span>02 — CONTROL</span></div><div class="poster-orbit"></div><div class="poster-copy"><small>SMART GROUP TOOLS</small><h3>Control<br>total.</h3><p>Administra. Organiza. Domina tu comunidad.</p></div><div class="poster-foot">ADMINISTRATION MODULE</div></article>
            <article class="poster poster-rose"><div class="poster-meta">FELBOT PLAY <span>03 — SOCIAL</span></div><div class="poster-star">✳</div><div class="poster-copy"><small>MORE THAN COMMANDS</small><h3>Que empiece<br>el juego.</h3><p>Retos, stickers, música y diversión.</p></div><div class="poster-foot">ENTERTAINMENT MODULE</div></article>
        </div>
    </div>
</section>

<section id="managedFlyers" class="flyer-gallery" style="display:none"><div class="container"><div class="section-kicker">Updates / FELBOT 夜</div><h2 class="section-title">Nuevos<br>flyers.</h2><div id="managedFlyerGrid" class="poster-grid"></div></div></section>

<!-- PLANES -->
<section id="planes" class="plans-section">
    <div class="container">
        <div class="section-kicker">Felbot Premium</div>
        <h2 class="section-title">Elige tu<br>experiencia.</h2>
        <p class="section-description">Conoce las modalidades disponibles y consulta los detalles directamente con el equipo oficial.</p>
        <div class="plans-grid">
            <article class="plan-card">
                <span class="plan-index">01 / FLEXIBLE</span>
                <h3>Semanal</h3>
                <p>Prueba Felbot Premium y disfruta de sus funciones durante una semana.</p>
                <div class="plan-price">Consultar <small>precio</small></div>
                <div class="plan-perks"><span>7 días</span><span>Acceso Premium</span></div>
                <a class="plan-link" href="https://wa.me/573117354305?text=Hola%2C%20quiero%20informaci%C3%B3n%20del%20plan%20semanal%20de%20Felbot.">Elegir semanal <span>↗</span></a>
            </article>
            <article class="plan-card plan-featured">
                <span class="plan-index">02 / MÁS ELEGIDO</span><div class="plan-tag">FAVORITO 夜</div>
                <h3>Mensual</h3>
                <p>Más tiempo para disfrutar todas las herramientas de Felbot sin interrupciones.</p>
                <div class="plan-price">Consultar <small>precio</small></div>
                <div class="plan-perks"><span>30 días</span><span>Acceso Premium</span></div>
                <a class="plan-link" href="https://wa.me/573117354305?text=Hola%2C%20quiero%20informaci%C3%B3n%20del%20plan%20mensual%20de%20Felbot.">Elegir mensual <span>↗</span></a>
            </article>
            <article class="plan-card">
                <span class="plan-index">03 / PARA SIEMPRE</span>
                <h3>Permanente</h3>
                <p>Una sola compra para mantener tu acceso Premium de forma permanente.</p>
                <div class="plan-price">1100 <small>diamantes</small></div>
                <div class="plan-perks"><span>Acceso permanente</span><span>Una compra</span></div>
                <a class="plan-link" href="https://wa.me/573117354305?text=Hola%2C%20quiero%20adquirir%20el%20plan%20permanente%20de%20Felbot.">Elegir permanente <span>↗</span></a>
            </article>
        </div>
        <p class="plans-note">Precios, disponibilidad y condiciones: consulta por WhatsApp.</p>
    </div>
</section>

<!-- SOPORTE -->
<section id="soporte" class="support-section">
    <div class="container support-panel">
        <div><div class="section-kicker">Need assistance?</div><h2 class="section-title">Estamos<br><em>conectados.</em></h2><p class="section-description">¿Quieres conocer Felbot, adquirir un plan o necesitas ayuda? Escríbenos por nuestros canales oficiales.</p></div>
        <div class="support-actions"><a class="btn btn-primary" href="https://wa.me/573117354305" target="_blank" rel="noopener noreferrer">Hablar por WhatsApp ↗</a><a class="btn btn-secondary" href="https://whatsapp.com/channel/0029Va90zAnIHphOuO8Msp3A" target="_blank" rel="noopener noreferrer">Canal oficial ↗</a><a class="btn btn-secondary" href="https://instagram.com/fxzlp7_" target="_blank" rel="noopener noreferrer">Instagram ↗</a></div>
    </div>
</section>

<!-- COMANDOS -->

<section id="comandos">

    <div class="container">

        <div class="commands-header">

            <div>
                <div class="section-kicker">
                    Command Center
                </div>

                <h2 class="section-title">
                    Comandos.
                </h2>
            </div>

            <div class="commands-counter">
                ${TOTAL_COMMANDS} comandos · ${TOTAL_CATEGORIES} categorías
            </div>

        </div>

        <p class="section-description">
            Explora los comandos disponibles en Felbot.
            Busca una función o filtra por categoría.
        </p>

        <div class="command-tools">

            <input
                id="search"
                class="search-box"
                type="text"
                placeholder="Buscar comando..."
                autocomplete="off"
            >

            <div class="categories">

                <button
                    class="category-filter active"
                    data-category="ALL"
                    onclick="filterCategory('ALL')"
                >
                    ✦ TODOS
                </button>

                ${categoryButtons}

            </div>

        </div>

        <div id="commandsGrid" class="commands-grid">

            ${commandCards}

        </div>

        <div
            id="noResults"
            style="
                display:none;
                text-align:center;
                color:#666;
                padding:70px 20px;
                font-size:13px;
            "
        >
            No se encontraron comandos.
        </div>

    </div>

</section>

<!-- ESTADO -->

<section id="estado" class="status-section">

    <div class="container">

        <div class="section-kicker">
            System
        </div>

        <h2 class="section-title">
            Estado.
        </h2>

        <p class="section-description">
            Información actual del sistema de Felbot.
        </p>

        <div class="status-grid">

            <div class="status-card">
                <div class="status-label">
                    Estado
                </div>

                <div class="status-value online">
                    ONLINE
                </div>
            </div>

            <div class="status-card">
                <div class="status-label">
                    Versión
                </div>

                <div class="status-value">
                    v${VERSION}
                </div>
            </div>

            <div class="status-card">
                <div class="status-label">
                    Comandos
                </div>

                <div
                    id="statusCommands"
                    class="status-value"
                >
                    ${TOTAL_COMMANDS}
                </div>
            </div>

            <div class="status-card">
                <div class="status-label">
                    Uptime
                </div>

                <div
                    id="statusUptime"
                    class="status-value"
                >
                    Cargando...
                </div>
            </div>

        </div>

    </div>

</section>

<!-- CREADOR -->

<section id="creador">

    <div class="container creator">

        <div>

            <div class="section-kicker">
                Creator
            </div>

            <h2 class="section-title">
                Hecho por personas,
                para comunidades.
            </h2>

            <p class="section-description">
                Felbot es un proyecto desarrollado para crear
                una experiencia completa de herramientas,
                administración y entretenimiento directamente
                desde WhatsApp.
            </p>

        </div>

        <div class="creator-card">

            <div class="creator-name">
                Fxlipe 夜
            </div>

            <div class="creator-role">
                Creador de Felbot
            </div>

            <div class="socials">

                <a
                    href="https://wa.me/573117354305"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="social"
                >
                    WhatsApp
                </a>

                <a
                    href="https://instagram.com/fxzlp7_"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="social"
                >
                    Instagram
                </a>

            </div>

        </div>

    </div>

</section>

<!-- ESTADÍSTICAS PÚBLICAS -->
<section id="visitas" class="public-stats">
    <div class="container">
        <div class="public-stats-head">
            <div>
                <div class="section-kicker">Felbot community / live numbers</div>
                <h2 class="section-title">La comunidad<br>está creciendo.</h2>
            </div>
            <p class="section-description">Mira cómo se mueve la comunidad de Felbot. Las cifras se actualizan automáticamente.</p>
        </div>
        <div class="public-stats-grid">
            <article class="public-stat"><div class="public-stat-label">Visitas registradas</div><div id="publicTotalVisits" class="public-stat-value">—</div><div class="public-stat-foot">Desde que se activó el contador</div></article>
            <article class="public-stat"><div class="public-stat-label">Visitantes únicos</div><div id="publicUniqueVisitors" class="public-stat-value">—</div><div class="public-stat-foot">Navegadores distintos, estimado</div></article>
            <article class="public-stat"><div class="public-stat-label">Visitas de hoy</div><div id="publicTodayVisits" class="public-stat-value">—</div><div class="public-stat-foot">Actividad de las últimas 24 horas del día</div></article>
        </div>
        <div id="publicVisitsChart" class="public-stats-chart" aria-label="Visitas por día durante los últimos siete días"></div>
        <div class="public-stats-note">Estadísticas públicas · Actualización automática</div>
    </div>
</section>

</main>

<!-- FOOTER -->

<footer>

    <div class="container footer-inner">

        <div>

            <div class="footer-brand">
                𝕱𝖊𝖑𝖇𝖔𝖙 夜
            </div>

            <div class="footer-info">
                © 2026 — Todos los derechos reservados.
            </div>

        </div>

        <div class="footer-socials">

            <a
                href="https://wa.me/573117354305"
                target="_blank"
                rel="noopener noreferrer"
            >
                WhatsApp
            </a>

            <a
                href="https://instagram.com/fxzlp7_"
                target="_blank"
                rel="noopener noreferrer"
            >
                Instagram
            </a>

            <a href="/browser">
                Browser
            </a>

        </div>

    </div>

</footer>

<div id="toast" class="toast">
    Comando copiado
</div>

<script>

/* =========================================================
   NAVEGACIÓN LATERAL MÓVIL
========================================================= */
const mobileSidebar = document.getElementById('mobileSidebar')
const sidebarBackdrop = document.getElementById('sidebarBackdrop')
const mobileMenuToggle = document.getElementById('mobileMenuToggle')
const mobileSidebarClose = document.getElementById('mobileSidebarClose')

function closeMobileSidebar() {
    mobileSidebar.classList.remove('open')
    sidebarBackdrop.classList.remove('open')
    document.body.classList.remove('sidebar-open')
    mobileSidebar.setAttribute('aria-hidden', 'true')
    mobileMenuToggle.setAttribute('aria-expanded', 'false')
}

function openMobileSidebar() {
    mobileSidebar.classList.add('open')
    sidebarBackdrop.classList.add('open')
    document.body.classList.add('sidebar-open')
    mobileSidebar.setAttribute('aria-hidden', 'false')
    mobileMenuToggle.setAttribute('aria-expanded', 'true')
}

mobileMenuToggle.addEventListener('click', openMobileSidebar)
mobileSidebarClose.addEventListener('click', closeMobileSidebar)
sidebarBackdrop.addEventListener('click', closeMobileSidebar)
mobileSidebar.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMobileSidebar))
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMobileSidebar()
})

/* =========================================================
   BUSCADOR Y FILTROS
========================================================= */

let activeCategory = 'ALL'

const searchInput = document.getElementById('search')
const cards = Array.from(
    document.querySelectorAll('.command-card')
)

const noResults = document.getElementById('noResults')

function filterCategory(category) {

    activeCategory = category

    document
        .querySelectorAll('.category-filter')
        .forEach(button => {

            const buttonCategory =
                button.dataset.category

            button.classList.toggle(
                'active',
                buttonCategory === category
            )
        })

    applyFilters()
}

function applyFilters() {

    const query =
        searchInput.value
            .trim()
            .toLowerCase()

    let visible = 0

    cards.forEach(card => {

        const category =
            card.dataset.category

        const search =
            card.dataset.search

        const categoryMatch =
            activeCategory === 'ALL' ||
            category === activeCategory

        const searchMatch =
            !query ||
            search.includes(query)

        const show =
            categoryMatch &&
            searchMatch

        card.style.display =
            show ? 'flex' : 'none'

        if (show) {
            visible++
        }
    })

    noResults.style.display =
        visible === 0 ? 'block' : 'none'
}

searchInput.addEventListener(
    'input',
    applyFilters
)

/* =========================================================
   COPIAR COMANDO
========================================================= */

async function copyCommand(command, button) {

    try {

        await navigator.clipboard.writeText(command)

        const original =
            button.textContent

        button.textContent =
            'COPIADO ✓'

        button.style.background =
            'white'

        button.style.color =
            'black'

        setTimeout(() => {

            button.textContent =
                original

            button.style.background =
                ''

            button.style.color =
                ''

        }, 1300)

        showToast('Comando copiado')

    } catch (error) {

        const textarea =
            document.createElement('textarea')

        textarea.value = command

        document.body.appendChild(textarea)

        textarea.select()

        document.execCommand('copy')

        textarea.remove()

        showToast('Comando copiado')
    }
}

/* =========================================================
   TOAST
========================================================= */

function showToast(message) {

    const toast =
        document.getElementById('toast')

    toast.textContent =
        message

    toast.classList.add('show')

    clearTimeout(window.toastTimer)

    window.toastTimer =
        setTimeout(() => {

            toast.classList.remove('show')

        }, 1500)
}

/* =========================================================
   ESTADÍSTICAS PÚBLICAS
========================================================= */

const publicNumber = value => new Intl.NumberFormat('es-CO').format(Number(value) || 0)

async function updatePublicStats() {
    try {
        const response = await fetch('/api/public/stats', { cache: 'no-store' })
        if (!response.ok) throw new Error('No se pudieron cargar las estadísticas')
        const data = await response.json()
        document.getElementById('publicTotalVisits').textContent = publicNumber(data.totals.visits)
        document.getElementById('publicUniqueVisitors').textContent = publicNumber(data.totals.visitors)
        document.getElementById('publicTodayVisits').textContent = publicNumber(data.totals.today)
        const chart = document.getElementById('publicVisitsChart')
        const days = data.last7Days || []
        const max = Math.max(1, ...days.map(item => Number(item.visits) || 0))
        chart.replaceChildren()
        for (const item of days) {
            const column = document.createElement('div')
            column.className = 'public-day'
            const bar = document.createElement('div')
            bar.className = 'public-day-bar'
            bar.style.height = Math.max(3, ((Number(item.visits) || 0) / max) * 70) + 'px'
            bar.title = publicNumber(item.visits) + ' visitas'
            const label = document.createElement('span')
            label.className = 'public-day-label'
            label.textContent = new Intl.DateTimeFormat('es-CO', { weekday: 'short', timeZone: 'UTC' }).format(new Date(item.day + 'T12:00:00Z')).replace('.', '')
            column.append(bar, label)
            chart.appendChild(column)
        }
    } catch (error) {
        console.error('PUBLIC STATS:', error)
    }
}

updatePublicStats()
setInterval(updatePublicStats, 60000)

/* =========================================================
   ESTADO
========================================================= */

async function updateStatus() {

    try {

        const response =
            await fetch('/status')

        const data =
            await response.json()

        document.getElementById(
            'statusCommands'
        ).textContent =
            data.commands

        document.getElementById(
            'statusUptime'
        ).textContent =
            data.uptimeFormatted

    } catch (error) {

        console.error(
            'STATUS:',
            error
        )
    }
}

updateStatus()

setInterval(
    updateStatus,
    5000
)

</script>

</body>
</html>`)
})

/* =========================================================
   ERROR HANDLER
========================================================= */

app.use((error, req, res, next) => {

    console.error('SERVER ERROR:', error)

    if (res.headersSent) {
        return next(error)
    }

    res.status(500).json({
        error: 'Error interno del servidor'
    })
})

/* =========================================================
   START
========================================================= */

app.listen(PORT, '0.0.0.0', () => {

    console.log('')
    console.log('────────────────────────────────────')
    console.log(`🚀 ${BOT_NAME}`)
    console.log(`🌐 PORT: ${PORT}`)
    console.log(`📚 COMMANDS: ${TOTAL_COMMANDS}`)
    console.log(`📂 CATEGORIES: ${TOTAL_CATEGORIES}`)
    console.log('────────────────────────────────────')
    console.log('')
})

module.exports = app