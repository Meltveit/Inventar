'use client';

import { useState, useEffect } from 'react';
import { getAllBatches } from "@/lib/firebase/firestore-client";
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
import { differenceInDays, format } from "date-fns";
import type { Batch } from "@/lib/types";

export function ExpiringItems({ userId }: { userId: string }) {
  const [expiringSoon, setExpiringSoon] = useState<Batch[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchItems() {
      if (!userId) return;
      setIsLoading(true);
      try {
        const allBatches: Batch[] = await getAllBatches(userId);
        const now = new Date();
        const filteredItems = allBatches
          .filter((batch) => (batch.expirationDate as Date) >= now && batch.quantity > 0)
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
    if (daysLeft < 0) return "Expired";
    if (daysLeft === 0) return "Expires today";
    if (daysLeft === 1) return "Expires in 1 day";
    return `Expires in ${daysLeft} days`;
  }

  if (isLoading) {
    return (
        <div className="rounded-lg border">
            <div className="p-6">
                 <h3 className="font-semibold tracking-tight">Top Expiring Items</h3>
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
            <h3 className="font-semibold tracking-tight">Top Expiring Batches</h3>
        </div>
        <div className="p-0">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead className="text-right">Expires</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {expiringSoon.length > 0 ? (
                        expiringSoon.map((batch) => {
                            const daysLeft = differenceInDays(batch.expirationDate as Date, new Date());
                            return (
                                <TableRow key={batch.id}>
                                    <TableCell className="font-medium">{batch.productName}</TableCell>
                                    <TableCell>{batch.quantity}</TableCell>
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
                                No batches expiring soon.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </div>
  );
}
