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
import type { InventoryItem } from "@/lib/types";

export function LowStockItems({ userId }: { userId: string }) {
  const [lowStock, setLowStock] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchItems() {
        if (!userId) return;
        setIsLoading(true);
        try {
            const allItems: InventoryItem[] = await getInventoryItems(userId);
            const filteredItems = allItems
                .filter((item) => item.quantity <= 5)
                .sort((a, b) => a.quantity - b.quantity)
                .slice(0, 5);
            setLowStock(filteredItems);
        } catch (error) {
            console.error("Failed to fetch low stock items:", error);
        } finally {
            setIsLoading(false);
        }
    }
    fetchItems();
  }, [userId]);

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
            <h3 className="font-semibold tracking-tight">Low Stock Items</h3>
        </div>
        <div className="p-0">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Quantity Left</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {lowStock.length > 0 ? (
                        lowStock.map((item) => {
                            return (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.name}</TableCell>
                                    <TableCell className="text-right">
                                    <Badge variant={item.quantity === 0 ? "destructive" : "secondary"}>
                                        {item.quantity}
                                    </Badge>
                                    </TableCell>
                                </TableRow>
                            )
                        })
                    ) : (
                        <TableRow>
                            <TableCell colSpan={2} className="h-24 text-center">
                                No items are low on stock.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </div>
  );
}
