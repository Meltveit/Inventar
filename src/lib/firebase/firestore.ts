import type { Firestore, Timestamp } from 'firebase-admin/firestore';
import type { InventoryItem, StockLog } from '@/lib/types';
import { getFirestore } from 'firebase-admin/firestore';
import '@/lib/firebase/admin';

// Fetch all inventory items for a user
export const getInventoryItems = async (
  userId: string
): Promise<InventoryItem[]> => {
  const db = getFirestore();
  if (!userId) return [];
  const getInventoryCollection = (userId: string) =>
    db.collection(`users/${userId}/inventory`);

  const q = getInventoryCollection(userId).orderBy('expirationDate', 'asc');
  const querySnapshot = await q.get();
  return querySnapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      name: data.name,
      quantity: data.quantity,
      category: data.category,
      expirationDate: (data.expirationDate as Timestamp).toDate(),
      userId: data.userId,
    };
  }) as InventoryItem[];
};

// Add a new inventory item
export const addInventoryItem = async (
  userId: string,
  item: Omit<InventoryItem, 'id' | 'userId'>
) => {
  const db = getFirestore();
  if (!userId) throw new Error('User ID is required to add an item.');
  const getInventoryCollection = (userId: string) =>
    db.collection(`users/${userId}/inventory`);
  const { Timestamp } = await import('firebase-admin/firestore');
  await getInventoryCollection(userId).add({
    ...item,
    userId: userId,
    expirationDate: Timestamp.fromDate(new Date(item.expirationDate)),
  });
};

// Update an existing inventory item
export const updateInventoryItem = async (
  userId: string,
  itemId: string,
  updates: Partial<Omit<InventoryItem, 'id' | 'userId'>>
) => {
  const db = getFirestore();
  if (!userId) throw new Error('User ID is required to update an item.');
  const getInventoryCollection = (userId: string) =>
    db.collection(`users/${userId}/inventory`);
  const { Timestamp } = await import('firebase-admin/firestore');
  const itemDoc = getInventoryCollection(userId).doc(itemId);
  const dataToUpdate: any = { ...updates };
  if (updates.expirationDate && !(updates.expirationDate instanceof Timestamp)) {
    dataToUpdate.expirationDate = Timestamp.fromDate(
      new Date(updates.expirationDate)
    );
  }
  await itemDoc.update(dataToUpdate);
};

// Delete an inventory item
export const deleteInventoryItem = async (
  userId: string,
  itemId: string
) => {
  const db = getFirestore();
  if (!userId) throw new Error('User ID is required to delete an item.');
  const getInventoryCollection = (userId: string) =>
    db.collection(`users/${userId}/inventory`);
  const itemDoc = getInventoryCollection(userId).doc(itemId);
  await itemDoc.delete();
};

// Fetch dashboard stats
export const getDashboardStats = async (userId: string) => {
  if (!userId)
    return { totalItems: 0, expiredCount: 0, nearExpiryCount: 0 };

  const inventory = await getInventoryItems(userId);
  const now = new Date();
  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(now.getDate() + 7);

  let totalItems = 0;
  let expiredCount = 0;
  let nearExpiryCount = 0;

  inventory.forEach((item) => {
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

  inventory.forEach((item) => {
    const expDate = item.expirationDate as Date;
    if (expDate < now) {
      expiredItems.push(item);
    } else if (expDate >= now && expDate <= thirtyDaysFromNow) {
      expiringItems.push(item);
    }
  });

  return { expiringItems, expiredItems };
};

// Update stock counts in a batch
export const updateStockCounts = async (
  userId: string,
  updates: {
    itemId: string;
    newQuantity: number;
    previousQuantity: number;
    itemName: string;
  }[]
) => {
  const db = getFirestore();
  if (!userId)
    throw new Error('User ID is required to update stock counts.');

  const getInventoryCollection = (userId: string) =>
    db.collection(`users/${userId}/inventory`);
  const getStockCountLogsCollection = (
    userId: string,
    inventoryItemId: string
  ) => db.collection(`users/${userId}/inventory/${inventoryItemId}/stockCountLogs`);

  const { Timestamp } = await import('firebase-admin/firestore');
  const batch = db.batch();
  const timestamp = Timestamp.now();

  updates.forEach(({ itemId, newQuantity, previousQuantity }) => {
    // Update inventory item quantity
    const itemRef = getInventoryCollection(userId).doc(itemId);
    batch.update(itemRef, { quantity: newQuantity });

    // Create log entry in the subcollection for that item
    const logRef = getStockCountLogsCollection(userId, itemId).doc();
    const logEntry: Omit<StockLog, 'id' | 'inventoryItemId' | 'userId' | 'countDate'> =
      {
        oldQuantity: previousQuantity,
        newQuantity: newQuantity,
        notes: 'Stock audit update', // Or pass in more detailed notes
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
