const admin = require('firebase-admin');

// Initialize Firebase Admin with credentials from the environment or a local key file if available
try {
    let serviceAccount;
    
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } else {
        // Fallback to local key file
        serviceAccount = require('./serviceAccountKey.json');
    }

    if (serviceAccount || admin.apps.length === 0) {
        admin.initializeApp({
            credential: serviceAccount ? admin.credential.cert(serviceAccount) : admin.credential.applicationDefault()
        });
        console.log('Firebase Admin SDK initialized successfully.');
    }
} catch (error) {
    console.warn('Firebase Admin SDK initialization skipped/failed. Push notifications will not be sent until a valid serviceAccountKey is configured. Error:', error.message);
}

const sendNotification = async (token, title, body) => {
    if (!token) return;
    try {
        const message = {
            notification: { title, body },
            token: token
        };
        const response = await admin.messaging().send(message);
        console.log('Successfully sent Firebase push notification:', response);
        return response;
    } catch (error) {
        console.error('Error sending Firebase push notification:', error);
    }
};

module.exports = { admin, sendNotification };
