
'use server';

import { getAuth } from 'firebase-admin/auth';
import { cookies } from 'next/headers';
import '@/lib/firebase/admin'; // Ensures admin app is initialized

export async function getCurrentUser() {
  const sessionCookie = cookies().get('__session')?.value || '';
  
  if (!sessionCookie) {
    return null;
  }

  try {
    // The second argument `true` checks for revoked session.
    const decodedClaims = await getAuth().verifySessionCookie(sessionCookie, true);
    return decodedClaims;
  } catch (error) {
    console.error('Error verifying session cookie:', error);
    // This could be due to an expired cookie, clear it.
    cookies().delete('__session');
    return null;
  }
}
