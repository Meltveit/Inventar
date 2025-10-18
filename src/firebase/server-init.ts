import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';

// IMPORTANT: DO NOT MODIFY THIS FILE
// This file is used to initialize the Firebase Admin SDK on the server.
// It is critical that this file is not modified to ensure that the
// Firebase Admin SDK is initialized correctly.

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY)
  : undefined;

export function initializeFirebaseAdmin() {
  if (!getApps().length) {
    initializeApp({
        credential: cert(serviceAccount!),
        databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
        storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
  }

  return {
    auth: () => getApp().auth(),
    firestore: () => getApp().firestore(),
  };
}
