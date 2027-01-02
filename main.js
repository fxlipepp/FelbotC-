// 🧹 Fix for ENOSPC / temp overflow in hosted panels
const fs = require('fs');
const chalk = require('chalk');
const User = require('./models/User')
const Group = require('./models/Group')
const StickerCommand = require('./models/StickerCommand')
const path = require('path');
const { handleAfkCommand, handleAfkMessage, handleAfkReaction } = require('./commands/afk');

// Redirect temp storage away from system /tmp
const customTemp = path.join(process.cwd(), 'temp');
if (!fs.existsSync(customTemp)) fs.mkdirSync(customTemp, { recursive: true });
process.env.TMPDIR = customTemp;
process.env.TEMP = customTemp;
process.env.TMP = customTemp;

// Auto-cleaner every 3 hours
setInterval(() => {
    fs.readdir(customTemp, (err, files) => {
        if (err) return;
        for (const file of files) {
            const filePath = path.join(customTemp, file);
            fs.stat(filePath, (err, stats) => {
                if (!err && Date.now() - stats.mtimeMs > 3 * 60 * 60 * 1000) {
                    fs.unlink(filePath, () => { });
                }
            });
        }
    });
    console.log('🧹 Temp folder auto-cleaned');
}, 3 * 60 * 60 * 1000);

const settings = require('./settings');

const COMMAND_ERROR_COOLDOWN_MS = 15_000;
const commandErrorCooldown = new Map();

function normalizeErrorJid(jid) {
    if (!jid) return '';
    return String(jid).replace(/:[^@]+(?=@)/, '');
}

function getCommandErrorNumber() {
    return String(settings.ownerNumber || settings.OWNER_NUMBER || '').replace(/\D/g, '');
}

async function resolveCommandErrorOwnerJid(sock) {
    const number = getCommandErrorNumber();
    if (!number) return '';

    try {
        if (typeof sock.onWhatsApp === 'function') {
            const result = await sock.onWhatsApp(number);
            const match = Array.isArray(result)
                ? result.find(item => item?.exists && item?.jid)
                : null;
            if (match?.jid) return match.jid;
        }
    } catch (resolveError) {
        console.error('[SAFE COMMAND ERROR] No se pudo resolver el JID del owner:', resolveError?.message || resolveError);
    }

    return number + '@s.whatsapp.net';
}

async function reportCommandError(sock, { chatId, senderId, message, userMessage, isGroup, error }) {
    const commandName = String(userMessage || '').trim().split(/\s+/)[0] || '.desconocido';
    const realSender =
        message?.key?.participantAlt?.endsWith('@s.whatsapp.net') ? message.key.participantAlt :
        message?.participantAlt?.endsWith('@s.whatsapp.net') ? message.participantAlt :
        normalizeErrorJid(senderId);

    const userText = '⚠️ *Este comando no está disponible actualmente.*\n\n> ' + commandName + '\n\nEl error ya fue reportado al administrador.';

    try {
        if (chatId) {
            await sock.sendMessage(chatId, { text: userText });
            console.log('[SAFE COMMAND ERROR] Aviso enviado al chat:', chatId);
        }
    } catch (sendError) {
        console.error('[SAFE COMMAND ERROR] No se pudo avisar al usuario:', sendError?.message || sendError);
    }

    const ownerJid = await resolveCommandErrorOwnerJid(sock);
    if (!ownerJid) {
        console.error('[SAFE COMMAND ERROR] No hay ownerNumber configurado.');
        return;
    }

    const cooldownKey = ownerJid + ':' + commandName;
    const now = Date.now();
    const previous = commandErrorCooldown.get(cooldownKey) || 0;
    if (now - previous < COMMAND_ERROR_COOLDOWN_MS) return;
    commandErrorCooldown.set(cooldownKey, now);

    const rawError = error?.stack || error?.message || String(error || 'Error desconocido');
    const safeError = String(rawError).slice(0, 7000);
    const senderPhone = realSender?.endsWith('@s.whatsapp.net')
        ? realSender.replace('@s.whatsapp.net', '')
        : String(realSender || 'desconocido');

    const ownerText =
'🚨 *ERROR DE COMANDO — FELBOT*\n\n' +
'📌 Comando: ' + commandName + '\n' +
'👤 Usuario: +' + senderPhone + '\n' +
'💬 Chat: ' + (isGroup ? 'Grupo' : 'Privado') + '\n' +
'🆔 Chat ID: ' + (chatId || 'desconocido') + '\n\n' +
'━━━━━━━━━━━━━━━━━━\n' + safeError + '\n━━━━━━━━━━━━━━━━━━\n\n' +
'El bot bloqueó el error para que este comando no derribe el procesamiento de mensajes.';

    try {
        await sock.sendMessage(ownerJid, { text: ownerText });
        console.log('[SAFE COMMAND ERROR] Reporte enviado al owner:', ownerJid);
    } catch (ownerError) {
        console.error('[SAFE COMMAND ERROR] No se pudo enviar el reporte al owner:', ownerError?.message || ownerError);
    }
}
require('./config.js');
const { isBanned } = require('./lib/isBanned');
const {
    downloadContentFromMessage,
    generateWAMessageFromContent,
    prepareWAMessageMedia
} = require('@whiskeysockets/baileys');
const yts = require('yt-search');
const { fetchBuffer } = require('./lib/myfunc');
const fetch = require('node-fetch');
const { follarCommand } = require('./commands/follar')
const ytdl = require('ytdl-core');
const axios = require('axios');
const ffmpeg = require('fluent-ffmpeg');
const { isSudo } = require('./lib/index');
const isOwnerOrSudo = require('./lib/isOwner');
const { autotypingCommand, isAutotypingEnabled, handleAutotypingForMessage, handleAutotypingForCommand, showTypingAfterCommand } = require('./commands/autotyping');
const { autoreadCommand, isAutoreadEnabled, handleAutoread } = require('./commands/autoread');

// Command imports
const tagAllCommand = require('./commands/tagall');
const topCommand = require('./commands/top');
const helpCommand = require('./commands/menu');
const { cumCommand } = require('./commands/cum')
const { spamCommand, getSpamConfig } = require('./commands/spam');
const { handleSubbotCommand } = require('./commands/promoter');
const { masturbarseCommand } = require('./commands/masturbarse')
const banCommand = require('./commands/ban');
const { promoteCommand } = require('./commands/promote');
const { demoteCommand } = require('./commands/demote');
const bratCommand = require('./commands/brat')
const bratvCommand = require('./commands/bratv')
const brat3Command = require('./commands/brat3')
const groupCloseCommand = require('./commands/groupclose')
const muteCommand = require('./commands/mute');
const protegerCommand = require('./commands/proteger');
const desprotegerCommand = require('./commands/desproteger');
const { nsfwCommand } = require('./commands/nsfw')
const { xnxxCommand, xnxxNumberReply} = require('./commands/xnxx')
const modoAdminCommand = require('./commands/modoadmin')
const unmuteCommand = require('./commands/unmute');
const stickerCommand = require('./commands/sticker');
const soundStickerCommand = require('./commands/soundsSticker');
const isAdmin = require('./lib/isAdmin');
const warnCommand = require('./commands/warn');
const warningsCommand = require('./commands/warnings');
const ttsCommand = require('./commands/tts');
const { tictactoeCommand, handleTicTacToeMove } = require('./commands/tictactoe');
const { incrementMessageCount, topMembers } = require('./commands/topmembers');
const { versusCommand, handleVersusReaction, handleVersusButton, upVersusCommand} = require('./commands/versus');
const { testBotonesCommand } = require('./commands/testbotones');
const carruselCommand = require('./commands/carrusel');
const { cbmCommand, handleCbmButton } = require('./commands/cbm');
const { pruebacbmCommand } = require('./commands/pruebacbm');
const quoteCommand = require('./commands/quote');

const {propuestaCommand,aceptarPropuesta,rechazarPropuesta,handleProposalButton,divorcioCommand,divortioCommand} = require('./commands/propuesta')
const ownerCommand = require('./commands/owner');
const deleteCommand = require('./commands/delete');
const { scheduleCommand, deleteScheduleCommand, deleteAllSchedulesCommand } = require('./commands/schedule');
const { handleAntilinkCommand, handleLinkDetection } = require('./commands/antilink');
const { handleAntitagCommand, handleTagDetection } = require('./commands/antitag');
const { Antilink } = require('./lib/antilink');
const { handleMentionDetection, mentionToggleCommand, setMentionCommand } = require('./commands/mention');
const memeCommand = require('./commands/meme');
const { besarCommand } = require('./commands/besar')
const tagCommand = require('./commands/tag');
const tagNotAdminCommand = require('./commands/tagnotadmin');
const hideTagCommand = require('./commands/hidetag');
const kickCommand = require('./commands/kick');
const simageCommand = require('./commands/simage');
const { welcomeCommand, handleJoinEvent } = require('./commands/welcome')
const { goodbyeCommand, handleLeaveEvent } = require('./commands/goodbye');
const attpCommand = require('./commands/attp');
const { startHangman, guessLetter } = require('./commands/hangman');
const { startTrivia, answerTrivia } = require('./commands/trivia');
const { complimentCommand } = require('./commands/compliment');
const { insultCommand } = require('./commands/insult');
const { eightBallCommand } = require('./commands/eightball');
const { dareCommand } = require('./commands/dare');
const { truthCommand } = require('./commands/truth');
const pingCommand = require('./commands/ping');
const aliveCommand = require('./commands/alive');
const infoCommand = require('./commands/info');
const blurCommand = require('./commands/img-blur');
const piropoCommand = require('./commands/piropo');
const githubCommand = require('./commands/github');
const { handleChatbotCommand, handleChatbotResponse } = require('./commands/chatbot');
const takeCommand = require('./commands/take');
const { flirtCommand } = require('./commands/flirt');
const characterCommand = require('./commands/character');
const wastedCommand = require('./commands/wasted');
const shipCommand = require('./commands/ship');
const lidCommand = require('./commands/lid');
const parejasCommand = require('./commands/parejas');
const groupInfoCommand = require('./commands/groupinfo');
const resetlinkCommand = require('./commands/resetlink');
const staffCommand = require('./commands/staff');
const unbanCommand = require('./commands/unban');
const emojimixCommand = require('./commands/emojimix');
const { handlePromotionEvent } = require('./commands/promote');
const { handleDemotionEvent } = require('./commands/demote');
const viewOnceCommand = require('./commands/viewonce');
const clearSessionCommand = require('./commands/clearsession');
const { autoStatusCommand, handleStatusUpdate } = require('./commands/autostatus');
const { simpCommand } = require('./commands/simp');
const { stupidCommand } = require('./commands/stupid');
const stickerTelegramCommand = require('./commands/stickertelegram');
const textmakerCommand = require('./commands/textmaker');
const { handleAntideleteCommand, handleMessageRevocation, storeMessage } = require('./commands/antidelete');
const clearTmpCommand = require('./commands/cleartmp');
const { panelCommand, handlePanelButton } = require('./commands/panel');
const setProfilePicture = require('./commands/setpp');
const { setGroupDescription, setGroupName, setGroupPhoto } = require('./commands/groupmanage');
const instagramCommand = require('./commands/instagram');
const facebookCommand = require('./commands/facebook');
const spotifyCommand = require('./commands/spotify');
const playCommand = require('./commands/play');
const tiktokCommand = require('./commands/tiktok');
const songModule = require('./commands/song');
const songCommand = songModule.songCommand || songModule;
const { handleSongButton } = songModule;
const formatsCommand = require('./commands/formats');
const aiCommand = require('./commands/ai');
const { handleTranslateCommand } = require('./commands/translate');
const { addCommandReaction, handleAreactCommand } = require('./lib/reactions');
const { goodnightCommand } = require('./commands/goodnight');
const { shayariCommand } = require('./commands/shayari');
const { rosedayCommand } = require('./commands/roseday');
const imagineCommand = require('./commands/imagine');
const videoCommand = require('./commands/video');
const sudoCommand = require('./commands/sudo');
const { miscCommand, handleHeart } = require('./commands/misc');
const { animeCommand } = require('./commands/anime');
const { piesCommand, piesAlias } = require('./commands/pies');
const stickercropCommand = require('./commands/stickercrop');
const updateCommand = require('./commands/update');
const removebgCommand = require('./commands/removebg');
const { reminiCommand } = require('./commands/remini');
const { igsCommand } = require('./commands/igs');
const { anticallCommand, readState: readAnticallState } = require('./commands/anticall');
const { pmblockerCommand, readState: readPmBlockerState } = require('./commands/pmblocker');
const settingsCommand = require('./commands/settings');
const soraCommand = require('./commands/sora');
const { handleGameCommand, handleGameInput } = require('./commands/gameSystem');
const { showEconomyMenu, registerMe, toggleEconomy, showSaldo, showPerfil, showTop, dailyReward, workCommand, mineCommand, processTransfer, removeCoinsFromUser, handleRobbery, protectMe, openShop, buyProduct, inventoryCommand, sellMenu, sellItem, viewCompanies, openCompanyDetails, buyCompany, upgradeCompany, mysteryBox, rouletteGame, slotsGame, blackjackInitial, blackjackHit, blackjackStand, crashGame, withdrawCrash, raceGame, handleEconomyButton, formatCountdown, isEconomyCommand, resetEconomy } = require('./commands/felcoins');
const { getEconomyEnabled, ensureEconomyUser, formatFelCoins, deductBalance, isOwnerAccount, parseAmount, getCommandCost, chargeCommandCost, hasRoyalProtection } = require('./lib/felcoins');
const { AIRich, Button, ButtonV2, Carousel, Toolkit } = require('./lib/airich');

// Global settings
global.packname = settings.packname;
global.author = settings.author;
global.channelLink = "https://whatsapp.com/channel/0029Va90zAnIHphOuO8Msp3A";
global.ytch = "Mr Unique Hacker";

// Add this near the top of main.js with other global configurations
const channelInfo = {
    contextInfo: {
        forwardingScore: 1,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
            newsletterJid: '120363409628624676@newsletter',
            newsletterName: '✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕺𝖋𝖎𝖈𝖎𝖆𝖑 𝕮𝖍𝖆𝖓𝖓𝖊𝖑 ✧',
            serverMessageId: -1
        }
    }
};

const menuButtonIds = new Set([
    'view_full_menu',
    'owner',
    'report_error',
    'request_command',
    'buy_bot'
]);

function getButtonId(messageContent) {
    if (!messageContent || typeof messageContent !== 'object') return null;

    const visited = new Set();

    const scan = (node) => {
        if (!node || typeof node !== 'object' || visited.has(node)) return null;
        visited.add(node);

        if (node.paramsJson && typeof node.paramsJson === 'string') {
            try {
                const params = JSON.parse(node.paramsJson);
                const id =
                    params?.id ||
                    params?.button_id ||
                    params?.buttonId ||
                    params?.selected_id ||
                    params?.selectedId ||
                    params?.row_id ||
                    params?.rowId;
                if (id) return String(id);
            } catch {}
        }

        const direct =
            node.selectedButtonId ||
            node.selectedId ||
            node.selectedRowId ||
            node.buttonId ||
            node.button_id;

        if (direct) return String(direct);

        // No buscar dentro de mensajes citados: al responder a una lista
        // de VS, su botón original está dentro de contextInfo.quotedMessage
        // y no representa una pulsación nueva.
        for (const [key, value] of Object.entries(node)) {
            if (
                key === 'contextInfo' ||
                key === 'quotedMessage' ||
                key === 'quotedMessageV2' ||
                key === 'quotedMessageV3' ||
                key === 'messageContextInfo'
            ) continue;

            if (value && typeof value === 'object') {
                const found = scan(value);
                if (found) return found;
            }
        }

        return null;
    };

    return scan(messageContent);
}
async function handleNativeMenuButton(sock, chatId, buttonId, message) {
    if (buttonId === 'owner') {
        const ownerCommand = require('./commands/owner');
        await ownerCommand(sock, chatId);
        return true;
    }

    if (buttonId === 'request_command') {
        const ownerNumber = settings.ownerNumber.replace(/[^0-9]/g, '');
        const requestMessage = 'Buenas tengo una solicitud de comando, puedes ayudarme?';
        const requestUrl = `https://wa.me/${ownerNumber}?text=${encodeURIComponent(requestMessage)}`;
        await sock.sendMessage(chatId, {
            text: `📩 Para solicitar un comando, abre este enlace:\n${requestUrl}`
        }, { quoted: message });
        return true;
    }

    if (buttonId === 'buy_bot') {
        const ownerNumber = settings.ownerNumber.replace(/[^0-9]/g, '');
        const buyMessage = 'Buenas deseo adquirir el bot, me puedes asesorar?';
        const buyUrl = `https://wa.me/${ownerNumber}?text=${encodeURIComponent(buyMessage)}`;
        await sock.sendMessage(chatId, {
            text: `📩 Para adquirir el bot, abre este enlace:\n${buyUrl}`
        }, { quoted: message });
        return true;
    }

    if (buttonId === 'report_error') {
        const ownerNumber = settings.ownerNumber.replace(/[^0-9]/g, '');
        const errorMessage = 'Buenas, deseo reportar un error en el bot ❗';
        const errorUrl = `https://wa.me/${ownerNumber}?text=${encodeURIComponent(errorMessage)}`;
        await sock.sendMessage(chatId, {
            text: `🐞 Para reportar un error, abre este enlace:\n${errorUrl}`
        }, { quoted: message });
        return true;
    }

    if (buttonId === 'view_full_menu') {
        await helpCommand.handleMenuButton(sock, chatId, buttonId, message);
        return true;
    }

    return false;
}

async function economyCommandLocked(sock, chatId, senderId, message, product) {
    try {
        const enabled = await getEconomyEnabled(chatId);
        if (!enabled || isOwnerAccount(senderId)) return false;
        const user = await ensureEconomyUser(senderId, message?.pushName || 'Usuario');
        if (!user || !user.registered) {
            await sock.sendMessage(chatId, { text: '⚠️ **NO ESTÁS REGISTRADO**\n\nUsa .registrarme para entrar al sistema FelCoins.' }, { quoted: message });
            return true;
        }
        if (Number(user.inventory?.[product]?.quantity || 0) <= 0) {
            const labels = { tiktok: '.tiktok', instagram: '.instagram', brat: '.brat', vv: '.vv' };
            await sock.sendMessage(chatId, { text: `🔒 **${labels[product] || product} BLOQUEADO**\n\nDebes comprar el acceso en .tienda para poder usarlo.` }, { quoted: message });
            return true;
        }
        return false;
    } catch (error) { console.error('[FELCOINS GATE]', error); return false; }
}

// Sistema de stickers vinculados a comandos mediante fileSha256 (método tipo Suki).
// Los hashes se guardan en data/stickerCommands.json y sobreviven a los reinicios.
const STICKER_COMMANDS_FILE = path.join(__dirname, 'data', 'stickerCommands.json');

function unwrapStickerContent(content) {
    let current = content;
    for (let i = 0; i < 8 && current; i++) {
        const wrapped =
            current?.ephemeralMessage?.message ||
            current?.viewOnceMessage?.message ||
            current?.viewOnceMessageV2?.message ||
            current?.viewOnceMessageV2Extension?.message;
        if (!wrapped) break;
        current = wrapped;
    }
    return current;
}

function getStickerHash(sticker) {
    const sha = sticker?.fileSha256;
    if (!sha) return '';
    if (typeof sha === 'string') return sha.trim();
    if (Buffer.isBuffer(sha) || ArrayBuffer.isView(sha) || Array.isArray(sha)) {
        return Buffer.from(sha).toString('base64');
    }
    return '';
}

// Genera una huella perceptual de la imagen. No depende de fileSha256.
async function getStickerPerceptualHash(sticker) {
    if (!sticker) return '';
    try {
        const stream = await downloadContentFromMessage(sticker, 'sticker');
        const chunks = [];
        for await (const chunk of stream) chunks.push(Buffer.from(chunk));
        const imageBuffer = Buffer.concat(chunks);
        if (!imageBuffer.length) return '';

        const sharp = require('sharp');
        const pixels = await sharp(imageBuffer, { animated: false })
            .resize(32, 32, { fit: 'fill' })
            .greyscale()
            .raw()
            .toBuffer();

        const size = 32;
        const coefficients = [];
        const cosX = Array.from({ length: 8 }, (_, u) =>
            Array.from({ length: size }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / (2 * size)))
        );
        const cosY = Array.from({ length: 8 }, (_, v) =>
            Array.from({ length: size }, (_, y) => Math.cos(((2 * y + 1) * v * Math.PI) / (2 * size)))
        );

        for (let v = 0; v < 8; v++) {
            for (let u = 0; u < 8; u++) {
                let total = 0;
                for (let y = 0; y < size; y++) {
                    for (let x = 0; x < size; x++) {
                        total += pixels[y * size + x] * cosX[u][x] * cosY[v][y];
                    }
                }
                coefficients.push({ u, v, value: total });
            }
        }

        const ac = coefficients.filter(item => item.u !== 0 || item.v !== 0)
            .map(item => item.value)
            .sort((a, b) => a - b);
        const median = ac[Math.floor(ac.length / 2)];
        return coefficients.map(item => item.value >= median ? '1' : '0').join('');
    } catch (error) {
        console.error('[STICKER COMMANDS] No se pudo calcular la huella visual:', error?.message || error);
        return '';
    }
}

async function readStickerCommands() {
    try {
        // MongoDB es la fuente principal: no depende del disco temporal del hosting.
        const stored = await StickerCommand.findOne({ key: 'group-control-stickers' }).lean();
        if (stored && Array.isArray(stored.stickers)) return stored.stickers;

        // Migrar una sola vez el archivo local antiguo, si existe.
        let stickers = [];
        try {
            if (fs.existsSync(STICKER_COMMANDS_FILE)) {
                const data = JSON.parse(fs.readFileSync(STICKER_COMMANDS_FILE, 'utf8'));
                if (Array.isArray(data?.stickers)) stickers = data.stickers;
                else if (data && typeof data === 'object' && !Array.isArray(data)) {
                    stickers = Object.entries(data)
                        .filter(([hash, command]) => typeof command === 'string' && hash.length === 44)
                        .map(([hash, command]) => ({ legacyHash: hash, command }));
                }
            }
        } catch (fileError) {
            console.error('[STICKER COMMANDS] No se pudo migrar el archivo local:', fileError);
        }

        await StickerCommand.findOneAndUpdate(
            { key: 'group-control-stickers' },
            { $set: { stickers } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        return stickers;
    } catch (error) {
        console.error('[STICKER COMMANDS] No se pudo leer MongoDB:', error);
        throw error;
    }
}

async function saveStickerCommands(stickers) {
    await StickerCommand.findOneAndUpdate(
        { key: 'group-control-stickers' },
        { $set: { stickers, updatedAt: new Date() } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
}

function getHashDistance(first, second) {
    if (!first || !second || first.length !== second.length) return Infinity;
    let distance = 0;
    for (let i = 0; i < first.length; i++) {
        if (first[i] !== second[i]) distance++;
    }
    return distance;
}

function findStickerCommand(stickers, perceptualHash) {
    let best = null;
    let bestDistance = Infinity;
    let tied = false;

    for (const item of stickers) {
        if (!item?.perceptualHash) continue;
        const distance = getHashDistance(item.perceptualHash, perceptualHash);
        if (distance < bestDistance) {
            best = item;
            bestDistance = distance;
            tied = false;
        } else if (distance === bestDistance) {
            tied = true;
        }
    }

    // Umbral conservador para evitar confundir stickers visualmente parecidos.
    return best && bestDistance <= 8 && !tied ? best : null;
}

async function handleGroupControlSticker(sock, message, chatId, senderId, isGroup) {
    if (!isGroup || !message?.message) return false;

    const content = unwrapStickerContent(message.message);
    const sticker = content?.stickerMessage;
    if (!sticker) return false;

    const groupStickerConfig = await Group.findOne({ groupId: chatId }).select('stickerControlEnabled').lean();
    if (!groupStickerConfig?.stickerControlEnabled) return false;

    const registeredStickers = await readStickerCommands();
    if (!registeredStickers.some(item => item?.perceptualHash)) return false;

    const incomingPerceptualHash = await getStickerPerceptualHash(sticker);
    if (!incomingPerceptualHash) return false;

    const matchedSticker = findStickerCommand(registeredStickers, incomingPerceptualHash);
    const registeredCommand = matchedSticker?.command;
    const action = registeredCommand === '.cerrar'
        ? 'close'
        : registeredCommand === '.abrir'
            ? 'open'
            : null;

    if (!action) return false;

    console.log(`[GROUP STICKER] hash reconocido | comando=${registeredCommand} | chat=${chatId}`);

    // Validar cualquiera de los identificadores del remitente (PN o LID).
    const senderIds = [...new Set([
        message?.key?.participant,
        message?.participant,
        message?.key?.participantAlt,
        message?.participantAlt
    ].filter(id => typeof id === 'string' && id.trim()))];

    const { isSenderAdmin, isBotAdmin } = await isAdmin(sock, chatId, senderIds);
    if (!isSenderAdmin) {
        await sock.sendMessage(chatId, {
            text: '🚫 Este sticker solo lo pueden usar los administradores del grupo.'
        }, { quoted: message });
        return true;
    }

    if (!isBotAdmin) {
        await sock.sendMessage(chatId, {
            text: '❌ Felbot necesita ser administrador del grupo para poder abrirlo o cerrarlo.'
        }, { quoted: message });
        return true;
    }

    try {
        await sock.groupSettingUpdate(chatId, action === 'close' ? 'announcement' : 'not_announcement');

        // Preferir el identificador PN para que la mención sea reconocida por WhatsApp.
        const mentionJid =
            senderIds.find(id => id.endsWith('@s.whatsapp.net')) ||
            senderIds.find(id => id.endsWith('@lid')) ||
            senderId;

        const mentionNumber = typeof mentionJid === 'string'
            ? mentionJid.split('@')[0].split(':')[0]
            : 'admin';

        const announcementText = action === 'close'
            ? `@${mentionNumber} 𝖍𝖆 𝖈𝖊𝖗𝖗𝖆𝖉𝖔 𝖊𝖑 𝖌𝖗𝖚𝖕𝖔 🔒💤\n\n𝑵𝒐𝒔 𝒗𝒆𝒎𝒐𝒔 𝒍𝒖𝒆𝒈𝒐...`
            : `@${mentionNumber} 𝖍𝖆 𝖆𝖈𝖙𝖎𝖛𝖆𝖉𝖔 𝖊𝖑 𝖌𝖗𝖚𝖕𝖔 🔓✨\n\n𝑬𝒍 𝒄𝒉𝒂𝒕 𝒆𝒔𝒕𝒂́ 𝒅𝒆 𝒗𝒖𝒆𝒍𝒕𝒂...`;

        await sock.sendMessage(chatId, {
            text: announcementText,
            mentions: [mentionJid]
        }, { quoted: message });
    } catch (error) {
        console.error('[GROUP STICKER] No se pudo cambiar el grupo:', error);
        await sock.sendMessage(chatId, {
            text: '❌ No pude cambiar el grupo. Comprueba que Felbot sea administrador y tenga permiso para modificar la información del grupo.'
        }, { quoted: message }).catch(sendError => {
            console.error('[GROUP STICKER] Error enviando respuesta:', sendError);
        });
    }

    return true;
}

async function handleMessages(sock, messageUpdate, printLog) {
    let chatId
    let senderId
    let isGroup
    let message
    let userMessage = ''

    try {
        const { messages, type } = messageUpdate;
        if (type !== 'notify') return;

        message = messages[0];
        if (!message?.message) return;

        chatId = message.key?.remoteJid;
        senderId =
            message.key?.participant ||
            message.participant ||
            message.key?.participantAlt ||
            message.participantAlt ||
            message.key?.remoteJid;
        isGroup = chatId?.endsWith('@g.us');

        // Ejecutar antes de middleware, consultas de usuario y permisos de comandos.
        if (await handleGroupControlSticker(sock, message, chatId, senderId, isGroup)) return;


        // Non-critical middleware must not block command execution.
        // Run it in the background so commands can be processed immediately.
        handleAutoread(sock, message).catch(() => {});

        if (message.message) {
            Promise.resolve(storeMessage(sock, message)).catch(() => {});
        }

        // Handle message revocation
        if (message.message?.protocolMessage?.type === 0) {
            await handleMessageRevocation(sock, message);
            return;
        }

        let messageContent = message.message;
        if (messageContent?.ephemeralMessage?.message) {
            messageContent = messageContent.ephemeralMessage.message;
        }
        if (messageContent?.viewOnceMessage?.message) {
            messageContent = messageContent.viewOnceMessage.message;
        }
        if (messageContent?.viewOnceMessageV2?.message) {
            messageContent = messageContent.viewOnceMessageV2.message;
        }
        if (messageContent?.viewOnceMessageV2Extension?.message) {
            messageContent = messageContent.viewOnceMessageV2Extension.message;
        }

        const nativeButtonId = getButtonId(messageContent);

        if (menuButtonIds.has(nativeButtonId)) {
            console.log(`🔘 Botón del menú: ${nativeButtonId} | Usuario: ${senderId} | Chat: ${chatId}`);
            await handleNativeMenuButton(sock, chatId, nativeButtonId, message);
            return;
        }

        // Resolver todas las identidades posibles del remitente (JID/LID/PN).
        // Baileys puede entregar un identificador distinto según el tipo de mensaje.
        const normalizeModerationJid = value =>
            String(value || '').replace(/:[^@]+(?=@)/, '').trim();

        const moderationIds = new Set([
            senderId,
            message?.key?.participant,
            message?.participant,
            message?.key?.participantAlt,
            message?.participantAlt,
            message?.key?.remoteJidAlt
        ].filter(Boolean).map(normalizeModerationJid));

        if (!isGroup && chatId) moderationIds.add(normalizeModerationJid(chatId));

        let userData = await User.findOne({
            userId: { $in: [...moderationIds] }
        }).select('muted banned').lean();

        // En grupos, asociar JID y LID usando los participantes oficiales del grupo.
        // Esto cubre mensajes multimedia cuando su identificador no coincide con el
        // que quedó guardado al ejecutar .mute.
        if (!userData?.muted && !userData?.banned && isGroup && moderationIds.size) {
            try {
                const metadata = await sock.groupMetadata(chatId);
                const normalizeBareId = value =>
                    normalizeModerationJid(value).split('@')[0];

                const senderBareIds = new Set([...moderationIds].map(normalizeBareId));
                const participant = metadata?.participants?.find(item => {
                    const participantIds = [
                        item?.id,
                        item?.jid,
                        item?.lid,
                        item?.phoneNumber
                    ].filter(Boolean);

                    return participantIds.some(id =>
                        moderationIds.has(normalizeModerationJid(id)) ||
                        senderBareIds.has(normalizeBareId(id))
                    );
                });

                if (participant) {
                    for (const id of [
                        participant.id,
                        participant.jid,
                        participant.lid,
                        participant.phoneNumber
                    ]) {
                        if (id) moderationIds.add(normalizeModerationJid(id));
                    }

                    userData = await User.findOne({
                        userId: { $in: [...moderationIds] }
                    }).select('muted banned').lean();
                }
            } catch (identityError) {
                console.error('[MODERATION] No se pudo resolver JID/LID del participante:', identityError?.message || identityError);
            }
        }

        if (userData?.muted) {
            // Intentar revocar el mensaje con cada identidad conocida del remitente.
            // En fotos "ver una vez", Baileys puede entregar participant como LID
            // mientras que el mensaje original quedó asociado al JID telefónico.
            const deleteKeys = [];
            const originalKey = message?.key;

            if (originalKey?.id && originalKey?.remoteJid) {
                deleteKeys.push(originalKey);

                if (isGroup) {
                    for (const participantId of moderationIds) {
                        if (
                            participantId &&
                            participantId !== originalKey.participant &&
                            (participantId.endsWith('@lid') || participantId.endsWith('@s.whatsapp.net'))
                        ) {
                            deleteKeys.push({
                                ...originalKey,
                                fromMe: false,
                                participant: participantId
                            });
                        }
                    }
                }
            }

            let messageDeleted = false;
            for (const deleteKey of deleteKeys) {
                try {
                    await sock.sendMessage(chatId, { delete: deleteKey });
                    messageDeleted = true;
                    break;
                } catch (deleteError) {
                    console.warn(
                        '[MUTE] No se pudo eliminar el mensaje con esta identidad:',
                        deleteKey?.participant || deleteKey?.remoteJid,
                        deleteError?.message || deleteError
                    );
                }
            }

            if (!messageDeleted) {
                console.error(
                    '[MUTE] El mensaje de un usuario muteado no se pudo eliminar:',
                    chatId,
                    originalKey?.id,
                    [...moderationIds]
                );
            }
            return;
        }

        if (userData?.banned) {
            return;
        }

        // Read native-flow responses from the message that contains the click.
        const buttonId = getButtonId(messageContent);

        if (buttonId) {
            const chatId = message.key.remoteJid;
            console.log(`🔘 Botón detectado: ${buttonId} | Usuario: ${senderId} | Chat: ${chatId}`);

            if (buttonId === 'channel') {
                await sock.sendMessage(chatId, {
                    text: '📢 *Join our Channel:*\nhttps://whatsapp.com/channel/0029Va90zAnIHphOuO8Msp3A'
                }, { quoted: message });
                return;
            } else if (buttonId.startsWith('propuesta::')) {
                const handled = await handleProposalButton(sock, chatId, senderId, buttonId);
                if (handled) return;
                return;
            } else if (buttonId.startsWith('versus::')) {
                await handleVersusButton(sock, senderId, buttonId, message);
                return;
            } else if (buttonId === 'support') {
                await sock.sendMessage(chatId, {
                    text: `🔗 *Support*\n\nhttps://chat.whatsapp.com/GA4WrOFythU6g3BFVubYM7?mode=wwt`
                }, { quoted: message });
                return;
            } else if (buttonId.startsWith('panel::')) {
                await handlePanelButton(sock, senderId, buttonId, message);
                return;
            } else if (buttonId.startsWith('song::')) {
                const handled = await handleSongButton(sock, chatId, senderId, buttonId, message);
                if (handled) return;
                return;
            } else if (buttonId.startsWith('carrusel::')) {
                const section = buttonId.split('::')[1];
                const replies = {
                    juegos: '🎮 *JUEGOS*\n\nUsa .ruleta, .slots o .crash para probarlos.',
                    felcoins: '💰 *FELCOINS*\n\nUsa .saldo, .tienda o .inventario.',
                    versus: '⚔️ *VERSUS*\n\nUsa .2v2, .4v4, .6v6 o .8v8.'
                };
                await sock.sendMessage(chatId, {
                    text: replies[section] || 'ℹ️ Categoría no disponible.'
                }, { quoted: message });
                return;
            } else if (buttonId.startsWith('cbm::')) {
                await handleCbmButton(sock, chatId, senderId, buttonId, message);
                return;
            } else if (buttonId.startsWith('felcoin::')) {
                const handled = await handleEconomyButton(sock, chatId, senderId, buttonId, message);
                if (handled !== false) return;
                return;
            }
        }

        // Owner/sudo checks can hit storage. Do them lazily only when a feature
        // actually needs owner privileges instead of on every incoming message.
        let senderIsOwnerOrSudo = false;
        let ownerStatusChecked = false;
        const getOwnerStatus = async () => {
            if (!ownerStatusChecked) {
                senderIsOwnerOrSudo = await isOwnerOrSudo(
                    senderId,
                    sock,
                    chatId,
                    message?.key?.participantAlt || message?.participantAlt || message?.key?.remoteJidAlt
                );
                ownerStatusChecked = true;
            }
            return senderIsOwnerOrSudo;
        };

        userMessage = (
            message.message?.conversation?.trim() ||
            message.message?.extendedTextMessage?.text?.trim() ||
            message.message?.imageMessage?.caption?.trim() ||
            message.message?.videoMessage?.caption?.trim() ||
            message.message?.buttonsResponseMessage?.selectedButtonId?.trim() ||
            ''
        ).toLowerCase().replace(/\.\s+/g, '.').trim();

        // 🧪 TEST ERROR: se ejecuta antes de cualquier middleware/modo para verificar
        // que el catch central pueda avisar al grupo y al owner.
        if (userMessage === '.testerror') {
            throw new Error('PRUEBA CONTROLADA — error intencional de .testerror');
        }

        // Preserve raw message for commands like .tag that need original casing
        const rawText = message.message?.conversation?.trim() ||
            message.message?.extendedTextMessage?.text?.trim() ||
            message.message?.imageMessage?.caption?.trim() ||
            message.message?.videoMessage?.caption?.trim() ||
            '';

        // AFK: el estado es individual por usuario y grupo, y se conserva en MongoDB.
        if (/^\.afk(?:\s|$)/i.test(rawText)) {
            await handleAfkCommand(sock, chatId, senderId, rawText, message);
            return;
        }
        await handleAfkMessage(sock, chatId, senderId, rawText, message);

        // Only log command usage
        if (userMessage.startsWith('.')) {
            const sourceLabel = isGroup ? 'Grupo' : 'Privado';
            const commandLabel = userMessage.split(' ')[0];
            const senderName = message.pushName || senderId.split('@')[0];
            // Do not fetch group metadata just for console logging.
            // That network request used to delay every group command.
            const groupName = isGroup ? chatId : sourceLabel;

            console.log(chalk.hex('#35d7ff')('╭────────────────────── 夜 ──────────────────────╮'));
            console.log(chalk.bold.hex('#ff4fd8')('                 FELBOT  ·  ACTIVITY'));
            console.log(chalk.hex('#35d7ff')('├────────────────────────────────────────────────'));
            console.log(chalk.hex('#8be9fd')('  ORIGEN      ') + chalk.white(sourceLabel));
            console.log(chalk.hex('#8be9fd')('  REMITENTE   ') + chalk.white(senderName));
            console.log(chalk.hex('#8be9fd')('  CHAT        ') + chalk.white(groupName));
            console.log(chalk.hex('#8be9fd')('  COMANDO     ') + chalk.bold.hex('#ff4fd8')(commandLabel));
            console.log(chalk.hex('#8be9fd')('  TEXTO       ') + chalk.gray(userMessage));
            console.log(chalk.hex('#35d7ff')('╰────────────────────────────────────────────────╯'));
        }
        // Read bot mode once; don't early-return so moderation can still run in private mode
        let isPublic = true;
        try {
            const data = JSON.parse(fs.readFileSync('./data/messageCount.json'));
            if (typeof data.isPublic === 'boolean') isPublic = data.isPublic;
        } catch (error) {
            console.error('Error checking access mode:', error);
            // default isPublic=true on error
        }
        const isOwnerOrSudoCheck = async () => {
            if (message.key?.fromMe) return true;
            return await getOwnerStatus();
        };

        // Check if user is banned (skip ban check for unban command)
        if (isBanned(senderId) && !userMessage.startsWith('.unban')) {
            // Only respond occasionally to avoid spam
            if (Math.random() < 0.1) {
                await sock.sendMessage(chatId, {
                    text: '❌ You are banned from using the bot. Contact an admin to get unbanned.',
                    ...channelInfo
                });
            }
            return;
        }

        // ===============================
        if (/^[1-9]$/.test(userMessage) || ['.hit', '.stand'].includes(userMessage)) {
            if (await handleGameInput(sock, chatId, senderId, message, userMessage)) return;
        }

        if (!userMessage.startsWith('.') && await handleGameInput(sock, chatId, senderId, message, userMessage)) return;

// 🔞 XNXX NUMBER REPLY
// ===============================

if (/^\d+$/.test(userMessage)) {

    const handled =
        await xnxxNumberReply(
            sock,
            chatId,
            message,
            userMessage
        )

    if (handled) return

}

        // First check if it's a game move
        if (/^[1-9]$/.test(userMessage) || userMessage.toLowerCase() === 'surrender') {
            await handleTicTacToeMove(sock, chatId, senderId, userMessage);
            return;
        }

        /*  // Basic message response in private chat
          if (!isGroup && (userMessage === 'hi' || userMessage === 'hello' || userMessage === 'bot' || userMessage === 'hlo' || userMessage === 'hey' || userMessage === 'bro')) {
              await sock.sendMessage(chatId, {
                  text: 'Hi, How can I help you?\nYou can use .menu for more info and commands.',
                  ...channelInfo
              });
              return;
          } */

        if (!message.key.fromMe) incrementMessageCount(chatId, senderId);

        // Check for bad words and antilink FIRST, before ANY other processing
        // Always run moderation in groups, regardless of mode
        if (isGroup) {
            // Antilink checks message text internally, so run it even if userMessage is empty
            await Antilink(message, sock);
        }

        // PM blocker: block non-owner DMs when enabled (do not ban)
        if (!isGroup && !message.key.fromMe) {
            const senderIsSudo = await getOwnerStatus();
            if (senderIsSudo) {
                // Owner/sudo bypasses the PM blocker.
            } else try {
                const pmState = readPmBlockerState();
                if (pmState.enabled) {
                    // Inform user, delay, then block without banning globally
                    await sock.sendMessage(chatId, { text: pmState.message || 'Private messages are blocked. Please contact the owner in groups only.' });
                    await new Promise(r => setTimeout(r, 1500));
                    try { await sock.updateBlockStatus(chatId, 'block'); } catch (e) { }
                    return;
                }
            } catch (e) { }
            }


        if (/^\d+$/.test(userMessage)) {

    const handled =
        await xnxxNumberReply(
            sock,
            chatId,
            message,
            userMessage
        )

    if (handled) return

}

        // Then check for command prefix
        if (!userMessage.startsWith('.')) {
            // Show typing indicator if autotyping is enabled
            await handleAutotypingForMessage(sock, chatId, userMessage);

            if (isGroup) {

    const spamConfig = getSpamConfig(chatId)

    // 💬 SPAM AUTOMÁTICO
    if (
        spamConfig?.enabled &&
        spamConfig.message &&
        !message.key.fromMe
    ) {
        await sock.sendMessage(chatId, {
            text: spamConfig.message
        })

        return
    }

    await handleTagDetection(sock, chatId, message, senderId)
    await handleMentionDetection(sock, chatId, message)

    if (isPublic || await isOwnerOrSudoCheck()) {
        await handleChatbotResponse(
            sock,
            chatId,
            message,
            userMessage,
            senderId
        )
    }
}
            return;
        }
        // In private mode, only owner/sudo can run commands
        const isMenuCommand = ['.menu', '.help', '.bot', '.list'].includes(userMessage.split(/\s+/)[0]);
        if (!isPublic && !(await isOwnerOrSudoCheck()) && !isMenuCommand && !isStickerSetupCommand) {
            return;
        }

        // List of admin commands
        const adminCommands = ['.link', '.mute', '.proteger', '.desproteger', '.unmute', '.ban', '.unban', '.promote', '.demote', '.kick', '.tagall', '.tagnotadmin', '.hidetag', '.antilink', '.antitag', '.setgdesc', '.setgname', '.setgpp', '.abrir', '.cerrar', '.open', '.close', '.modoadmin', '.permitir'];
        const isAdminCommand = adminCommands.some(cmd => userMessage.startsWith(cmd));

        // List of owner commands
        const ownerCommands = ['.mode', '.autostatus', '.antidelete', '.cleartmp', '.panel', '.setpp', '.clearsession', '.areact', '.autoreact', '.autotyping', '.autoread', '.pmblocker'];
        const isOwnerCommand = ownerCommands.some(cmd => userMessage.startsWith(cmd));

        let isSenderAdmin = false;
        let isBotAdmin = false;

        // Admin metadata is expensive. Only fetch it for commands that actually need it.
        if (isGroup && isAdminCommand) {
            const adminStatus = await isAdmin(sock, chatId, senderId);
            isSenderAdmin = adminStatus.isSenderAdmin;
            isBotAdmin = adminStatus.isBotAdmin;

            if (!isBotAdmin) {
                await sock.sendMessage(chatId, { text: 'Please make the bot an admin to use admin commands.', ...channelInfo }, { quoted: message });
                return;
            }

            if (
                userMessage.startsWith('.mute') ||
                userMessage === '.unmute' ||
                userMessage.startsWith('.ban') ||
                userMessage.startsWith('.unban') ||
                userMessage.startsWith('.promote') ||
                userMessage.startsWith('.demote') ||
                userMessage === '.link'
            ) {
                if (!isSenderAdmin && !message.key.fromMe) {
                    await sock.sendMessage(chatId, {
                        text: 'Sorry, only group admins can use this command.',
                        ...channelInfo
                    }, { quoted: message });
                    return;
                }
            }
        }

        // Check owner status for owner commands
        if (isOwnerCommand) {
            if (!message.key.fromMe && !(await getOwnerStatus())) {
                await sock.sendMessage(chatId, { text: '❌ This command is only available for the owner or sudo!' }, { quoted: message });
                return;
            }
        }


        const isCommand = userMessage.startsWith('.')
        let groupData = null

        // Mongo y metadata de grupo solo se consultan cuando realmente hacen falta.
        if (isGroup && isCommand) {
            groupData = await Group.findOne({ groupId: chatId }).lean()

            // FELBOT GLOBAL BLOCK
            if (groupData?.felbot?.enabled === false && !userMessage.startsWith('.felbot')) {
                return
            }

            // En adminMode necesitamos saber si el usuario es admin incluso
            // cuando el comando no pertenece a la lista de comandos admin.
            if (groupData?.adminMode && !isSenderAdmin && !message.key.fromMe && !isAdminCommand) {
                const adminStatus = await isAdmin(sock, chatId, senderId)
                isSenderAdmin = adminStatus.isSenderAdmin
                isBotAdmin = adminStatus.isBotAdmin
            }
        }

        if (
            isGroup &&
            groupData?.adminMode &&
            !isSenderAdmin &&
            !message.key.fromMe &&
            !isEconomyCommand(userMessage) &&
            !(groupData?.allowedCommands || []).includes(userMessage.trim().split(/\s+/)[0].toLowerCase())
        ) {
            const senderUser = await ensureEconomyUser(senderId, message?.pushName || 'Usuario')
            if (!hasRoyalProtection(senderUser)) {
                return
            }
        }

// ===============================
// 🔞 XNXX NUMBER REPLY
// ===============================

if (/^\d+$/.test(userMessage)) {

    const handled =
        await xnxxNumberReply(
            sock,
            chatId,
            message,
            userMessage
        )

    if (handled) return

}

const command = rawText.split(' ')[0].toLowerCase()
        // Command handlers - Execute commands immediately without waiting for typing indicator
        // We'll show typing indicator after command execution if needed
        let commandExecuted = false;

        switch (true) {
            case userMessage.startsWith('.addco'): {
                const normalizeOwnerId = value => String(value || '').split(':')[0].split('@')[0].trim();
                const ownerNumber = normalizeOwnerId(settings.ownerNumber);
                const ownerLid = normalizeOwnerId(settings.ownerLid);
                const commandSenderIds = [
                    senderId,
                    message?.key?.participant,
                    message?.participant,
                    message?.key?.participantAlt,
                    message?.participantAlt,
                    message?.key?.remoteJidAlt
                ].filter(Boolean).map(normalizeOwnerId);
                const isRealOwner = message.key?.fromMe ||
                    (ownerNumber && commandSenderIds.includes(ownerNumber)) ||
                    (ownerLid && commandSenderIds.includes(ownerLid));

                if (!isRealOwner) {
                    await sock.sendMessage(chatId, {
                        text: '🚫 Solo el propietario del bot puede registrar stickers.'
                    }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const parts = rawText.trim().split(/\s+/);
                const commandToSave = (parts[1] || '').toLowerCase().replace(/^\./, '');
                if (!['abrir', 'cerrar'].includes(commandToSave)) {
                    await sock.sendMessage(chatId, {
                        text: '❌ Uso: responde al sticker con *.addco abrir* o *.addco cerrar*.'
                    }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const quotedSticker = unwrapStickerContent(
                    message.message?.extendedTextMessage?.contextInfo?.quotedMessage
                )?.stickerMessage;
                const perceptualHash = await getStickerPerceptualHash(quotedSticker);
                if (!perceptualHash) {
                    await sock.sendMessage(chatId, {
                        text: '❌ No pude descargar o analizar ese sticker. Inténtalo de nuevo.'
                    }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const stickerCommands = (await readStickerCommands()).filter(item => !item?.legacyHash);
                const existingIndex = stickerCommands.findIndex(item => item.perceptualHash === perceptualHash);
                const stickerRecord = { perceptualHash, command: '.' + commandToSave };
                if (existingIndex >= 0) stickerCommands[existingIndex] = stickerRecord;
                else stickerCommands.push(stickerRecord);
                await saveStickerCommands(stickerCommands);
                await sock.sendMessage(chatId, {
                    text: '✅ Sticker registrado correctamente.\n\n' +
                        'Comando vinculado: *.' + commandToSave + '*\n' +
                        'Ya puede usarlo cualquier administrador del grupo donde Felbot tenga permisos.'
                }, { quoted: message });
                commandExecuted = true;
                break;
            }
            case userMessage.startsWith('.delco'): {
                if (!(await getOwnerStatus())) {
                    await sock.sendMessage(chatId, {
                        text: '🚫 Solo el propietario del bot puede eliminar stickers registrados.'
                    }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const quotedSticker = unwrapStickerContent(
                    message.message?.extendedTextMessage?.contextInfo?.quotedMessage
                )?.stickerMessage;
                const perceptualHash = await getStickerPerceptualHash(quotedSticker);
                if (!perceptualHash) {
                    await sock.sendMessage(chatId, {
                        text: '❌ No pude analizar ese sticker. Inténtalo de nuevo.'
                    }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const stickerCommands = await readStickerCommands();
                const matchedSticker = findStickerCommand(stickerCommands, perceptualHash);
                if (!matchedSticker) {
                    await sock.sendMessage(chatId, {
                        text: '⚠️ Ese sticker no está registrado.'
                    }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                await saveStickerCommands(stickerCommands.filter(item => item !== matchedSticker));
                await sock.sendMessage(chatId, {
                    text: '✅ Registro del sticker eliminado.'
                }, { quoted: message });
                commandExecuted = true;
                break;
            }
            case userMessage === '.id': {
                let quotedSticker = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;

                // Desempaquetar posibles envolturas del mensaje citado.
                for (let i = 0; i < 5 && quotedSticker; i++) {
                    const unwrapped =
                        quotedSticker.ephemeralMessage?.message ||
                        quotedSticker.viewOnceMessage?.message ||
                        quotedSticker.viewOnceMessageV2?.message ||
                        quotedSticker.viewOnceMessageV2Extension?.message;

                    if (!unwrapped) break;
                    quotedSticker = unwrapped;
                }

                const sticker = quotedSticker?.stickerMessage;
                if (!sticker?.fileSha256) {
                    await sock.sendMessage(chatId, {
                        text: '❌ Responde directamente a un sticker con *.id* para obtener su identificador.'
                    }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const stickerHash = Buffer.from(sticker.fileSha256);
                await sock.sendMessage(chatId, {
                    text: '🆔 *IDENTIFICADOR DEL STICKER*\n\n' +
                        '*Base64 (el que usa Felbot):*\n' +
                        '```' + stickerHash.toString('base64') + '```\n' +
                        '*Hexadecimal:*\n' +
                        '```' + stickerHash.toString('hex') + '```'
                }, { quoted: message });
                commandExecuted = true;
                break;
            }
            case userMessage === '.simage': {
                const quotedMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
                if (quotedMessage?.stickerMessage) {
                    await simageCommand(sock, quotedMessage, chatId);
                } else {
                    await sock.sendMessage(chatId, { text: 'Please reply to a sticker with the .simage command to convert it.', ...channelInfo }, { quoted: message });
                }
                commandExecuted = true;
                break;
            }
            case userMessage.startsWith('.kick'):
                const mentionedJidListKick = message.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
                await kickCommand(sock, chatId, senderId, mentionedJidListKick, message);
                break;
           
        case userMessage.startsWith('.mute'):

    await muteCommand(
        sock,
        chatId,
        senderId,
        message
    )

    break;

    case userMessage.startsWith('.proteger'):
    await protegerCommand(sock, chatId, senderId, message)
    break;

    case userMessage.startsWith('.desproteger'):
    await desprotegerCommand(sock, chatId, senderId, message)
    break;

    case userMessage.startsWith('.propuesta'):
    await propuestaCommand(
        sock,
        chatId,
        senderId,
        message
    )
    break;

    case userMessage === '.divorcio' || userMessage === '.credoe' || userMessage.startsWith('.divorcio') || userMessage.startsWith('.credoe'):
    await divorcioCommand(
        sock,
        chatId,
        senderId,
        message
    )
    break;

    case userMessage === '.si':
    if (await aceptarPropuesta(
        sock,
        chatId,
        senderId
    )) break
    break;

    case userMessage === '.no':
    if (await rechazarPropuesta(
        sock,
        chatId,
        senderId
    )) break
    break;

        case userMessage.startsWith('.unmute'):
    await unmuteCommand(sock, chatId, senderId, message)
    break;

            case userMessage.startsWith('.ban'):
                if (!isGroup) {
                    if (!message.key.fromMe && !(await getOwnerStatus())) {
                        await sock.sendMessage(chatId, { text: 'Only owner/sudo can use .ban in private chat.' }, { quoted: message });
                        break;
                    }
                }
                await banCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.unban'):
                if (!isGroup) {
                    if (!message.key.fromMe && !(await getOwnerStatus())) {
                        await sock.sendMessage(chatId, { text: 'Only owner/sudo can use .unban in private chat.' }, { quoted: message });
                        break;
                    }
                }
                await unbanCommand(sock, chatId, message);
                break;
            case userMessage === '.testerror':
                // 🧪 PRUEBA CONTROLADA: genera un error dentro del manejador.
                // El catch central debe interceptarlo sin tumbar Felbot.
                throw new Error('PRUEBA CONTROLADA — error intencional de .testerror');
            case userMessage === '.help' || userMessage === '.menu' || userMessage === '.bot' || userMessage === '.list':
                await helpCommand(sock, chatId, message, global.channelLink);
                commandExecuted = true;
                break;
            case userMessage === '.economia':
                await showEconomyMenu(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.stk' || userMessage.startsWith('.stk '): {
                if (!isGroup) {
                    await sock.sendMessage(chatId, { text: '❌ Este comando solo funciona dentro de un grupo.' }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const stkAction = userMessage.split(/\s+/)[1]?.toLowerCase();
                if (!['on', 'off'].includes(stkAction)) {
                    await sock.sendMessage(chatId, { text: 'Uso: *.stk on* para activar los stickers o *.stk off* para desactivarlos en este grupo.' }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const stkAdminStatus = await isAdmin(sock, chatId, [
                    message?.key?.participant,
                    message?.participant,
                    message?.key?.participantAlt,
                    message?.participantAlt,
                    senderId
                ].filter(Boolean));
                if (!stkAdminStatus.isSenderAdmin && !message.key.fromMe) {
                    await sock.sendMessage(chatId, { text: '🚫 Solo los administradores del grupo pueden cambiar esta configuración.' }, { quoted: message });
                    commandExecuted = true;
                    break;
                }

                const enabled = stkAction === 'on';
                await Group.findOneAndUpdate(
                    { groupId: chatId },
                    { $set: { stickerControlEnabled: enabled } },
                    { upsert: true, new: true, setDefaultsOnInsert: true }
                );

                await sock.sendMessage(chatId, {
                    text: enabled
                        ? '🔓 𝑺𝒕𝒊𝒄𝒌𝒆𝒓𝒔 𝒂𝒄𝒕𝒊𝒗𝒂𝒅𝒐𝒔 ✨\n\nLos stickers de abrir y cerrar están habilitados en este grupo.\n\n✧ Los administradores ya pueden utilizarlos.\n\n𝑭𝒆𝒍𝒃𝒐𝒕 夜'
                        : '🔒 𝑺𝒕𝒊𝒄𝒌𝒆𝒓𝒔 𝒅𝒆𝒔𝒂𝒄𝒕𝒊𝒗𝒂𝒅𝒐𝒔\n\nLos stickers de abrir y cerrar ya no están habilitados en este grupo.\n\n✧ El control por stickers está pausado.\n\n𝑭𝒆𝒍𝒃𝒐𝒕 夜'
                }, { quoted: message });
                commandExecuted = true;
                break;
            }
            case userMessage.startsWith('.modoeconomia'):
                if (!message.key.fromMe && !(await getOwnerStatus())) {
                    await sock.sendMessage(chatId, { text: '❌ Solo el OWNER puede activar la economía.' }, { quoted: message });
                    break;
                }
                const economyAction = userMessage.split(' ')[1]?.toLowerCase();
                if (economyAction === 'on') await toggleEconomy(sock, chatId, senderId, message, true);
                else if (economyAction === 'off') await toggleEconomy(sock, chatId, senderId, message, false);
                else await sock.sendMessage(chatId, { text: 'Uso: .modoeconomia on|off' }, { quoted: message });
                commandExecuted = true;
                break;
            case userMessage === '.registrarme':
                await registerMe(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.reiniciar economia' || userMessage === '.reiniciarEconomia' || userMessage.startsWith('.reiniciar') && userMessage.includes('economia'):
                if (!message.key.fromMe && !(await getOwnerStatus())) {
                    await sock.sendMessage(chatId, { text: '❌ Solo el OWNER puede reiniciar la economía.' }, { quoted: message });
                    break;
                }
                await resetEconomy(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.saldo':
                await showSaldo(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.perfil':
                await showPerfil(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.quitar'):
                await removeCoinsFromUser(sock, chatId, senderId, message, rawText);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.transferir'):
                await processTransfer(sock, chatId, senderId, message, rawText);
                commandExecuted = true;
                break;
            case userMessage === '.diaria':
                await dailyReward(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.trabajar':
                await workCommand(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.minar':
                await mineCommand(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.caja':
                await mysteryBox(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.inventario':
                await inventoryCommand(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.vender':
                await sellMenu(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.mejorarempresa' || userMessage.startsWith('.mejorarempresa '):
                const upgradeTarget = rawText.split(/\s+/).slice(1).join(' ').trim();
                const currentEconomyUser = await ensureEconomyUser(senderId, message?.pushName || 'Usuario');
                await upgradeCompany(sock, chatId, senderId, message, upgradeTarget || currentEconomyUser?.empresa);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.robar'):
                const robTarget = rawText.split(/\s+/).slice(1).join(' ');
                const robMention = message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || robTarget;
                await handleRobbery(sock, chatId, senderId, message, robMention);
                commandExecuted = true;
                break;
            case userMessage === '.protegerse' || userMessage.startsWith('.protegerse '):
                await protectMe(sock, chatId, senderId, message, userMessage.split(/\s+/)[1] || null);
                commandExecuted = true;
                break;
            case userMessage === '.tienda':
                await openShop(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.comprar'):
                {
                    const product = rawText.split(/\s+/).slice(1).join(' ');
                    await buyProduct(sock, chatId, senderId, message, product || 'glove');
                }
                commandExecuted = true;
                break;
            case userMessage === '.empresas':
                await viewCompanies(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.ruleta'):
                {
                    const amount = parseAmount(rawText.split(/\s+/).slice(1).join(' '));
                    await rouletteGame(sock, chatId, senderId, message, amount || 100);
                }
                commandExecuted = true;
                break;
            case userMessage.startsWith('.slots'):
                {
                    const amount = parseAmount(rawText.split(/\s+/).slice(1).join(' '));
                    await slotsGame(sock, chatId, senderId, message, amount || 100);
                }
                commandExecuted = true;
                break;
            case userMessage.startsWith('.blackjack'):
                {
                    const amount = parseAmount(rawText.split(/\s+/).slice(1).join(' '));
                    await blackjackInitial(sock, chatId, senderId, message, amount);
                }
                commandExecuted = true;
                break;
            case userMessage === '.pedir':
                await blackjackHit(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.plantarse':
                await blackjackStand(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.crash'):
                {
                    const amount = parseAmount(rawText.split(/\s+/).slice(1).join(' '));
                    await crashGame(sock, chatId, senderId, message, amount);
                }
                commandExecuted = true;
                break;
            case userMessage === '.retirar':
                await withdrawCrash(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.carreras'):
                {
                    const amount = parseAmount(rawText.split(/\s+/).slice(1).join(' '));
                    await raceGame(sock, chatId, senderId, message, amount);
                }
                commandExecuted = true;
                break;
            case userMessage === '.sticker' || userMessage === '.s':
                {
                    const enabled = await getEconomyEnabled(chatId);
                    if (enabled) {
                        const currentUser = await ensureEconomyUser(senderId, message?.pushName || 'Usuario');
                        if (!currentUser || !currentUser.registered) {
                            await sock.sendMessage(chatId, { text: '⚠️ **NO ESTÁS REGISTRADO**\n\nUsa .registrarme para entrar al sistema FelCoins.' }, { quoted: message });
                            break;
                        }
                        const stickerUnlocked = isOwnerAccount(senderId) || Number(currentUser.inventory?.sticker?.quantity || 0) > 0;
                        if (!stickerUnlocked) {
                            await sock.sendMessage(chatId, { text: '🔒 **.STICKER BLOQUEADO**\n\nDebes comprar el acceso a .sticker en .tienda para poder usarlo.' }, { quoted: message });
                            break;
                        }
                    }
                    await stickerCommand(sock, chatId, message);
                }
                commandExecuted = true;
                break;
            case userMessage === '.ss' || userMessage.startsWith('.ss ') || userMessage === '.ssa' || userMessage.startsWith('.ssa '):
                await soundStickerCommand(sock, chatId, message, rawText);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.warnings'):
                const mentionedJidListWarnings = message.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
                await warningsCommand(sock, chatId, mentionedJidListWarnings);
                break;
                case userMessage.startsWith('.cum'):
    await cumCommand(
        sock,
        chatId,
        message
    )
    commandExecuted = true
    break;

   case userMessage.startsWith('.masturbarsef'):

    await masturbarseCommand(
        sock,
        chatId,
        message,
        'f'
    )

    commandExecuted = true
    break;

case userMessage.startsWith('.masturbarsem'):

    await masturbarseCommand(
        sock,
        chatId,
        message,
        'm'
    )

    commandExecuted = true
    break;

case userMessage === '.masturbarse':

    await masturbarseCommand(
        sock,
        chatId,
        message
    )//a

    commandExecuted = true
    break;
    
            case userMessage.startsWith('.warn'):
                const mentionedJidListWarn = message.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
                await warnCommand(sock, chatId, senderId, mentionedJidListWarn, message);
                break;
            case userMessage.startsWith('.permitir'):
{
    if (!isGroup) {
        await sock.sendMessage(chatId, {
            text: '❌ Este comando funciona solo dentro de un grupo.'
        }, { quoted: message })
        break
    }

    if (!isSenderAdmin && !message.key.fromMe) {
        await sock.sendMessage(chatId, {
            text: '🚫 Solo administradores pueden usar este comando.'
        }, { quoted: message })
        break
    }

    const requestedCommands = rawText.slice('.permitir'.length)
        .split('|')
        .map(command => command.trim().toLowerCase())
        .filter(Boolean);

    if (!requestedCommands.length || requestedCommands.some(command => !/^\.[a-z0-9_-]+$/i.test(command))) {
        await sock.sendMessage(chatId, {
            text: '⚠️ Escribe los comandos separados por |. Ejemplo: .permitir .wm|.brat'
        }, { quoted: message })
        break
    }

    const currentGroup = await Group.findOne({ groupId: chatId }) || await Group.create({ groupId: chatId });
    currentGroup.allowedCommands = [...new Set([...(currentGroup.allowedCommands || []), ...requestedCommands])];
    await currentGroup.save();

    await sock.sendMessage(chatId, {
        text: `✅ Comandos permitidos para todos: ${currentGroup.allowedCommands.join(', ')}`
    }, { quoted: message })
}
break;
                case userMessage.startsWith('.modoadmin'):
{
    if (!isGroup) {
        await sock.sendMessage(chatId, {
            text: '❌ Este comando funciona solo dentro de un grupo. Por favor, úsalo allí.'
        }, { quoted: message })
        return
    }

    if (!isSenderAdmin && !message.key.fromMe) {
        await sock.sendMessage(chatId, {
            text: '🚫 Solo administradores pueden usar este comando.'
        }, { quoted: message })
        return
    }

    const args = userMessage.split(' ').slice(1)

    await modoAdminCommand(
        sock,
        chatId,
        message,
        args
    )
}
break;
            case userMessage.startsWith('.tts'):
                const text = userMessage.slice(4).trim();
                await ttsCommand(sock, chatId, text, message);
                break;
            case userMessage === '.testbotones':
                await testBotonesCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage === '.pruebacbm':
                await pruebacbmCommand(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.cbm':
                await cbmCommand(sock, chatId, senderId, message);
                commandExecuted = true;
                break;
            case userMessage === '.carrusel':
                await carruselCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.2vs2') || userMessage.startsWith('.2v2') || userMessage.startsWith('.4vs4') || userMessage.startsWith('.4v4') || userMessage.startsWith('.6vs6') || userMessage.startsWith('.6v6') || userMessage.startsWith('.8vs8') || userMessage.startsWith('.8v8') || userMessage.startsWith('.int2') || userMessage.startsWith('.int4') || userMessage.startsWith('.int6'):
                await versusCommand(sock, chatId, senderId, message);
                break;
                case userMessage.startsWith('.up'):
    await upVersusCommand(sock, chatId, message);
    break;
            case userMessage.startsWith('.top'):
                await topCommand(sock, chatId, senderId, message);
                break;
            case userMessage.startsWith('.dltall'):
                await deleteAllSchedulesCommand(sock, chatId, message, userMessage, senderId);
                break;
            case userMessage.startsWith('.dlt '):
                await deleteScheduleCommand(sock, chatId, message, userMessage, senderId);
                break;
            case userMessage.startsWith('.horario'):
                await scheduleCommand(sock, chatId, message, rawText, senderId);
                break;
            case userMessage.startsWith('.delete') || userMessage.startsWith('.del'):
                await deleteCommand(sock, chatId, message, senderId);
                break;
            case userMessage.startsWith('.attp'):
                await attpCommand(sock, chatId, message);
                break;

            case userMessage === '.prueba': {
                const imagePath = path.join(__dirname, 'assets', 'imagenes', 'admin', 'admin.png');
                const thumbnail = fs.existsSync(imagePath) ? fs.readFileSync(imagePath) : null;

                await sock.sendMessage(chatId, { text: '🔧 Método usado: ButtonV2 (botones interactivos)' }, { quoted: message });

                const pruebaButtons = new ButtonV2(sock)
                    .setThumbnail(thumbnail)
                    .setBody('🎉 Prueba de botones activos')
                    .setFooter('FelbotC - comando .prueba | Builder: ButtonV2')
                    .addButton('Opción 1', 'prueba_1')
                    .addButton('Opción 2', 'prueba_2')
                    .addButton('Ayuda', 'prueba_help');

                await pruebaButtons.send(chatId, { quoted: message });

                await sock.sendMessage(chatId, { text: '🔧 Método usado: Carousel (tarjeta de carrusel)' }, { quoted: message });

                const pruebaCarousel = new Carousel(sock).addCard({
                    header: { hasMediaAttachment: true },
                    body: { text: 'Builder: Carousel' },
                    footer: { text: 'Carousel / card test' },
                    title: 'Card 1',
                    description: 'Usando Carousel para mostrar tarjetas',
                    media: {
                        image: { url: 'https://i.imgur.com/MZ4Ca1o.jpeg' },
                    },
                });
                await pruebaCarousel.send(chatId, { quoted: message });

                await sock.sendMessage(chatId, { text: '🔧 Método usado: AIRich (mensaje enriquecido AI)' }, { quoted: message });

                const richMessage = new AIRich(sock)
                    .setTitle('Prueba Completa')
                    .setBody('Esto prueba botones, carrusel y mensaje enriquecido')
                    .addText('Hola! Esto es un mensaje enriquecido con enlace [Felbot](https://github.com) y latex [x^2](<https://latex.codecogs.com/png.latex?x%5E2>)')
                    .addSuggest(['Prueba 1', 'Prueba 2', 'Ayuda'])
                    .addSource([['https://i.imgur.com/MZ4Ca1o.jpeg', 'https://github.com', 'Felbot en GitHub']]);

                await sock.sendMessage(chatId, await richMessage.build({ quoted: message }));

                commandExecuted = true;
                break;
            }

            case userMessage === '.settings':
                await settingsCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.mode'):
                // Check if sender is the owner
                if (!message.key.fromMe && !(await getOwnerStatus())) {
                    await sock.sendMessage(chatId, { text: 'Only bot owner can use this command!', ...channelInfo }, { quoted: message });
                    return;
                }
                // Read current data first
                let data;
                try {
                    data = JSON.parse(fs.readFileSync('./data/messageCount.json'));
                } catch (error) {
                    console.error('Error reading access mode:', error);
                    await sock.sendMessage(chatId, { text: 'Failed to read bot mode status', ...channelInfo });
                    return;
                }

                const action = userMessage.split(' ')[1]?.toLowerCase();
                // If no argument provided, show current status
                if (!action) {
                    const currentMode = data.isPublic ? 'public' : 'private';
                    await sock.sendMessage(chatId, {
                        text: `Current bot mode: *${currentMode}*\n\nUsage: .mode public/private\n\nExample:\n.mode public - Allow everyone to use bot\n.mode private - Restrict to owner only`,
                        ...channelInfo
                    }, { quoted: message });
                    return;
                }

                if (action !== 'public' && action !== 'private') {
                    await sock.sendMessage(chatId, {
                        text: 'Usage: .mode public/private\n\nExample:\n.mode public - Allow everyone to use bot\n.mode private - Restrict to owner only',
                        ...channelInfo
                    }, { quoted: message });
                    return;
                }

                try {
                    // Update access mode
                    data.isPublic = action === 'public';

                    // Save updated data
                    fs.writeFileSync('./data/messageCount.json', JSON.stringify(data, null, 2));

                    await sock.sendMessage(chatId, { text: `Bot is now in *${action}* mode`, ...channelInfo });
                } catch (error) {
                    console.error('Error updating access mode:', error);
                    await sock.sendMessage(chatId, { text: 'Failed to update bot access mode', ...channelInfo });
                }
                break;
            case userMessage.startsWith('.anticall'):
                if (!message.key.fromMe && !(await getOwnerStatus())) {
                    await sock.sendMessage(chatId, { text: 'Only owner/sudo can use anticall.' }, { quoted: message });
                    break;
                }
              case userMessage.startsWith('.felbot'):
{
    if (!isGroup) return

    if (!message.key.fromMe && !(await getOwnerStatus())) {
        await sock.sendMessage(chatId, {
            text: '🚫 Solo el owner puede ejecutar este comando.'
        }, { quoted: message })
        break
    }

    let groupData = await Group.findOne({ groupId: chatId })

    if (!groupData) {
        groupData = await Group.create({ groupId: chatId })
    }

    const action = userMessage.split(' ')[1]

    const imagePath = path.join(
        __dirname,
        'assets',
        'imagenes',
        'admin',
        'admin.png'
    )

    const imageBuffer = fs.readFileSync(imagePath)

    // =========================
    // 📌 MENÚ
    // =========================
    if (!action) {
        await sock.sendMessage(chatId, {
            text:
`╭─〔 👋  𝕱𝖊𝖑𝖇𝖔𝖙 夜 〕─╮

📌 ESTADO: ${groupData.felbot?.enabled ? 'ON' : 'OFF'}

✅ .felbot on
> Activar felbot en el grupo

❌ .felbot off
> Desactivar felbot en el grupo

╰────────────────╯`
        }, { quoted: message })

        break
    }

    // =========================
    // 📌 ON
    // =========================
    if (action === 'on') {

        groupData.felbot.enabled = true
        await groupData.save()

        await sock.sendMessage(chatId, {
            image: imageBuffer,
            caption:
`> 𝕱𝖊𝖑𝖇𝖔𝖙 夜 ᴀᴄᴛɪᴠᴀᴅᴏ ᴇɴ ᴇꜱᴛᴇ ɢʀᴜᴘᴏ
> ESTADO: ON`,
            contextInfo: {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363409628624676@newsletter',
                    newsletterName: '✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕺𝖋𝖎𝖈𝖎𝖆𝗅 ✧'
                }
            }
        }, { quoted: message })

        break
    }

    // =========================
    // 📌 OFF
    // =========================
    if (action === 'off') {

        groupData.felbot.enabled = false
        await groupData.save()

        await sock.sendMessage(chatId, {
            image: imageBuffer,
            caption:
`> 𝕱𝖊𝖑𝖇𝖔𝖙 夜 ᴅᴇꜱᴀᴄᴛɪᴠᴀᴅᴏ ᴇɴ ᴇꜱᴛᴇ ɢʀᴜᴘᴏ
> ESTADO: OFF`,
            contextInfo: {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363409628624676@newsletter',
                    newsletterName: '✧ 𝕱𝖊𝖑𝖇𝖔𝖙 夜 | 𝕺𝖋𝖎𝖈𝖎𝖆𝗅 ✧'
                }
            }
        }, { quoted: message })

        break
    }

    // =========================
    // ❌ ERROR
    // =========================
    await sock.sendMessage(chatId, {
        text: '❌ Usa: .felbot on / .felbot off'
    }, { quoted: message })
}
break
                {
                    const args = userMessage.split(' ').slice(1).join(' ');
                    await anticallCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.pmblocker'):
                {
                    const args = userMessage.split(' ').slice(1).join(' ');
                    await pmblockerCommand(sock, chatId, message, args);
                }
                commandExecuted = true;
                break;
            case userMessage === '.owner':
                await ownerCommand(sock, chatId);
                break;
                case userMessage.startsWith('.besar'):
    await besarCommand(
        sock,
        chatId,
        message
    )
    break;
            case userMessage.startsWith('.todos'):
                await tagAllCommand(sock, chatId, senderId, message);
                break;
            case userMessage === '.tagnotadmin':
                await tagNotAdminCommand(sock, chatId, senderId, message);
                break;
            case userMessage.startsWith('.hidetag'):
                {
                    const messageText = rawText.slice(8).trim();
                    const replyMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage || null;
                    await hideTagCommand(sock, chatId, senderId, messageText, replyMessage, message);
                }
                break;
            case command === '.n':
                const messageText = rawText.substring(2).trim();// use rawText here, not userMessage
                const replyMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage || null;
                await tagCommand(sock, chatId, senderId, messageText, replyMessage, message);
                break;
            case userMessage === '.link':
                if (!isGroup) {
                    await sock.sendMessage(chatId, {
                        text: '୨ৎ Este comando solo funciona dentro de un grupo.'
                    }, { quoted: message });
                    break;
                }

                try {
                    const metadata = await sock.groupMetadata(chatId);
                    const inviteCode = await sock.groupInviteCode(chatId);
                    const inviteLink = 'https://chat.whatsapp.com/' + inviteCode;
                    const groupName = metadata?.subject || 'este grupo';

                    await sock.sendMessage(chatId, {
                        text:
                            '୨ৎ *ENLACE DEL GRUPO*\n' +
                            '━━━━━━━━━━━━━━━━━━\n\n' +
                            '✧ *' + groupName + '*\n\n' +
                            '♡ ¡Invita a tus amigos y haz crecer la comunidad!\n\n' +
                            '🔗 ' + inviteLink + '\n\n' +
                            '━━━━━━━━━━━━━━━━━━\n' +
                            '_Comparte este enlace con responsabilidad._ ♡',
                    }, { quoted: message });
                } catch (error) {
                    console.error('[LINK COMMAND] No se pudo obtener el enlace:', error?.message || error);
                    await sock.sendMessage(chatId, {
                        text: '❌ No pude generar el enlace. Verifica que FELBOT sea administrador del grupo.'
                    }, { quoted: message });
                }
                break;

            case userMessage.startsWith('.antilink'):
                if (!isGroup) {
                    await sock.sendMessage(chatId, {
                        text: 'This command can only be used in groups.',
                        ...channelInfo
                    }, { quoted: message });
                    return;
                }
                if (!isBotAdmin) {
                    await sock.sendMessage(chatId, {
                        text: 'Please make the bot an admin first.',
                        ...channelInfo
                    }, { quoted: message });
                    return;
                }
                await handleAntilinkCommand(sock, chatId, userMessage, senderId, isSenderAdmin, message);
                break;
            case userMessage.startsWith('.antitag'):
                if (!isGroup) {
                    await sock.sendMessage(chatId, {
                        text: 'This command can only be used in groups.',
                        ...channelInfo
                    }, { quoted: message });
                    return;
                }
                if (!isBotAdmin) {
                    await sock.sendMessage(chatId, {
                        text: 'Please make the bot an admin first.',
                        ...channelInfo
                    }, { quoted: message });
                    return;
                }
                await handleAntitagCommand(sock, chatId, userMessage, senderId, isSenderAdmin, message);
                break;
            case userMessage === '.meme':
                await memeCommand(sock, chatId, message);
                break;                  
            case userMessage.startsWith('.ppt'):
            case userMessage.startsWith('.dados'):
            case userMessage.startsWith('.moneda'):
            case userMessage.startsWith('.ruleta'):
            case userMessage.startsWith('.8ball'):
            case userMessage.startsWith('.adivina'):
            case userMessage === '.quiz':
            case userMessage.startsWith('.duelo'):
            case userMessage === '.blackjack':
            case userMessage === '.slots':
            case userMessage === '.memoria':
            case userMessage === '.rank':
            case userMessage.startsWith('.perfil'):
                await handleGameCommand(sock, chatId, senderId, message, userMessage.split(/\s+/)[0].slice(1), rawText.split(/\s+/).slice(1).join(' '));
                break;
            case userMessage.startsWith('.ttt') || userMessage.startsWith('.tictactoe'):
                const tttText = userMessage.split(' ').slice(1).join(' ');
                await tictactoeCommand(sock, chatId, senderId, tttText);
                break;
            case userMessage.startsWith('.move'):
                const position = parseInt(userMessage.split(' ')[1]);
                if (isNaN(position)) {
                    await sock.sendMessage(chatId, { text: 'Please provide a valid position number for Tic-Tac-Toe move.', ...channelInfo }, { quoted: message });
                } else {
                    tictactoeMove(sock, chatId, senderId, position);
                }
                break;
            case userMessage === '.topmembers':
                topMembers(sock, chatId, isGroup);
                break;
            case userMessage.startsWith('.hangman'):
                startHangman(sock, chatId);
                break;
            case userMessage.startsWith('.guess'):
                const guessedLetter = userMessage.split(' ')[1];
                if (guessedLetter) {
                    guessLetter(sock, chatId, guessedLetter);
                } else {
                    sock.sendMessage(chatId, { text: 'Please guess a letter using .guess <letter>', ...channelInfo }, { quoted: message });
                }
                break;
            case userMessage.startsWith('.trivia'):
                startTrivia(sock, chatId);
                break;
            case userMessage.startsWith('.answer'):
                const answer = userMessage.split(' ').slice(1).join(' ');
                if (answer) {
                    answerTrivia(sock, chatId, answer);
                } else {
                    sock.sendMessage(chatId, { text: 'Please provide an answer using .answer <answer>', ...channelInfo }, { quoted: message });
                }
                break;
            case userMessage.startsWith('.compliment'):
                await complimentCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.insult'):
                await insultCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.8ball'):
                const question = userMessage.split(' ').slice(1).join(' ');
                await eightBallCommand(sock, chatId, question);
                break;
            case userMessage.startsWith('.simp'):
                const quotedMsg = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
                const mentionedJid = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
                await simpCommand(sock, chatId, quotedMsg, mentionedJid, senderId);
                break;
            case userMessage.startsWith('.stupid') || userMessage.startsWith('.itssostupid') || userMessage.startsWith('.iss'):
                const stupidQuotedMsg = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
                const stupidMentionedJid = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
                const stupidArgs = userMessage.split(' ').slice(1);
                await stupidCommand(sock, chatId, stupidQuotedMsg, stupidMentionedJid, senderId, stupidArgs);
                break;
            case userMessage === '.dare':
                await dareCommand(sock, chatId, message);
                break;
            case userMessage === '.truth':
                await truthCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.promote'):
                const mentionedJidListPromote = message.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
                await promoteCommand(sock, chatId, mentionedJidListPromote, message);
                break;
            case userMessage.startsWith('.demote'):
                const mentionedJidListDemote = message.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
                await demoteCommand(sock, chatId, mentionedJidListDemote, message);
                break;
            case userMessage === '.hola':
                await sock.sendMessage(chatId, { text: 'jajajaj hola' }, { quoted: message });
                break;
            case userMessage === '.ping':
                await pingCommand(sock, chatId, message);
                break;
            case userMessage === '.alive':
                await aliveCommand(sock, chatId, message);
                break;
            case userMessage === '.info':
                await infoCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.mention '):
                {
                    const args = userMessage.split(' ').slice(1).join(' ');
                    const isOwner = message.key?.fromMe || await getOwnerStatus();
                    await mentionToggleCommand(sock, chatId, message, args, isOwner);
                }
                break;
            case userMessage === '.setmention':
                {
                    const isOwner = message.key?.fromMe || await getOwnerStatus();
                    await setMentionCommand(sock, chatId, message, isOwner);
                }
                break;
            case userMessage.startsWith('.blur'):
                const quotedMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
                await blurCommand(sock, chatId, message, quotedMessage);
                break;

         case userMessage.startsWith('.welcome') || userMessage.startsWith('.setwelcome') || userMessage.startsWith('.resetwelcome'):

    if (!isGroup) {

        await sock.sendMessage(chatId, {
            text: '❌ Este comando funciona solo dentro de un grupo. Por favor, úsalo allí.'
        }, { quoted: message })

        break
    }

    const welcomeAdminStatus = await isAdmin(sock, chatId, senderId)
    isSenderAdmin = welcomeAdminStatus.isSenderAdmin

    if (!isSenderAdmin && !message.key.fromMe) {

        await sock.sendMessage(chatId, {
            text: '🚫 Solo administradores pueden usar este comando.'
        }, { quoted: message })

        break
    }

    await welcomeCommand(sock, chatId, message)

    break
           
            case userMessage.startsWith('.goodbye') || userMessage.startsWith('.despedida') || userMessage.startsWith('.setbye') || userMessage.startsWith('.resetbye'):
                if (isGroup) {
                    if (!isSenderAdmin) {
                        const adminStatus = await isAdmin(sock, chatId, senderId);
                        isSenderAdmin = adminStatus.isSenderAdmin;
                    }

                    if (isSenderAdmin || message.key.fromMe) {
                        await goodbyeCommand(sock, chatId, message);
                    } else {
                        await sock.sendMessage(chatId, { text: 'Sorry, only group admins can use this command.', ...channelInfo }, { quoted: message });
                    }
                } else {
                    await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message });
                }
                break;
            case userMessage === '.git':
            case userMessage === '.github':
            case userMessage === '.sc':
            case userMessage === '.script':
            case userMessage === '.repo':
                await githubCommand(sock, chatId, message);
                break;
                const adminStatus = await isAdmin(sock, chatId, senderId);
                isSenderAdmin = adminStatus.isSenderAdmin;
                isBotAdmin = adminStatus.isBotAdmin;

                if (!isBotAdmin) {
                    await sock.sendMessage(chatId, { text: '*Bot must be admin to use this feature*', ...channelInfo }, { quoted: message });
                    return;
                }

            // .spam pertenece exclusivamente al número secundario PROMOTER.
            // El principal lo ignora para no responder como comando desconocido.
            case userMessage.startsWith('.spam'):
                commandExecuted = true;
                break;

            case userMessage.startsWith('.subbot'):
                await handleSubbotCommand(sock, chatId, message, rawText, senderId);
                commandExecuted = true;
                break;

            case userMessage.startsWith('.chatbot'):
                if (!isGroup) {
                    await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message });
                    return;
                }

                // Check if sender is admin or bot owner
                const chatbotAdminStatus = await isAdmin(sock, chatId, senderId);
                if (!chatbotAdminStatus.isSenderAdmin && !message.key.fromMe) {
                    await sock.sendMessage(chatId, { text: '*Only admins or bot owner can use this command*', ...channelInfo }, { quoted: message });
                    return;
                }

                const match = userMessage.slice(8).trim();
                await handleChatbotCommand(sock, chatId, message, match);
                break;
            case userMessage.startsWith('.wm') || userMessage.startsWith('.steal'):
                {
                    const isSteal = userMessage.startsWith('.steal');
                   const sliceLen = isSteal ? '.steal'.length : '.wm'.length;
                    const takeArgs = rawText.slice(sliceLen).trim().split(' ');
                    await takeCommand(sock, chatId, message, takeArgs);
                }
                break;
            case userMessage.startsWith('.flirt'):
                await flirtCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.character'):
                await characterCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.waste'):
                await wastedCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.ship'):
    if (!isGroup) {
        await sock.sendMessage(chatId, {
            text: 'This command can only be used in groups!',
            ...channelInfo
        }, { quoted: message });
        return;
    }

    await shipCommand(sock, chatId, message);
    break;

            case userMessage.startsWith('.parejas'):
    if (!isGroup) {
        await sock.sendMessage(chatId, {
            text: '❌ Este comando solo funciona en grupos!',
            ...channelInfo
        }, { quoted: message });
        return;
    }

    await parejasCommand(sock, chatId, message);
    break;

    case userMessage.startsWith('.piropo'):
    if (!isGroup) {
        await sock.sendMessage(chatId, {
            text: '❌ Este comando solo funciona en grupos!',
            ...channelInfo
        }, { quoted: message });
        return;
    }

    await piropoCommand(sock, chatId, message);
    break;


            case userMessage === '.groupinfo' || userMessage === '.infogp' || userMessage === '.infogrupo':
                if (!isGroup) {
                    await sock.sendMessage(chatId, { text: 'This command can only be used in groups!', ...channelInfo }, { quoted: message });
                    return;
                }
                await groupInfoCommand(sock, chatId, message);
                break;
            case userMessage === '.resetlink' || userMessage === '.revoke' || userMessage === '.anularlink':
                if (!isGroup) {
                    await sock.sendMessage(chatId, { text: 'This command can only be used in groups!', ...channelInfo }, { quoted: message });
                    return;
                }
                await resetlinkCommand(sock, chatId, senderId);
                break;
            case userMessage === '.staff' || userMessage === '.admins' || userMessage === '.listadmin':
                if (!isGroup) {
                    await sock.sendMessage(chatId, { text: 'This command can only be used in groups!', ...channelInfo }, { quoted: message });
                    return;
                }
                await staffCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.emojimix') || userMessage.startsWith('.emix'):
                await emojimixCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.tg') || userMessage.startsWith('.stickertelegram') || userMessage.startsWith('.tgsticker') || userMessage.startsWith('.telesticker'):
                await stickerTelegramCommand(sock, chatId, message);
                break;

            case userMessage === '.viewonce' || userMessage === '.vv' || userMessage === '.ver':
                if (await economyCommandLocked(sock, chatId, senderId, message, 'vv')) break;
                await viewOnceCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage === '.clearsession' || userMessage === '.clearsesi':
                await clearSessionCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.autostatus'):
                const autoStatusArgs = userMessage.split(' ').slice(1);
                await autoStatusCommand(sock, chatId, message, autoStatusArgs);
                break;
            case userMessage.startsWith('.simp'):
                await simpCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.metallic'):
                await textmakerCommand(sock, chatId, message, userMessage, 'metallic');
                break;
            case userMessage.startsWith('.ice'):
                await textmakerCommand(sock, chatId, message, userMessage, 'ice');
                break;
            case userMessage.startsWith('.snow'):
                await textmakerCommand(sock, chatId, message, userMessage, 'snow');
                break;
            case userMessage.startsWith('.impressive'):
                await textmakerCommand(sock, chatId, message, userMessage, 'impressive');
                break;
            case userMessage.startsWith('.matrix'):
                await textmakerCommand(sock, chatId, message, userMessage, 'matrix');
                break;
            case userMessage.startsWith('.light'):
                await textmakerCommand(sock, chatId, message, userMessage, 'light');
                break;
            case userMessage.startsWith('.neon'):
                await textmakerCommand(sock, chatId, message, userMessage, 'neon');
                break;
                case /^\.open(?:\s|$)/.test(userMessage):
case /^\.close(?:\s|$)/.test(userMessage):
case /^\.abrir(?:\s|$)/.test(userMessage):
case /^\.cerrar(?:\s|$)/.test(userMessage):
{
    if (!isGroup) {
        await sock.sendMessage(chatId, {
            text: '❌ Este comando funciona solo dentro de un grupo. Por favor, úsalo allí.'
        }, { quoted: message })
        return
    }

    if (!isSenderAdmin && !message.key.fromMe) {
        await sock.sendMessage(chatId, {
            text: '🚫 Solo administradores pueden usar este comando.'
        }, { quoted: message })
        return
    }

    if (!isBotAdmin) {
        await sock.sendMessage(chatId, {
            text: '❌ El bot debe ser admin.'
        }, { quoted: message })
        return
    }

    const parts = userMessage.split(/\s+/)
    const action = parts[0].slice(1)
    const delayArg = parts[1]?.trim()

    await groupCloseCommand(
        sock,
        chatId,
        message,
        action,
        delayArg
    )
}
break;
            case userMessage.startsWith('.devil'):
                await textmakerCommand(sock, chatId, message, userMessage, 'devil');
                break;
            case userMessage.startsWith('.purple'):
                await textmakerCommand(sock, chatId, message, userMessage, 'purple');
                break;
            case userMessage.startsWith('.thunder'):
                await textmakerCommand(sock, chatId, message, userMessage, 'thunder');
                break;
            case userMessage.startsWith('.leaves'):
                await textmakerCommand(sock, chatId, message, userMessage, 'leaves');
                break;
            case userMessage.startsWith('.1917'):
                await textmakerCommand(sock, chatId, message, userMessage, '1917');
                break;
            case userMessage.startsWith('.arena'):
                await textmakerCommand(sock, chatId, message, userMessage, 'arena');
                break;
            case userMessage.startsWith('.hacker'):
                await textmakerCommand(sock, chatId, message, userMessage, 'hacker');
                break;
            case userMessage.startsWith('.sand'):
                await textmakerCommand(sock, chatId, message, userMessage, 'sand');
                break;
            case userMessage.startsWith('.blackpink'):
                await textmakerCommand(sock, chatId, message, userMessage, 'blackpink');
                break;
            case userMessage.startsWith('.glitch'):
                await textmakerCommand(sock, chatId, message, userMessage, 'glitch');
                break;
            case userMessage.startsWith('.fire'):
                await textmakerCommand(sock, chatId, message, userMessage, 'fire');
                break;
            case userMessage.startsWith('.antidelete'):
                const antideleteMatch = userMessage.slice(11).trim();
                await handleAntideleteCommand(sock, chatId, message, antideleteMatch);
                break;
            case userMessage === '.surrender':
                // Handle surrender command for tictactoe game
                await handleTicTacToeMove(sock, chatId, senderId, 'surrender');
                break;
            case userMessage === '.cleartmp':
                await clearTmpCommand(sock, chatId, message);
                break;
            case userMessage === '.panel':
                await panelCommand(sock, chatId, message);
                break;
            case userMessage === '.setpp':
                await setProfilePicture(sock, chatId, message);
                break;
            case userMessage.startsWith('.setgdesc'):
                {
                    const text = rawText.slice(9).trim();
                    await setGroupDescription(sock, chatId, senderId, text, message);
                }
                break;
            case userMessage.startsWith('.setgname'):
                {
                    const text = rawText.slice(9).trim();
                    await setGroupName(sock, chatId, senderId, text, message);
                }
                break;
            case userMessage.startsWith('.setgpp'):
                await setGroupPhoto(sock, chatId, senderId, message);
                break;
            case userMessage.startsWith('.instagram') || userMessage.startsWith('.insta') || (userMessage === '.ig' || userMessage.startsWith('.ig ')):
                if (await economyCommandLocked(sock, chatId, senderId, message, 'instagram')) break;
                await instagramCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.igsc'):
                await igsCommand(sock, chatId, message, true);
                break;
            case userMessage.startsWith('.igs'):
                await igsCommand(sock, chatId, message, false);
                break;
            case userMessage.startsWith('.fb') || userMessage.startsWith('.facebook'):
                await facebookCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.music'):
                await playCommand(sock, chatId, message);
                break;
            case userMessage === '.brat3' || userMessage.startsWith('.brat3 '): {
    if (await economyCommandLocked(sock, chatId, senderId, message, 'brat')) break;
    const text = rawText.slice(6).trim();
    await brat3Command(sock, chatId, message, text);
    break;
}
                case userMessage === '.bratv' || userMessage.startsWith('.bratv '): {
    if (await economyCommandLocked(sock, chatId, senderId, message, 'brat')) break;
    const text = rawText.slice(6).trim();
    await bratvCommand(sock, chatId, message, text);
    break;
}
            case userMessage === '.brat' || userMessage.startsWith('.brat '): {
    if (await economyCommandLocked(sock, chatId, senderId, message, 'brat')) break;
    const text = rawText.slice(5).trim();
    await bratCommand(sock, chatId, message, text);
    break;
}
            case userMessage.startsWith('.spotify'):
                await spotifyCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.play') || userMessage.startsWith('.mp3') || userMessage.startsWith('.ytmp3') || userMessage.startsWith('.song'):
                {
                    const enabled = await getEconomyEnabled(chatId);
                    if (enabled) {
                        const currentUser = await ensureEconomyUser(senderId, message?.pushName || 'Usuario');
                        if (!currentUser || !currentUser.registered) {
                            await sock.sendMessage(chatId, { text: '⚠️ **NO ESTÁS REGISTRADO**\n\nUsa .registrarme para entrar al sistema FelCoins.' }, { quoted: message });
                            break;
                        }
                        const playUnlocked = isOwnerAccount(senderId) || Number(currentUser.inventory?.play?.quantity || 0) > 0;
                        if (!playUnlocked) {
                            await sock.sendMessage(chatId, { text: '🔒 **.PLAY BLOQUEADO**\n\nDebes comprar el acceso a .play en .tienda para poder usarlo.' }, { quoted: message });
                            break;
                        }
                    }
                    await songCommand(sock, chatId, message);
                    break;
                }
            case userMessage.startsWith('.formatos'):
                await formatsCommand(sock, chatId, message);
                break;
            case userMessage.split(/\s+/)[0] === '.quote':
                await quoteCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.video') || userMessage.startsWith('.ytmp4'):
                await videoCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.tiktok') || userMessage.startsWith('.tt'):
                if (await economyCommandLocked(sock, chatId, senderId, message, 'tiktok')) break;
                await tiktokCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.gpt') || userMessage.startsWith('.gemini'):
                await aiCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.translate') || userMessage.startsWith('.trt'):
                const commandLength = userMessage.startsWith('.translate') ? 10 : 4;
                await handleTranslateCommand(sock, chatId, message, userMessage.slice(commandLength));
                return;
            case userMessage.startsWith('.areact') || userMessage.startsWith('.autoreact') || userMessage.startsWith('.autoreaction'):
                await handleAreactCommand(sock, chatId, message, isOwnerOrSudoCheck);
                break;
                

case userMessage.startsWith('.nsfw'): {

    const args = rawText.split(' ').slice(1)

    await nsfwCommand(
        sock,
        chatId,
        message,
        args
    )

}
break


case userMessage.startsWith('.xnxx'): {

    const args =
        rawText.split(' ').slice(1)

    await xnxxCommand(
        sock,
        chatId,
        message,
        args
    )

}
break
            case userMessage.startsWith('.sudo'):
                await sudoCommand(sock, chatId, message);
                break;
            case userMessage === '.goodnight' || userMessage === '.lovenight' || userMessage === '.gn':
                await goodnightCommand(sock, chatId, message);
                break;
            case userMessage === '.shayari' || userMessage === '.shayri':
                await shayariCommand(sock, chatId, message);
                break;
            case userMessage === '.roseday':
                await rosedayCommand(sock, chatId, message);
                break;
            case userMessage.startsWith('.imagine') || userMessage.startsWith('.flux') || userMessage.startsWith('.dalle'): await imagineCommand(sock, chatId, message);
                break;
            case userMessage === '.jid': await groupJidCommand(sock, chatId, message);
                break;
            case userMessage === '.lid' || userMessage.startsWith('.lid '):
                await lidCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.autotyping'):
                await autotypingCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.autoread'):
                await autoreadCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.heart'):
                await handleHeart(sock, chatId, message);
                break;
            case userMessage.startsWith('.horny'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['horny', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.circle'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['circle', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.lgbt'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['lgbt', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                case userMessage.startsWith('.follar'):
    await follarCommand(
        sock,
        chatId,
        message
    )
    break;
                break;
            case userMessage.startsWith('.lolice'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['lolice', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.simpcard'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['simpcard', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.tonikawa'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['tonikawa', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.its-so-stupid'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['its-so-stupid', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.namecard'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['namecard', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;

            case userMessage.startsWith('.oogway2'):
            case userMessage.startsWith('.oogway'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const sub = userMessage.startsWith('.oogway2') ? 'oogway2' : 'oogway';
                    const args = [sub, ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.tweet'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['tweet', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.ytcomment'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = ['youtube-comment', ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.comrade'):
            case userMessage.startsWith('.gay'):
            case userMessage.startsWith('.glass'):
            case userMessage.startsWith('.jail'):
            case userMessage.startsWith('.passed'):
            case userMessage.startsWith('.triggered'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const sub = userMessage.slice(1).split(/\s+/)[0];
                    const args = [sub, ...parts.slice(1)];
                    await miscCommand(sock, chatId, message, args);
                }
                break;
            case userMessage.startsWith('.animu'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    const args = parts.slice(1);
                    await animeCommand(sock, chatId, message, args);
                }
                break;
            // animu aliases
            case userMessage.startsWith('.nom'):
            case userMessage.startsWith('.poke'):
            case userMessage.startsWith('.cry'):
            case userMessage.startsWith('.kiss'):
            case userMessage.startsWith('.pat'):
            case userMessage.startsWith('.hug'):
            case userMessage.startsWith('.wink'):
            case userMessage.startsWith('.facepalm'):
            case userMessage.startsWith('.face-palm'):
            case userMessage.startsWith('.animuquote'):
            case userMessage.startsWith('.loli'):
                {
                    const parts = userMessage.trim().split(/\s+/);
                    let sub = parts[0].slice(1);
                    if (sub === 'facepalm') sub = 'face-palm';
                    if (sub === 'quote' || sub === 'animuquote') sub = 'quote';
                    await animeCommand(sock, chatId, message, [sub]);
                }
                break;
            case userMessage === '.crop':
                await stickercropCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage.startsWith('.pies'):
                {
                    const parts = rawText.trim().split(/\s+/);
                    const args = parts.slice(1);
                    await piesCommand(sock, chatId, message, args);
                    commandExecuted = true;
                }
                break;
            case userMessage === '.china':
                await piesAlias(sock, chatId, message, 'china');
                commandExecuted = true;
                break;
            case userMessage === '.indonesia':
                await piesAlias(sock, chatId, message, 'indonesia');
                commandExecuted = true;
                break;
            case userMessage === '.japan':
                await piesAlias(sock, chatId, message, 'japan');
                commandExecuted = true;
                break;
            case userMessage === '.korea':
                await piesAlias(sock, chatId, message, 'korea');
                commandExecuted = true;
                break;
            case userMessage === '.india':
                await piesAlias(sock, chatId, message, 'india');
                commandExecuted = true;
                break;
            case userMessage === '.malaysia':
                await piesAlias(sock, chatId, message, 'malaysia');
                commandExecuted = true;
                break;
            case userMessage === '.thailand':
                await piesAlias(sock, chatId, message, 'thailand');
                commandExecuted = true;
                break;
            case userMessage.startsWith('.update'):
                {
                    const parts = rawText.trim().split(/\s+/);
                    const zipArg = parts[1] && parts[1].startsWith('http') ? parts[1] : '';
                    await updateCommand(sock, chatId, message, zipArg);
                }
                commandExecuted = true;
                break;
            case userMessage.startsWith('.removebg') || userMessage.startsWith('.rmbg') || userMessage.startsWith('.nobg'):
                await removebgCommand.exec(sock, message, userMessage.split(' ').slice(1));
                break;
            case userMessage.startsWith('.remini') || userMessage.startsWith('.enhance') || userMessage.startsWith('.upscale'):
                await reminiCommand(sock, chatId, message, userMessage.split(' ').slice(1));
                break;
            case userMessage.startsWith('.sora'):
                await soraCommand(sock, chatId, message);
                break;
            case userMessage === '.prueba':
                {
                    try {
                        const prueba = new AIRich(sock);
                        prueba.setTitle('Prueba AIRich');
                        prueba.setBody('Mensaje de prueba desde el bot');
                        prueba.setFooter('Footer de prueba');
                        prueba.addText('Texto simple con soporte para [hipervínculo](https://example.com) y latex [x](https://latex.codecogs.com/svg.latex?x^2)');
                        prueba.addCode('javascript', 'console.log("hola")');
                        prueba.addTip('Esto es un tip');
                        prueba.addSuggest(['Sugerencia 1', 'Sugerencia 2']);
                        await prueba.send(chatId, { forwarded: true, notification: false });

                        const boton = new Button(sock);
                        boton.setTitle('Prueba Button');
                        boton.setBody('Botón de prueba');
                        boton.setFooter('Footer de prueba');
                        boton.addReply('Responder', 'reply-id');
                        boton.addUrl('Abrir', 'https://example.com');
                        await boton.send(chatId);

                        const boton2 = new ButtonV2(sock);
                        boton2.setTitle('Prueba ButtonV2');
                        boton2.setBody('Botón V2 de prueba');
                        boton2.setFooter('Footer de prueba');
                        boton2.addButton('Aceptar');
                        await boton2.send(chatId);

                        const carrusel = new Carousel(sock);
                        carrusel.setBody('Prueba de carrusel');
                        carrusel.setFooter('Footer');
                        carrusel.addCard({
                            header: { hasMediaAttachment: true, image: { url: 'https://i.imgur.com/0Z0Z0Z0.png' } },
                            body: { text: 'Card 1' },
                            footer: { text: 'Footer 1' }
                        });
                        await carrusel.send(chatId);

                        await sock.sendMessage(chatId, {
                            text: '✅ Prueba completada. Se enviaron los ejemplos de AIRich, Button, ButtonV2 y Carousel.'
                        }, { quoted: message });
                    } catch (e) {
                        console.error(e);
                        await sock.sendMessage(chatId, {
                            text: '❌ No se pudo enviar la prueba.'
                        }, { quoted: message });
                    }
                }
                commandExecuted = true;
                break;
           default:
                if (userMessage === '.' || rawText.trim() === '.') break;

    const comandoDesconocido = userMessage.trim().split(/\s+/)[0] || userMessage.trim()

    const textoComandoDesconocido =
        `*🍛 El comando* \`${comandoDesconocido}\` *no existe.*\n> Entra a la web para ver la lista de comandos.`

    const imagePath = path.join(
        __dirname,
        'assets',
        'imagenes',
        'admin',
        'admin.png'
    )

    try {
        const imageBuffer = fs.readFileSync(imagePath)
        const preparedImage = await prepareWAMessageMedia(
            { image: imageBuffer },
            { upload: sock.waUploadToServer }
        )

        // Mismo formato nativo que utiliza el botón "VER WEB OFICIAL" del menú.
        const unknownCommandMessage = generateWAMessageFromContent(
            chatId,
            {
                interactiveMessage: {
                    header: {
                        title: '𝕱𝖊𝖑𝖇𝖔𝖙 夜',
                        subtitle: 'Comando no encontrado',
                        hasMediaAttachment: true,
                        ...preparedImage
                    },
                    body: {
                        text: textoComandoDesconocido
                    },
                    nativeFlowMessage: {
                        buttons: [{
                            name: 'cta_url',
                            buttonParamsJson: JSON.stringify({
                                display_text: '🌐 VER WEB OFICIAL',
                                url: 'https://fxlbot.skyultraweb.com/',
                                merchant_url: 'https://fxlbot.skyultraweb.com/'
                            })
                        }]
                    }
                }
            },
            { quoted: message }
        )

        await sock.relayMessage(
            unknownCommandMessage.key.remoteJid,
            unknownCommandMessage.message,
            {
                messageId: unknownCommandMessage.key.id,
                additionalNodes: [{
                    tag: 'biz',
                    attrs: {},
                    content: [{
                        tag: 'interactive',
                        attrs: { type: 'native_flow', v: '1' },
                        content: [{
                            tag: 'native_flow',
                            attrs: { v: '9', name: 'mixed' }
                        }]
                    }]
                }]
            }
        )
    } catch (sendError) {
        console.error('[UNKNOWN_COMMAND] Error enviando mensaje interactivo:', sendError)

        // Respaldo seguro: que el usuario reciba el aviso aunque falle el botón.
        try {
            const imageBuffer = fs.readFileSync(imagePath)
            await sock.sendMessage(chatId, {
                image: imageBuffer,
                caption: textoComandoDesconocido + '\nhttps://fxlbot.skyultraweb.com/'
            }, { quoted: message })
        } catch (imageError) {
            console.error('[UNKNOWN_COMMAND] Error enviando imagen de respaldo:', imageError)
            await sock.sendMessage(chatId, {
                text: textoComandoDesconocido + '\nhttps://fxlbot.skyultraweb.com/'
            }, { quoted: message })
        }
    }

    break;
        }

        // If a command was executed, show typing status after command execution
        if (commandExecuted !== false) {
            // Command was executed, now show typing status after command execution
            showTypingAfterCommand(sock, chatId).catch(() => {});
        }

        // Function to handle .groupjid command
        async function groupJidCommand(sock, chatId, message) {
            const groupJid = message.key.remoteJid;

            if (!groupJid.endsWith('@g.us')) {
                return await sock.sendMessage(chatId, {
                    text: "❌ This command can only be used in a group."
                });
            }

            await sock.sendMessage(chatId, {
                text: `✅ Group JID: ${groupJid}`
            }, {
                quoted: message
            });
        }

        if (userMessage.startsWith('.')) {
            // After command is processed successfully
            addCommandReaction(sock, message).catch(() => {});
        }
    } catch (error) {
        console.error('❌ Error in message handler:', error);

        // Un fallo de un comando no debe tumbar el procesamiento del bot.
        // El usuario recibe un mensaje limpio y el owner recibe el error técnico por privado.
        try {
            await reportCommandError(sock, {
                chatId,
                senderId,
                message,
                userMessage,
                isGroup,
                error
            });
        } catch (reportError) {
            console.error('❌ Error al reportar fallo de comando:', reportError);
        }
    }
}

async function handleGroupParticipantUpdate(sock, update) {
    try {
        const { id, participants, action, author } = update;

        // Check if it's a group
        if (!id.endsWith('@g.us')) return;

        // Respect bot mode: only announce promote/demote in public mode
        let isPublic = true;
        try {
            const modeData = JSON.parse(fs.readFileSync('./data/messageCount.json'));
            if (typeof modeData.isPublic === 'boolean') isPublic = modeData.isPublic;
        } catch (e) {
            // If reading fails, default to public behavior
        }

        // Handle promotion events
        if (action === 'promote') {
            if (!isPublic) return;
            await handlePromotionEvent(sock, id, participants, author);
            return;
        }

        // Handle demotion events
        if (action === 'demote') {
            if (!isPublic) return;
            await handleDemotionEvent(sock, id, participants, author);
            return;
        }

        if (action === 'add') {
    await handleJoinEvent(sock, id, participants, author)
}



        // Handle leave events
        if (action === 'remove') {
            await handleLeaveEvent(sock, id, participants);
        }
    } catch (error) {
        console.error('Error in handleGroupParticipantUpdate:', error);
    }
}

// Instead, export the handlers along with handleMessages
async function handleReaction(sock, status) {
    try {
        const events = Array.isArray(status) ? status : [status]
        for (const event of events) {
            await handleVersusReaction(sock, event)
            await handleAfkReaction(sock, event)
        }
    } catch (error) {
        console.error('Error in handleReaction:', error)
    }
}

module.exports = {
    handleMessages,
    handleGroupParticipantUpdate,
    handleStatus: async (sock, status) => {
        await handleStatusUpdate(sock, status);
    },
    handleReaction
};