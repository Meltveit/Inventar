import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  Timestamp,
  orderBy,
  limit,
  writeBatch,
} from "firebase/firestore";
import { initializeFirebase } from "@/firebase";
import type { InventoryItem, StockLog } from "@/lib/types";

const { firestore: db } = initializeFirebase();

const getInventoryCollection = (userId: string) =>
  collection(db, `users/${userId}/inventory`);

// Changed from getLogsCollection to getStockCountLogsCollection
const getStockCountLogsCollection = (userId: string, inventoryItemId: string) =>
  collection(db, `users/${userId}/inventory/${inventoryItemId}/stockCountLogs`);


// Fetch all inventory items for a user
export const getInventoryItems = async (
  userId: string
): Promise<InventoryItem[]> => {
  if (!userId) return [];
  const q = query(getInventoryCollection(userId), orderBy("expirationDate", "asc"));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((doc) => {
    const data = doc.data();
    return {
        id: doc.id,
        name: data.name,
        quantity: data.quantity,
        category: data.category,
        expirationDate: (data.expirationDate as Timestamp).toDate(),
        userId: data.userId,
    }
  }) as InventoryItem[];
};

// Add a new inventory item
export const addInventoryItem = async (
  userId: string,
  item: Omit<InventoryItem, "id" | "userId">
) => {
    if (!userId) throw new Error("User ID is required to add an item.");
    await addDoc(getInventoryCollection(userId), {
        ...item,
        userId,
        expirationDate: Timestamp.fromDate(new Date(item.expirationDate)),
    });
};

// Update an existing inventory item
export const updateInventoryItem = async (
  userId: string,
  itemId: string,
  updates: Partial<Omit<InventoryItem, 'id' | 'userId'>>
) => {
    if (!userId) throw new Error("User ID is required to update an item.");
    const itemDoc = doc(getInventoryCollection(userId), itemId);
    const dataToUpdate: any = { ...updates };
    if (updates.expirationDate && !(updates.expirationDate instanceof Timestamp)) {
        dataToUpdate.expirationDate = Timestamp.fromDate(new Date(updates.expirationDate));
    }
    await updateDoc(itemDoc, dataToUpdate);
};

// Delete an inventory item
export const deleteInventoryItem = async (userId: string, itemId: string) => {
  if (!userId) throw new Error("User ID is required to delete an item.");
  const itemDoc = doc(getInventoryCollection(userId), itemId);
  await deleteDoc(itemDoc);
};

// Fetch dashboard stats
export const getDashboardStats = async (userId: string) => {
  if (!userId) return { totalItems: 0, expiredCount: 0, nearExpiryCount: 0 };
  
  const inventory = await getInventoryItems(userId);
  const now = new Date();
  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(now.getDate() + 7);

  let totalItems = 0;
  let expiredCount = 0;
  let nearExpiryCount = 0;

  inventory.forEach(item => {
    totalItems += item.quantity;
    const expDate = item.expirationDate as Date;
    if (expDate < now) {
      expiredCount++;
    } else if (expDate >= now && expDate <= sevenDaysFromNow) {
      nearExpiryCount++;
    }
  });

  return { totalItems, expiredCount, nearExpiryCount };
};

// Get items for notification generation
export const getItemsForNotification = async (userId: string) => {
    if (!userId) return { expiringItems: [], expiredItems: [] };
    
    const inventory = await getInventoryItems(userId);
    const now = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(now.getDate() + 30);

    const expiringItems: InventoryItem[] = [];
    const expiredItems: InventoryItem[] = [];

    inventory.forEach(item => {
        const expDate = item.expirationDate as Date;
        if (expDate < now) {
            expiredItems.push(item);
        } else if (expDate >= now && expDate <= thirtyDaysFromNow) {
            expiringItems.push(item);
        }
    });

    return { expiringItems, expiredItems };
}

// Update stock counts in a batch
export const updateStockCounts = async (
  userId: string,
  updates: { itemId: string; newQuantity: number; previousQuantity: number, itemName: string }[]
) => {
  if (!userId) throw new Error("User ID is required to update stock counts.");
  const batch = writeBatch(db);
  const timestamp = Timestamp.now();

  updates.forEach(({ itemId, newQuantity, previousQuantity, itemName }) => {
    // Update inventory item quantity
    const itemRef = doc(getInventoryCollection(userId), itemId);
    batch.update(itemRef, { quantity: newQuantity });

    // Create log entry in the subcollection for that item
    const logRef = doc(getStockCountLogsCollection(userId, itemId));
    const logEntry: Omit<StockLog, "id"| "inventoryItemId" | "userId" | "countDate"> = {
        oldQuantity: previousQuantity,
        newQuantity: newQuantity,
        notes: "Stock audit update", // Or pass in more detailed notes
    };
     batch.set(logRef, {
      ...logEntry,
      userId: userId,
      inventoryItemId: itemId,
      countDate: timestamp,
    });
  });

  await batch.commit();
};
