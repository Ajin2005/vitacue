const mongoose = require('mongoose');
const Prescription = require('./models/Prescription');
const Schedule = require('./models/Schedule');
const DoseLog = require('./models/DoseLog');
require('dotenv').config();

const getMedicineImage = (name, dosage, instructions) => {
    const text = `${name || ''} ${dosage || ''} ${instructions || ''}`.toLowerCase();
    if (text.includes('syrup') || text.includes('liquid') || text.includes('ml')) {
        return 'https://cdn-icons-png.flaticon.com/512/3063/3063234.png';
    } else if (text.includes('capsule') || text.includes('cap')) {
        return 'https://cdn-icons-png.flaticon.com/512/822/822103.png';
    } else if (text.includes('inhaler') || text.includes('puff')) {
        return 'https://cdn-icons-png.flaticon.com/512/3253/3253165.png';
    } else if (text.includes('drop') || text.includes('eye')) {
        return 'https://cdn-icons-png.flaticon.com/512/3855/3855605.png';
    } else if (text.includes('cream') || text.includes('gel') || text.includes('ointment')) {
        return 'https://cdn-icons-png.flaticon.com/512/2864/2864010.png';
    } else if (text.includes('injection') || text.includes('pen') || text.includes('insulin')) {
        return 'https://cdn-icons-png.flaticon.com/512/3063/3063286.png';
    }
    return 'https://cdn-icons-png.flaticon.com/512/2522/2522104.png';
};

mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
        console.log('Connected to DB. Running backfill...');
        
        // 1. Update Schedules
        const schedules = await Schedule.find({ imageUrl: { $exists: false } });
        for (let s of schedules) {
            s.imageUrl = getMedicineImage(s.medicineName, s.dosage, s.instructions);
            await s.save();
        }
        console.log(`Updated ${schedules.length} schedules.`);

        // 2. Update Doses
        const doses = await DoseLog.find({ imageUrl: { $exists: false } });
        for (let d of doses) {
            d.imageUrl = getMedicineImage(d.medicineName, d.dosage, d.notes);
            await d.save();
        }
        console.log(`Updated ${doses.length} dose logs.`);

        // 3. Update Prescriptions
        const prescriptions = await Prescription.find();
        let pCount = 0;
        for (let p of prescriptions) {
            let modified = false;
            for (let m of p.medicines) {
                if (!m.imageUrl) {
                    m.imageUrl = getMedicineImage(m.name, m.dosage, m.instructions);
                    modified = true;
                }
            }
            if (modified) {
                await p.save();
                pCount++;
            }
        }
        console.log(`Updated ${pCount} prescriptions.`);

        console.log('Backfill complete.');
        process.exit(0);
    })
    .catch(console.error);
