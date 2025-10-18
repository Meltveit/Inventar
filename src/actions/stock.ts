'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { updateStockCounts } from '@/lib/firebase/firestore';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function initializeFirebaseAdmin() {
  const serviceAccountString = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (getApps().length) {
    const app = getApp();
    return { firestore: getFirestore(app) };
  }

  if (!serviceAccountString) {
    console.warn(
      'FIREBASE_SERVICE_ACCOUNT_KEY is not set. Server-side Firebase actions will not work.'
    );
    return { firestore: undefined };
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountString);
    const app = initializeApp({
      credential: cert(serviceAccount),
      databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
    return { firestore: getFirestore(app) };
  } catch (e) {
    console.error(
      "Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY. Make sure it's a valid JSON string.",
      e
    );
    throw new Error('Firebase Admin SDK initialization failed.');
  }
}

const stockUpdateSchema = z.array(
  z.object({
    itemId: z.string(),
    itemName: z.string(),
    newQuantity: z.coerce.number().min(0),
    previousQuantity: z.coerce.number(),
  })
);

export async function performStockAudit(
  userId: string,
  values: z.infer<typeof stockUpdateSchema>
) {
  if (!userId)
    return { error: 'You must be logged in to perform a stock audit.' };

  const validatedFields = stockUpdateSchema.safeParse(values);
  if (!validatedFields.success) {
    return { error: 'Invalid data provided.' };
  }

  const changedItems = validatedFields.data.filter(
    (item) => item.newQuantity !== item.previousQuantity
  );

  if (changedItems.length === 0) {
    return { success: 'No changes detected, nothing to update.' };
  }

  try {
    const { firestore } = initializeFirebaseAdmin();
    if (!firestore) throw new Error('Firestore not initialized');
    await updateStockCounts(firestore, userId, changedItems);
    revalidatePath('/stock-count');
    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    return { success: 'Stock count updated successfully.' };
  } catch (error) {
    console.error('Error performing stock audit: ', error);
    return { error: 'Failed to update stock count.' };
  }
}
