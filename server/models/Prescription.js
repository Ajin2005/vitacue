const mongoose = require('mongoose');

const medicineItemSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    dosage: { type: String, required: true },
    frequency: { type: String, default: 'Once daily' },
    times: [{ type: String, enum: ['morning', 'afternoon', 'evening', 'night'] }],
    scheduledTimes: [{ type: String }],  // e.g. ["08:00", "14:00", "21:00"]
    duration: { type: Number, default: 7 },
    instructions: { type: String },
    imageUrl: { type: String },
    isActive: { type: Boolean, default: true },
    stoppedAt: { type: Date }
});

const prescriptionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctorName: { type: String, trim: true },
    diagnosis: { type: String, trim: true },
    imageUrl: { type: String },
    entryMethod: { type: String, enum: ['scan', 'manual'], default: 'manual' },
    medicines: [medicineItemSchema],
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Prescription', prescriptionSchema);
