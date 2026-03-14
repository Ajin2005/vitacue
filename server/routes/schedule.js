const express = require('express');
const Schedule = require('../models/Schedule');
const auth = require('../middleware/auth');

const router = express.Router();

// Get today's schedule
router.get('/today', auth, async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const schedules = await Schedule.find({
            userId: req.userId,
            isActive: true,
            startDate: { $lte: today },
            endDate: { $gte: today }
        });
        res.json(schedules);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get all active schedules
router.get('/', auth, async (req, res) => {
    try {
        const schedules = await Schedule.find({ userId: req.userId, isActive: true }).sort({ startDate: -1 });
        res.json(schedules);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
