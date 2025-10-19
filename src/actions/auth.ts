
'use server';

import { z } from 'zod';
import '@/lib/firebase/admin'; // Ensures admin app is initialized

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
