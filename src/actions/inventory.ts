'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import {
  addInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
} from '@/lib/firebase/firestore';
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

const itemSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  quantity: z.coerce.number().min(0, 'Quantity cannot be negative'),
  category: z.string().min(1, 'Category is required'),
  expirationDate: z.string().min(1, 'Expiration date is required'),
});

export async function createItem(
  userId: string,
  values: z.infer<typeof itemSchema>
) {
  if (!userId) return { error: 'You must be logged in to add an item.' };

  const validatedFields = itemSchema.safeParse(values);
  if (!validatedFields.success) {
    return { error: 'Invalid fields.' };
  }

  try {
    const { firestore } = initializeFirebaseAdmin();
    if (!firestore) throw new Error('Firestore not initialized');
    await addInventoryItem(firestore, userId, {
      ...validatedFields.data,
      expirationDate: new Date(validatedFields.data.expirationDate),
    });
    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    return { success: 'Item added successfully.' };
  } catch (error) {
    console.error('Error creating item: ', error);
    return { error: 'Failed to add item.' };
  }
}

export async function updateItem(
  userId: string,
  itemId: string,
  values: z.infer<typeof itemSchema>
) {
  if (!userId) return { error: 'You must be logged in to update an item.' };

  const validatedFields = itemSchema.safeParse(values);
  if (!validatedFields.success) {
    return { error: 'Invalid fields.' };
  }

  try {
    const { firestore } = initializeFirebaseAdmin();
    if (!firestore) throw new Error('Firestore not initialized');
    await updateInventoryItem(firestore, userId, itemId, {
      ...validatedFields.data,
      expirationDate: new Date(validatedFields.data.expirationDate),
    });
    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    return { success: 'Item updated successfully.' };
  } catch (error) {
    console.error('Error updating item: ', error);
    return { error: 'Failed to update item.' };
  }
}

export async function deleteItem(userId: string, itemId: string) {
  if (!userId) return { error: 'You must be logged in to delete an item.' };

  try {
    const { firestore } = initializeFirebaseAdmin();
    if (!firestore) throw new Error('Firestore not initialized');
    await deleteInventoryItem(firestore, userId, itemId);
    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    return { success: 'Item deleted successfully.' };
  } catch (error) {
    console.error('Error deleting item: ', error);
    return { error: 'Failed to delete item.' };
  }
}
