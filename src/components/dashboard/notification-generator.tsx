"use client";

import { useState, useTransition } from "react";
import { generateExpirationNotifications } from "@/ai/flows/generate-expiration-notifications";
import { getItemsForNotification } from "@/lib/firebase/firestore-client";
import { useUser } from '@/firebase';
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function NotificationGenerator() {
  const { user } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const [notification, setNotification] = useState("");
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const handleGenerate = () => {
    if (!user) return;

    startTransition(async () => {
      try {
        const { expiringItems, expiredItems } = await getItemsForNotification(user.uid);
        
        const input = {
          expiringItems: expiringItems.map(item => ({
              name: item.productName || 'Unknown Product', 
              expirationDate: (item.expirationDate as Date).toISOString(), 
              quantity: item.quantity || 0
          })),
          expiredItems: expiredItems.map(item => ({
              name: item.productName || 'Unknown Product', 
              expirationDate: (item.expirationDate as Date).toISOString(), 
              quantity: item.quantity || 0
          })),
        };

        if (input.expiringItems.length === 0 && input.expiredItems.length === 0) {
            toast({
                title: "No Items to Report",
                description: "There are no expired or soon-to-expire items to report.",
            });
            return;
        }

        const result = await generateExpirationNotifications(input);
        setNotification(result.notificationMessage);
        setIsOpen(true);
      } catch (error) {
        console.error("Failed to generate notification:", error);
        toast({
          title: "Error",
          description: "Failed to generate expiration report.",
          variant: "destructive",
        });
      }
    });
  };

  return (
    <>
      <Button onClick={handleGenerate} disabled={isPending} className="w-full md:w-auto bg-accent hover:bg-accent/90">
        {isPending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="mr-2 h-4 w-4" />
        )}
        Generate Expiration Report
      </Button>

      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Expiration Summary</AlertDialogTitle>
            <AlertDialogDescription className="whitespace-pre-wrap">
              {notification}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>Close</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
