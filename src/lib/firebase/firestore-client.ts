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
  runTransaction,
  getDoc,
  collectionGroup,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/client-init';
import type { Product, StockLog, Supplier, Batch, GoodsReceiptFormValues, GoodsReceipt, GoodsReceiptHistory, GoodsReceiptItemSnapshot } from '@/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { format } from 'date-fns';

// This file is for client-side firestore operations.

// --- PRODUCTS ---

export const getProducts = async (userId: string): Promise<Product[]> => {
  const { firestore: db } = initializeFirebase();
  if (!userId) return [];

  const productsColRef = collection(db, `users/${userId}/products`);
  const q = query(productsColRef, orderBy('name', 'asc'));

  try {
    const productSnapshot = await getDocs(q);
    const products = productSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Product[];
    
    // For each product, get the total quantity from its batches
    const batchPromises = products.map(product => {
      const batchesCol = collection(db, `users/${userId}/products/${product.id}/batches`);
      return getDocs(batchesCol).then(batchesSnapshot => {
        product.totalQuantity = batchesSnapshot.docs.reduce((acc, doc) => acc + (doc.data().quantity || 0), 0);
      });
    });
    
    await Promise.all(batchPromises);
    
    const suppliers = await getSuppliers(userId);
    const supplierMap = new Map(suppliers.map(s => [s.id, s.name]));

    return products.map(p => ({
        ...p,
        supplierName: p.supplierId ? supplierMap.get(p.supplierId) : 'N/A',
    }));

  } catch (serverError) {
    if (serverError instanceof FirestorePermissionError) throw serverError;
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

        const batchPromises = products.map(async (product) => {
            const batchesRef = collection(db, `users/${userId}/products/${product.id}/batches`);
            const q = query(batchesRef);
            const batchSnapshot = await getDocs(q);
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
        if (serverError instanceof FirestorePermissionError) {
            throw serverError;
        }
        const permissionError = new FirestorePermissionError({
            path: `Error fetching batches for user ${userId}`,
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
    const products = await getProducts(userId);
    const batches = await getAllBatches(userId);
    
    const now = new Date();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(now.getDate() + 7);

    const totalProducts = products.length;
    let expiredBatches = 0;
    let nearExpiryBatches = 0;
    
    batches.forEach((batch) => {
        if (!batch || !batch.expirationDate || batch.quantity === 0) return;
        const expDate = batch.expirationDate as Date;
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
    throw error;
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
            if (!batch || !batch.expirationDate || batch.quantity === 0) return;
            const expDate = batch.expirationDate as Date;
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
  let attempt = 0;
  
  while (attempt < 5) { // Try a few times to find a unique number
      try {
          const cGroup = collectionGroup(db, 'batches');
          // This query requires a composite index on userId and batchNumber.
          // The permission error is often a symptom of a missing index.
          const q = query(
              cGroup,
              where('userId', '==', userId),
              where('batchNumber', '>=', `${dateStr}-000`),
              where('batchNumber', '<=', `${dateStr}-999`)
          );
          const snapshot = await getDocs(q);
          const existingBatches = snapshot.docs.map(doc => doc.data().batchNumber as string);

          let maxNum = -1;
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
          if (error instanceof Error && error.message.includes('firestore/permission-denied')) {
            // This is often a misleading error for a missing index on collectionGroup queries
            console.warn("Permission denied on collectionGroup query. This often indicates a missing Firestore index. Falling back to timestamp-based batch number. Index required: collection: 'batches', fields: 'userId' (asc), 'batchNumber' (asc).");
            break; // Exit loop and use fallback
          }
          console.warn(`Attempt ${attempt + 1} to generate sequential batch number failed. Retrying...`, error);
          attempt++;
      }
  }

  // Fallback if the query fails repeatedly
  return `${dateStr}-${Date.now() % 1000}`;
};


// --- GOODS RECEIPT ---

export const getGoodsReceipts = async (userId: string): Promise<GoodsReceiptHistory[]> => {
    const { firestore: db } = initializeFirebase();
    if (!userId) return [];
    
    const receiptsRef = collection(db, `users/${userId}/goodsReceipts`);
    const q = query(receiptsRef, orderBy('receivedDate', 'desc'));

    try {
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => {
            const data = doc.data() as GoodsReceipt;
            return {
                id: doc.id,
                receivedDate: (data.receivedDate as Timestamp).toDate(),
                supplierName: data.supplierName || 'N/A',
                totalItems: data.totalItems,
                totalQuantity: data.totalQuantity
            }
        });
    } catch (serverError) {
        const permissionError = new FirestorePermissionError({
            path: `users/${userId}/goodsReceipts`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    }
}

export const getGoodsReceiptById = async (userId: string, receiptId: string): Promise<GoodsReceipt | null> => {
    const { firestore: db } = initializeFirebase();
    if (!userId) return null;

    const receiptRef = doc(db, `users/${userId}/goodsReceipts`, receiptId);
    
    try {
        const docSnap = await getDoc(receiptRef);
        if (!docSnap.exists()) {
            return null;
        }
        const data = docSnap.data();
        return { 
            id: docSnap.id, 
            ...data,
            receivedDate: (data.receivedDate as Timestamp).toDate(),
            items: data.items.map((item: any) => ({
                ...item,
                expirationDate: (item.expirationDate as Timestamp).toDate()
            }))
        } as GoodsReceipt;
    } catch (serverError) {
        const permissionError = new FirestorePermissionError({
            path: receiptRef.path,
            operation: 'get',
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    }
};

export const deleteGoodsReceipt = (userId: string, receiptId: string) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to delete a receipt.');
    const receiptDocRef = doc(db, `users/${userId}/goodsReceipts`, receiptId);
    
    deleteDoc(receiptDocRef).catch((serverError) => {
        const permissionError = new FirestorePermissionError({
            path: receiptDocRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
};


export const processGoodsReceipt = async (userId: string, receiptData: GoodsReceiptFormValues, receiptIdToOverwrite?: string) => {
    const { firestore: db } = initializeFirebase();

    return runTransaction(db, async (transaction) => {
        // If it's an edit, we need to delete the old receipt and its associated batches
        if (receiptIdToOverwrite) {
            const oldReceiptRef = doc(db, `users/${userId}/goodsReceipts`, receiptIdToOverwrite);
            const oldReceiptSnap = await transaction.get(oldReceiptRef);
            if (oldReceiptSnap.exists()) {
                const oldReceiptData = oldReceiptSnap.data() as GoodsReceipt;
                // This is a simplified deletion. A robust solution would check if batches have been modified.
                const oldBatchNumbers = oldReceiptData.items.map(item => {
                    const dateStr = format(oldReceiptData.receivedDate.toDate(), 'yyyyMMdd');
                    // This relies on guessing the batch numbers. A better way would be to store batchIds on the receipt.
                    // For now, we assume we can't reliably delete old batches and just delete the receipt record.
                });
                transaction.delete(oldReceiptRef);
            }
        }

        const productsColRef = collection(db, `users/${userId}/products`);
        
        const suppliersColRef = collection(db, `users/${userId}/suppliers`);
        const supplierDocs = await getDocs(suppliersColRef); // Not in transaction, but ok for this read
        const supplierMap = new Map(supplierDocs.docs.map(doc => [doc.id, doc.data().name]));

        const newReceiptRef = receiptIdToOverwrite
            ? doc(db, `users/${userId}/goodsReceipts`, receiptIdToOverwrite)
            : doc(collection(db, `users/${userId}/goodsReceipts`));

        const totalQuantity = receiptData.items.reduce((sum, item) => sum + item.quantity, 0);
        
        const goodsReceiptDoc: Omit<GoodsReceipt, 'id'> = {
            userId,
            receivedDate: Timestamp.fromDate(receiptData.receivedDate),
            supplierId: receiptData.supplierId,
            supplierName: receiptData.supplierId ? supplierMap.get(receiptData.supplierId) : undefined,
            totalItems: receiptData.items.length,
            totalQuantity: totalQuantity,
            items: receiptData.items.map(i => ({ 
                productName: i.productName, 
                category: i.category || 'Ukategorisert',
                quantity: i.quantity, 
                expirationDate: Timestamp.fromDate(i.expirationDate) 
            }) as GoodsReceiptItemSnapshot),
        };
        transaction.set(newReceiptRef, goodsReceiptDoc);


        for (const item of receiptData.items) {
            let productId = item.productId;

            if (item.isNewProduct || !productId) {
                 const newProductRef = doc(productsColRef);
                 const newProductData = {
                     userId: userId,
                     name: item.productName,
                     category: item.category || "Uncategorized",
                     supplierId: receiptData.supplierId === 'none' ? undefined : receiptData.supplierId,
                 };
                 transaction.set(newProductRef, newProductData);
                 productId = newProductRef.id;
            }
            
            if (!productId) {
                throw new Error(`Could not find or create product: ${item.productName}`);
            }

            const batchNumber = await generateBatchNumber(userId, receiptData.receivedDate);

            const batchRef = doc(collection(db, `users/${userId}/products/${productId}/batches`));
            const batchData = {
                userId,
                productId,
                batchNumber,
                quantity: item.quantity,
                expirationDate: Timestamp.fromDate(item.expirationDate),
                receivedDate: Timestamp.fromDate(receiptData.receivedDate),
            };
            transaction.set(batchRef, batchData);
        }
    }).catch(error => {
        console.error("Transaction failed: ", error);
        const permissionError = new FirestorePermissionError({
            path: `users/${userId} (Transaction)`,
            operation: 'write',
            requestResourceData: receiptData,
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    });
};
