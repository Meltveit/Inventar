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
  where,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/client-init';
import type { InventoryItem, StockLog, Supplier } from '@/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

// This file is for client-side firestore operations.

// --- INVENTORY ---

// Fetch all inventory items for a user
export const getInventoryItems = async (
  userId: string
): Promise<InventoryItem[]> => {
  const { firestore: db } = initializeFirebase();
  if (!userId) return [];
  const getInventoryCollection = (userId: string) =>
    collection(db, `users/${userId}/inventory`);
    
  const suppliers = await getSuppliers(userId);
  const supplierMap = new Map(suppliers.map(s => [s.id, s.name]));

  const q = query(
    getInventoryCollection(userId),
    orderBy('expirationDate', 'asc')
  );
  
  try {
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
        supplierId: data.supplierId,
        supplierName: data.supplierId ? supplierMap.get(data.supplierId) : undefined,
      };
    }) as InventoryItem[];
  } catch (serverError) {
    const permissionError = new FirestorePermissionError({
      path: `users/${userId}/inventory`,
      operation: 'list',
    });
    errorEmitter.emit('permission-error', permissionError);
    throw permissionError;
  }
};

// Add a new inventory item
export const addInventoryItem = (
  userId: string,
  item: Omit<InventoryItem, 'id' | 'userId' | 'supplierName'>
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId) throw new Error('User ID is required to add an item.');
  const inventoryColRef = collection(db, `users/${userId}/inventory`);
  const data = { ...item, userId: userId };
  addDoc(inventoryColRef, data).catch((serverError) => {
    const permissionError = new FirestorePermissionError({
      path: inventoryColRef.path,
      operation: 'create',
      requestResourceData: data,
    });
    errorEmitter.emit('permission-error', permissionError);
  });
};

// Update an existing inventory item
export const updateInventoryItem = (
  userId: string,
  itemId: string,
  updates: Partial<Omit<InventoryItem, 'id' | 'userId' | 'supplierName'>>
) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to update an item.');
    const itemDocRef = doc(db, `users/${userId}/inventory`, itemId);
    updateDoc(itemDocRef, updates).catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: itemDocRef.path,
            operation: 'update',
            requestResourceData: updates,
        });
        errorEmitter.emit('permission-error', permissionError);
    });
};

// Delete an inventory item
export const deleteInventoryItem = (userId: string, itemId: string) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to delete an item.');
    const itemDocRef = doc(db, `users/${userId}/inventory`, itemId);
    deleteDoc(itemDocRef).catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: itemDocRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
};

// --- SUPPLIERS ---

export const getSuppliers = async (
  userId: string
): Promise<Supplier[]> => {
  const { firestore: db } = initializeFirebase();
  if (!userId) return [];
  const q = query(
    collection(db, `users/${userId}/suppliers`),
    orderBy('name', 'asc')
  );
  try {
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
    })) as Supplier[];
  } catch (serverError) {
    const permissionError = new FirestorePermissionError({
      path: `users/${userId}/suppliers`,
      operation: 'list',
    });
    errorEmitter.emit('permission-error', permissionError);
    throw permissionError;
  }
};

export const addSupplier = (
  userId: string,
  supplier: Omit<Supplier, 'id' | 'userId'>
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId) throw new Error('User ID is required to add a supplier.');
  const supplierColRef = collection(db, `users/${userId}/suppliers`);
  const data = { ...supplier, userId: userId };
  addDoc(supplierColRef, data).catch((serverError) => {
    const permissionError = new FirestorePermissionError({
        path: supplierColRef.path,
        operation: 'create',
        requestResourceData: data,
    });
    errorEmitter.emit('permission-error', permissionError);
  });
};

export const updateSupplier = (
  userId: string,
  supplierId: string,
  updates: Partial<Omit<Supplier, 'id' | 'userId'>>
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId) throw new Error('User ID is required to update a supplier.');
  const supplierDocRef = doc(db, `users/${userId}/suppliers`, supplierId);
  updateDoc(supplierDocRef, updates).catch((serverError) => {
    const permissionError = new FirestorePermissionError({
        path: supplierDocRef.path,
        operation: 'update',
        requestResourceData: updates,
    });
    errorEmitter.emit('permission-error', permissionError);
  });
};

export const deleteSupplier = (userId: string, supplierId: string) => {
  const { firestore: db } = initializeFirebase();
  if (!userId) throw new Error('User ID is required to delete a supplier.');
  const supplierDocRef = doc(db, `users/${userId}/suppliers`, supplierId);
  deleteDoc(supplierDocRef).catch((serverError) => {
    const permissionError = new FirestorePermissionError({
        path: supplierDocRef.path,
        operation: 'delete',
    });
    errorEmitter.emit('permission-error', permissionError);
  });
};


// --- DASHBOARD & REPORTS ---

// Fetch dashboard stats
export const getDashboardStats = async (userId: string) => {
  if (!userId)
    return { totalItems: 0, expiredCount: 0, nearExpiryCount: 0, lowStockCount: 0 };

  try {
    const inventory = await getInventoryItems(userId);
    const now = new Date();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(now.getDate() + 7);

    const totalItems = inventory.length;
    let expiredCount = 0;
    let nearExpiryCount = 0;
    let lowStockCount = 0;

    inventory.forEach((item) => {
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
  } catch (error) {
    // getInventoryItems will throw a permission error which we don't need to re-throw
    console.error("Could not calculate dashboard stats due to a data fetching error.");
    return { totalItems: 0, expiredCount: 0, nearExpiryCount: 0, lowStockCount: 0 };
  }
};

// Get items for notification generation
export const getItemsForNotification = async (userId: string) => {
    if (!userId) return { expiringItems: [], expiredItems: [] };
    
    try {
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
    } catch (error) {
        console.error("Could not get items for notification due to a data fetching error.");
        return { expiringItems: [], expiredItems: [] };
    }
}

// Update stock counts in a batch
export const updateStockCounts = (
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
    const logData = {
      ...logEntry,
      userId: userId,
      inventoryItemId: itemId,
      countDate: timestamp,
    };
    batch.set(logRef, logData);
  });

  batch.commit().catch((serverError) => {
      const permissionError = new FirestorePermissionError({
          path: `users/${userId} (batch write)`,
          operation: 'write',
          requestResourceData: updates.map(u => ({ path: `inventory/${u.itemId}`, data: { quantity: u.newQuantity } }))
      });
      errorEmitter.emit('permission-error', permissionError);
  });
};
