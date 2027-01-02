const mongoose = require('mongoose');

const promoterCampaignSchema = new mongoose.Schema({
    chatId: { type: String, required: true, unique: true, index: true },
    groupName: { type: String, default: 'Grupo' },
    enabled: { type: Boolean, default: false, index: true },
    authorizedBy: { type: String, required: true },
    activatedAt: { type: Date, default: Date.now },
    nextSendAt: { type: Date, default: Date.now, index: true },
    lastSentAt: { type: Date, default: null },
    lastError: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.models.PromoterCampaign ||
    mongoose.model('PromoterCampaign', promoterCampaignSchema);
