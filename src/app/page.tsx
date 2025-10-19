
"use client";

import { useEffect } from "react";
import { redirect } from 'next/navigation';
import { useUser } from "@/firebase";
import { Loader2 } from "lucide-react";

// This is a client-side component to handle the initial redirect
function AuthRedirect() {
  const { user, isUserLoading } = useUser();

  useEffect(() => {
    // Wait until the authentication state is determined
    if (!isUserLoading) {
      if (user) {
        // If user is logged in, redirect to the dashboard
        window.location.href = '/dashboard';
      } else {
        // If user is not logged in, redirect to the login page
        window.location.href = '/login';
      }
    }
  }, [user, isUserLoading]);

  // While waiting, show a loader to prevent flashing content
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

export default function Home() {
  return <AuthRedirect />;
}
