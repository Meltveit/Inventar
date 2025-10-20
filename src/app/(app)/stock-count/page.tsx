
"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { useUser } from '@/firebase';
import { getAllBatches } from "@/lib/firebase/firestore-client";
import { StockTable } from "@/components/stock-count/stock-table";
import type { Batch } from '@/lib/types';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function StockCountPage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const [batches, setBatches] = useState<Batch[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchItems = useCallback(async () => {
        if (user?.uid) {
            setIsLoading(true);
            try {
                const fetchedBatches = await getAllBatches(user.uid);
                setBatches(fetchedBatches);
            } finally {
                setIsLoading(false);
            }
        }
    }, [user]);

    useEffect(() => {
        if (!isUserLoading) {
            if (user) {
                fetchItems();
            } else {
                router.push('/login');
            }
        }
    }, [user, isUserLoading, router, fetchItems]);

    const onStockUpdated = () => {
        fetchItems();
    }

    return (
        <div className="flex flex-col gap-8">
            <div>
                <h1 className="text-3xl font-bold font-headline">Stock Count</h1>
                <p className="text-muted-foreground">Audit your inventory and update quantities for each batch.</p>
            </div>
            {isLoading || isUserLoading ? (
                <div className="flex items-center justify-center rounded-lg border border-dashed h-96">
                     <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : batches.length > 0 ? (
                <StockTable initialBatches={batches} onStockUpdated={onStockUpdated} />
            ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed h-96">
                    <p className="text-muted-foreground">No inventory batches to count.</p>
                    <p className="text-sm text-muted-foreground">Receive items on the 'Goods Receipt' page first.</p>
                </div>
            )}
        </div>
    );
}

