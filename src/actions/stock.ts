'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { updateStockCounts } from '@/lib/firebase/firestore';
import { getFirestore } from 'firebase-admin/firestore';
import '@/lib/firebase/admin'; // Ensures admin app is initialized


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
    const adminDb = getFirestore();
    await updateStockCounts(adminDb, userId, changedItems);
    revalidatePath('/stock-count');
    revalidatePath('/inventory');
    revalidatePath('/dashboard');
    return { success: 'Stock count updated successfully.' };
  } catch (error) {
    console.error('Error performing stock audit: ', error);
    return { error: 'Failed to update stock count.' };
  }
}
