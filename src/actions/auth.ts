
'use server';

import { getAuth } from 'firebase-admin/auth';
import { cookies } from 'next/headers';
import '@/lib/firebase/admin'; // Ensures admin app is initialized

export async function getCurrentUser() {
  const sessionCookie = cookies().get('__session')?.value;

  if (!sessionCookie) {
    return null;
  }

  try {
    // The second argument `true` checks for revoked session.
    const decodedClaims = await getAuth().verifySessionCookie(sessionCookie, true);
    return decodedClaims;
  } catch (error) {
    // Session cookie is invalid or expired.
    // It's good practice to clear the invalid cookie.
    // cookies().delete('__session'); // This can cause issues in render functions
    console.error('Error verifying session cookie:', error);
    return null;
  }
}
