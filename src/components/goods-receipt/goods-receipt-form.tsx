
'use client';

import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useState, useEffect, useTransition } from 'react';
import { format } from 'date-fns';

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
  FormDescription,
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from "@/hooks/use-toast";
import type { Product, Supplier, GoodsReceiptFormValues } from "@/lib/types";
import { getSuppliers, getProducts, processGoodsReceipt } from "@/lib/firebase/firestore-client";
import { Loader2, PlusCircle, Trash2, CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';


const goodsReceiptItemSchema = z.object({
    productId: z.string().optional(),
    productName: z.string().min(1, "Product name is required."),
    isNewProduct: z.boolean().default(false),
    category: z.string().optional(),
    quantity: z.coerce.number().min(1, "Quantity must be at least 1."),
    expirationDate: z.date({ required_error: "Expiration date is required."}),
});

const formSchema = z.object({
  supplierId: z.string().optional(),
  receivedDate: z.date(),
  items: z.array(goodsReceiptItemSchema).min(1, "You must add at least one item."),
});

type GoodsReceiptFormProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  userId: string;
  onFormSuccess: () => Promise<void>;
  editModeValues?: GoodsReceiptFormValues;
  receiptIdToOverwrite?: string;
};

export function GoodsReceiptForm({ 
    isOpen, 
    setIsOpen, 
    userId, 
    onFormSuccess,
    editModeValues,
    receiptIdToOverwrite,
}: GoodsReceiptFormProps) {
    const { toast } = useToast();
    const [isPending, startTransition] = useTransition();
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const isEditMode = !!editModeValues;
    
    const form = useForm<GoodsReceiptFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: isEditMode && editModeValues ? editModeValues : {
            receivedDate: new Date(),
            supplierId: '',
            items: [],
        },
    });

    const { fields, append, remove, update, replace } = useFieldArray({
        control: form.control,
        name: "items",
    });

    const watchedItems = useWatch({
      control: form.control,
      name: 'items',
    });

    useEffect(() => {
        if (userId && isOpen) { 
            Promise.all([getSuppliers(userId), getProducts(userId)])
                .then(([fetchedSuppliers, fetchedProducts]) => {
                    setSuppliers(fetchedSuppliers);
                    setProducts(fetchedProducts);

                    // If in edit mode, populate the form
                    if (isEditMode && editModeValues) {
                        const itemsWithFullData = editModeValues.items.map(item => {
                            const product = fetchedProducts.find(p => p.name.toLowerCase() === item.productName.toLowerCase());
                            return {
                                ...item,
                                productId: product?.id,
                                category: product?.category,
                                isNewProduct: !product,
                            };
                        });
                        form.reset({
                            receivedDate: editModeValues.receivedDate,
                            supplierId: editModeValues.supplierId,
                            items: itemsWithFullData
                        });
                    } else {
                        // Reset form for new entry
                        form.reset({
                            receivedDate: new Date(),
                            supplierId: '',
                            items: [],
                        });
                    }
                });
        }
    }, [userId, isOpen, isEditMode, editModeValues, form]);

    const handleProductSelect = (index: number, productId: string) => {
        const product = products.find(p => p.id === productId);
        if (product) {
            update(index, {
                ...watchedItems[index],
                productId: product.id,
                productName: product.name,
                category: product.category,
                isNewProduct: false,
            });
            form.clearErrors(`items.${index}.productName`);
        }
    };
    
    const onSubmit = (values: GoodsReceiptFormValues) => {
        startTransition(async () => {
            try {
                await processGoodsReceipt(userId, values, receiptIdToOverwrite);
                toast({
                    title: isEditMode ? "Varemottak oppdatert!" : "Varemottak registrert!",
                    description: "Endringene har blitt lagret.",
                });
                await onFormSuccess();
                setIsOpen(false);
            } catch (error) {
                 console.error("Error processing goods receipt: ", error);
                 toast({
                    title: "Feil",
                    description: "Kunne ikke lagre varemottak.",
                    variant: "destructive",
                });
            }
        });
    }

    const handleProductNameChange = (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
        const newName = e.target.value;
        form.setValue(`items.${index}.productName`, newName);

        const existingProduct = products.find(p => p.name.toLowerCase() === newName.toLowerCase());
        if (existingProduct) {
             update(index, {
                ...watchedItems[index],
                productName: newName,
                productId: existingProduct.id,
                category: existingProduct.category,
                isNewProduct: false,
            });
        } else {
             update(index, {
                ...watchedItems[index],
                productName: newName,
                productId: undefined,
                category: '',
                isNewProduct: true,
            });
        }
    }


    return (
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetContent className="sm:max-w-3xl">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="flex h-full flex-col">
                        <SheetHeader>
                            <SheetTitle>{isEditMode ? 'Rediger' : 'Registrer'} Varemottak</SheetTitle>
                            <SheetDescription>
                                {isEditMode ? 'Endre detaljene for dette varemottaket.' : 'Registrer nye varer og batcher i systemet.'}
                            </SheetDescription>
                        </SheetHeader>
                        
                        <div className="flex-1 space-y-6 py-6 overflow-y-auto pr-6">
                            <Card>
                                <CardContent className="p-6 space-y-6">
                                    <div className="grid md:grid-cols-2 gap-6">
                                        <FormField
                                            control={form.control}
                                            name="supplierId"
                                            render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Leverandør (valgfritt)</FormLabel>
                                                <Select onValueChange={field.onChange} value={field.value || ''}>
                                                <FormControl>
                                                    <SelectTrigger>
                                                    <SelectValue placeholder="Velg en leverandør" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContent>
                                                    <SelectItem value="none">Ingen</SelectItem>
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
                                        <FormField
                                            control={form.control}
                                            name="receivedDate"
                                            render={({ field }) => (
                                                <FormItem className="flex flex-col">
                                                <FormLabel>Mottaksdato</FormLabel>
                                                <Popover>
                                                    <PopoverTrigger asChild>
                                                    <FormControl>
                                                        <Button
                                                        variant={"outline"}
                                                        className={cn(
                                                            "w-full pl-3 text-left font-normal",
                                                            !field.value && "text-muted-foreground"
                                                        )}
                                                        >
                                                        {field.value ? (
                                                            format(new Date(field.value), "PPP")
                                                        ) : (
                                                            <span>Velg en dato</span>
                                                        )}
                                                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                        </Button>
                                                    </FormControl>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-auto p-0" align="start">
                                                    <Calendar
                                                        mode="single"
                                                        selected={field.value}
                                                        onSelect={field.onChange}
                                                        disabled={(date) =>
                                                            date > new Date() || date < new Date("1900-01-01")
                                                        }
                                                        initialFocus
                                                    />
                                                    </PopoverContent>
                                                </Popover>
                                                <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                            
                            <div>
                                <h3 className="text-lg font-semibold mb-2">Varer</h3>
                                <div className="space-y-4">
                                    {fields.map((field, index) => {
                                        const currentItem = watchedItems ? watchedItems[index] : null;
                                        if (!currentItem) return null; // Add this guard clause

                                        const isNewProduct = currentItem?.isNewProduct ?? false;

                                        return (
                                        <Card key={field.id} className="relative p-4">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="absolute top-1 right-1 h-6 w-6 text-muted-foreground hover:text-destructive"
                                                onClick={() => remove(index)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
                                                <FormField
                                                    control={form.control}
                                                    name={`items.${index}.productName`}
                                                    render={({ field: nameField }) => (
                                                        <FormItem className="lg:col-span-1">
                                                            <FormLabel>Produkt</FormLabel>
                                                            <div className="flex flex-col gap-2">
                                                                <Select onValueChange={(value) => handleProductSelect(index, value)} value={currentItem?.productId || ''}>
                                                                    <SelectTrigger>
                                                                        <SelectValue placeholder="Velg produkt..." />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        {products.map((product) => (
                                                                            <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>
                                                                        ))}
                                                                    </SelectContent>
                                                                </Select>
                                                                <Input 
                                                                    {...nameField}
                                                                    placeholder="...eller skriv nytt produktnavn"
                                                                    onChange={(e) => handleProductNameChange(e, index)}
                                                                />
                                                            </div>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )}
                                                />
                                                
                                                <FormItem>
                                                     <FormLabel>Kategori</FormLabel>
                                                     {isNewProduct ? (
                                                         <FormField
                                                             control={form.control}
                                                             name={`items.${index}.category`}
                                                             render={({ field: categoryField }) => (
                                                                <FormControl>
                                                                    <Input placeholder="f.eks. Frukt" {...categoryField} />
                                                                </FormControl>
                                                             )}
                                                         />
                                                     ) : (
                                                         <div className="h-10 px-3 py-2 text-sm text-muted-foreground border rounded-md bg-muted">
                                                             {currentItem?.category || '...'}
                                                         </div>
                                                     )}
                                                     <FormMessage />
                                                 </FormItem>

                                                <FormField
                                                    control={form.control}
                                                    name={`items.${index}.quantity`}
                                                    render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel>Kvantitet</FormLabel>
                                                        <FormControl>
                                                            <Input type="number" placeholder="0" {...field} />
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                    )}
                                                />
                                                <FormField
                                                    control={form.control}
                                                    name={`items.${index}.expirationDate`}
                                                    render={({ field }) => (
                                                    <FormItem className="flex flex-col">
                                                        <FormLabel>Utløpsdato</FormLabel>
                                                        <Popover>
                                                            <PopoverTrigger asChild>
                                                            <FormControl>
                                                                <Button
                                                                variant={"outline"}
                                                                className={cn(
                                                                    "w-full pl-3 text-left font-normal",
                                                                    !field.value && "text-muted-foreground"
                                                                )}
                                                                >
                                                                {field.value ? (
                                                                    format(new Date(field.value), "PPP")
                                                                ) : (
                                                                    <span>Velg en dato</span>
                                                                )}
                                                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                                </Button>
                                                            </FormControl>
                                                            </PopoverTrigger>
                                                            <PopoverContent className="w-auto p-0" align="start">
                                                            <Calendar
                                                                mode="single"
                                                                selected={field.value}
                                                                onSelect={field.onChange}
                                                                initialFocus
                                                            />
                                                            </PopoverContent>
                                                        </Popover>
                                                        <FormMessage />
                                                    </FormItem>
                                                    )}
                                                />
                                            </div>
                                        </Card>
                                    )})}
                                </div>
                                <FormMessage>{form.formState.errors.items?.message}</FormMessage>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="mt-4"
                                    onClick={() => append({ productName: '', quantity: 1, expirationDate: new Date(), isNewProduct: true, category: '' })}
                                >
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Legg til produkt
                                </Button>
                            </div>
                        </div>
                        
                        <SheetFooter className="mt-auto pt-4 border-t">
                            <SheetClose asChild>
                                <Button type="button" variant="outline">Avbryt</Button>
                            </SheetClose>
                            <Button type="submit" disabled={isPending} className="bg-accent hover:bg-accent/90">
                                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {isEditMode ? 'Lagre endringer' : 'Registrer varemottak'}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}

    