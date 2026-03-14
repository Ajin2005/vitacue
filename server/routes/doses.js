const express = require('express');
const DoseLog = require('../models/DoseLog');
const Schedule = require('../models/Schedule');
const User = require('../models/User');
const { sendNotification } = require('../config/firebase');
const auth = require('../middleware/auth');

const router = express.Router();

// Log dose (taken or missed)
router.post('/log', auth, async (req, res) => {
    try {
        const { doseLogId, status } = req.body;
        const doseLog = await DoseLog.findOne({ _id: doseLogId, userId: req.userId });
        if (!doseLog) return res.status(404).json({ message: 'Dose log not found' });

        doseLog.status = status;
        if (status === 'taken') doseLog.takenAt = new Date();
        await doseLog.save();

        // Update remaining doses in schedule
        if (status === 'taken') {
            await Schedule.findByIdAndUpdate(doseLog.scheduleId, { $inc: { remainingDoses: -1 } });
        }

        // --- Firebase Cloud Messaging Notification ---
        try {
            const user = await User.findById(req.userId).select('name caregiverFcmToken');
            if (user && user.caregiverFcmToken) {
                let title = '';
                let body = '';
                if (status === 'taken') {
                    title = 'Medicine Update';
                    body = `Patient ${user.name} has taken the prescribed medicine ${doseLog.medicineName}.`;
                } else if (status === 'missed') {
                    title = 'Medicine Alert';
                    body = `Patient ${user.name} has NOT taken the prescribed medicine ${doseLog.medicineName}.`;
                }

                if (title && body) {
                    // Send push notification without waiting for it to finish
                    sendNotification(user.caregiverFcmToken, title, body).catch(e => console.error('FCM Async Error:', e));
                }
            }
        } catch (fcmError) {
            console.error('Failed to process caregiver notification logic:', fcmError);
        }

        res.json(doseLog);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get today's doses
router.get('/today', auth, async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const doses = await DoseLog.find({
            userId: req.userId,
            scheduledDate: { $gte: today, $lt: tomorrow }
        }).sort({ scheduledTime: 1 });
        res.json(doses);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get adherence stats
router.get('/adherence', auth, async (req, res) => {
    try {
        const totalDoses = await DoseLog.countDocuments({ userId: req.userId, status: { $ne: 'pending' } });
        const takenDoses = await DoseLog.countDocuments({ userId: req.userId, status: 'taken' });
        const missedDoses = await DoseLog.countDocuments({ userId: req.userId, status: 'missed' });
        const pendingDoses = await DoseLog.countDocuments({ userId: req.userId, status: 'pending' });

        const adherenceScore = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 100;

        // Weekly breakdown
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weeklyLogs = await DoseLog.find({
            userId: req.userId,
            scheduledDate: { $gte: weekAgo },
            status: { $ne: 'pending' }
        }).sort({ scheduledDate: 1 });

        const dailyBreakdown = {};
        weeklyLogs.forEach(log => {
            const day = log.scheduledDate.toISOString().split('T')[0];
            if (!dailyBreakdown[day]) dailyBreakdown[day] = { taken: 0, missed: 0, total: 0 };
            dailyBreakdown[day].total++;
            if (log.status === 'taken') dailyBreakdown[day].taken++;
            else dailyBreakdown[day].missed++;
        });

        res.json({ adherenceScore, totalDoses, takenDoses, missedDoses, pendingDoses, dailyBreakdown });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get dose history
router.get('/history', auth, async (req, res) => {
    try {
        const doses = await DoseLog.find({ userId: req.userId, status: { $ne: 'pending' } })
            .sort({ scheduledDate: -1 })
            .limit(50);
        res.json(doses);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
