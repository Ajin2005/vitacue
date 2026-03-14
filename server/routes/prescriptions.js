const express = require('express');
const Prescription = require('../models/Prescription');
const Schedule = require('../models/Schedule');
const DoseLog = require('../models/DoseLog');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Helper to get a generic stock image based on medicine name/form
const getMedicineImage = (name, dosage, instructions) => {
    const text = `${name} ${dosage} ${instructions}`.toLowerCase();
    if (text.includes('syrup') || text.includes('liquid') || text.includes('ml')) {
        return 'https://cdn-icons-png.flaticon.com/512/3063/3063234.png'; // Syrup bottle
    } else if (text.includes('capsule') || text.includes('cap')) {
        return 'https://cdn-icons-png.flaticon.com/512/822/822103.png'; // Capsule
    } else if (text.includes('inhaler') || text.includes('puff')) {
        return 'https://cdn-icons-png.flaticon.com/512/3253/3253165.png'; // Inhaler
    } else if (text.includes('drop') || text.includes('eye')) {
        return 'https://cdn-icons-png.flaticon.com/512/3855/3855605.png'; // Eye/Ear drops
    } else if (text.includes('cream') || text.includes('gel') || text.includes('ointment')) {
        return 'https://cdn-icons-png.flaticon.com/512/2864/2864010.png'; // Tube
    } else if (text.includes('injection') || text.includes('pen') || text.includes('insulin')) {
        return 'https://cdn-icons-png.flaticon.com/512/3063/3063286.png'; // Syringe
    }
    return 'https://cdn-icons-png.flaticon.com/512/2522/2522104.png'; // Standard Tablet as fallback
};

// Create prescription (from OCR or manual)
router.post('/', auth, async (req, res) => {
    try {
        const { doctorName, diagnosis, medicines, entryMethod, imageUrl } = req.body;
        
        // Pre-process medicines to assign imageUrls BEFORE saving the prescription
        const processedMedicines = medicines.map(med => ({
            ...med,
            imageUrl: getMedicineImage(med.name, med.dosage, med.instructions)
        }));

        const prescription = new Prescription({
            userId: req.userId, doctorName, diagnosis, medicines: processedMedicines, entryMethod, imageUrl
        });
        await prescription.save();

        // Auto-generate schedules
        const schedules = [];
        for (const med of processedMedicines) {
            const startDate = new Date();
            const endDate = new Date();
            endDate.setDate(endDate.getDate() + (med.duration || 7));
            const timesPerDay = med.times?.length || 1;
            const totalDoses = timesPerDay * (med.duration || 7);

            const schedule = new Schedule({
                userId: req.userId,
                prescriptionId: prescription._id,
                medicineName: med.name,
                dosage: med.dosage,
                times: med.times || ['morning'],
                scheduledTimes: med.scheduledTimes || [],
                startDate, endDate,
                totalDoses,
                remainingDoses: totalDoses,
                instructions: med.instructions,
                imageUrl: med.imageUrl,
                drugImages: med.drugImages || undefined
            });
            await schedule.save();
            schedules.push(schedule);

            // Create dose logs for each day/time
            for (let d = 0; d < (med.duration || 7); d++) {
                const scheduledDate = new Date(startDate);
                scheduledDate.setDate(scheduledDate.getDate() + d);

                if (med.scheduledTimes && med.scheduledTimes.length > 0) {
                    // Use specific HH:MM times if provided
                    for (const st of med.scheduledTimes) {
                        const doseLog = new DoseLog({
                            userId: req.userId,
                            scheduleId: schedule._id,
                            medicineName: med.name,
                            dosage: med.dosage,
                            specificTime: st,
                            scheduledDate,
                            imageUrl: med.imageUrl,
                            drugImages: med.drugImages ? { tablet: med.drugImages.tablet, strip: med.drugImages.strip, packaging: med.drugImages.packaging, source: med.drugImages.source } : undefined
                        });
                        await doseLog.save();
                    }
                } else {
                    // Fallback to generic times (morning, etc.)
                    for (const time of (med.times || ['morning'])) {
                        const doseLog = new DoseLog({
                            userId: req.userId,
                            scheduleId: schedule._id,
                            medicineName: med.name,
                            dosage: med.dosage,
                            scheduledTime: time,
                            scheduledDate,
                            imageUrl: med.imageUrl,
                            drugImages: med.drugImages ? { tablet: med.drugImages.tablet, strip: med.drugImages.strip, packaging: med.drugImages.packaging, source: med.drugImages.source } : undefined
                        });
                        await doseLog.save();
                    }
                }
            }
        }
        // Save again not needed here anymore, removing it.

        // Check allergies
        const user = await User.findById(req.userId);
        const allergyWarnings = [];
        if (user.allergies && user.allergies.length > 0) {
            for (const med of medicines) {
                const medNameLower = med.name.toLowerCase();
                for (const allergy of user.allergies) {
                    if (medNameLower.includes(allergy.toLowerCase()) || allergy.toLowerCase().includes(medNameLower)) {
                        allergyWarnings.push({
                            medicine: med.name,
                            allergy: allergy,
                            message: `WARNING: ${med.name} may contain or be related to ${allergy}, which you are allergic to!`
                        });
                    }
                }
            }
        }

        res.status(201).json({ prescription, schedules, allergyWarnings });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get all prescriptions
router.get('/', auth, async (req, res) => {
    try {
        const prescriptions = await Prescription.find({ userId: req.userId }).sort({ createdAt: -1 });
        res.json(prescriptions);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get medicine history (stopped/completed medicines) — MUST be before /:id
router.get('/history/all', auth, async (req, res) => {
    try {
        const stoppedSchedules = await Schedule.find({
            userId: req.userId,
            $or: [{ isActive: false }, { endDate: { $lt: new Date() } }]
        }).sort({ stoppedAt: -1, endDate: -1 });

        const history = stoppedSchedules.map(s => ({
            _id: s._id,
            medicineName: s.medicineName,
            dosage: s.dosage,
            startDate: s.startDate,
            endDate: s.stoppedAt || s.endDate,
            stoppedAt: s.stoppedAt,
            wasStopped: !!s.stoppedAt,
            durationDays: Math.ceil(((s.stoppedAt || s.endDate) - s.startDate) / (1000 * 60 * 60 * 24)),
            instructions: s.instructions,
            times: s.times
        }));

        res.json(history);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get single prescription
router.get('/:id', auth, async (req, res) => {
    try {
        const prescription = await Prescription.findOne({ _id: req.params.id, userId: req.userId });
        if (!prescription) return res.status(404).json({ message: 'Not found' });
        res.json(prescription);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Stop/discontinue a medicine
router.put('/:id/medicines/:medName/stop', auth, async (req, res) => {
    try {
        const prescription = await Prescription.findOne({ _id: req.params.id, userId: req.userId });
        if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

        const medName = decodeURIComponent(req.params.medName);
        const med = prescription.medicines.find(m => m.name === medName && m.isActive !== false);
        if (!med) return res.status(404).json({ message: 'Active medicine not found' });

        // Mark medicine as stopped in prescription
        med.isActive = false;
        med.stoppedAt = new Date();
        await prescription.save();

        // Mark schedule as stopped
        await Schedule.updateMany(
            { prescriptionId: prescription._id, medicineName: medName, isActive: true, userId: req.userId },
            { $set: { isActive: false, stoppedAt: new Date() } }
        );

        // Cancel future dose logs
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        await DoseLog.deleteMany({
            userId: req.userId,
            medicineName: medName,
            scheduledDate: { $gt: today },
            status: 'pending'
        });

        res.json({ message: `${medName} has been stopped.`, medicine: med });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
