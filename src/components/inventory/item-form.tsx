
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTransition, useEffect, useState } from "react";
import { format } from "date-fns";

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
import type { InventoryItem, Supplier } from "@/lib/types";
import { addInventoryItem, updateInventoryItem, getSuppliers } from "@/lib/firebase/firestore-client";
import { Loader2 } from "lucide-react";
import { useUser } from "@/firebase";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  quantity: z.coerce.number().min(0, "Quantity cannot be negative"),
  category: z.string().min(1, "Category is required"),
  expirationDate: z.string().min(1, "Expiration date is required"),
  supplierId: z.string().optional(),
});

type ItemFormProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  item?: InventoryItem | null;
  onFormSuccess: () => Promise<void>;
};

export function ItemForm({ isOpen, setIsOpen, item, onFormSuccess }: ItemFormProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const isEditMode = !!item;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      quantity: 0,
      category: "",
      expirationDate: "",
      supplierId: "",
    },
  });

  useEffect(() => {
    if (user?.uid) {
        getSuppliers(user.uid)
            .then(setSuppliers)
            .catch(error => {
                // The permission error is handled globally, but we might want to log other errors
                // or show a specific UI state for the supplier dropdown.
                console.error("Could not fetch suppliers for form dropdown:", error);
            });
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      if (isEditMode && item) {
        form.reset({
          name: item.name,
          quantity: item.quantity,
          category: item.category,
          expirationDate: format(item.expirationDate as Date, "yyyy-MM-dd"),
          supplierId: item.supplierId || "",
        });
      } else {
        form.reset({
          name: "",
          quantity: 0,
          category: "",
          expirationDate: "",
          supplierId: "",
        });
      }
    }
  }, [isOpen, isEditMode, item, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!user) {
        toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }

    startTransition(async () => {
        const data = {
            ...values,
            supplierId: values.supplierId === "none" ? "" : values.supplierId, // Handle 'none' value
            expirationDate: new Date(values.expirationDate),
        };

        if (isEditMode && item) {
            updateInventoryItem(user.uid, item.id, data);
            toast({ title: "Success", description: "Item update initiated." });
        } else {
            addInventoryItem(user.uid, data);
            toast({ title: "Success", description: "Item add initiated." });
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
              <SheetTitle>{isEditMode ? "Edit Item" : "Add New Item"}</SheetTitle>
              <SheetDescription>
                {isEditMode
                  ? "Update the details of your inventory item."
                  : "Fill in the details to add a new item to your inventory."}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-4 py-8">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Item Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Apples" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="0" {...field} />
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
                name="expirationDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expiration Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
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
                {isEditMode ? "Save Changes" : "Add Item"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
