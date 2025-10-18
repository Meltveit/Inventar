"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  addInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
} from "@/lib/firebase/firestore";
import { auth } from "@/lib/firebase/config";

const itemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  quantity: z.coerce.number().min(0, "Quantity cannot be negative"),
  category: z.string().min(1, "Category is required"),
  expirationDate: z.string().min(1, "Expiration date is required"),
});

export async function createItem(values: z.infer<typeof itemSchema>) {
  const user = auth.currentUser;
  if (!user) return { error: "You must be logged in to add an item." };

  const validatedFields = itemSchema.safeParse(values);
  if (!validatedFields.success) {
    return { error: "Invalid fields." };
  }

  try {
    await addInventoryItem(user.uid, {
        ...validatedFields.data,
        expirationDate: new Date(validatedFields.data.expirationDate)
    });
    revalidatePath("/inventory");
    revalidatePath("/dashboard");
    return { success: "Item added successfully." };
  } catch (error) {
    console.error("Error creating item: ", error);
    return { error: "Failed to add item." };
  }
}

export async function updateItem(itemId: string, values: z.infer<typeof itemSchema>) {
    const user = auth.currentUser;
    if (!user) return { error: "You must be logged in to update an item." };
  
    const validatedFields = itemSchema.safeParse(values);
    if (!validatedFields.success) {
      return { error: "Invalid fields." };
    }
  
    try {
      await updateInventoryItem(user.uid, itemId, {
        ...validatedFields.data,
        expirationDate: new Date(validatedFields.data.expirationDate)
      });
      revalidatePath("/inventory");
      revalidatePath("/dashboard");
      return { success: "Item updated successfully." };
    } catch (error) {
      console.error("Error updating item: ", error);
      return { error: "Failed to update item." };
    }
}

export async function deleteItem(itemId: string) {
    const user = auth.currentUser;
    if (!user) return { error: "You must be logged in to delete an item." };

    try {
        await deleteInventoryItem(user.uid, itemId);
        revalidatePath("/inventory");
        revalidatePath("/dashboard");
        return { success: "Item deleted successfully." };
    } catch (error) {
        console.error("Error deleting item: ", error);
        return { error: "Failed to delete item." };
    }
}
