
"use client";

import { useState, useTransition, useMemo, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/inventory/data-table";
import { getColumns } from "@/components/suppliers/columns";
import { SupplierForm } from "@/components/suppliers/supplier-form";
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
import { useToast } from "@/hooks/use-toast";
import type { Supplier } from "@/lib/types";
import { PlusCircle, Loader2 } from "lucide-react";
import { useUser } from '@/firebase';
import { getSuppliers, deleteSupplier } from "@/lib/firebase/firestore-client";
import { useRouter } from "next/navigation";

export default function SuppliersPage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const { toast } = useToast();
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
    const [isDeleting, startDeleteTransition] = useTransition();

    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchSuppliers = useCallback(async () => {
        if (!user?.uid) return;
        setIsLoading(true);
        try {
            const fetchedSuppliers = await getSuppliers(user.uid);
            setSuppliers(fetchedSuppliers);
        } catch (error) {
            console.error("Error fetching suppliers:", error);
            toast({
                title: "Error",
                description: "Could not fetch suppliers.",
                variant: "destructive"
            });
        } finally {
            setIsLoading(false);
        }
    }, [user, toast]);

    useEffect(() => {
        if (!isUserLoading) {
            if (user) {
                fetchSuppliers();
            } else {
                router.push('/login');
            }
        }
    }, [user, isUserLoading, fetchSuppliers, router]);


    const handleEdit = useCallback((supplier: Supplier) => {
        setSelectedSupplier(supplier);
        setIsFormOpen(true);
    }, []);

    const handleDelete = useCallback((supplier: Supplier) => {
        setSelectedSupplier(supplier);
        setIsAlertOpen(true);
    }, []);

    const confirmDelete = () => {
        if (!user || !selectedSupplier) return;

        startDeleteTransition(async () => {
            try {
                await deleteSupplier(user.uid, selectedSupplier.id);
                toast({ title: "Success", description: "Supplier deleted successfully." });
                await fetchSuppliers(); // Re-fetch suppliers
            } catch (error) {
                console.error("Error deleting supplier:", error);
                toast({ title: "Error", description: "Failed to delete supplier.", variant: "destructive" });
            } finally {
                setIsAlertOpen(false);
                setSelectedSupplier(null);
            }
        });
    };

    const columns = useMemo(() => getColumns(handleEdit, handleDelete), [handleEdit, handleDelete]);

    const onFormSuccess = async () => {
        await fetchSuppliers();
    }

    if (isLoading || isUserLoading) {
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
                    <h1 className="text-3xl font-bold font-headline">Suppliers</h1>
                    <p className="text-muted-foreground">Manage your suppliers.</p>
                </div>
                <Button onClick={() => { setSelectedSupplier(null); setIsFormOpen(true); }} className="bg-accent hover:bg-accent/90">
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Supplier
                </Button>
            </div>
            
            <DataTable columns={columns} data={suppliers} />

            <SupplierForm 
                isOpen={isFormOpen}
                setIsOpen={setIsFormOpen}
                supplier={selectedSupplier}
                onFormSuccess={onFormSuccess}
            />

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the supplier
                    "{selectedSupplier?.name}".
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={confirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                        {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Delete
                    </AlertDialogAction>
                </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
