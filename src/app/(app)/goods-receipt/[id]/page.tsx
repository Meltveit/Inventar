
'use client';

import { useState, useEffect, useTransition } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useUser } from '@/firebase';
import { getGoodsReceiptById, deleteGoodsReceipt } from '@/lib/firebase/firestore-client';
import { exportSingleGoodsReceiptToPDF } from '@/lib/pdf-export';
import type { GoodsReceipt, GoodsReceiptItemSnapshot, GoodsReceiptFormValues } from '@/lib/types';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { Loader2, ArrowLeft, Download, Trash2, Pencil } from 'lucide-react';
import { format } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { GoodsReceiptForm } from '@/components/goods-receipt/goods-receipt-form';

export default function GoodsReceiptDetailPage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const params = useParams();
    const receiptId = params.id as string;

    const [receipt, setReceipt] = useState<GoodsReceipt | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [isDeleting, startDeleteTransition] = useTransition();
    const [isFormOpen, setIsFormOpen] = useState(false);

    const fetchReceipt = async () => {
        if (user?.uid && receiptId) {
            setIsLoading(true);
            try {
                const data = await getGoodsReceiptById(user.uid, receiptId);
                if (data) {
                    setReceipt(data);
                } else {
                    toast({
                        title: "Not Found",
                        description: "The requested goods receipt could not be found.",
                        variant: "destructive"
                    });
                    router.push('/goods-receipt');
                }
            } catch (error) {
                console.error("Error fetching receipt details:", error);
                toast({
                    title: "Error",
                    description: "Failed to fetch receipt details.",
                    variant: "destructive"
                });
            } finally {
                setIsLoading(false);
            }
        }
    };

    useEffect(() => {
        if (!isUserLoading && user) {
            fetchReceipt();
        }
         if (!isUserLoading && !user) {
            router.push('/login');
        }
    }, [user, isUserLoading, receiptId]);

    const handlePdfExport = () => {
        if (!receipt) return;
        toast({ title: 'Generating PDF...', description: 'Your PDF will be downloaded shortly.' });
        exportSingleGoodsReceiptToPDF(receipt);
    }

    const handleDeleteReceipt = () => {
        if (!user?.uid || !receiptId) return;

        startDeleteTransition(async () => {
            // Note: This only deletes the history log, not the created batches.
            // A more robust solution would be a cloud function to reverse the receipt.
            await deleteGoodsReceipt(user.uid, receiptId);
            toast({
                title: "Varemottak slettet",
                description: "Vær oppmerksom på at dette kun sletter historikkloggen, ikke batchene som ble opprettet.",
            });
            setIsAlertOpen(false);
            router.push('/goods-receipt');
        });
    }

    const handleFormSuccess = async () => {
        // After editing, we want to go back to the main list
        router.push('/goods-receipt');
    }

    const getInitialFormValues = (): GoodsReceiptFormValues | undefined => {
        if (!receipt) return undefined;
        return {
            receivedDate: receipt.receivedDate instanceof Date ? receipt.receivedDate : receipt.receivedDate.toDate(),
            supplierId: receipt.supplierId,
            items: receipt.items.map(item => ({
                productName: item.productName,
                quantity: item.quantity,
                expirationDate: item.expirationDate instanceof Date ? item.expirationDate : item.expirationDate.toDate(),
                category: item.category,
                // We need to figure out productId and category based on name
                // This will be handled inside the form component logic
            })),
        };
    }
    
    if (isUserLoading || isLoading) {
        return (
            <div className="flex flex-col gap-8">
                <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10" />
                    <div className="space-y-2">
                        <Skeleton className="h-7 w-48" />
                        <Skeleton className="h-4 w-64" />
                    </div>
                </div>
                 <Skeleton className="h-96 w-full" />
            </div>
        )
    }

    if (!receipt || !user) {
        return (
            <div className="flex h-full items-center justify-center">
                <p>Receipt not found or you do not have permission to view it.</p>
            </div>
        );
    }

    const receivedDate = receipt.receivedDate instanceof Date ? receipt.receivedDate : receipt.receivedDate.toDate();

    return (
        <>
            <div className="flex flex-col gap-8">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Button variant="outline" size="icon" onClick={() => router.push('/goods-receipt')}>
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                        <div>
                            <h1 className="text-3xl font-bold font-headline">Varemottak Detaljer</h1>
                            <p className="text-muted-foreground">
                                Mottatt {format(receivedDate, "dd.MM.yyyy")}
                                {receipt.supplierName && ` fra ${receipt.supplierName}`}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                         <Button variant="outline" onClick={() => setIsFormOpen(true)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Rediger
                        </Button>
                        <Button onClick={handlePdfExport}>
                            <Download className="mr-2 h-4 w-4" />
                            Eksporter til PDF
                        </Button>
                        <Button variant="destructive" onClick={() => setIsAlertOpen(true)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Slett
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Mottatte varer</CardTitle>
                        <CardDescription>
                            Totalt {receipt.totalItems} produktlinjer med en total kvantitet på {receipt.totalQuantity}.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="border rounded-md">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Produktnavn</TableHead>
                                        <TableHead>Kategori</TableHead>
                                        <TableHead className="text-right">Kvantitet</TableHead>
                                        <TableHead className="text-right">Utløpsdato</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {receipt.items.map((item: GoodsReceiptItemSnapshot, index) => (
                                        <TableRow key={index}>
                                            <TableCell className="font-medium">{item.productName}</TableCell>
                                            <TableCell>{item.category}</TableCell>
                                            <TableCell className="text-right">{item.quantity}</TableCell>
                                            <TableCell className="text-right">
                                                {format(item.expirationDate instanceof Date ? item.expirationDate : item.expirationDate.toDate(), "dd.MM.yyyy")}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Er du sikker?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Vil du slette dette varemottaket? Denne handlingen sletter kun den historiske loggen, og vil **ikke** slette eller endre batchene som ble opprettet. Handlingen kan ikke angres.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Avbryt</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteReceipt} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                        {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Slett
                    </AlertDialogAction>
                </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            
            <GoodsReceiptForm
                isOpen={isFormOpen}
                setIsOpen={setIsFormOpen}
                userId={user.uid}
                onFormSuccess={handleFormSuccess}
                editModeValues={getInitialFormValues()}
                receiptIdToOverwrite={receipt.id}
            />
        </>
    );
}
