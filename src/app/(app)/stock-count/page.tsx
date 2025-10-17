
"use client";

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { getInventoryItems } from "@/lib/firebase/firestore";
import { StockTable } from "@/components/stock-count/stock-table";
import type { InventoryItem } from '@/lib/types';
import { Loader2 } from 'lucide-react';

export default function StockCountPage() {
    const { user } = useAuth();
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchItems = async () => {
            if (user?.uid) {
                setIsLoading(true);
                const fetchedItems = await getInventoryItems(user.uid);
                setItems(fetchedItems);
                setIsLoading(false);
            } else if (user === null) {
                // User is loaded but is null (not logged in)
                setIsLoading(false);
            }
        };
        fetchItems();
    }, [user]);

    return (
        <div className="flex flex-col gap-8">
            <div>
                <h1 className="text-3xl font-bold font-headline">Stock Count</h1>
                <p className="text-muted-foreground">Audit your inventory and update quantities.</p>
            </div>
            {isLoading ? (
                <div className="flex items-center justify-center rounded-lg border border-dashed h-96">
                     <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : items.length > 0 ? (
                <StockTable initialItems={items} />
            ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed h-96">
                    <p className="text-muted-foreground">No inventory items to count.</p>
                    <p className="text-sm text-muted-foreground">Add items on the Inventory page first.</p>
                </div>
            )}
        </div>
    );
}
