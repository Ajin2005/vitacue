const mongoose = require('mongoose');
const Prescription = require('./models/Prescription');
const Schedule = require('./models/Schedule');
require('dotenv').config();

mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
        console.log('Connected to DB');
        const p = await Prescription.find().sort({createdAt: -1}).limit(1);
        console.log('Latest Prescription Medicines:', JSON.stringify(p[0]?.medicines, null, 2));

        const s = await Schedule.find().sort({createdAt: -1}).limit(1);
        console.log('Latest Schedule:', JSON.stringify(s[0], null, 2));
        
        process.exit(0);
    })
    .catch(console.error);
