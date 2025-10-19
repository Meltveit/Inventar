
"use client";

import { useState, useTransition, useMemo, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/inventory/data-table";
import { getColumns } from "@/components/inventory/columns";
import { ItemForm } from "@/components/inventory/item-form";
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
import type { InventoryItem } from "@/lib/types";
import { PlusCircle, Loader2 } from "lucide-react";
import { useUser } from '@/firebase';
import { getInventoryItems, deleteInventoryItem } from "@/lib/firebase/firestore-client";
import { useRouter } from "next/navigation";

export default function InventoryPage() {
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const { toast } = useToast();
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
    const [isDeleting, startDeleteTransition] = useTransition();

    const [items, setItems] = useState<InventoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchItems = useCallback(async () => {
        if (!user?.uid) return;
        setIsLoading(true);
        try {
            const fetchedItems = await getInventoryItems(user.uid);
            setItems(fetchedItems);
        } catch (error) {
            console.error("Error fetching inventory:", error);
            toast({
                title: "Error",
                description: "Could not fetch inventory items.",
                variant: "destructive"
            });
        } finally {
            setIsLoading(false);
        }
    }, [user, toast]);

    useEffect(() => {
        if (!isUserLoading) {
            if (user) {
                fetchItems();
            } else {
                // Not logged in, redirect to login page
                router.push('/login');
            }
        }
    }, [user, isUserLoading, fetchItems, router]);


    const handleEdit = useCallback((item: InventoryItem) => {
        setSelectedItem(item);
        setIsFormOpen(true);
    }, []);

    const handleDelete = useCallback((item: InventoryItem) => {
        setSelectedItem(item);
        setIsAlertOpen(true);
    }, []);

    const confirmDelete = () => {
        if (!user || !selectedItem) return;

        startDeleteTransition(async () => {
            try {
                await deleteInventoryItem(user.uid, selectedItem.id);
                toast({ title: "Success", description: "Item deleted successfully." });
                await fetchItems(); // Re-fetch items
            } catch (error) {
                console.error("Error deleting item:", error);
                toast({ title: "Error", description: "Failed to delete item.", variant: "destructive" });
            } finally {
                setIsAlertOpen(false);
                setSelectedItem(null);
            }
        });
    };

    const columns = useMemo(() => getColumns(handleEdit, handleDelete), [handleEdit, handleDelete]);

    const onFormSuccess = async () => {
        await fetchItems();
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
                    <h1 className="text-3xl font-bold font-headline">Inventory</h1>
                    <p className="text-muted-foreground">Manage your stock items.</p>
                </div>
                <Button onClick={() => { setSelectedItem(null); setIsFormOpen(true); }} className="bg-accent hover:bg-accent/90">
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Item
                </Button>
            </div>
            
            <DataTable columns={columns} data={items} />

            <ItemForm 
                isOpen={isFormOpen}
                setIsOpen={setIsFormOpen}
                item={selectedItem}
                onFormSuccess={onFormSuccess}
            />

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the item
                    "{selectedItem?.name}".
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
