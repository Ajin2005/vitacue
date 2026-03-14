const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', required: true },
    medicineName: { type: String, required: true },
    dosage: { type: String, required: true },
    times: [{ type: String, enum: ['morning', 'afternoon', 'evening', 'night'] }],
    scheduledTimes: [{ type: String }],  // e.g. ["08:00", "14:00"]
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    totalDoses: { type: Number, required: true },
    remainingDoses: { type: Number, required: true },
    isActive: { type: Boolean, default: true },
    stoppedAt: { type: Date },
    instructions: { type: String },
    imageUrl: { type: String },
    drugImages: {
        tablet: { type: String },
        strip: { type: String },
        packaging: { type: String },
        all: [{ url: String, name: String, category: String }],
        source: { type: String }
    }
}, { timestamps: true });

module.exports = mongoose.model('Schedule', scheduleSchema);
