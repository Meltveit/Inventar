
'use client';

import { GoodsReceiptForm } from '@/components/goods-receipt/goods-receipt-form';
import { useUser } from '@/firebase';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';


export default function GoodsReceiptPage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();

    useEffect(() => {
        if (!isUserLoading && !user) {
            router.push('/login');
        }
    }, [user, isUserLoading, router]);

    if (isUserLoading || !user) {
        return (
            <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-8">
            <div>
                <h1 className="text-3xl font-bold font-headline">Varemottak</h1>
                <p className="text-muted-foreground">Registrer nye varer og batcher i systemet.</p>
            </div>
            
            <GoodsReceiptForm userId={user.uid} />

        </div>
    );
}
