'use server';

import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import '@/lib/firebase/admin'; // Ensures admin app is initialized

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
    if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        return {
            error:
              'Server configuration error. Please ensure FIREBASE_SERVICE_ACCOUNT_KEY is set correctly.',
          };
    }
    
    const adminAuth = getAuth();
    const adminDb = getFirestore();

    const userRecord = await adminAuth.createUser({
      email,
      password,
      displayName: email.split('@')[0] || 'New User',
    });

    await adminDb.collection('users').doc(userRecord.uid).set({
      email: userRecord.email,
      displayName: userRecord.displayName,
      registrationDate: FieldValue.serverTimestamp(),
    });

    return { success: 'User created successfully. Please log in.' };
  } catch (error: any) {
    console.error('Sign up error:', error);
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
