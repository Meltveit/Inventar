import {
  getFirestore,
  collection,
  query,
  orderBy,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/client-init';
import type { InventoryItem } from '@/lib/types';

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
