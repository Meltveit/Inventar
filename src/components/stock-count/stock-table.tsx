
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
import type { Batch } from "@/lib/types";
import { Loader2 } from "lucide-react";
import { useUser } from "@/firebase";
import { format } from "date-fns";

const formSchema = z.object({
  batches: z.array(
    z.object({
      batchId: z.string(),
      productId: z.string(),
      productName: z.string(),
      batchNumber: z.string(),
      newQuantity: z.coerce.number().min(0, "Must be 0 or more"),
      previousQuantity: z.number(),
    })
  ),
});

type StockTableProps = {
  initialBatches: Batch[];
  onStockUpdated: () => void;
};

export function StockTable({ initialBatches, onStockUpdated }: StockTableProps) {
  const { user } = useUser();
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      batches: initialBatches.map((batch) => ({
        batchId: batch.id,
        productId: batch.productId,
        productName: batch.productName || 'N/A',
        batchNumber: batch.batchNumber,
        newQuantity: batch.quantity,
        previousQuantity: batch.quantity,
      })),
    },
  });

  const { fields } = useFieldArray({
    control: form.control,
    name: "batches",
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!user) {
        toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }

    const changedItems = values.batches.filter(
        (item) => item.newQuantity !== item.previousQuantity
    );

    if (changedItems.length === 0) {
        toast({ title: "No Changes", description: "No stock quantities were changed." });
        return;
    }

    startTransition(async () => {
        updateStockCounts(user.uid, changedItems.map(b => ({
            batchId: b.batchId,
            productId: b.productId,
            newQuantity: b.newQuantity,
            previousQuantity: b.previousQuantity
        })));
        toast({ title: "Success", description: "Stock count update initiated." });
        onStockUpdated();
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product Name</TableHead>
                <TableHead>Batch Number</TableHead>
                <TableHead>Expiration</TableHead>
                <TableHead className="w-40 text-center">Current Quantity</TableHead>
                <TableHead className="w-48 text-center">New Count</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fields.map((field, index) => (
                <TableRow key={field.id}>
                  <TableCell className="font-medium">{initialBatches[index].productName}</TableCell>
                  <TableCell>{initialBatches[index].batchNumber}</TableCell>
                   <TableCell>{format(initialBatches[index].expirationDate as Date, 'yyyy-MM-dd')}</TableCell>
                  <TableCell className="text-center">{field.previousQuantity}</TableCell>
                  <TableCell>
                    <FormField
                      control={form.control}
                      name={`batches.${index}.newQuantity`}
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

