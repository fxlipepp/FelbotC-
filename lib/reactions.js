const fs = require('fs');
const path = require('path');

// Reacciones según el comando ejecutado.
const commandEmojiGroups = [
    [['.menu', '.help', '.bot', '.list'], '🖤'],
    [['.play', '.song', '.spotify', '.audio'], '🎵'],
    [['.video', '.ytmp4'], '🎬'],
    [['.ping'], '🏓'],
    [['.alive'], '💚'],
    [['.info', '.groupinfo', '.jid', '.groupjid'], 'ℹ️'],
    [['.owner', '.creator'], '👑'],
    [['.ban', '.unban', '.kick', '.warn', '.warnings'], '🚫'],
    [['.mute', '.unmute', '.abrir', '.cerrar', '.open', '.close', '.promote', '.demote'], '🛡️'],
    [['.antilink', '.antitag', '.modoadmin', '.welcome', '.setwelcome', '.setbye'], '🔒'],
    [['.s', '.sticker', '.crop', '.brat', '.attp', '.emojimix', '.removebg', '.remini'], '🎨'],
    [['.hug', '.besar', '.pat', '.nom', '.poke'], '🫂'],
    [['.kiss'], '💋'],
    [['.cry', '.facepalm', '.wink'], '🥺'],
    [['.2vs2', '.4vs4', '.6vs6', '.int2', '.int4', '.int6', '.versus', '.duelo'], '⚔️'],
    [['.ppt', '.dados', '.moneda', '.ruleta', '.blackjack', '.slots', '.memoria', '.tictactoe', '.hangman', '.guess', '.trivia', '.quiz', '.truth', '.dare', '.adivina'], '🎮'],
    [['.tt', '.tiktok', '.instagram', '.igs', '.facebook'], '📥'],
    [['.tts', '.trt', '.translate'], '🗣️'],
    [['.gpt', '.gemini', '.ai', '.sora', '.imagine'], '🤖'],
    [['.metallic', '.ice', '.snow', '.impressive', '.matrix', '.light', '.neon', '.devil', '.purple', '.thunder', '.1917', '.arena', '.hacker', '.sand', '.blackpink', '.glitch', '.fire'], '✨'],
    [['.ship', '.parejas', '.pareja', '.flirt', '.compliment', '.piropo', '.insult', '.simp', '.stupid', '.propuesta', '.divorcio'], '💞'],
    [['.tagall', '.todos', '.n', '.hidetag', '.tag', '.staff', '.admins'], '📢'],
    [['.perfil', '.rank', '.saldo', '.tienda', '.inventario', '.daily', '.work', '.mine'], '💰'],
    [['.xxnx', '.follar', '.cum', '.masturbarsef', '.masturbarsem'], '🔞'],
    [['.areact', '.autoreact'], '⚙️']
];

const USER_GROUP_DATA = path.join(__dirname, '../data/userGroupData.json');

function loadAutoReactionState() {
    try {
        if (fs.existsSync(USER_GROUP_DATA)) {
            const data = JSON.parse(fs.readFileSync(USER_GROUP_DATA));
            return typeof data.autoReaction === 'boolean' ? data.autoReaction : true;
        }
    } catch (error) {
        console.error('Error loading auto-reaction state:', error);
    }
    return true;
}

function saveAutoReactionState(state) {
    try {
        const data = fs.existsSync(USER_GROUP_DATA)
            ? JSON.parse(fs.readFileSync(USER_GROUP_DATA))
            : { groups: [], chatbot: {} };

        data.autoReaction = state;
        fs.writeFileSync(USER_GROUP_DATA, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Error saving auto-reaction state:', error);
    }
}

let isAutoReactionEnabled = loadAutoReactionState();

function getCommandName(message) {
    const content = message?.message || {};
    const text =
        content.conversation ||
        content.extendedTextMessage?.text ||
        content.imageMessage?.caption ||
        content.videoMessage?.caption ||
        content.buttonsResponseMessage?.selectedButtonId ||
        '';

    return String(text).trim().split(/\\s+/)[0].toLowerCase();
}

function getCommandEmoji(message) {
    const command = getCommandName(message);
    for (const [commands, emoji] of commandEmojiGroups) {
        if (commands.includes(command)) return emoji;
    }
    return '🖤';
}

async function addCommandReaction(sock, message) {
    try {
        if (!isAutoReactionEnabled || !message?.key?.id) return;

        const emoji = getCommandEmoji(message);
        await sock.sendMessage(message.key.remoteJid, {
            react: {
                text: emoji,
                key: message.key
            }
        });
    } catch (error) {
        console.error('Error adding command reaction:', error);
    }
}

async function handleAreactCommand(sock, chatId, message, isOwner) {
    try {
        if (!isOwner) {
            await sock.sendMessage(chatId, {
                text: '❌ This command is only available for the owner!',
                quoted: message
            });
            return;
        }

        const text =
            message.message?.conversation ||
            message.message?.extendedTextMessage?.text ||
            '';
        const action = text.trim().split(/\\s+/)[1]?.toLowerCase();

        if (action === 'on') {
            isAutoReactionEnabled = true;
            saveAutoReactionState(true);
            await sock.sendMessage(chatId, {
                text: '✅ Auto-reacciones activadas.',
                quoted: message
            });
        } else if (action === 'off') {
            isAutoReactionEnabled = false;
            saveAutoReactionState(false);
            await sock.sendMessage(chatId, {
                text: '✅ Auto-reacciones desactivadas.',
                quoted: message
            });
        } else {
            const currentState = isAutoReactionEnabled ? 'activadas' : 'desactivadas';
            await sock.sendMessage(chatId, {
                text: `Las reacciones automáticas están ${currentState}.\\n\\nUsa .areact on/off para cambiarlas.`,
                quoted: message
            });
        }
    } catch (error) {
        console.error('Error handling areact command:', error);
        await sock.sendMessage(chatId, {
            text: '❌ Error al controlar las reacciones automáticas.',
            quoted: message
        });
    }
}

module.exports = {
    addCommandReaction,
    handleAreactCommand
};
