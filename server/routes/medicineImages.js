const express = require('express');
const axios = require('axios');
const auth = require('../middleware/auth');

const router = express.Router();

// Simple in-memory cache to avoid repeated API calls
const imageCache = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

const DAILYMED_BASE = 'https://dailymed.nlm.nih.gov/dailymed/services/v2';
const OPENFDA_BASE = 'https://api.fda.gov/drug/label.json';

// Clean medicine name for API search (remove dosage numbers, extra chars)
const cleanDrugName = (name) => {
    if (!name) return '';
    return name
        .replace(/\d+\s*(mg|ml|mcg|g|iu|units?|tablets?|capsules?|caps?)/gi, '')
        .replace(/[^a-zA-Z\s-]/g, '')
        .trim()
        .split(/\s+/)[0]; // Take the first word (generic name)
};

// Extract just the generic/active ingredient name
const extractGenericName = (name) => {
    if (!name) return '';
    // Remove common brand suffixes, dosage info
    return name
        .replace(/\b(tablets?|capsules?|caps?|syrup|liquid|injection|cream|gel|ointment|drops?|suspension|solution|powder|inhaler|spray)\b/gi, '')
        .replace(/\d+\s*(mg|ml|mcg|g|kg|iu|units?)\b/gi, '')
        .replace(/[^a-zA-Z\s-]/g, '')
        .trim();
};

// Categorize images based on filename patterns
const categorizeImage = (filename) => {
    const lower = filename.toLowerCase();
    if (lower.includes('box') || lower.includes('carton') || lower.includes('package') || lower.includes('label') || lower.includes('container')) {
        return 'packaging';
    }
    if (lower.includes('blister') || lower.includes('strip') || lower.includes('foil')) {
        return 'strip';
    }
    // Default to tablet image
    return 'tablet';
};

// Try to match a specific dosage in the image name
const matchesDosage = (imageName, dosage) => {
    if (!dosage) return false;
    const dosageLower = dosage.toLowerCase().replace(/\s+/g, '');
    const imageNameLower = imageName.toLowerCase().replace(/\s+/g, '');
    return imageNameLower.includes(dosageLower);
};

/**
 * Look up images for a single medicine from DailyMed
 */
const lookupMedicineImages = async (medicineName, dosage) => {
    const cacheKey = `${medicineName}|${dosage || ''}`.toLowerCase();

    // Check cache
    if (imageCache.has(cacheKey)) {
        const cached = imageCache.get(cacheKey);
        if (Date.now() - cached.timestamp < CACHE_TTL) {
            return cached.data;
        }
        imageCache.delete(cacheKey);
    }

    const result = {
        medicineName,
        dosage: dosage || '',
        images: { tablet: null, strip: null, packaging: null, all: [] },
        source: null,
        splTitle: null,
        setId: null
    };

    try {
        // Step 1: Search DailyMed for the drug
        const genericName = extractGenericName(medicineName);
        const searchName = cleanDrugName(medicineName);

        let setId = null;
        let splTitle = null;

        // Try full name first, then generic name, then cleaned name
        const searchTerms = [medicineName, genericName, searchName].filter(Boolean);

        for (const term of searchTerms) {
            if (setId) break;
            try {
                const splRes = await axios.get(`${DAILYMED_BASE}/spls.json`, {
                    params: { drug_name: term, pagesize: 5 },
                    timeout: 8000
                });

                if (splRes.data?.data?.length > 0) {
                    // Try to find SPL that best matches the dosage
                    let bestMatch = splRes.data.data[0];
                    if (dosage) {
                        const dosageMatch = splRes.data.data.find(s =>
                            s.title && s.title.toLowerCase().includes(dosage.toLowerCase().replace(/\s+/g, ''))
                        );
                        if (dosageMatch) bestMatch = dosageMatch;
                    }
                    setId = bestMatch.setid;
                    splTitle = bestMatch.title;
                }
            } catch (searchErr) {
                console.log(`DailyMed search failed for "${term}":`, searchErr.message);
            }
        }

        // Step 1b: If DailyMed search failed, try OpenFDA to find the set_id
        if (!setId) {
            try {
                const fdaRes = await axios.get(OPENFDA_BASE, {
                    params: {
                        search: `openfda.generic_name:"${extractGenericName(medicineName)}"`,
                        limit: 1
                    },
                    timeout: 8000
                });

                if (fdaRes.data?.results?.[0]?.openfda?.spl_set_id?.[0]) {
                    setId = fdaRes.data.results[0].openfda.spl_set_id[0];
                    splTitle = fdaRes.data.results[0]?.openfda?.brand_name?.[0] || medicineName;
                }
            } catch (fdaErr) {
                console.log(`OpenFDA fallback failed for "${medicineName}":`, fdaErr.message);
            }
        }

        if (!setId) {
            // No images found from any source
            imageCache.set(cacheKey, { data: result, timestamp: Date.now() });
            return result;
        }

        // Step 2: Fetch images from DailyMed media endpoint
        result.setId = setId;
        result.splTitle = splTitle;
        result.source = 'DailyMed (NIH/NLM)';

        const mediaRes = await axios.get(`${DAILYMED_BASE}/spls/${setId}/media.json`, {
            timeout: 8000
        });

        if (mediaRes.data?.data?.media?.length > 0) {
            const allMedia = mediaRes.data.data.media.filter(m =>
                m.mime_type && m.mime_type.startsWith('image/')
            );

            result.images.all = allMedia.map(m => ({
                url: m.url,
                name: m.name,
                category: categorizeImage(m.name),
                matchesDosage: matchesDosage(m.name, dosage)
            }));

            // Prioritize images that match the specific dosage
            const dosageMatches = result.images.all.filter(img => img.matchesDosage);
            const imagesToUse = dosageMatches.length > 0 ? dosageMatches : result.images.all;

            // Assign by category
            result.images.tablet = (imagesToUse.find(img => img.category === 'tablet') || imagesToUse[0])?.url || null;
            result.images.strip = imagesToUse.find(img => img.category === 'strip')?.url || null;
            result.images.packaging = imagesToUse.find(img => img.category === 'packaging')?.url || null;

            // If we only have uncategorized images, assign the first few
            if (!result.images.tablet && allMedia.length > 0) {
                result.images.tablet = allMedia[0]?.url;
            }
            if (!result.images.strip && allMedia.length > 1) {
                result.images.strip = allMedia[1]?.url;
            }
            if (!result.images.packaging && allMedia.length > 2) {
                result.images.packaging = allMedia[2]?.url;
            }
        }
    } catch (err) {
        console.error(`Medicine image lookup failed for "${medicineName}":`, err.message);
    }

    // Cache the result
    imageCache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
};

// GET /api/medicine-images/lookup?name=<drug_name>&dosage=<dosage>
router.get('/lookup', auth, async (req, res) => {
    try {
        const { name, dosage } = req.query;
        if (!name) return res.status(400).json({ message: 'Medicine name is required' });

        const result = await lookupMedicineImages(name, dosage);
        res.json(result);
    } catch (err) {
        res.status(500).json({ message: 'Image lookup failed', error: err.message });
    }
});

// POST /api/medicine-images/batch — Look up images for multiple medicines
router.post('/batch', auth, async (req, res) => {
    try {
        const { medicines } = req.body;
        if (!medicines || !Array.isArray(medicines)) {
            return res.status(400).json({ message: 'medicines array is required' });
        }

        // Look up in parallel (max 5 concurrent)
        const results = [];
        const batchSize = 5;
        for (let i = 0; i < medicines.length; i += batchSize) {
            const batch = medicines.slice(i, i + batchSize);
            const batchResults = await Promise.all(
                batch.map(m => lookupMedicineImages(m.name, m.dosage))
            );
            results.push(...batchResults);
        }

        res.json({ results });
    } catch (err) {
        res.status(500).json({ message: 'Batch image lookup failed', error: err.message });
    }
});

module.exports = router;
module.exports.lookupMedicineImages = lookupMedicineImages;
