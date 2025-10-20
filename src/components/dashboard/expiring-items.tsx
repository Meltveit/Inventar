'use client';

import { useState, useEffect } from 'react';
import { getInventoryItems } from "@/lib/firebase/firestore-client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from "@/components/ui/badge";
import { differenceInDays } from "date-fns";
import type { InventoryItem } from "@/lib/types";

export function ExpiringItems({ userId }: { userId: string }) {
  const [expiringSoon, setExpiringSoon] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchItems() {
      if (!userId) return;
      setIsLoading(true);
      try {
        const allItems: InventoryItem[] = await getInventoryItems(userId);
        const now = new Date();
        const filteredItems = allItems
          .filter((item) => (item.expirationDate as Date) >= now)
          .sort((a, b) => (a.expirationDate as Date).getTime() - (b.expirationDate as Date).getTime())
          .slice(0, 5);
        setExpiringSoon(filteredItems);
      } catch (error) {
        console.error("Failed to fetch expiring items:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchItems();
  }, [userId]);

  const getBadgeVariant = (daysLeft: number) => {
    if (daysLeft < 7) return "destructive";
    if (daysLeft < 30) return "secondary";
    return "outline";
  };
  
  const getDaysLeftText = (daysLeft: number) => {
    if (daysLeft === 0) return "Expires today";
    if (daysLeft === 1) return "Expires in 1 day";
    return `Expires in ${daysLeft} days`;
  }

  if (isLoading) {
    return (
        <div className="rounded-lg border">
            <div className="p-6">
                 <Skeleton className="h-6 w-48" />
            </div>
            <div className="p-6 pt-0 space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
            </div>
        </div>
    );
  }

  return (
      <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
        <div className="p-6">
            <h3 className="font-semibold tracking-tight">Top Expiring Items</h3>
        </div>
        <div className="p-0">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead className="text-right">Expires</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {expiringSoon.length > 0 ? (
                        expiringSoon.map((item) => {
                            const daysLeft = differenceInDays(item.expirationDate as Date, new Date());
                            return (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.name}</TableCell>
                                    <TableCell>{item.quantity}</TableCell>
                                    <TableCell className="text-right">
                                    <Badge variant={getBadgeVariant(daysLeft)}>
                                        {getDaysLeftText(daysLeft)}
                                    </Badge>
                                    </TableCell>
                                </TableRow>
                            )
                        })
                    ) : (
                        <TableRow>
                            <TableCell colSpan={3} className="h-24 text-center">
                                No items expiring soon.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </div>
  );
}
