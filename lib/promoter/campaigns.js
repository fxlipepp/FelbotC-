const fs = require('fs');
const path = require('path');
const PromoterCampaign = require('../../models/PromoterCampaign');

const INTERVAL_MS = 10 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const MEDIA_PATH = path.join(process.cwd(), 'assets', 'gifs', 'menu', 'menu.mp4');

const ADVERTISEMENT = `୨ৎ  𝙁𝙀𝙇𝘽𝙊𝙏 夜

¿Y si tu grupo tuviera un poquito de todo? ♡

*Un bot multifuncional diseñado para hacer tus grupos más entretenidos y completos.*

୨ৎ Música y multimedia.
୨ৎ Stickers e imágenes.
୨ৎ Administración de grupos.
୨ৎ Juegos y entretenimiento.
୨ৎ Actualizaciones constantes.
୨ৎ Soporte y disponibilidad 24/7.

✧ *¿Te gustaría conocerlo?*

♡ Consulta más al DM: 3117354305

୨ৎ *Grupo de pruebas del bot*

🌐 *Visita nuestra página web:*
https://fxlbot.skyultraweb.com/

_Descubre todo lo que FELBOT puede ofrecerte._ ♡`;

let promoterSocket = null;
let schedulerTimer = null;
let processing = false;
let cachedMedia = null;

function getMedia() {
    if (!cachedMedia) {
        if (!fs.existsSync(MEDIA_PATH)) {
            throw new Error('No se encontró assets/gifs/menu/menu.mp4');
        }
        cachedMedia = fs.readFileSync(MEDIA_PATH);
    }
    return cachedMedia;
}

async function sendDueCampaigns() {
    if (!promoterSocket || processing) return;
    processing = true;

    try {
        const now = new Date();
        const due = await PromoterCampaign.find({
            enabled: true,
            nextSendAt: { $lte: now }
        }).limit(25).lean();

        for (const campaign of due) {
            // Reserva atómica para evitar duplicados durante reconexiones o ticks simultáneos.
            const reserved = await PromoterCampaign.findOneAndUpdate(
                {
                    _id: campaign._id,
                    enabled: true,
                    nextSendAt: { $lte: new Date() }
                },
                {
                    $set: {
                        nextSendAt: new Date(Date.now() + INTERVAL_MS),
                        lastError: ''
                    }
                },
                { new: true }
            );

            if (!reserved) continue;

            try {
                await promoterSocket.sendMessage(campaign.chatId, {
                    video: getMedia(),
                    gifPlayback: true,
                    caption: ADVERTISEMENT
                });
                await PromoterCampaign.updateOne(
                    { _id: campaign._id },
                    { $set: { lastSentAt: new Date(), lastError: '' } }
                );
                console.log('[FELBOT PROMOTER] Publicidad enviada:', campaign.chatId);
            } catch (error) {
                await PromoterCampaign.updateOne(
                    { _id: campaign._id, enabled: true },
                    {
                        $set: {
                            nextSendAt: new Date(Date.now() + RETRY_MS),
                            lastError: String(error?.message || error).slice(0, 500)
                        }
                    }
                );
                console.error('[FELBOT PROMOTER] Falló el envío a', campaign.chatId, error?.message || error);
            }
        }
    } catch (error) {
        console.error('[FELBOT PROMOTER] Error revisando campañas:', error?.message || error);
    } finally {
        processing = false;
    }
}

function start(socket) {
    promoterSocket = socket;
    if (schedulerTimer) clearInterval(schedulerTimer);
    schedulerTimer = setInterval(() => {
        sendDueCampaigns().catch(error => console.error('[FELBOT PROMOTER] Scheduler:', error));
    }, 15000);
    schedulerTimer.unref?.();
    sendDueCampaigns().catch(error => console.error('[FELBOT PROMOTER] Inicio de campañas:', error));
}

function stop(socket) {
    if (socket && promoterSocket && socket !== promoterSocket) return;
    promoterSocket = null;
    if (schedulerTimer) clearInterval(schedulerTimer);
    schedulerTimer = null;
}

async function activate(chatId, groupName, authorizedBy) {
    const existing = await PromoterCampaign.findOne({ chatId });
    if (existing?.enabled) return { alreadyActive: true, campaign: existing };

    const campaign = await PromoterCampaign.findOneAndUpdate(
        { chatId },
        {
            $set: {
                groupName: groupName || 'Grupo',
                enabled: true,
                authorizedBy,
                activatedAt: new Date(),
                nextSendAt: new Date(),
                lastError: ''
            },
            $setOnInsert: { chatId }
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    sendDueCampaigns().catch(error => console.error('[FELBOT PROMOTER] Envío inicial:', error));
    return { alreadyActive: false, campaign };
}

async function deactivate(chatId) {
    const campaign = await PromoterCampaign.findOneAndUpdate(
        { chatId },
        { $set: { enabled: false } },
        { new: true }
    );
    return campaign;
}

async function getStatus(chatId) {
    return PromoterCampaign.findOne({ chatId }).lean();
}

async function getActiveCampaigns() {
    return PromoterCampaign.find({ enabled: true }).sort({ activatedAt: 1 }).lean();
}

module.exports = {
    ADVERTISEMENT,
    INTERVAL_MS,
    start,
    stop,
    activate,
    deactivate,
    getStatus,
    getActiveCampaigns
};
