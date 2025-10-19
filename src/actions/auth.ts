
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
    const decodedClaims = await getAuth().verifySessionCookie(sessionCookie, true);
    return decodedClaims;
  } catch (error) {
    console.error('Error verifying session cookie:', error);
    return null;
  }
}
