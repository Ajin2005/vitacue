const express = require('express');
const axios = require('axios');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Update allergies
router.post('/', auth, async (req, res) => {
    try {
        const { allergies } = req.body;
        const user = await User.findByIdAndUpdate(
            req.userId,
            { allergies: allergies.map(a => a.toLowerCase().trim()) },
            { new: true }
        ).select('-password');
        res.json({ allergies: user.allergies });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get allergies
router.get('/', auth, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('allergies');
        res.json({ allergies: user.allergies || [] });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Check if medicines conflict with allergies
router.post('/check', auth, async (req, res) => {
    try {
        const { medicines } = req.body;
        const user = await User.findById(req.userId).select('allergies');
        const warnings = [];

        if (user.allergies && user.allergies.length > 0) {
            for (const med of medicines) {
                const medLower = med.toLowerCase().trim();
                let ingredients = [];

                // 1. Fetch from OpenFDA
                try {
                    // Try to fetch by brand name or generic name
                    const url = `https://api.fda.gov/drug/label.json?search=openfda.brand_name:"${encodeURIComponent(med)}"+openfda.generic_name:"${encodeURIComponent(med)}"&limit=1`;
                    const response = await axios.get(url, { timeout: 3000 }); // strict timeout so we don't hang
                    
                    if (response.data && response.data.results && response.data.results.length > 0) {
                        const drug = response.data.results[0];
                        
                        // Extract ingredients from openfda.substance_name
                        if (drug.openfda && drug.openfda.substance_name) {
                            ingredients = drug.openfda.substance_name.map(i => i.toLowerCase());
                        } else if (drug.active_ingredient && drug.active_ingredient.length > 0) {
                            // Extract from raw active_ingredient string if openfda block is missing
                            ingredients = [drug.active_ingredient[0].toLowerCase()];
                        }
                    }
                } catch (apiError) {
                    console.error(`OpenFDA fetch failed for ${med}:`, apiError.message);
                    // Silently fail and fallback to direct string matching
                }

                // 2. Add the medicine name itself to the ingredients list as a fallback
                ingredients.push(medLower);
                
                // Avoid checking duplicate terms
                const uniqueIngredientsToCheck = [...new Set(ingredients)];

                // 3. Check all ingredients against the user's allergies
                for (const ingredient of uniqueIngredientsToCheck) {
                    for (const allergy of user.allergies) {
                        // Check if the ingredient contains the allergy term or vice versa
                        if (ingredient.includes(allergy) || allergy.includes(ingredient)) {
                            
                            // Determine the warning message format based on whether it was found via FDA or exact match
                            let message = '';
                            if (ingredient === medLower) {
                                message = `⚠️ ALLERGY ALERT: "${med}" matches your allergy to "${allergy}". Consult your doctor immediately!`;
                            } else {
                                message = `⚠️ Allergy Warning: This medicine contains ${ingredient}, which you listed as an allergic substance. Please consult your doctor before taking this medicine.`;
                            }

                            // Avoid duplicate warnings for the same medicine+allergy
                            if (!warnings.find(w => w.medicine === med && w.allergy === allergy)) {
                                warnings.push({
                                    medicine: med,
                                    allergy,
                                    ingredientMatched: ingredient,
                                    message
                                });
                            }
                        }
                    }
                }
            }
        }
        res.json({ warnings, hasAllergyConflict: warnings.length > 0 });
    } catch (err) {
        console.error('Allergy check error:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
