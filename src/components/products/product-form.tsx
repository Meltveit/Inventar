
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTransition, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import type { Product, Supplier } from "@/lib/types";
import { addProduct, updateProduct, getSuppliers } from "@/lib/firebase/firestore-client";
import { Loader2 } from "lucide-react";
import { useUser } from "@/firebase";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().min(1, "Category is required"),
  supplierId: z.string().optional(),
});

type ProductFormProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  product?: Product | null;
  onFormSuccess: () => Promise<void>;
};

export function ProductForm({ isOpen, setIsOpen, product, onFormSuccess }: ProductFormProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const isEditMode = !!product;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      category: "",
      supplierId: "",
    },
  });

  useEffect(() => {
    if (user?.uid) {
        getSuppliers(user.uid)
            .then(setSuppliers)
            .catch(error => {
                console.error("Could not fetch suppliers for form dropdown:", error);
            });
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      if (isEditMode && product) {
        form.reset({
          name: product.name,
          category: product.category,
          supplierId: product.supplierId || "",
        });
      } else {
        form.reset({
          name: "",
          category: "",
          supplierId: "",
        });
      }
    }
  }, [isOpen, isEditMode, product, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!user) {
        toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }

    startTransition(async () => {
        const data = {
            ...values,
            supplierId: values.supplierId === "none" ? "" : values.supplierId,
        };

        if (isEditMode && product) {
            updateProduct(user.uid, product.id, data);
            toast({ title: "Success", description: "Product update initiated." });
        } else {
            addProduct(user.uid, data);
            toast({ title: "Success", description: "Product add initiated." });
        }
        
        await onFormSuccess();
        setIsOpen(false);
    });
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex h-full flex-col">
            <SheetHeader>
              <SheetTitle>{isEditMode ? "Edit Product" : "Add New Product"}</SheetTitle>
              <SheetDescription>
                {isEditMode
                  ? "Update the details of your product template."
                  : "Fill in the details to add a new product template."}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-4 py-8">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Apples" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Fruits" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="supplierId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supplier (Optional)</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a supplier" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {suppliers.map(supplier => (
                            <SelectItem key={supplier.id} value={supplier.id}>
                                {supplier.name}
                            </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <SheetFooter>
              <SheetClose asChild>
                <Button type="button" variant="outline">Cancel</Button>
              </SheetClose>
              <Button type="submit" disabled={isPending} className="bg-accent hover:bg-accent/90">
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditMode ? "Save Changes" : "Add Product"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
