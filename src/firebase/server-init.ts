import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';

// IMPORTANT: DO NOT MODIFY THIS FILE
// This file is used to initialize the Firebase Admin SDK on the server.
// It is critical that this file is not modified to ensure that the
// Firebase Admin SDK is initialized correctly.

const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

export function initializeFirebaseAdmin() {
  if (!getApps().length) {
    if (!serviceAccountString) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set.");
    }
    
    try {
      const serviceAccount = JSON.parse(serviceAccountString);
      initializeApp({
          credential: cert(serviceAccount),
          databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
          storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      });
    } catch (e) {
      console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY. Make sure it's a valid JSON string.", e);
      throw new Error("Firebase Admin SDK initialization failed.");
    }
  }

  return {
    auth: () => getApp().auth(),
    firestore: () => getApp().firestore(),
  };
}
