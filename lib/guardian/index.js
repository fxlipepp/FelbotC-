'use strict';

const chalk = require('chalk');

const DEFAULT_MAX_RSS_MB = 900;
const DEFAULT_CHECK_INTERVAL_MS = 30_000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let started = false;
let shuttingDown = false;
let socket = null;
let storeRef = null;
let mongooseRef = null;
let memoryTimer = null;
let healthTimer = null;
let highMemorySamples = 0;
let lastEventLoopCheck = Date.now();

function log(level, message, details) {
    const tones = {
        info: chalk.hex('#35d7ff'),
        warn: chalk.hex('#ff4fd8'),
        error: chalk.hex('#ff4f87'),
        log: chalk.hex('#8be9fd')
    };
    const tone = tones[level] || tones.log;
    const prefix = chalk.bold.hex('#35d7ff')('夜') + chalk.hex('#ff4fd8')('  FELBOT GUARDIAN');
    const label = tone(' › ');
    if (details) console[level](prefix + label + message, details);
    else console[level](prefix + label + message);
}

function start(options = {}) {
    if (started) return;
    started = true;
    mongooseRef = options.mongoose || null;
    storeRef = options.store || null;

    const interval = Number(process.env.GUARDIAN_CHECK_INTERVAL_MS) || DEFAULT_CHECK_INTERVAL_MS;
    const maxRssMb = Number(process.env.GUARDIAN_MAX_RSS_MB) || DEFAULT_MAX_RSS_MB;

    if (mongooseRef?.connection) {
        mongooseRef.connection.on('disconnected', () => log('warn', 'MongoDB desconectado; Mongoose intentará recuperar la conexión.'));
        mongooseRef.connection.on('reconnected', () => log('info', 'MongoDB volvió a conectarse.'));
        mongooseRef.connection.on('error', (error) => log('error', 'Error de MongoDB:', error?.message || error));
    }

    memoryTimer = setInterval(() => {
        const memory = process.memoryUsage();
        const rssMb = memory.rss / 1024 / 1024;

        if (rssMb >= maxRssMb) {
            highMemorySamples += 1;
            log('warn', `RAM elevada: ${rssMb.toFixed(0)} MB (límite ${maxRssMb} MB; muestra ${highMemorySamples}/3).`);

            if (highMemorySamples >= 3 && process.env.GUARDIAN_RESTART_ON_MEMORY_LIMIT !== 'false') {
                log('error', 'Se alcanzó el límite de RAM durante tres comprobaciones. Solicitando reinicio al supervisor del panel.');
                requestExit(1);
            }
        } else {
            highMemorySamples = 0;
        }

        if (global.gc && process.env.GUARDIAN_FORCE_GC === 'true') {
            try { global.gc(); } catch (error) { log('warn', 'No se pudo ejecutar GC:', error.message); }
        }
    }, interval);
    memoryTimer.unref?.();

    healthTimer = setInterval(() => {
        const now = Date.now();
        const expected = interval;
        const drift = now - lastEventLoopCheck - expected;
        lastEventLoopCheck = now;

        if (drift > 10_000) {
            log('warn', `El event loop tuvo una demora aproximada de ${drift} ms.`);
        }

        if (mongooseRef?.connection && mongooseRef.connection.readyState === 0) {
            log('warn', 'MongoDB está desconectado. Esperando la reconexión automática de Mongoose.');
        }
    }, interval);
    healthTimer.unref?.();

    process.on('uncaughtException', (error) => {
        log('error', 'Excepción no controlada; el proceso se cerrará para que OrbitX pueda reiniciarlo.', error?.stack || error);
        requestExit(1);
    });

    process.on('unhandledRejection', (reason) => {
        log('error', 'Promesa rechazada sin manejar; se reiniciará el proceso para evitar quedar en estado inconsistente:', reason?.stack || reason);
        requestExit(1);
    });

    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));

    log('info', `Activo. Monitor cada ${interval} ms; límite RAM ${maxRssMb} MB.`);
}

async function connectMongoWithRetry(mongoose) {
    const uri = process.env.MONGO_URI;
    if (!uri) {
        log('warn', 'MONGO_URI no está configurada. Se omite la conexión inicial a MongoDB.');
        return false;
    }

    let attempt = 0;
    while (!shuttingDown) {
        if (mongoose.connection.readyState === 1) return true;

        try {
            await mongoose.connect(uri, {
                serverSelectionTimeoutMS: 10_000,
                connectTimeoutMS: 10_000,
                heartbeatFrequencyMS: 10_000
            });
            log('info', 'MongoDB conectado.');
            return true;
        } catch (error) {
            attempt += 1;
            const base = Math.min(60_000, 3_000 * (2 ** Math.min(attempt - 1, 4)));
            const delay = base + Math.floor(Math.random() * 1_000);
            log('error', `MongoDB no disponible (intento ${attempt}). Nuevo intento en ${Math.ceil(delay / 1000)} s: ${error.message}`);
            await wait(delay);
        }
    }

    return false;
}

function setSocket(nextSocket) {
    socket = nextSocket || null;
}

function setWhatsAppState(state) {
    if (!state) return;
    const labels = {
        open: 'WhatsApp conectado',
        connecting: 'Conectando con WhatsApp',
        close: 'Conexión de WhatsApp cerrada',
        qr: 'Código QR disponible'
    };
    log(state === 'open' ? 'info' : 'warn', labels[state] || `Estado de WhatsApp: ${state}`);
}

function isShuttingDown() {
    return shuttingDown;
}

function requestExit(code = 1) {
    if (shuttingDown) return;
    shuttingDown = true;

    const forceExit = setTimeout(() => process.exit(code), 5_000);
    forceExit.unref?.();

    Promise.resolve()
        .then(async () => {
            if (memoryTimer) clearInterval(memoryTimer);
            if (healthTimer) clearInterval(healthTimer);
            try { storeRef?.writeToFile?.(); } catch (error) { log('error', 'No se pudo guardar el store:', error.message); }
            try { socket?.end?.(new Error('Felbot Guardian shutdown')); } catch (error) { log('warn', 'Error cerrando el socket:', error.message); }
            try {
                if (mongooseRef?.connection?.readyState) await mongooseRef.disconnect();
            } catch (error) {
                log('warn', 'Error cerrando MongoDB:', error.message);
            }
        })
        .finally(() => {
            clearTimeout(forceExit);
            process.exit(code);
        });
}

function shutdown(signal) {
    if (shuttingDown) return;
    log('info', `Señal ${signal} recibida. Cerrando Felbot de forma controlada.`);
    requestExit(0);
}

module.exports = {
    start,
    connectMongoWithRetry,
    setSocket,
    setWhatsAppState,
    isShuttingDown
};
