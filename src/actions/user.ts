'use server';

import { getAuth } from 'firebase-admin/auth';
import { revalidatePath } from 'next/cache';
import '@/lib/firebase/admin';

export async function updateProfile(uid: string, displayName: string) {
  if (!uid) {
    return { error: 'User not authenticated.' };
  }

  try {
    const auth = getAuth();
    await auth.updateUser(uid, { displayName });
    revalidatePath('/settings');
    revalidatePath('/dashboard'); // To update avatar etc.
    return { success: 'Profile updated successfully.' };
  } catch (error) {
    console.error('Error updating profile:', error);
    return { error: 'Failed to update profile.' };
  }
}
