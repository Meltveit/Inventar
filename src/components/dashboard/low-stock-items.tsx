'use client';

import { useState, useEffect } from 'react';
import { getProducts } from "@/lib/firebase/firestore-client";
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
import type { Product } from "@/lib/types";

const LOW_STOCK_THRESHOLD = 5;

export function LowStockItems({ userId }: { userId: string }) {
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchItems() {
        if (!userId) return;
        setIsLoading(true);
        try {
            const allProducts: Product[] = await getProducts(userId);
            const filteredItems = allProducts
                .filter((item) => item.totalQuantity <= LOW_STOCK_THRESHOLD)
                .sort((a, b) => a.totalQuantity - b.totalQuantity)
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
            <h3 className="font-semibold tracking-tight">Low Stock Products</h3>
        </div>
        <div className="p-0">
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Total Quantity</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {lowStock.length > 0 ? (
                        lowStock.map((item) => {
                            return (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.name}</TableCell>
                                    <TableCell className="text-right">
                                    <Badge variant={item.totalQuantity === 0 ? "destructive" : "secondary"}>
                                        {item.totalQuantity}
                                    </Badge>
                                    </TableCell>
                                </TableRow>
                            )
                        })
                    ) : (
                        <TableRow>
                            <TableCell colSpan={2} className="h-24 text-center">
                                No products are low on stock.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
      </div>
  );
}
