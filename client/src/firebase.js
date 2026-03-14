import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyDOUq7A6LvcHgh5TYpMMA3w3hVw-yFMhy0",
  authDomain: "vitacue-2e17b.firebaseapp.com",
  projectId: "vitacue-2e17b",
  storageBucket: "vitacue-2e17b.firebasestorage.app",
  messagingSenderId: "220155451171",
  appId: "1:220155451171:web:4adba7ec86e90367921e96",
  measurementId: "G-Z485QHF878"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const messaging = getMessaging(app);

// Request notification permission and get the token
export const generateFCMToken = async () => {
    try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
            const currentToken = await getToken(messaging, { 
                vapidKey: 'BA-LJ__lzMOZLpiSCEbBBBctT118o44B-txhdjunfg9_Efhe-KbO5kEoQrqA84_l5UD_jXoqV-nFfHj-F7Whx_g' 
            });
            if (currentToken) {
                return currentToken;
            } else {
                console.log('No registration token available. Request permission to generate one.');
                return null;
            }
        } else {
            console.log('Notification permission denied by user.');
            return null;
        }
    } catch (err) {
        console.error('An error occurred while retrieving token. ', err);
        return null;
    }
};

// Listen to foreground notifications
export const onMessageListener = (callback) => {
    return onMessage(messaging, (payload) => {
        callback(payload);
    });
};
