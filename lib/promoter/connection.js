const pino = require('pino');
const Session = require('../../models/session');
const { useMongoAuthState } = require('../mongoAuthState');
const campaigns = require('./campaigns');

let socket = null;
let startPromise = null;
let retryTimer = null;
let reconnectAttempts = 0;
let currentStatus = 'disconnected';
let lastError = '';
let linkedNumber = '';
let intentionalStop = false;
let baileysModule = null;

async function waitForPairingTransport(sock, timeoutMs = 15000) {
    if (sock?.ws?.readyState === 1) {
        await new Promise(resolve => setTimeout(resolve, 800));
        return;
    }

    await new Promise((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
            clearTimeout(timer);
            sock.ev.off('connection.update', onUpdate);
        };
        const finish = (error) => {
            if (settled) return;
            settled = true;
            cleanup();
            error ? reject(error) : resolve();
        };
        const onUpdate = update => {
            if (update?.connection === 'connecting' || update?.connection === 'open') {
                finish();
            } else if (update?.connection === 'close') {
                finish(new Error('Connection Closed antes de que WhatsApp habilitara la vinculación.'));
            }
        };
        const timer = setTimeout(() => {
            finish(new Error('Tiempo agotado esperando la conexión de WhatsApp para generar el pairing code.'));
        }, timeoutMs);

        sock.ev.on('connection.update', onUpdate);
        if (sock?.ws?.readyState === 1) onUpdate({ connection: 'connecting' });
    });

    await new Promise(resolve => setTimeout(resolve, 800));
}

function getStatus() {
    return {
        status: currentStatus,
        number: linkedNumber || socket?.user?.id?.split(':')[0]?.split('@')[0] || '',
        connected: currentStatus === 'open',
        lastError
    };
}

function scheduleReconnect(sourceSocket) {
    if (intentionalStop || retryTimer || !sourceSocket?.authState?.creds?.registered) return;
    const delay = Math.min(60000, 3000 * (2 ** Math.min(reconnectAttempts, 4)));
    reconnectAttempts += 1;
    retryTimer = setTimeout(() => {
        retryTimer = null;
        startSocket().catch(error => {
            lastError = String(error?.message || error);
            console.error('[FELBOT PROMOTER] Error reconectando:', lastError);
            scheduleReconnect(sourceSocket);
        });
    }, delay);
    retryTimer.unref?.();
}

async function startSocket(phoneNumber = '') {
    if (startPromise) return startPromise;
    if (socket && currentStatus !== 'disconnected') {
        if (phoneNumber && !socket.authState?.creds?.registered) {
            await waitForPairingTransport(socket);
            const code = await socket.requestPairingCode(phoneNumber);
            return { code, status: getStatus() };
        }
        return { status: getStatus() };
    }

    startPromise = (async () => {
        intentionalStop = false;
        baileysModule ||= await import('@whiskeysockets/baileys');
        const {
            default: makeWASocket,
            fetchLatestBaileysVersion,
            makeCacheableSignalKeyStore,
            DisconnectReason
        } = baileysModule;

        const auth = await useMongoAuthState('promoter');
        const { version } = await fetchLatestBaileysVersion();
        const sock = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            browser: ['Ubuntu', 'Chrome', '20.0.04'],
            auth: {
                creds: auth.state.creds,
                keys: makeCacheableSignalKeyStore(
                    auth.state.keys,
                    pino({ level: 'fatal' }).child({ level: 'fatal' })
                )
            },
            markOnlineOnConnect: true,
            syncFullHistory: false,
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 15000
        });

        socket = sock;
        currentStatus = 'connecting';
        sock.ev.on('creds.update', auth.saveCreds);

        // PROMOTER procesa exclusivamente los comandos .spam desde su propio número.
        // El FELBOT principal no interviene en campañas ni necesita estar en el grupo.
        sock.ev.on('messages.upsert', async update => {
            try {
                if (update?.type !== 'notify') return;
                const message = update.messages?.[0];
                if (!message?.message || message.key?.fromMe) return;

                const chatId = message.key?.remoteJid || '';
                if (!chatId || chatId === 'status@broadcast') return;

                let content = message.message;
                for (let i = 0; i < 5; i++) {
                    const wrapped =
                        content?.ephemeralMessage?.message ||
                        content?.viewOnceMessage?.message ||
                        content?.viewOnceMessageV2?.message ||
                        content?.viewOnceMessageV2Extension?.message;
                    if (!wrapped) break;
                    content = wrapped;
                }

                const rawText =
                    content?.conversation?.trim() ||
                    content?.extendedTextMessage?.text?.trim() ||
                    content?.imageMessage?.caption?.trim() ||
                    content?.videoMessage?.caption?.trim() ||
                    '';

                if (!/^\\.spam(?:\\s|$)/i.test(rawText)) return;

                const senderId =
                    message.key?.participant ||
                    message.participant ||
                    message.key?.participantAlt ||
                    message.participantAlt ||
                    message.key?.remoteJid;

                const { handleSpamCommand } = require('../../commands/promoter');
                await handleSpamCommand(sock, chatId, message, rawText, senderId);
            } catch (error) {
                console.error('[FELBOT PROMOTER] Error procesando comando .spam:', error?.message || error);
            }
        });

        sock.ev.on('connection.update', update => {
            const { connection, lastDisconnect } = update;
            if (connection === 'open') {
                currentStatus = 'open';
                reconnectAttempts = 0;
                linkedNumber = sock.user?.id?.split(':')[0]?.split('@')[0] || linkedNumber;
                lastError = '';
                console.log('[FELBOT PROMOTER] Conectado:', linkedNumber || 'número vinculado');
                campaigns.start(sock);
            }

            if (connection === 'close') {
                campaigns.stop(sock);
                if (socket === sock) socket = null;
                currentStatus = 'disconnected';
                const code = lastDisconnect?.error?.output?.statusCode;
                lastError = String(lastDisconnect?.error?.message || lastDisconnect?.error || 'Conexión cerrada');
                const loggedOut = code === DisconnectReason.loggedOut || code === 401;
                console.log('[FELBOT PROMOTER] Conexión cerrada:', lastError);
                if (loggedOut) {
                    Session.deleteOne({ id: 'baileys-promoter' }).catch(() => {});
                } else if (!intentionalStop && sock.authState?.creds?.registered) {
                    scheduleReconnect(sock);
                }
            }
        });

        let pairingCode = '';
        if (phoneNumber && !auth.state.creds.registered) {
            // Esperar a que el WebSocket de WhatsApp esté realmente listo antes de pedir el código.
            currentStatus = 'waiting_pairing';
            await waitForPairingTransport(sock);
            pairingCode = await sock.requestPairingCode(phoneNumber);
            if (currentStatus !== 'open') currentStatus = 'waiting_pairing';
            linkedNumber = phoneNumber;
        }

        return { code: pairingCode, status: getStatus() };
    })();

    try {
        return await startPromise;
    } catch (error) {
        lastError = String(error?.message || error);
        currentStatus = 'disconnected';
        if (socket) {
            try { socket.end?.(error); } catch {}
            socket = null;
        }
        throw error;
    } finally {
        startPromise = null;
    }
}

async function requestPairing(phoneNumber) {
    return startSocket(phoneNumber);
}

async function autoStart() {
    try {
        const saved = await Session.findOne({ id: 'baileys-promoter' }).lean();
        if (!saved?.data?.creds?.registered) {
            console.log('[FELBOT PROMOTER] Sin sesión vinculada; espera .subbot número');
            return false;
        }
        await startSocket();
        return true;
    } catch (error) {
        lastError = String(error?.message || error);
        console.error('[FELBOT PROMOTER] No se pudo iniciar:', lastError);
        return false;
    }
}

async function logout() {
    intentionalStop = true;
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    campaigns.stop(socket);
    const oldSocket = socket;
    socket = null;
    currentStatus = 'disconnected';
    linkedNumber = '';
    if (oldSocket) {
        try { await oldSocket.logout(); } catch {
            try { oldSocket.end?.(new Error('Promoter logout')); } catch {}
        }
    }
    await Session.deleteOne({ id: 'baileys-promoter' });
    return true;
}

module.exports = { requestPairing, autoStart, getStatus, logout };
