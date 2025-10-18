'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import {
  addInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
} from '@/lib/firebase/firestore';
import { getFirestore } from 'firebase-admin/firestore';
import '@/lib/firebase/admin'; // Ensures admin app is initialized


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
    const adminDb = getFirestore();
    await addInventoryItem(adminDb, userId, {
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
    const adminDb = getFirestore();
    await updateInventoryItem(adminDb, userId, itemId, {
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
    const adminDb = getFirestore();
    await deleteInventoryItem(adminDb, userId, itemId);
    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    return { success: 'Item deleted successfully.' };
  } catch (error) {
    console.error('Error deleting item: ', error);
    return { error: 'Failed to delete item.' };
  }
}
