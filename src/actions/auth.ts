"use server";

import { z } from "zod";
import { initializeFirebase } from "@/firebase";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

const { auth, firestore: db } = initializeFirebase();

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
      email: user.email,
      displayName: user.email?.split('@')[0] || 'New User',
      registrationDate: serverTimestamp(),
    });

    return { success: "User created successfully" };
  } catch (error: any) {
    console.error("Sign up error:", error);
    switch (error.code) {
      case 'auth/email-already-in-use':
        return { error: 'This email address is already in use.' };
      case 'auth/weak-password':
        return { error: 'The password is too weak.' };
      case 'auth/invalid-email':
        return { error: 'The email address is not valid.' };
      case 'auth/api-key-not-valid':
        return { error: 'Firebase API Key is not valid. Please check your configuration.' };
      default:
        return { error: 'An unexpected error occurred during sign up.' };
    }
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
        console.error("Sign in error:", error);
         switch (error.code) {
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
                 return { error: 'Invalid email or password.' };
            case 'auth/invalid-email':
                return { error: 'Please enter a valid email address.'};
             case 'auth/api-key-not-valid':
                 return { error: 'Firebase: Error (auth/api-key-not-valid).' };
            default:
                return { error: 'An unexpected error occurred during sign in.' };
        }
    }
}
