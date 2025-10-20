
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTransition, useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { Supplier } from "@/lib/types";
import { addSupplier, updateSupplier } from "@/lib/firebase/firestore-client";
import { Loader2 } from "lucide-react";
import { useUser } from "@/firebase";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  contactPerson: z.string().optional(),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
});

type SupplierFormProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  supplier?: Supplier | null;
  onFormSuccess: () => Promise<void>;
};

export function SupplierForm({ isOpen, setIsOpen, supplier, onFormSuccess }: SupplierFormProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const isEditMode = !!supplier;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      contactPerson: "",
      email: "",
      phone: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (isEditMode && supplier) {
        form.reset({
          name: supplier.name,
          contactPerson: supplier.contactPerson || "",
          email: supplier.email,
          phone: supplier.phone || "",
        });
      } else {
        form.reset({
          name: "",
          contactPerson: "",
          email: "",
          phone: "",
        });
      }
    }
  }, [isOpen, isEditMode, supplier, form]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!user) {
        toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }

    startTransition(async () => {
        try {
            if (isEditMode && supplier) {
                await updateSupplier(user.uid, supplier.id, values);
                toast({ title: "Success", description: "Supplier updated successfully." });
            } else {
                await addSupplier(user.uid, values);
                toast({ title: "Success", description: "Supplier added successfully." });
            }
            await onFormSuccess();
            setIsOpen(false);
        } catch (error) {
            console.error("Form submission error:", error);
            const action = isEditMode ? "update" : "add";
            toast({ title: "Error", description: `Failed to ${action} supplier.`, variant: "destructive" });
        }
    });
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex h-full flex-col">
            <SheetHeader>
              <SheetTitle>{isEditMode ? "Edit Supplier" : "Add New Supplier"}</SheetTitle>
              <SheetDescription>
                {isEditMode
                  ? "Update the details of your supplier."
                  : "Fill in the details to add a new supplier."}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-4 py-8">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supplier Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. ACME Inc." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contactPerson"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact Person (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="contact@acme.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="+47 123 45 678" {...field} />
                    </FormControl>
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
                {isEditMode ? "Save Changes" : "Add Supplier"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
