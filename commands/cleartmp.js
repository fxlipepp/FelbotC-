const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../lib/isOwner');

// Solo se limpia el contenido de ./tmp y ./temp. Nunca se recorren enlaces simbólicos.
function getSafeCleanupTargets() {
    const root = process.cwd();
    return [path.join(root, 'tmp'), path.join(root, 'temp')];
}

function formatSize(bytes) {
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return bytes + ' bytes';
}

function clearDirectory(dirPath) {
    const root = process.cwd();
    const resolvedTarget = path.resolve(dirPath);
    const baseName = path.basename(resolvedTarget);

    // Lista permitida estricta: únicamente tmp/temp directamente en la raíz.
    if (!['tmp', 'temp'].includes(baseName) || path.dirname(resolvedTarget) !== root) {
        return { success: false, message: 'Ruta rechazada por seguridad.', count: 0, size: 0, failures: 1 };
    }

    let rootStat;
    try {
        rootStat = fs.lstatSync(resolvedTarget);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return { success: true, message: 'No existía ' + baseName + '.', count: 0, size: 0, failures: 0 };
        }
        return { success: false, message: 'No se pudo revisar ' + baseName + ': ' + error.message, count: 0, size: 0, failures: 1 };
    }

    // Rechaza la carpeta raíz si es un enlace simbólico o no es un directorio.
    if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
        return { success: false, message: 'Se omitió ' + baseName + ': no es una carpeta normal.', count: 0, size: 0, failures: 1 };
    }

    let deletedFiles = 0;
    let deletedDirectories = 0;
    let deletedSize = 0;
    const errors = [];

    function cleanContents(currentDir) {
        let entries;
        try {
            entries = fs.readdirSync(currentDir);
        } catch (error) {
            errors.push(path.relative(root, currentDir) + ': ' + error.message);
            return;
        }

        for (const name of entries) {
            const targetPath = path.join(currentDir, name);
            try {
                // lstat no sigue enlaces: si aparece uno, solo se elimina el enlace.
                const stat = fs.lstatSync(targetPath);

                if (stat.isSymbolicLink()) {
                    fs.unlinkSync(targetPath);
                    deletedFiles += 1;
                    deletedSize += stat.size;
                } else if (stat.isDirectory()) {
                    cleanContents(targetPath);
                    try {
                        fs.rmdirSync(targetPath);
                        deletedDirectories += 1;
                    } catch (error) {
                        errors.push(path.relative(root, targetPath) + ': ' + error.message);
                    }
                } else {
                    fs.unlinkSync(targetPath);
                    deletedFiles += 1;
                    deletedSize += stat.size || 0;
                }
            } catch (error) {
                errors.push(path.relative(root, targetPath) + ': ' + error.message);
            }
        }
    }

    cleanContents(resolvedTarget);

    const success = errors.length === 0;
    const summary = deletedFiles + ' archivos, ' + deletedDirectories + ' carpetas; ' + formatSize(deletedSize) + ' liberados';

    return {
        success,
        message: success
            ? 'Limpieza de ' + baseName + ': ' + summary + '.'
            : 'Limpieza parcial de ' + baseName + ': ' + summary + '. ' + errors.length + ' elemento(s) no se pudieron borrar.',
        count: deletedFiles,
        directories: deletedDirectories,
        size: deletedSize,
        failures: errors.length,
        errors: errors.slice(0, 5)
    };
}

async function clearTmpDirectory() {
    const results = getSafeCleanupTargets().map(clearDirectory);
    const success = results.every((result) => result.success);
    const totalDeleted = results.reduce((sum, result) => sum + (result.count || 0), 0);
    const totalDirectories = results.reduce((sum, result) => sum + (result.directories || 0), 0);
    const totalSize = results.reduce((sum, result) => sum + (result.size || 0), 0);
    const failures = results.reduce((sum, result) => sum + (result.failures || 0), 0);

    const details = results.map((result) => result.message).join('\n');
    const message = success
        ? '✅ Limpieza segura completada: ' + totalDeleted + ' archivos y ' + totalDirectories + ' carpetas eliminados; ' + formatSize(totalSize) + ' liberados.'
        : '⚠️ Limpieza incompleta. ' + totalDeleted + ' archivos y ' + totalDirectories + ' carpetas eliminados; ' + formatSize(totalSize) + ' liberados. ' + failures + ' elemento(s) no se pudieron limpiar.\n' + details;

    return { success, message, count: totalDeleted, directories: totalDirectories, size: totalSize, failures, results };
}

async function clearTmpCommand(sock, chatId, msg) {
    try {
        const senderId = msg.key.participant || msg.key.remoteJid;
        const isOwner = await isOwnerOrSudo(senderId, sock, chatId);

        if (!msg.key.fromMe && !isOwner) {
            await sock.sendMessage(chatId, { text: '❌ Este comando solo está disponible para el owner.' });
            return;
        }

        const result = await clearTmpDirectory();
        await sock.sendMessage(chatId, { text: result.message || '✅ Limpieza finalizada.' });
    } catch (error) {
        console.error('Error in cleartmp command:', error);
        await sock.sendMessage(chatId, { text: '❌ No se pudieron limpiar los archivos temporales.' });
    }
}

function startAutoClear() {
    clearTmpDirectory().catch((error) => console.error('[Auto Clear]', error));

    setInterval(async () => {
        try {
            const result = await clearTmpDirectory();
            if (!result.success) console.error('[Auto Clear] ' + result.message);
        } catch (error) {
            console.error('[Auto Clear] Error inesperado:', error);
        }
    }, 6 * 60 * 60 * 1000);
}

function isTestRuntime() {
    return (
        process.env.NODE_ENV === 'test' ||
        process.env.NODE_ENV === 'testing' ||
        process.argv.includes('--test') ||
        process.argv.some((arg) => /node:test|jest|mocha/.test(arg)) ||
        typeof process.env.JEST_WORKER_ID !== 'undefined'
    );
}

if (!global.__felbotAutoClearStarted && !isTestRuntime()) {
    startAutoClear();
    global.__felbotAutoClearStarted = true;
}

module.exports = clearTmpCommand;
module.exports.clearTmpDirectory = clearTmpDirectory;
module.exports.clearDirectory = clearDirectory;
module.exports.getSafeCleanupTargets = getSafeCleanupTargets;
