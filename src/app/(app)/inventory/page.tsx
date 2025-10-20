
"use client";

import { useState, useTransition, useMemo, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/inventory/data-table";
import { getColumns } from "@/components/products/columns"; // Changed from inventory to products
import { ProductForm } from "@/components/products/product-form"; // Changed from inventory to products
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
import type { Product } from "@/lib/types"; // Changed from InventoryItem to Product
import { PlusCircle, Loader2 } from "lucide-react";
import { useUser } from '@/firebase';
import { getProducts, deleteProduct } from "@/lib/firebase/firestore-client"; // Changed functions
import { useRouter } from "next/navigation";

export default function ProductsPage() { // Renamed from InventoryPage to ProductsPage
    const { user, isUserLoading } = useUser();
    const router = useRouter();
    const { toast } = useToast();
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null); // Changed from selectedItem
    const [isDeleting, startDeleteTransition] = useTransition();

    const [products, setProducts] = useState<Product[]>([]); // Changed from items
    const [isLoading, setIsLoading] = useState(true);

    const fetchProducts = useCallback(async () => { // Renamed from fetchItems
        if (!user?.uid) return;
        setIsLoading(true);
        try {
            const fetchedProducts = await getProducts(user.uid); // Changed from getInventoryItems
            setProducts(fetchedProducts);
        } catch (error) {
            console.error("Error fetching products:", error);
            if (!(error instanceof Error && error.name === 'FirebaseError')) {
              toast({
                  title: "Error",
                  description: "Could not fetch products.",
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
                fetchProducts();
            } else {
                router.push('/login');
            }
        }
    }, [user, isUserLoading, fetchProducts, router]);


    const handleEdit = useCallback((product: Product) => {
        setSelectedProduct(product);
        setIsFormOpen(true);
    }, []);

    const handleDelete = useCallback((product: Product) => {
        setSelectedProduct(product);
        setIsAlertOpen(true);
    }, []);

    const confirmDelete = () => {
        if (!user || !selectedProduct) return;

        startDeleteTransition(async () => {
            deleteProduct(user.uid, selectedProduct.id); // Changed from deleteInventoryItem
            toast({ title: "Success", description: "Product deletion initiated." });
            await fetchProducts(); // Re-fetch products
            setIsAlertOpen(false);
            setSelectedProduct(null);
        });
    };

    const columns = useMemo(() => getColumns(handleEdit, handleDelete), [handleEdit, handleDelete]);

    const onFormSuccess = async () => {
        await fetchProducts();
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
                    <h1 className="text-3xl font-bold font-headline">Products</h1>
                    <p className="text-muted-foreground">Manage your product templates.</p>
                </div>
                <Button onClick={() => { setSelectedProduct(null); setIsFormOpen(true); }} className="bg-accent hover:bg-accent/90">
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Product
                </Button>
            </div>
            
            <DataTable columns={columns} data={products} />

            <ProductForm 
                isOpen={isFormOpen}
                setIsOpen={setIsFormOpen}
                product={selectedProduct}
                onFormSuccess={onFormSuccess}
            />

            <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
                <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the product
                    "{selectedProduct?.name}" and all its associated batches.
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

