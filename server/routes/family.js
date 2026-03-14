const express = require('express');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Add family contact
router.post('/add', auth, async (req, res) => {
    try {
        const { name, email, phone, relationship } = req.body;
        const user = await User.findByIdAndUpdate(
            req.userId,
            { $push: { familyContacts: { name, email, phone, relationship } } },
            { new: true }
        ).select('-password');
        res.json(user.familyContacts);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get family contacts
router.get('/', auth, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('familyContacts');
        res.json(user.familyContacts);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Remove family contact
router.delete('/:contactId', auth, async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.userId,
            { $pull: { familyContacts: { _id: req.params.contactId } } },
            { new: true }
        ).select('-password');
        res.json(user.familyContacts);
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
