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
  collectionGroup,
  runTransaction,
  getDoc,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/client-init';
import type { Product, StockLog, Supplier, Batch } from '@/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { format } from 'date-fns';

// This file is for client-side firestore operations.

// --- PRODUCTS ---

export const getProducts = async (userId: string): Promise<Product[]> => {
  const { firestore: db } = initializeFirebase();
  if (!userId) return [];

  const productsCol = collection(db, `users/${userId}/products`);
  const q = query(productsCol, orderBy('name', 'asc'));

  try {
    const productSnapshot = await getDocs(q);
    const products = productSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Product[];
    
    // For each product, get the total quantity from its batches
    for (const product of products) {
        const batchesCol = collection(db, `users/${userId}/products/${product.id}/batches`);
        const batchesSnapshot = await getDocs(batchesCol);
        product.totalQuantity = batchesSnapshot.docs.reduce((acc, doc) => acc + (doc.data().quantity || 0), 0);
    }
    
    const suppliers = await getSuppliers(userId);
    const supplierMap = new Map(suppliers.map(s => [s.id, s.name]));

    return products.map(p => ({
        ...p,
        supplierName: p.supplierId ? supplierMap.get(p.supplierId) : undefined,
    }))

  } catch (serverError) {
    const permissionError = new FirestorePermissionError({
      path: `users/${userId}/products`,
      operation: 'list',
    });
    errorEmitter.emit('permission-error', permissionError);
    throw permissionError;
  }
};

export const addProduct = (
  userId: string,
  product: Omit<Product, 'id' | 'userId' | 'totalQuantity' | 'supplierName'>
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId) throw new Error('User ID is required.');
  const productsColRef = collection(db, `users/${userId}/products`);
  const data = { ...product, userId: userId };
  addDoc(productsColRef, data).catch((serverError) => {
    const permissionError = new FirestorePermissionError({
      path: productsColRef.path,
      operation: 'create',
      requestResourceData: data,
    });
    errorEmitter.emit('permission-error', permissionError);
  });
};

export const updateProduct = (
  userId: string,
  productId: string,
  updates: Partial<Omit<Product, 'id' | 'userId' | 'totalQuantity' | 'supplierName'>>
) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required.');
    const productDocRef = doc(db, `users/${userId}/products`, productId);
    updateDoc(productDocRef, updates).catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: productDocRef.path,
            operation: 'update',
            requestResourceData: updates,
        });
        errorEmitter.emit('permission-error', permissionError);
    });
};

export const deleteProduct = async (userId: string, productId: string) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required.');
    const productDocRef = doc(db, `users/${userId}/products`, productId);
    
    // Also delete all batches within this product
    const batchesColRef = collection(db, productDocRef.path, 'batches');
    const batchSnapshot = await getDocs(batchesColRef);
    const batch = writeBatch(db);
    batchSnapshot.forEach(doc => {
        batch.delete(doc.ref);
    });
    batch.delete(productDocRef); // Delete the product itself
    
    batch.commit().catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: productDocRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
};


// --- BATCHES ---
export const getAllBatches = async (userId: string): Promise<Batch[]> => {
    const { firestore: db } = initializeFirebase();
    if (!userId) return [];
  
    try {
        const products = await getProducts(userId);
        const productMap = new Map(products.map(p => [p.id, p.name]));
        const allBatches: Batch[] = [];

        // Using Promise.all to fetch batches for all products concurrently
        const batchPromises = products.map(async (product) => {
            const batchesRef = collection(db, `users/${userId}/products/${product.id}/batches`);
            const batchSnapshot = await getDocs(batchesRef);
            return batchSnapshot.docs.map((doc) => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    expirationDate: (data.expirationDate as Timestamp).toDate(),
                    receivedDate: (data.receivedDate as Timestamp).toDate(),
                    productName: productMap.get(data.productId) || 'Unknown Product',
                } as Batch;
            });
        });

        const batchesByProduct = await Promise.all(batchPromises);
        batchesByProduct.forEach(batches => allBatches.push(...batches));

        return allBatches;

    } catch (serverError) {
        // This will now catch errors from getProducts or the batch lookups
        const permissionError = new FirestorePermissionError({
            path: `Error fetching batches for user ${userId}`, // More generic path
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    }
}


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
    return { totalProducts: 0, expiredBatches: 0, nearExpiryBatches: 0, lowStockProducts: 0 };

  try {
    const [products, batches] = await Promise.all([getProducts(userId), getAllBatches(userId)]);
    const now = new Date();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(now.getDate() + 7);

    const totalProducts = products.length;
    let expiredBatches = 0;
    let nearExpiryBatches = 0;
    
    batches.forEach((batch) => {
        if (!batch || !batch.expirationDate) return;
        const expDate = (batch.expirationDate as Timestamp).toDate ? (batch.expirationDate as Timestamp).toDate() : batch.expirationDate;
        if (expDate < now) {
            expiredBatches++;
        } else if (expDate >= now && expDate <= sevenDaysFromNow) {
            nearExpiryBatches++;
        }
    });

    const lowStockProducts = products.filter(p => p.totalQuantity <= 5).length;
    
    return { totalProducts, expiredBatches, nearExpiryBatches, lowStockProducts };
  } catch (error) {
    if (error instanceof FirestorePermissionError) {
        throw error;
    }
    console.error(
      'An unexpected error occurred while calculating dashboard stats:',
      error
    );
    return { totalProducts: 0, expiredBatches: 0, nearExpiryBatches: 0, lowStockProducts: 0 };
  }
};

// Get items for notification generation
export const getItemsForNotification = async (userId: string) => {
    if (!userId) return { expiringItems: [], expiredItems: [] };
    
    try {
        const batches = await getAllBatches(userId);
        const now = new Date();
        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(now.getDate() + 30);

        const expiringItems: Batch[] = [];
        const expiredItems: Batch[] = [];

        batches.forEach(batch => {
            if (!batch || !batch.expirationDate) return;
            const expDate = (batch.expirationDate as Timestamp).toDate ? (batch.expirationDate as Timestamp).toDate() : batch.expirationDate;
            if (expDate < now) {
                expiredItems.push(batch);
            } else if (expDate >= now && expDate <= thirtyDaysFromNow) {
                expiringItems.push(batch);
            }
        });

        return { expiringItems, expiredItems };
    } catch (error) {
        console.error("Could not get items for notification due to a data fetching error.", error);
        return { expiringItems: [], expiredItems: [] };
    }
}

// Update stock counts in a batch
export const updateStockCounts = (
  userId: string,
  updates: {
    batchId: string;
    productId: string;
    newQuantity: number;
    previousQuantity: number;
  }[]
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId)
    throw new Error('User ID is required to update stock counts.');

  const batch = writeBatch(db);
  const timestamp = Timestamp.now();

  updates.forEach(({ productId, batchId, newQuantity, previousQuantity }) => {
    // Update batch quantity
    const batchRef = doc(db, `users/${userId}/products/${productId}/batches`, batchId);
    batch.update(batchRef, { quantity: newQuantity });

    // Create log entry in the subcollection for that BATCH
    const logRef = doc(collection(db, `users/${userId}/products/${productId}/batches/${batchId}/stockCountLogs`));
    const logEntry: Omit<StockLog, 'id'> =
      {
        userId: userId,
        countDate: timestamp,
        oldQuantity: previousQuantity,
        newQuantity: newQuantity,
        notes: 'Stock audit update',
      };
    batch.set(logRef, logEntry);
  });

  batch.commit().catch((serverError) => {
      const permissionError = new FirestorePermissionError({
          path: `users/${userId} (batch write)`,
          operation: 'write',
          requestResourceData: updates.map(u => ({ path: `products/${u.productId}/batches/${u.batchId}`, data: { quantity: u.newQuantity } }))
      });
      errorEmitter.emit('permission-error', permissionError);
  });
};

export const generateBatchNumber = async (userId: string, date: Date): Promise<string> => {
  const { firestore: db } = initializeFirebase();
  const dateStr = format(date, 'yyyyMMdd');
  
  try {
    const products = await getProducts(userId);
    const existingBatches: string[] = [];

    const batchPromises = products.map(async (product) => {
        const batchesRef = collection(db, `users/${userId}/products/${product.id}/batches`);
        const q = query(
            batchesRef,
            where('batchNumber', '>=', `${dateStr}-000`),
            where('batchNumber', '<=', `${dateStr}-999`)
        );
        const snapshot = await getDocs(q);
        snapshot.docs.forEach(doc => {
            existingBatches.push(doc.data().batchNumber as string);
        });
    });

    await Promise.all(batchPromises);
    
    let maxNum = 0;
    existingBatches.forEach(bn => {
        const numPart = bn.split('-')[1];
        if (numPart) {
            const num = parseInt(numPart, 10);
            if (num > maxNum) maxNum = num;
        }
    });
    
    const nextNum = (maxNum + 1).toString().padStart(3, '0');
    return `${dateStr}-${nextNum}`;
  } catch (error) {
    console.warn("Could not generate sequential batch number due to a query error (likely permissions or missing index). Falling back to timestamp-based number.", error);
    return `${dateStr}-${Date.now() % 1000}`;
  }
};
