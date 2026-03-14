const express = require('express');
const auth = require('../middleware/auth');
const drugData = require('../data/drugInteractions.json');

const router = express.Router();

// Check drug interactions
router.post('/check', auth, async (req, res) => {
    try {
        const { medicines } = req.body; // array of medicine names
        const warnings = [];
        const meds = medicines.map(m => m.toLowerCase().trim());

        for (let i = 0; i < meds.length; i++) {
            for (let j = i + 1; j < meds.length; j++) {
                for (const interaction of drugData.interactions) {
                    const d1 = interaction.drug1.toLowerCase();
                    const d2 = interaction.drug2.toLowerCase();
                    if (
                        (meds[i].includes(d1) && meds[j].includes(d2)) ||
                        (meds[i].includes(d2) && meds[j].includes(d1))
                    ) {
                        warnings.push({
                            drug1: medicines[i],
                            drug2: medicines[j],
                            severity: interaction.severity,
                            description: interaction.description
                        });
                    }
                }
            }
        }
        res.json({ warnings, hasInteractions: warnings.length > 0 });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
