// Scripts for firebase and firebase messaging
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js');

// Initialize the Firebase app in the service worker
const firebaseConfig = {
  apiKey: "AIzaSyDOUq7A6LvcHgh5TYpMMA3w3hVw-yFMhy0",
  authDomain: "vitacue-2e17b.firebaseapp.com",
  projectId: "vitacue-2e17b",
  storageBucket: "vitacue-2e17b.firebasestorage.app",
  messagingSenderId: "220155451171",
  appId: "1:220155451171:web:4adba7ec86e90367921e96",
  measurementId: "G-Z485QHF878"
};

firebase.initializeApp(firebaseConfig);

// Retrieve firebase messaging
const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message ', payload);
    
    // Customize notification here
    const notificationTitle = payload.notification.title || 'VitaCue Notification';
    const notificationOptions = {
        body: payload.notification.body,
        icon: '/vite.svg', // Assuming vite.svg is available in public
        badge: '/vite.svg'
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
});
