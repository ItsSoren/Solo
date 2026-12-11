import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase Web config is public by design. Actual access is protected by firestore.rules.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBrO3HV9i-fpjgTW_gK2t2SHuBO-ktCyHU',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'novatasks-23d9d.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'novatasks-23d9d',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'novatasks-23d9d.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '632042442618',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:632042442618:web:86b2c51935db4ccbca50c3',
};

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
