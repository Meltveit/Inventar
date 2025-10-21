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
  getDoc,
  runTransaction,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase/client-init';
import type { Product, Batch, StockLog, Supplier, GoodsReceiptFormValues, GoodsReceipt, GoodsReceiptHistory, GoodsReceiptItemSnapshot } from '@/lib/types';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';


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
    if (serverError instanceof FirestorePermissionError) throw serverError;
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
export const deleteProduct = async (userId: string, productId: string) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required to delete a product.');

    try {
        await runTransaction(db, async (transaction) => {
            const productDocRef = doc(db, `users/${userId}/products`, productId);
            
            // Delete all batches for the product
            const batchesQuery = query(collection(db, `users/${userId}/products/${productId}/batches`));
            const batchesSnapshot = await getDocs(batchesQuery);
            batchesSnapshot.forEach(batchDoc => {
                transaction.delete(batchDoc.ref);
            });
            
            // Finally, delete the product itself
            transaction.delete(productDocRef);
        });
    } catch (serverError) {
        const permissionError = new FirestorePermissionError({
            path: `users/${userId}/products/${productId}`,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
        console.error("Transaction failed: ", serverError);
        throw permissionError;
    }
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
        }).filter(batch => batch.quantity > 0);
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

// --- GOODS RECEIPT ---

export const getGoodsReceipts = async (userId: string): Promise<GoodsReceiptHistory[]> => {
    const { firestore: db } = initializeFirebase();
    if (!userId) return [];
    
    const receiptsColRef = collection(db, `users/${userId}/goodsReceipts`);
    const q = query(receiptsColRef, orderBy('receivedDate', 'desc'));
    
    try {
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                receivedDate: (data.receivedDate as Timestamp).toDate(),
                supplierName: data.supplierName || 'N/A',
                totalItems: data.totalItems,
                totalQuantity: data.totalQuantity,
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
};

export const getGoodsReceiptById = async (userId: string, receiptId: string): Promise<GoodsReceipt | null> => {
    const { firestore: db } = initializeFirebase();
    if (!userId || !receiptId) return null;

    const receiptDocRef = doc(db, `users/${userId}/goodsReceipts`, receiptId);
    
    try {
        const docSnap = await getDoc(receiptDocRef);
        if (docSnap.exists()) {
            const data = docSnap.data();
            // Convert timestamps in items to Dates
            const items = data.items.map((item: any) => ({
                ...item,
                expirationDate: (item.expirationDate as Timestamp).toDate(),
            }));

            return {
                id: docSnap.id,
                receivedDate: (data.receivedDate as Timestamp).toDate(),
                items: items,
                ...data
            } as GoodsReceipt;
        } else {
            return null;
        }
    } catch (serverError) {
        const permissionError = new FirestorePermissionError({
            path: receiptDocRef.path,
            operation: 'get',
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    }
};

export const deleteGoodsReceipt = async (userId: string, receiptId: string): Promise<void> => {
    const { firestore: db } = initializeFirebase();
    if (!userId || !receiptId) throw new Error("User ID and Receipt ID are required.");

    const receiptRef = doc(db, `users/${userId}/goodsReceipts`, receiptId);
    try {
        await deleteDoc(receiptRef);
    } catch (serverError) {
        const permissionError = new FirestorePermissionError({
            path: receiptRef.path,
            operation: 'delete',
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    }
};

export const processGoodsReceipt = async (
  userId: string,
  formValues: GoodsReceiptFormValues,
  receiptIdToOverwrite?: string
) => {
    const { firestore: db } = initializeFirebase();
    if (!userId) throw new Error('User ID is required.');

    try {
        await runTransaction(db, async (transaction) => {
            const allProducts = await getProducts(userId);
            const productMap = new Map(allProducts.map(p => [p.name.toLowerCase(), p]));
            const supplierMap = new Map((await getSuppliers(userId)).map(s => [s.id, s.name]));

            const batchNumber = `GR-${new Date().toISOString().split('T')[0]}-${Math.random().toString(36).substring(2, 8)}`;
            
            const itemsToSave: GoodsReceiptItemSnapshot[] = [];
            let totalQuantity = 0;

            // If we are overwriting, first delete the old receipt and its batches
            if (receiptIdToOverwrite) {
                const oldReceiptRef = doc(db, `users/${userId}/goodsReceipts`, receiptIdToOverwrite);
                const oldReceiptSnap = await transaction.get(oldReceiptRef);
                if (oldReceiptSnap.exists()) {
                    const oldReceiptData = oldReceiptSnap.data() as GoodsReceipt;
                    // Delete associated batches
                    for (const item of oldReceiptData.items) {
                        const batchesQuery = query(
                            collection(db, `users/${userId}/products/${item.productId}/batches`),
                            where('batchNumber', '==', oldReceiptData.id) // Assuming batchNumber stores receiptId
                        );
                        const batchesSnapshot = await getDocs(batchesQuery); // Use getDocs within transaction context
                        batchesSnapshot.forEach(batchDoc => transaction.delete(batchDoc.ref));
                    }
                    // Delete the receipt itself
                    transaction.delete(oldReceiptRef);
                }
            }


            for (const item of formValues.items) {
                let productId = item.productId;
                let productCategory = item.category;

                // If it's a new product, create it first
                if (item.isNewProduct || !productId) {
                    const existingProduct = productMap.get(item.productName.toLowerCase());
                    if (existingProduct) {
                         productId = existingProduct.id;
                         productCategory = existingProduct.category;
                    } else {
                        const productData = {
                            name: item.productName,
                            category: item.category || 'Ukategorisert',
                            userId: userId,
                            supplierId: formValues.supplierId || '',
                        };
                        const newProductRef = doc(collection(db, `users/${userId}/products`));
                        transaction.set(newProductRef, productData);
                        productId = newProductRef.id;
                        productCategory = productData.category;
                    }
                } else if (!productCategory) {
                     const product = allProducts.find(p => p.id === productId);
                     productCategory = product?.category;
                }

                if (!productId) {
                    throw new Error(`Could not find or create product: ${item.productName}`);
                }
                
                // Create the new batch for the product
                const newBatchRef = doc(collection(db, `users/${userId}/products/${productId}/batches`));
                const batchData: Omit<Batch, 'id' | 'productName'> = {
                    productId: productId,
                    batchNumber: receiptIdToOverwrite || batchNumber, // Use new or old receipt ID
                    quantity: item.quantity,
                    expirationDate: Timestamp.fromDate(item.expirationDate),
                    receivedDate: Timestamp.fromDate(formValues.receivedDate),
                    userId: userId,
                };
                transaction.set(newBatchRef, batchData);

                itemsToSave.push({
                    productId: productId,
                    productName: item.productName,
                    category: productCategory || 'Ukategorisert',
                    quantity: item.quantity,
                    expirationDate: Timestamp.fromDate(item.expirationDate),
                });
                totalQuantity += item.quantity;
            }

            // Create the goods receipt log document
            const receiptRef = doc(collection(db, `users/${userId}/goodsReceipts`));
            const receiptData: Omit<GoodsReceipt, 'id'> = {
                userId: userId,
                receivedDate: Timestamp.fromDate(formValues.receivedDate),
                supplierId: formValues.supplierId,
                supplierName: formValues.supplierId ? supplierMap.get(formValues.supplierId) : 'N/A',
                totalItems: itemsToSave.length,
                totalQuantity: totalQuantity,
                items: itemsToSave,
            };
            transaction.set(receiptIdToOverwrite ? doc(db, `users/${userId}/goodsReceipts`, receiptIdToOverwrite) : receiptRef, receiptData);
        });
    } catch (serverError) {
        console.error("Error in processGoodsReceipt transaction: ", serverError);
        const permissionError = new FirestorePermissionError({
            path: `users/${userId}/goodsReceipts`,
            operation: 'write',
            requestResourceData: formValues,
        });
        errorEmitter.emit('permission-error', permissionError);
        throw permissionError;
    }
};
