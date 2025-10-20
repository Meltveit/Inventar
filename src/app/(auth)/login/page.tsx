"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { useAuth, useFirestore } from "@/firebase";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email." }),
  password: z.string().min(1, { message: "Password is required." }),
});

export default function LoginPage() {
  const router = useRouter();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function createUserProfileIfNotExists(userId: string, email: string | null, displayName: string | null) {
    if (!firestore) return;
    const userDocRef = doc(firestore, "users", userId);
    const userDoc = await getDoc(userDocRef);

    if (!userDoc.exists()) {
      try {
        await setDoc(userDocRef, {
          email: email,
          displayName: displayName || email, // Default display name to email
          registrationDate: Timestamp.now(),
        });
      } catch (error) {
        console.error("Error creating user profile document:", error);
        // Optional: Show a toast to the user that profile creation failed
        toast({
            title: "Profile Creation Failed",
            description: "Could not create your user profile in the database.",
            variant: "destructive",
        });
      }
    }
  }


  function onSubmit(values: z.infer<typeof formSchema>) {
    startTransition(async () => {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, values.email, values.password);
        
        // After successful login, check and create profile if it doesn't exist
        await createUserProfileIfNotExists(
          userCredential.user.uid,
          userCredential.user.email,
          userCredential.user.displayName
        );

        toast({
          title: "Success",
          description: "You are now logged in.",
        });

        router.push('/dashboard');

      } catch (error: any) {
        console.error("Sign in error:", error);
        let description = 'An unexpected error occurred during sign in.';
        switch (error.code) {
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
                 description = 'Invalid email or password.';
                 break;
            case 'auth/invalid-email':
                description = 'Please enter a valid email address.';
                break;
             case 'auth/api-key-not-valid':
                 description = 'Firebase: Error (auth/api-key-not-valid).';
                 break;
        }
        toast({
          title: "Login Failed",
          description,
          variant: "destructive",
        });
      }
    });
  }

  return (
    <div className="w-full">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input placeholder="name@example.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="••••••••" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full bg-accent hover:bg-accent/90" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Log In
          </Button>
        </form>
      </Form>
    </div>
  );
}
