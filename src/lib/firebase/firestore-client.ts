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
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/client-init';
import type { Product, Batch, StockLog, Supplier } from '@/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

// This file is for client-side firestore operations.


// --- PRODUCTS ---

// Fetch all products for a user
export const getProducts = async (
  userId: string
): Promise<Product[]> => {
  const { firestore: db } = initializeFirebase();
  if (!userId) return [];
  
  const suppliers = await getSuppliers(userId);
  const supplierMap = new Map(suppliers.map(s => [s.id, s.name]));

  const productsColRef = collection(db, `users/${userId}/products`);
  const q = query(
    productsColRef,
    orderBy('name', 'asc')
  );
  
  try {
    const querySnapshot = await getDocs(q);
    const products = querySnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        name: data.name,
        category: data.category,
        userId: data.userId,
        supplierId: data.supplierId,
        supplierName: data.supplierId ? supplierMap.get(data.supplierId) : undefined,
      };
    }) as Product[];

    // Fetch all batches to calculate total quantity for each product
    const allBatches = await getAllBatches(userId);
    const quantityMap = new Map<string, number>();

    allBatches.forEach(batch => {
        quantityMap.set(batch.productId, (quantityMap.get(batch.productId) || 0) + batch.quantity);
    });

    return products.map(p => ({ ...p, totalQuantity: quantityMap.get(p.id) || 0 }));

  } catch (serverError) {
    const permissionError = new FirestorePermissionError({
      path: `users/${userId}/products`,
      operation: 'list',
    });
    errorEmitter.emit('permission-error', permissionError);
    throw permissionError;
  }
};

// Add a new product
export const addProduct = (
  userId: string,
  product: Omit<Product, 'id' | 'userId' | 'supplierName' | 'totalQuantity'>
) => {
  const { firestore: db } = initializeFirebase();
  if (!userId) throw new Error('User ID is required to add a product.');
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

// Update an existing product
export const updateProduct = (
  userId: string,
  productId: string,
  updates: Partial<Omit<Product, 'id' | 'userId' | 'supplierName' | 'totalQuantity'>>
) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to update a product.');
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

// Delete a product (and all its batches)
export const deleteProduct = (userId: string, productId: string) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to delete a product.');
    const productDocRef = doc(db, `users/${userId}/products`, productId);
    // In a real app, you would also delete all subcollections (batches, stockCountLogs)
    // This requires a Cloud Function for full cleanup. Here we just delete the product doc.
    deleteDoc(productDocRef).catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: productDocRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
};


// --- BATCHES ---

// Fetch all batches for a user
export const getAllBatches = async (userId: string): Promise<Batch[]> => {
    const { firestore: db } = initializeFirebase();
    if (!userId) return [];

    // Use a collectionGroup query to get all batches for a user efficiently
    const batchesGroupRef = collectionGroup(db, 'batches');
    const q = query(batchesGroupRef, where('userId', '==', userId));
    
    try {
        const querySnapshot = await getDocs(q);

        // We still need product names, so we fetch all products once
        const products = await getProducts(userId);
        const productMap = new Map(products.map(p => [p.id, p.name]));

        return querySnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                productId: data.productId,
                productName: productMap.get(data.productId) || 'Unknown Product',
                batchNumber: data.batchNumber,
                quantity: data.quantity,
                expirationDate: (data.expirationDate as Timestamp).toDate(),
                receivedDate: (data.receivedDate as Timestamp).toDate(),
                userId: data.userId,
            };
        });
    } catch (serverError) {
        const permissionError = new FirestorePermissionError({
            path: `batches (collectionGroup for user ${userId})`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    }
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
    const allBatches = await getAllBatches(userId);
    const products = await getProducts(userId); // products already have totalQuantity
    const now = new Date();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(now.getDate() + 7);

    const totalItems = products.length;
    let expiredCount = 0;
    let nearExpiryCount = 0;

    allBatches.forEach((batch) => {
      // Only count if quantity > 0
      if (batch.quantity > 0) {
        const expDate = batch.expirationDate as Date;
        if (expDate < now) {
          expiredCount++;
        } else if (expDate <= sevenDaysFromNow) {
          nearExpiryCount++;
        }
      }
    });

    const lowStockCount = products.filter(p => (p.totalQuantity || 0) > 0 && (p.totalQuantity || 0) <= 5).length;
    
    return { totalItems, expiredCount, nearExpiryCount, lowStockCount };
  } catch (error) {
    console.error("Could not calculate dashboard stats due to a data fetching error.", error);
    // Don't re-throw, just return empty stats to avoid crashing the UI
    return { totalItems: 0, expiredCount: 0, nearExpiryCount: 0, lowStockCount: 0 };
  }
};

// Get items for notification generation
export const getItemsForNotification = async (userId: string) => {
    if (!userId) return { expiringItems: [], expiredItems: [] };
    
    try {
        const allBatches = await getAllBatches(userId);
        const now = new Date();
        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(now.getDate() + 30);

        const expiringItems: Batch[] = [];
        const expiredItems: Batch[] = [];

        allBatches.forEach(batch => {
            if (batch.quantity > 0) {
                const expDate = batch.expirationDate as Date;
                if (expDate < now) {
                    expiredItems.push(batch);
                } else if (expDate <= thirtyDaysFromNow) {
                    expiringItems.push(batch);
                }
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

  updates.forEach(({ batchId, productId, newQuantity, previousQuantity }) => {
    // Update batch item quantity
    const batchRef = doc(db, `users/${userId}/products/${productId}/batches`, batchId);
    batch.update(batchRef, { quantity: newQuantity });

    // Create log entry in the subcollection for that item
    const logRef = doc(collection(db, `users/${userId}/products/${productId}/batches/${batchId}/stockCountLogs`));
    const logEntry: Omit<StockLog, 'id'|'userId'|'countDate'> =
      {
        batchId: batchId,
        productId: productId,
        oldQuantity: previousQuantity,
        newQuantity: newQuantity,
        notes: 'Stock audit update',
      };
    const logData = {
      ...logEntry,
      userId: userId,
      countDate: timestamp,
    };
    batch.set(logRef, logData);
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
