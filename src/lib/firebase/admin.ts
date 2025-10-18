'use server';

import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';

const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

if (!getApps().length) {
  if (serviceAccountString) {
    try {
      const serviceAccount = JSON.parse(serviceAccountString);
      initializeApp({
        credential: cert(serviceAccount),
        databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
        storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      });
    } catch (e) {
      console.error(
        "Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY. Make sure it's a valid JSON string. Server-side Firebase actions will not work.",
        e
      );
    }
  } else {
    console.warn(
      'FIREBASE_SERVICE_ACCOUNT_KEY is not set. Server-side Firebase actions will not work.'
    );
    // Initialize without credentials for local dev if key is missing, to avoid crash on import
    initializeApp({
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
  }
}

// We don't export the initialized services directly to comply with "use server" module constraints.
// Instead, other server modules will import { getAuth } and { getFirestore } from 'firebase-admin/*'
// and they will automatically use the initialized app.
