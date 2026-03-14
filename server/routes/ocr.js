const express = require('express');
const multer = require('multer');
const Groq = require('groq-sdk');
const auth = require('../middleware/auth');
const { lookupMedicineImages } = require('./medicineImages');

const router = express.Router();
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit



router.post('/analyze', auth, upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No image uploaded' });
        }
        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({ message: 'Server is missing Groq API Key configuration' });
        }

        const groq = new Groq({
            apiKey: process.env.GROQ_API_KEY
        });

        const base64Image = req.file.buffer.toString('base64');
        const mimeType = req.file.mimetype;
        const dataUrl = `data:${mimeType};base64,${base64Image}`;

        const chatCompletion = await groq.chat.completions.create({
            messages: [
                {
                    role: "system",
                    content: `You are an expert pharmacist AI reading a medical prescription.
Your only job is to extract the list of prescribed medicines.
Respond ONLY with a valid JSON array of objects representing the medicines found.
Do not wrap it in markdown block quotes. Just the raw JSON array.
If you cannot read anything, return an empty array [].

EACH OBJECT SHOULD HAVE THE FOLLOWING EXACT KEYS:
"name" (string, the name of the medicine)
"dosage" (string, the dosage size like "5mg", "10ml", "1 tablet")
"frequency" (string, select ONE of the following exactly based on instructions: "Once daily", "Twice daily", "Three times daily", "As needed")
"duration" (number, integer representing number of days to take it, extract from image or default to 7)
"instructions" (string, like "Take after meals", "Take empty stomach", etc)`
                },
                {
                    role: "user",
                    content: [
                        { type: "text", text: "Please extract the medicines from this prescription." },
                        {
                            type: "image_url",
                            image_url: {
                                url: dataUrl,
                            },
                        },
                    ],
                }
            ],
            model: "meta-llama/llama-4-scout-17b-16e-instruct",
            temperature: 0.1, // Low temp for maximum accuracy
            max_tokens: 1024,
            top_p: 1,
            stream: false,
        });

        const jsonStr = chatCompletion.choices[0]?.message?.content?.trim();
        let extractedMedicines = [];
        
        try {
            // Sometimes the model formats it with markdown despite instructions
            const cleanedStr = jsonStr.replace(/^```json/, '').replace(/```$/, '').trim();
            extractedMedicines = JSON.parse(cleanedStr);
        } catch (parseError) {
            console.error("Failed to parse Groq OCR JSON:", jsonStr);
            return res.status(500).json({ message: 'Failed to parse AI response into JSON', rawResponse: jsonStr });
        }

        // Auto-enrich each medicine with real drug images from DailyMed
        console.log(`[OCR] Fetching drug images for ${extractedMedicines.length} medicine(s)...`);
        try {
            const imageResults = await Promise.all(
                extractedMedicines.map(med => lookupMedicineImages(med.name, med.dosage))
            );

            // Merge image data into each medicine
            for (let i = 0; i < extractedMedicines.length; i++) {
                const imgData = imageResults[i];
                if (imgData && imgData.images) {
                    extractedMedicines[i].drugImages = {
                        tablet: imgData.images.tablet,
                        strip: imgData.images.strip,
                        packaging: imgData.images.packaging,
                        all: imgData.images.all || [],
                        source: imgData.source
                    };
                    // Also set imageUrl to the best tablet image for backward compat
                    if (imgData.images.tablet) {
                        extractedMedicines[i].imageUrl = imgData.images.tablet;
                    }
                    extractedMedicines[i].splTitle = imgData.splTitle;
                }
            }
            console.log(`[OCR] Drug images enrichment complete.`);
        } catch (imgErr) {
            console.error('[OCR] Drug image enrichment failed (non-fatal):', imgErr.message);
            // Continue without images — don't fail the OCR result
        }

        res.json({ medicines: extractedMedicines });

    } catch (error) {
        console.error("Groq OCR Error:", error);
        res.status(500).json({ message: 'OCR analysis failed', error: error.message });
    }
});

module.exports = router;

