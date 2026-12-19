import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';

// Firebase Web SDK config is a public project identifier.
// All data access & authorization are enforced server-side via /api/* (Firebase Admin SDK)
// and locked down by firestore.rules.
const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const defaultAuthDomain =
  typeof window !== 'undefined' && !isLocalhost
    ? window.location.hostname
    : 'mandarin-learning-54243.firebaseapp.com';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAS-Qh-bS8y3BI4v7QByYMmn2wVvU8jJi0',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || defaultAuthDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mandarin-learning-54243',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'mandarin-learning-54243.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '430002688685',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:430002688685:web:0d3ce94a6d758211feec24',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-HN441RCXGW',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogleFirebase() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return { user: result.user, error: null, code: null };
  } catch (error) {
    console.error('Firebase Google Sign-In error:', error);
    return {
      user: null,
      error: error.message || 'Đăng nhập Google thất bại hoặc cửa sổ đã bị đóng.',
      code: error.code || '',
    };
  }
}

export async function signInWithGoogleRedirectMode() {
  try {
    try {
      sessionStorage.setItem('pending_redirect_auth', '1');
    } catch {
      // ignore storage errors
    }
    await signInWithRedirect(auth, googleProvider);
    return { error: null };
  } catch (error) {
    try {
      sessionStorage.removeItem('pending_redirect_auth');
    } catch {
      // ignore
    }
    console.error('Firebase Google Redirect error:', error);
    return { error: error.message || 'Chuyển hướng thất bại.' };
  }
}

export async function signOutFirebase() {
  try {
    await firebaseSignOut(auth);
  } catch (error) {
    console.error('Firebase Sign-Out error:', error);
  }
}
