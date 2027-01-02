require('dotenv').config()
require('./server')
require('./settings')
const { Boom } = require('@hapi/boom')
const fs = require('fs')
const BOT_MODE = process.env.BOT_MODE || "dev"
const chalk = require('chalk')
const FileType = require('file-type')
const path = require('path')
const axios = require('axios')
const { handleMessages, handleGroupParticipantUpdate, handleStatus, handleReaction } = require('./main');
const PhoneNumber = require('awesome-phonenumber')
const { imageToWebp, videoToWebp, writeExifImg, writeExifVid } = require('./lib/exif')
const { smsg, isUrl, generateMessageTag, getBuffer, getSizeMedia, fetch, await, sleep, reSize } = require('./lib/myfunc')
// Ultra Baileys es ESM: se carga dinámicamente dentro del arranque.
let baileysModule = null
const NodeCache = require("node-cache")
// Using a lightweight persisted store instead of makeInMemoryStore (compat across versions)
const pino = require("pino")
const readline = require("readline")
const { parsePhoneNumber } = require("libphonenumber-js")
const { rmSync, existsSync } = require('fs')
const { join } = require('path')
const { execSync } = require('child_process')

function isFfmpegAvailable() {
    try {
        execSync('ffmpeg -version', { stdio: 'ignore' })
        return true
    } catch {
        return false
    }
}

function tryInstallFfmpeg() {
    try {
        const installCommand = (process.getuid && process.getuid() === 0)
            ? 'apt-get update && apt-get install -y ffmpeg'
            : 'sudo apt-get update && sudo apt-get install -y ffmpeg'
        execSync(installCommand, { stdio: 'inherit' })
        return true
    } catch (err) {
        return false
    }
}

function ensureFfmpeg() {
    if (isFfmpegAvailable()) return
    console.log(chalk.yellow('⚠️ ffmpeg no encontrado. Intentando reinstalar...'))
    if (tryInstallFfmpeg()) {
        console.log(chalk.green('✅ ffmpeg reinstalado correctamente.'))
        return
    }
    console.log(chalk.red('❌ No se pudo reinstalar ffmpeg automáticamente. Instálalo con: sudo apt-get install -y ffmpeg'))
}

// Import lightweight store
const store = require('./lib/lightweight_store')

const mongoose = require('mongoose')
const guardian = require('./lib/guardian')
const { autoStart: autoStartPromoter } = require('./lib/promoter/connection')
const { ensureBgutil } = require('./lib/bgutil')

// Initialize store and Guardian
store.readFromFile()
const settings = require('./settings')
setInterval(() => store.writeToFile(), settings.storeWriteInterval || 10000).unref?.()

guardian.start({ mongoose, store })
const mongoReady = guardian.connectMongoWithRetry(mongoose)

let phoneNumber = "911234567890"
let owner = JSON.parse(fs.readFileSync('./data/owner.json'))

global.botname = "𝕱𝖊𝖑𝖇𝖔𝖙 夜"
global.themeemoji = "•"
const pairingCode = BOT_MODE !== "render"
const useMobile = process.argv.includes("--mobile")

// Only create readline interface if we're in an interactive environment
const rl = process.stdin.isTTY ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null
const question = (text) => {
    if (rl) {
        return new Promise((resolve) => rl.question(text, resolve))
    } else {
        // In non-interactive environment, use ownerNumber from settings
        return Promise.resolve(settings.ownerNumber || phoneNumber)
    }
}

const DEFAULT_LOG_WIDTH = 60
const ANSI_REGEX = /\x1b\[[0-9;]*m/g

function getLogWidth() {
    const cols = process.stdout.columns || DEFAULT_LOG_WIDTH
    return Math.max(50, Math.min(DEFAULT_LOG_WIDTH, cols - 4))
}

function padCenter(text = '', width = getLogWidth()) {
    const cleanText = String(text)
    const stripped = cleanText.replace(ANSI_REGEX, '')
    if (stripped.length >= width) return cleanText.slice(0, width)
    const left = Math.floor((width - stripped.length) / 2)
    const right = width - stripped.length - left
    return ' '.repeat(left) + cleanText + ' '.repeat(right)
}

function rainbowText(text = '') {
    const colors = ['#35d7ff', '#ff4fd8', '#8be9fd', '#c084fc', '#35d7ff', '#ff4fd8']
    return text.split('').map((char, idx) => chalk.hex(colors[idx % colors.length])(char)).join('')
}

function frameLog(lines = [], style = chalk.hex('#35d7ff')) {
    const width = getLogWidth()
    console.log(style(`╭${'─'.repeat(width)}╮`))
    lines.forEach(line => {
        console.log(style('│') + padCenter(line, width) + style('│'))
    })
    console.log(style(`╰${'─'.repeat(width)}╯`))
}

function printUltraBrandBanner() {
    frameLog([
        chalk.bold.hex('#35d7ff')(rainbowText('夜')),
        chalk.hex('#ff4fd8')('F E L B O T'),
        '',
        chalk.hex('#8be9fd')('ULTRA BAILEYS  ·  v7.0.2'),
        chalk.hex('#ff4fd8')('MOTOR DE CONEXIÓN'),
    ], chalk.hex('#35d7ff'))
    console.log()
}

function printStartupBanner() {
    frameLog([
        chalk.bold.hex('#35d7ff')(rainbowText('夜  FELBOT')),
        chalk.hex('#ff4fd8')('F E L B O T  ·  WHATSAPP AUTOMATION'),
        '',
        chalk.hex('#8be9fd')('MODE    ') + chalk.bold.white(BOT_MODE.toUpperCase()),
        chalk.hex('#8be9fd')('ENV     ') + chalk.white(process.env.NODE_ENV || 'production'),
        chalk.hex('#8be9fd')('OWNER   ') + chalk.white(String(settings.ownerNumber || 'unknown').slice(0, 24)),
        chalk.hex('#8be9fd')('VERSION ') + chalk.white(settings.version || '1.0.0'),
        '',
        chalk.bold.hex('#ff4fd8')('✦  INICIANDO FELBOT  ✦'),
    ], chalk.hex('#35d7ff'))
    console.log()
}

function printConnectedBanner(user) {
    const number = user?.id?.split(':')[0] || 'unknown'
    frameLog([
        chalk.bold.hex('#35d7ff')('夜  ·  FELBOT'),
        chalk.bold.hex('#6ee7b7')('✦  CONEXIÓN ESTABLECIDA  ✦'),
        '',
        chalk.hex('#8be9fd')('BOT     ') + chalk.bold.white(global.botname || '𝕱𝖊𝖑𝖇𝖔𝖙 夜'),
        chalk.hex('#8be9fd')('USUARIO ') + chalk.white(user?.name || user?.id || 'unknown'),
        chalk.hex('#8be9fd')('NÚMERO  ') + chalk.white(number),
        chalk.hex('#8be9fd')('HORA    ') + chalk.white(new Date().toLocaleString()),
        '',
        chalk.bold.hex('#6ee7b7')('● STATUS: ONLINE'),
    ], chalk.hex('#35d7ff'))
    console.log()
}

function installRussellBannerFilter() {
    if (console.__felbotRussellBannerFilter) return
    console.__felbotRussellBannerFilter = true
    let hidingBanner = false
    for (const method of ['log', 'info', 'warn']) {
        const original = console[method].bind(console)
        console[method] = (...args) => {
            const line = args.map(value => typeof value === 'string' ? value : '').join(' ')
            if (/R\\s*U\\s*S\\s*S\\s*E\\s*L\\s*L\\s*X\\s*Z/i.test(line) || /RUSSELLXZ/i.test(line)) {
                hidingBanner = true
                return
            }
            if (hidingBanner) {
                if (/v7\\.0\\.2/i.test(line)) hidingBanner = false
                return
            }
            return original(...args)
        }
    }
}

let startInProgress = false
let activeSocket = null
let reconnectTimer = null
let reconnectAttempts = 0

function scheduleReconnect(reason = 'connection closed') {
    if (guardian.isShuttingDown() || reconnectTimer) return

    const baseDelay = Math.min(60000, 3000 * (2 ** Math.min(reconnectAttempts, 4)))
    const waitMs = baseDelay + Math.floor(Math.random() * 1000)
    reconnectAttempts += 1

    console.log(chalk.hex('#c4b5fd')('🛡️ FELBOT GUARDIAN ') + chalk.hex('#fbbf24')('› ') + chalk.white(reason) + chalk.gray(` · reintento en ${Math.ceil(waitMs / 1000)} s`))
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        startXeonBotInc().catch(error => console.error('Guardian reconnect error:', error))
    }, waitMs)
    reconnectTimer.unref?.()
}

async function startXeonBotInc() {
    if (guardian.isShuttingDown()) return
    if (activeSocket) return activeSocket
    if (startInProgress) return
    startInProgress = true

    try {
        // El proveedor de YouTube se inicia antes que los comandos de descarga.
        // Si BgUtils no está disponible, Felbot continúa funcionando normalmente.
        await ensureBgutil()

        // Ultra Baileys (fork de Russell) es ESM; import() funciona desde este proyecto CommonJS.
        baileysModule ||= await import("@whiskeysockets/baileys")
        const {
            default: makeWASocket,
            useMultiFileAuthState,
            DisconnectReason,
            fetchLatestBaileysVersion,
            jidDecode,
            jidNormalizedUser,
            makeCacheableSignalKeyStore,
            delay
        } = baileysModule
        printUltraBrandBanner()

        await mongoReady
        autoStartPromoter().catch(error => console.error('[FELBOT PROMOTER] Auto-start:', error))
        ensureFfmpeg()
        printStartupBanner()
        let { version, isLatest } = await fetchLatestBaileysVersion()
        let state, saveCreds

if (BOT_MODE === "render") {
    const { useMongoAuthState } = require('./lib/mongoAuthState')
    const auth = await useMongoAuthState('main')

    state = auth.state
    saveCreds = auth.saveCreds

    console.log("🔥 Render: usando MongoDB")
} else {
    const local = await useMultiFileAuthState('./session')

    state = local.state
    saveCreds = local.saveCreds

    console.log(chalk.rgb(16, 185, 129).bold('🟢 Dev: usando archivos locales'))
}
        const msgRetryCounterCache = new NodeCache()

        installRussellBannerFilter()
        const XeonBotInc = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            printQRInTerminal: !pairingCode,
            browser: ["Ubuntu", "Chrome", "20.0.04"],
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "fatal" }).child({ level: "fatal" })),
            },
            markOnlineOnConnect: true,
            generateHighQualityLinkPreview: true,
            syncFullHistory: false,
            getMessage: async (key) => {
                let jid = jidNormalizedUser(key.remoteJid)
                let msg = await store.loadMessage(jid, key.id)
                return msg?.message || ""
            },
            msgRetryCounterCache,
            defaultQueryTimeoutMs: 60000,
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 10000,
        })

        activeSocket = XeonBotInc
        guardian.setSocket(XeonBotInc)

        // Save credentials when they update
        XeonBotInc.ev.on('creds.update', saveCreds)

    store.bind(XeonBotInc.ev)

    // Message handling
    XeonBotInc.ev.on('messages.upsert', async chatUpdate => {
        try {
            const mek = chatUpdate.messages[0]
            if (!mek.message) return
            mek.message = (Object.keys(mek.message)[0] === 'ephemeralMessage') ? mek.message.ephemeralMessage.message : mek.message
            if (mek.key && mek.key.remoteJid === 'status@broadcast') {
                await handleStatus(XeonBotInc, chatUpdate);
                return;
            }
            // In private mode, only block non-group messages (allow groups for moderation)
            // Note: XeonBotInc.public is not synced, so we check mode in main.js instead
            // This check is kept for backward compatibility but mainly blocks DMs
            if (!XeonBotInc.public && !mek.key.fromMe && chatUpdate.type === 'notify') {
                const isGroup = mek.key?.remoteJid?.endsWith('@g.us')
                if (!isGroup) return // Block DMs in private mode, but allow group messages
            }
            if (mek.key.id.startsWith('BAE5') && mek.key.id.length === 16) return

            // Clear message retry cache to prevent memory bloat
            if (XeonBotInc?.msgRetryCounterCache) {
                XeonBotInc.msgRetryCounterCache.clear()
            }

            try {
                await handleMessages(XeonBotInc, chatUpdate, true)
            } catch (err) {
                console.error("Error in handleMessages:", err)
                // Only try to send error message if we have a valid chatId
                if (mek.key && mek.key.remoteJid) {
                    await XeonBotInc.sendMessage(mek.key.remoteJid, {
                        text: '❌ An error occurred while processing your message.',
                        contextInfo: {
                            forwardingScore: 1,
                            isForwarded: true,
                            forwardedNewsletterMessageInfo: {
                                newsletterJid: '120363409628624676@newsletter',
                                newsletterName: '𝕱𝖊𝖑𝖇𝖔𝖙 夜',
                                serverMessageId: -1
                            }
                        }
                    }).catch(console.error);
                }
            }
        } catch (err) {
            console.error("Error in messages.upsert:", err)
        }
    })

    // Add these event handlers for better functionality
    XeonBotInc.decodeJid = (jid) => {
        if (!jid) return jid
        if (/:\d+@/gi.test(jid)) {
            let decode = jidDecode(jid) || {}
            return decode.user && decode.server && decode.user + '@' + decode.server || jid
        } else return jid
    }

    XeonBotInc.ev.on('contacts.update', update => {
        for (let contact of update) {
            let id = XeonBotInc.decodeJid(contact.id)
            if (store && store.contacts) store.contacts[id] = { id, name: contact.notify }
        }
    })

    XeonBotInc.getName = (jid, withoutContact = false) => {
        id = XeonBotInc.decodeJid(jid)
        withoutContact = XeonBotInc.withoutContact || withoutContact
        let v
        if (id.endsWith("@g.us")) return new Promise(async (resolve) => {
            v = store.contacts[id] || {}
            if (!(v.name || v.subject)) v = XeonBotInc.groupMetadata(id) || {}
            resolve(v.name || v.subject || PhoneNumber('+' + id.replace('@s.whatsapp.net', '')).getNumber('international'))
        })
        else v = id === '0@s.whatsapp.net' ? {
            id,
            name: 'WhatsApp'
        } : id === XeonBotInc.decodeJid(XeonBotInc.user.id) ?
            XeonBotInc.user :
            (store.contacts[id] || {})
        return (withoutContact ? '' : v.name) || v.subject || v.verifiedName || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international')
    }

    XeonBotInc.public = true

    XeonBotInc.serializeM = (m) => smsg(XeonBotInc, m, store)

    // Handle pairing code
    if (pairingCode && !XeonBotInc.authState.creds.registered) {
        if (useMobile) throw new Error('Cannot use pairing code with mobile api')

        let phoneNumber
        if (!!global.phoneNumber) {
            phoneNumber = global.phoneNumber
        } else {
            phoneNumber = await question(chalk.bgBlack(chalk.greenBright(`Please type your WhatsApp number 😍\nFormat: 6281376552730 (without + or spaces) : `)))
        }

        // Clean the phone number - remove any non-digit characters
        phoneNumber = phoneNumber.replace(/[^0-9]/g, '')

        // Validate the phone number using awesome-phonenumber
        const pn = require('awesome-phonenumber');
        if (!pn('+' + phoneNumber).isValid()) {
            console.log(chalk.red('Invalid phone number. Please enter your full international number (e.g., 15551234567 for US, 447911123456 for UK, etc.) without + or spaces.'));
            process.exit(1);
        }

        setTimeout(async () => {
            try {
                let code = await XeonBotInc.requestPairingCode(phoneNumber)
                code = code?.match(/.{1,4}/g)?.join("-") || code

                frameLog([
                    chalk.bold.white('夜  ·  FELBOT'),
                    chalk.bold.hex('#6ee7b7')('✦  CÓDIGO DE VINCULACIÓN  ✦'),
                    '',
                    chalk.gray('Vincula tu WhatsApp usando este código:'),
                    chalk.bold.bgHex('#6d28d9').white(`   ${code}   `),
                    '',
                    chalk.hex('#c4b5fd')('CÓMO VINCULAR'),
                    chalk.white('1. Abre WhatsApp.'),
                    chalk.white('2. Ajustes → Dispositivos vinculados.'),
                    chalk.white('3. Pulsa «Vincular un dispositivo».'),
                    chalk.white('4. Ingresa el código mostrado.'),
                    '',
                    chalk.gray('Felbot · Conexión segura'),
                ], chalk.hex('#8b5cf6'))
                console.log()
            } catch (error) {
                console.error(chalk.hex('#fb7185')('夜  ERROR DE VINCULACIÓN'), error)
                console.log(chalk.hex('#fda4af')('No se pudo generar el código. Revisa el número e inténtalo nuevamente.'))
            }
        }, 3000)
    }

    // Connection handling
    XeonBotInc.ev.on('connection.update', async (s) => {
        const { connection, lastDisconnect, qr } = s
        guardian.setWhatsAppState(connection || (qr ? 'qr' : null))
        
        if (qr) {
            console.log(chalk.hex('#c4b5fd')('夜  PAIRING ') + chalk.hex('#fbbf24')('› ') + chalk.white('Código QR generado; escanéalo con WhatsApp.'))
        }
        
        if (connection === 'connecting') {
            console.log(chalk.hex('#c4b5fd')('夜  WHATSAPP ') + chalk.hex('#fbbf24')('› ') + chalk.white('Conectando…'))
        }
        
        if (connection == "open") {
            reconnectAttempts = 0
            if (reconnectTimer) {
                clearTimeout(reconnectTimer)
                reconnectTimer = null
            }
            frameLog([
                chalk.bold.hex('#6ee7b7')('✦ WHATSAPP CONECTADO ✦'),
                chalk.hex('#a78bfa')('USUARIO ') + chalk.white(XeonBotInc.user?.name || 'desconocido'),
                chalk.hex('#a78bfa')('ID      ') + chalk.white(XeonBotInc.user?.id || 'desconocido'),
                '',
                chalk.bold.hex('#6ee7b7')('✓ FELBOT ESTÁ EN LÍNEA'),
            ], chalk.hex('#10b981'))
            console.log()

            try {
                const botNumber = XeonBotInc.user.id.split(':')[0] + '@s.whatsapp.net';
                await XeonBotInc.sendMessage(botNumber, {
                    text: `🤖 Felbot está conectado.

⏰ ${new Date().toLocaleString()}
✅ Estado: En línea y listo para recibir comandos.

✨ ¡Que comience la magia!`,
                    contextInfo: {
                        forwardingScore: 1,
                        isForwarded: true,
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: '120363409628624676@newsletter',
                            newsletterName: '𝕱𝖊𝖑𝖇𝖔𝖙 夜',
                            serverMessageId: -1
                        }
                    }
                });
            } catch (error) {
                console.error('Error sending connection message:', error.message)
            }

            await delay(1999)
            printConnectedBanner(XeonBotInc.user)
        }
        
        if (connection === 'close') {
            if (activeSocket !== XeonBotInc) return
            activeSocket = null
            guardian.setSocket(null)

            const shouldReconnect = (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut
            const statusCode = lastDisconnect?.error?.output?.statusCode
            
            console.log(chalk.hex('#fda4af')('夜  WHATSAPP ') + chalk.hex('#fb7185')('› ') + chalk.white(`Conexión cerrada: ${lastDisconnect?.error || 'sin detalle'}`) + chalk.gray(` · reconectar: ${shouldReconnect ? 'sí' : 'no'}`))
            
            if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
                try {
                    rmSync('./session', { recursive: true, force: true })
                    console.log(chalk.yellow('Session folder deleted. Please re-authenticate.'))
                } catch (error) {
                    console.error('Error deleting session:', error)
                }
                console.log(chalk.red('Session logged out. Please re-authenticate.'))
            }
            
            if (shouldReconnect && !guardian.isShuttingDown()) {
                scheduleReconnect('WhatsApp socket cerrado')
            }
        }
    })

    // Track recently-notified callers to avoid spamming messages
    const antiCallNotified = new Set();

    // Anticall handler: block callers when enabled
    XeonBotInc.ev.on('call', async (calls) => {
        try {
            const { readState: readAnticallState } = require('./commands/anticall');
            const state = readAnticallState();
            if (!state.enabled) return;
            for (const call of calls) {
                const callerJid = call.from || call.peerJid || call.chatId;
                if (!callerJid) continue;
                try {
                    // First: attempt to reject the call if supported
                    try {
                        if (typeof XeonBotInc.rejectCall === 'function' && call.id) {
                            await XeonBotInc.rejectCall(call.id, callerJid);
                        } else if (typeof XeonBotInc.sendCallOfferAck === 'function' && call.id) {
                            await XeonBotInc.sendCallOfferAck(call.id, callerJid, 'reject');
                        }
                    } catch {}

                    // Notify the caller only once within a short window
                    if (!antiCallNotified.has(callerJid)) {
                        antiCallNotified.add(callerJid);
                        setTimeout(() => antiCallNotified.delete(callerJid), 60000);
                        await XeonBotInc.sendMessage(callerJid, { text: '📵 Anticall is enabled. Your call was rejected and you will be blocked.' });
                    }
                } catch {}
                // Then: block after a short delay to ensure rejection and message are processed
                setTimeout(async () => {
                    try { await XeonBotInc.updateBlockStatus(callerJid, 'block'); } catch {}
                }, 800);
            }
        } catch (e) {
            // ignore
        }
    });

    XeonBotInc.ev.on('group-participants.update', async (update) => {
        await handleGroupParticipantUpdate(XeonBotInc, update);
    });

    XeonBotInc.ev.on('messages.upsert', async (m) => {
        if (m.messages[0].key && m.messages[0].key.remoteJid === 'status@broadcast') {
            await handleStatus(XeonBotInc, m);
        }
    });

    XeonBotInc.ev.on('status.update', async (status) => {
        await handleStatus(XeonBotInc, status);
    });

    XeonBotInc.ev.on('messages.reaction', async (status) => {
        await handleStatus(XeonBotInc, status);
        await handleReaction(XeonBotInc, status);
    });

    return XeonBotInc
    } catch (error) {
        console.error('Error in startXeonBotInc:', error)
        if (activeSocket) {
            try { activeSocket.end?.(error) } catch {}
            activeSocket = null
            guardian.setSocket(null)
        }
        scheduleReconnect('fallo al iniciar Baileys')
        return null
    } finally {
        startInProgress = false
    }
}


// Start the bot. OrbitX must be configured to restart the process on failure.
startXeonBotInc().catch(error => {
    console.error('Fatal startup error:', error)
    process.exitCode = 1
})