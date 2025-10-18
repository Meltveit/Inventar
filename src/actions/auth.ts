'use server';

import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { z } from 'zod';

function initializeFirebaseAdmin() {
  const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (getApps().length) {
    const app = getApp();
    return {
      auth: () => getAuth(app),
      firestore: getFirestore(app),
    };
  }

  if (!serviceAccountString) {
    console.warn(
      'FIREBASE_SERVICE_ACCOUNT_KEY is not set. Server-side Firebase actions will not work.'
    );
    // Return dummy functions to prevent a hard crash in environments without the key.
    const dummyAuth = () => ({});
    const dummyFirestore = () => undefined; // Return undefined for Firestore
    return {
      auth: dummyAuth as any,
      firestore: dummyFirestore as any,
    };
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountString);
    const app = initializeApp({
      credential: cert(serviceAccount),
      databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
    return {
      auth: () => getAuth(app),
      firestore: getFirestore(app),
    };
  } catch (e) {
    console.error(
      "Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY. Make sure it's a valid JSON string.",
      e
    );
    throw new Error('Firebase Admin SDK initialization failed.');
  }
}

const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
});

export async function signUpWithEmail(values: z.infer<typeof signUpSchema>) {
  const validatedFields = signUpSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: 'Invalid fields' };
  }

  const { email, password } = validatedFields.data;

  try {
    const { auth: adminAuth, firestore: db } = initializeFirebaseAdmin();
    const auth = adminAuth();

    const userRecord = await auth.createUser({
      email,
      password,
      displayName: email.split('@')[0] || 'New User',
    });

    if (!db) {
      throw new Error('Firestore is not initialized.');
    }

    await db.collection('users').doc(userRecord.uid).set({
      email: userRecord.email,
      displayName: userRecord.displayName,
      registrationDate: FieldValue.serverTimestamp(),
    });

    return { success: 'User created successfully. Please log in.' };
  } catch (error: any) {
    console.error('Sign up error:', error);
    if (
      error.message === 'Firebase Admin SDK initialization failed.' ||
      error.message.includes('Firestore is not initialized')
    ) {
      return {
        error:
          'Server configuration error. Please ensure FIREBASE_SERVICE_ACCOUNT_KEY is set correctly.',
      };
    }
    switch (error.code) {
      case 'auth/email-already-exists':
        return { error: 'This email address is already in use.' };
      case 'auth/weak-password':
        return { error: 'The password is too weak.' };
      case 'auth/invalid-email':
        return { error: 'The email address is not valid.' };
      default:
        return { error: 'An unexpected error occurred during sign up.' };
    }
  }
}

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

export async function signInWithEmail(values: z.infer<typeof signInSchema>) {
  const validatedFields = signInSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: 'Invalid fields' };
  }

  return { success: 'Credentials look okay. Client should now sign in.' };
}
