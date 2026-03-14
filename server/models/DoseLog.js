const mongoose = require('mongoose');

const doseLogSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule', required: true },
    medicineName: { type: String, required: true },
    dosage: { type: String },
    scheduledTime: { type: String, enum: ['morning', 'afternoon', 'evening', 'night'] },
    specificTime: { type: String }, // e.g. "08:30"
    scheduledDate: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'taken', 'missed'], default: 'pending' },
    takenAt: { type: Date },
    notes: { type: String },
    imageUrl: { type: String },
    drugImages: {
        tablet: { type: String },
        strip: { type: String },
        packaging: { type: String },
        source: { type: String }
    }
}, { timestamps: true });

module.exports = mongoose.model('DoseLog', doseLogSchema);
