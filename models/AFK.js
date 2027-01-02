const mongoose = require('mongoose');

const afkSchema = new mongoose.Schema({
  chatId: { type: String, required: true },
  userId: { type: String, required: true },
  reason: { type: String, default: 'Sin motivo especificado' },
  startedAt: { type: Date, required: true, default: Date.now }
}, { timestamps: true });

afkSchema.index({ chatId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.models.AFK || mongoose.model('AFK', afkSchema);
