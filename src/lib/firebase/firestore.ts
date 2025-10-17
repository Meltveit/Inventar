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
import { db } from "./config";
import type { InventoryItem, StockLog } from "@/lib/types";

const getInventoryCollection = (userId: string) =>
  collection(db, `users/${userId}/inventory`);

const getLogsCollection = (userId: string) =>
  collection(db, `users/${userId}/logs`);

// Fetch all inventory items for a user
export const getInventoryItems = async (
  userId: string
): Promise<InventoryItem[]> => {
  if (!userId) return [];
  const q = query(getInventoryCollection(userId), orderBy("expirationDate", "asc"));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
    expirationDate: (doc.data().expirationDate as Timestamp).toDate(),
  })) as InventoryItem[];
};

// Add a new inventory item
export const addInventoryItem = async (
  userId: string,
  item: Omit<InventoryItem, "id" | "userId">
) => {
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
  updates: Partial<InventoryItem>
) => {
  const itemDoc = doc(getInventoryCollection(userId), itemId);
  const dataToUpdate = { ...updates };
  if (updates.expirationDate && !(updates.expirationDate instanceof Timestamp)) {
    dataToUpdate.expirationDate = Timestamp.fromDate(new Date(updates.expirationDate));
  }
  await updateDoc(itemDoc, dataToUpdate);
};

// Delete an inventory item
export const deleteInventoryItem = async (userId: string, itemId: string) => {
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
  const batch = writeBatch(db);
  const timestamp = Timestamp.now();

  updates.forEach(({ itemId, newQuantity, previousQuantity, itemName }) => {
    // Update inventory item
    const itemRef = doc(getInventoryCollection(userId), itemId);
    batch.update(itemRef, { quantity: newQuantity });

    // Create log entry
    const logRef = doc(getLogsCollection(userId));
    const logEntry: Omit<StockLog, "id"> = {
        itemId,
        itemName,
        previousQuantity,
        newQuantity,
        updatedAt: timestamp,
        updatedBy: userId,
    };
    batch.set(logRef, logEntry);
  });

  await batch.commit();
};
