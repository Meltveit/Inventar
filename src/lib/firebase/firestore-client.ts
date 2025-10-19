import {
  getFirestore,
  collection,
  query,
  orderBy,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/client-init';
import type { InventoryItem, StockLog } from '@/lib/types';

// This file is for client-side firestore operations.

// Fetch all inventory items for a user
export const getInventoryItems = async (
  userId: string
): Promise<InventoryItem[]> => {
  const { firestore: db } = initializeFirebase();
  if (!userId) return [];
  const getInventoryCollection = (userId: string) =>
    collection(db, `users/${userId}/inventory`);

  const q = query(
    getInventoryCollection(userId),
    orderBy('expirationDate', 'asc')
  );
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
    };
  }) as InventoryItem[];
};

// Add a new inventory item
export const addInventoryItem = async (
  userId: string,
  item: Omit<InventoryItem, 'id' | 'userId'>
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId) throw new Error('User ID is required to add an item.');
  const inventoryColRef = collection(db, `users/${userId}/inventory`);
  await addDoc(inventoryColRef, {
    ...item,
    userId: userId,
  });
};

// Update an existing inventory item
export const updateInventoryItem = async (
  userId: string,
  itemId: string,
  updates: Partial<Omit<InventoryItem, 'id' | 'userId'>>
) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to update an item.');
    const itemDocRef = doc(db, `users/${userId}/inventory`, itemId);
    await updateDoc(itemDocRef, updates);
};

// Delete an inventory item
export const deleteInventoryItem = async (userId: string, itemId: string) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to delete an item.');
    const itemDocRef = doc(db, `users/${userId}/inventory`, itemId);
    await deleteDoc(itemDocRef);
};


// Fetch dashboard stats
export const getDashboardStats = async (userId: string) => {
  if (!userId)
    return { totalItems: 0, expiredCount: 0, nearExpiryCount: 0, lowStockCount: 0 };

  const inventory = await getInventoryItems(userId);
  const now = new Date();
  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(now.getDate() + 7);

  let totalItems = 0;
  let expiredCount = 0;
  let nearExpiryCount = 0;
  let lowStockCount = 0;

  inventory.forEach((item) => {
    totalItems += item.quantity;
    const expDate = item.expirationDate as Date;
    if (expDate < now) {
      expiredCount++;
    } else if (expDate >= now && expDate <= sevenDaysFromNow) {
      nearExpiryCount++;
    }

    if (item.quantity <= 5) {
        lowStockCount++;
    }
  });

  return { totalItems, expiredCount, nearExpiryCount, lowStockCount };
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
  updates: {
    itemId: string;
    newQuantity: number;
    previousQuantity: number;
    itemName: string;
  }[]
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId)
    throw new Error('User ID is required to update stock counts.');

  const batch = writeBatch(db);
  const timestamp = Timestamp.now();

  updates.forEach(({ itemId, newQuantity, previousQuantity }) => {
    // Update inventory item quantity
    const itemRef = doc(db, `users/${userId}/inventory`, itemId);
    batch.update(itemRef, { quantity: newQuantity });

    // Create log entry in the subcollection for that item
    const logRef = doc(collection(db, `users/${userId}/inventory/${itemId}/stockCountLogs`));
    const logEntry: Omit<StockLog, 'id' | 'inventoryItemId' | 'userId' | 'countDate'> =
      {
        oldQuantity: previousQuantity,
        newQuantity: newQuantity,
        notes: 'Stock audit update',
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
