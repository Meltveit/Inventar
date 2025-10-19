
"use client";

import React, { useTransition } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { updateStockCounts } from "@/lib/firebase/firestore-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import type { InventoryItem } from "@/lib/types";
import { Loader2 } from "lucide-react";
import { useUser } from "@/firebase";

const formSchema = z.object({
  items: z.array(
    z.object({
      itemId: z.string(),
      itemName: z.string(),
      newQuantity: z.coerce.number().min(0, "Must be 0 or more"),
      previousQuantity: z.number(),
    })
  ),
});

type StockTableProps = {
  initialItems: InventoryItem[];
};

export function StockTable({ initialItems }: StockTableProps) {
  const { user } = useUser();
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      items: initialItems.map((item) => ({
        itemId: item.id,
        itemName: item.name,
        newQuantity: item.quantity,
        previousQuantity: item.quantity,
      })),
    },
  });

  const { fields } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!user) {
        toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }

    const changedItems = values.items.filter(
        (item) => item.newQuantity !== item.previousQuantity
    );

    if (changedItems.length === 0) {
        toast({ title: "No Changes", description: "No stock quantities were changed." });
        return;
    }

    startTransition(async () => {
      try {
        await updateStockCounts(user.uid, changedItems);
        toast({ title: "Success", description: "Stock count updated successfully." });
        form.reset({
            items: values.items.map(item => ({...item, previousQuantity: item.newQuantity}))
        });
      } catch (error) {
        console.error("Error updating stock counts:", error);
        toast({ title: "Error", description: "Failed to update stock count.", variant: "destructive" });
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item Name</TableHead>
                <TableHead className="w-40 text-center">Current Quantity</TableHead>
                <TableHead className="w-48 text-center">New Count</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fields.map((field, index) => (
                <TableRow key={field.id}>
                  <TableCell className="font-medium">{initialItems[index].name}</TableCell>
                  <TableCell className="text-center">{field.previousQuantity}</TableCell>
                  <TableCell>
                    <FormField
                      control={form.control}
                      name={`items.${index}.newQuantity`}
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input type="number" className="text-center" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={isPending} className="bg-accent hover:bg-accent/90">
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Stock Counts
          </Button>
        </div>
      </form>
    </Form>
  );
}
