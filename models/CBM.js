const mongoose = require('mongoose');

const cbmSchema = new mongoose.Schema({
  chatId: { type: String, required: true, index: true },
  playerId: { type: String, required: true },
  playerAltId: { type: String, default: null },
  participants: { type: [String], required: true },
  choices: {
    besar: { type: String, default: null },
    coger: { type: String, default: null },
    matar: { type: String, default: null }
  },
  status: { type: String, enum: ['active', 'completed', 'expired'], default: 'active', index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
}, { timestamps: true });

module.exports = mongoose.models.CBM || mongoose.model('CBM', cbmSchema);
