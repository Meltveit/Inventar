import type { Timestamp } from "firebase/firestore";

export type UserProfile = {
  uid: string;
  email: string | null;
  displayName: string | null;
  registrationDate?: Date | Timestamp;
};

// Represents a product template, without stock information
export type Product = {
  id: string;
  name: string;
  category: string;
  userId: string;
  supplierId?: string;
  supplierName?: string; // For display purposes
  totalQuantity?: number; // Aggregated from batches, for display
};

// Represents a specific batch of a product, with stock information
export type Batch = {
  id: string;
  productId: string;
  productName?: string; // For display
  batchNumber: string;
  quantity: number;
  expirationDate: Date | Timestamp;
  receivedDate: Date | Timestamp;
  userId: string;
};

// Replaces the old InventoryItem
export type InventoryItem = Product & {
    batches: Batch[];
}

export type StockLog = {
  id: string;
  batchId: string; // Changed from inventoryItemId
  productId: string;
  userId: string;
  countDate: Date | Timestamp;
  oldQuantity: number;
  newQuantity: number;
  notes?: string;
};

export type Supplier = {
  id: string;
  userId: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
};

// Represents the data structure for the goods receipt form
export type GoodsReceiptFormValues = {
    receivedDate: Date;
    supplierId?: string;
    items: {
        productId?: string;
        productName: string;
        isNewProduct: boolean;
        category?: string;
        quantity: number;
        expirationDate: Date;
    }[];
};


// Represents a snapshot of an item within a goods receipt document
export type GoodsReceiptItemSnapshot = {
    productId: string;
    productName: string;
    category: string;
    quantity: number;
    expirationDate: Date | Timestamp;
};


// Represents the full goods receipt document stored in Firestore
export type GoodsReceipt = {
    id: string;
    userId: string;
    receivedDate: Date | Timestamp;
    supplierId?: string;
    supplierName?: string;
    totalItems: number;
    totalQuantity: number;
    items: GoodsReceiptItemSnapshot[];
};


// A summarized version for the history list view
export type GoodsReceiptHistory = {
    id: string;
    receivedDate: Date | Timestamp;
    supplierName: string;
    totalItems: number;
    totalQuantity: number;
}
