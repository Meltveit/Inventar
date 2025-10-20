
'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useUser } from '@/firebase';
import { getGoodsReceipts } from '@/lib/firebase/firestore-client';
import type { GoodsReceiptHistory } from '@/lib/types';
import { Loader2, PlusCircle, Download } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { GoodsReceiptForm } from '@/components/goods-receipt/goods-receipt-form';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/goods-receipt/data-table';
import { getColumns } from '@/components/goods-receipt/columns';
import { useToast } from '@/hooks/use-toast';
import { exportGoodsReceiptsToPDF } from '@/lib/pdf-export';


export default function GoodsReceiptPage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const { toast } = useToast();
    const [receipts, setReceipts] = useState<GoodsReceiptHistory[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);

    const fetchReceipts = useCallback(async () => {
        if (!user?.uid) return;
        setIsLoading(true);
        try {
            const fetchedReceipts = await getGoodsReceipts(user.uid);
            setReceipts(fetchedReceipts);
        } catch (error) {
            console.error("Error fetching goods receipts:", error);
            if (!(error instanceof Error && error.name === 'FirebaseError')) {
              toast({
                  title: "Error",
                  description: "Could not fetch goods receipt history.",
                  variant: "destructive"
              });
            }
        } finally {
            setIsLoading(false);
        }
    }, [user, toast]);

    useEffect(() => {
        if (!isUserLoading) {
            if (user) {
                fetchReceipts();
            } else {
                router.push('/login');
            }
        }
    }, [user, isUserLoading, fetchReceipts, router]);

    const handlePdfExport = () => {
        toast({ title: 'Generating PDF...', description: 'Your PDF will be downloaded shortly.' });
        exportGoodsReceiptsToPDF(receipts);
    }

    const columns = useMemo(() => getColumns(), []);

    if (isUserLoading || isLoading) {
        return (
            <div className="flex h-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold font-headline">Varemottak</h1>
                    <p className="text-muted-foreground">Historikk over alle varemottak.</p>
                </div>
                <div className="flex gap-2">
                     <Button variant="outline" onClick={handlePdfExport} disabled={receipts.length === 0}>
                        <Download className="mr-2 h-4 w-4" />
                        Eksporter til PDF
                    </Button>
                    <Button onClick={() => setIsFormOpen(true)} className="bg-accent hover:bg-accent/90">
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Registrer mottak
                    </Button>
                </div>
            </div>
            
            <DataTable columns={columns} data={receipts} />

            <GoodsReceiptForm 
                isOpen={isFormOpen}
                setIsOpen={setIsFormOpen}
                userId={user!.uid}
                onFormSuccess={fetchReceipts}
            />
        </div>
    );
}
