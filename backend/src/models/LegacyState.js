const mongoose = require('mongoose');

const legacyStateSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true },
  scope: { type: String, enum: ['global', 'user'], required: true },
  owner: { type: String, required: true, default: 'global' },
  value: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true, minimize: false });

legacyStateSchema.index({ key: 1, scope: 1, owner: 1 }, { unique: true });
module.exports = mongoose.model('LegacyState', legacyStateSchema);
