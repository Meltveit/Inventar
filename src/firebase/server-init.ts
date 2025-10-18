'use server';
import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// IMPORTANT: DO NOT MODIFY THIS FILE
// This file is used to initialize the Firebase Admin SDK on the server.
// It is critical that this file is not modified to ensure that the
// Firebase Admin SDK is initialized correctly.

const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

export function initializeFirebaseAdmin() {
  if (getApps().length) {
    return {
      auth: getAuth,
      firestore: getFirestore,
    };
  }

  if (!serviceAccountString) {
    // In a development or CI/CD environment where the key might not be set,
    // we can return dummy functions to prevent a hard crash.
    // The server-side actions will fail gracefully if they are called.
    console.warn("FIREBASE_SERVICE_ACCOUNT_KEY is not set. Server-side Firebase actions will not work.");
    const dummyAuth = () => ({});
    const dummyFirestore = () => ({});
    return {
      auth: dummyAuth as any,
      firestore: dummyFirestore as any,
    };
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


  return {
    auth: getAuth,
    firestore: getFirestore,
  };
}
