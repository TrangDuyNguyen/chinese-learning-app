import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

let adminApp = null;
let initError = null;

function getStorageBucketName() {
  return (
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'mandarin-learning-54243.firebasestorage.app'
  );
}

function getServiceAccountCredential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      if (parsed.private_key) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      return cert(parsed);
    } catch (err) {
      throw new Error(`Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON: ${err.message}`);
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return cert({ projectId, clientEmail, privateKey });
  }

  throw new Error(
    'Missing Firebase Admin credentials. Set FIREBASE_SERVICE_ACCOUNT_KEY or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY.'
  );
}

export function getFirebaseAdmin() {
  if (adminApp) {
    return {
      app: adminApp,
      auth: getAuth(adminApp),
      db: getFirestore(adminApp),
      storage: getStorage(adminApp),
      storageBucketName: getStorageBucketName(),
    };
  }

  if (initError) {
    throw initError;
  }

  try {
    const existing = getApps();
    if (existing.length > 0) {
      adminApp = existing[0];
    } else {
      adminApp = initializeApp({
        credential: getServiceAccountCredential(),
        storageBucket: getStorageBucketName(),
      });
    }
    return {
      app: adminApp,
      auth: getAuth(adminApp),
      db: getFirestore(adminApp),
      storage: getStorage(adminApp),
      storageBucketName: getStorageBucketName(),
    };
  } catch (err) {
    initError = err;
    throw err;
  }
}
