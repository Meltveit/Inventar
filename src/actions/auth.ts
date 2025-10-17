"use server";

import { z } from "zod";
import { auth, db } from "@/lib/firebase/config";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";

const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters long"),
});

export async function signUpWithEmail(values: z.infer<typeof signUpSchema>) {
  const validatedFields = signUpSchema.safeParse(values);

  if (!validatedFields.success) {
    return { error: "Invalid fields" };
  }

  const { email, password } = validatedFields.data;

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      email: user.email,
      displayName: user.email?.split('@')[0] || 'New User',
    });

    return { success: "User created successfully" };
  } catch (error: any) {
    return { error: error.message };
  }
}

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});

export async function signInWithEmail(values: z.infer<typeof signInSchema>) {
    const validatedFields = signInSchema.safeParse(values);

    if (!validatedFields.success) {
        return { error: "Invalid fields" };
    }

    const { email, password } = validatedFields.data;

    try {
        await signInWithEmailAndPassword(auth, email, password);
        return { success: "Signed in successfully" };
    } catch (error: any) {
         switch (error.code) {
            case 'auth/user-not-found':
                return { error: 'No user found with this email.' };
            case 'auth/wrong-password':
                return { error: 'Incorrect password.' };
            case 'auth/invalid-credential':
                 return { error: 'Invalid credentials.' };
            default:
                return { error: 'An unexpected error occurred.' };
        }
    }
}
