
import type { Timestamp } from "firebase/firestore";

export type UserProfile = {
  uid: string;
  email: string | null;
  displayName: string | null;
  registrationDate?: Date | Timestamp;
};

// Represents a product template
export type Product = {
  id: string;
  userId: string;
  name: string;
  category: string;
  supplierId?: string;
  supplierName?: string; // For display
  totalQuantity: number; // Aggregated from all batches
};

// Represents a specific batch of a product
export type Batch = {
  id: string;
  userId: string;
  productId: string;
  productName?: string; // For display
  batchNumber: string;
  quantity: number;
  expirationDate: Date | Timestamp;
  receivedDate: Date | Timestamp;
};

export type StockLog = {
  id: string;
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

// Types for the Goods Receipt Form
export type GoodsReceiptItem = {
  productId?: string;
  productName: string;
  isNewProduct?: boolean;
  category?: string;
  quantity: number;
  expirationDate: Date;
};

export type GoodsReceiptFormValues = {
  supplierId?: string;
  receivedDate: Date;
  items: GoodsReceiptItem[];
};

// Snapshot of an item in a receipt
export type GoodsReceiptItemSnapshot = {
  productName: string;
  category: string;
  quantity: number;
  expirationDate: Date | Timestamp;
}

// Type for the stored GoodsReceipt document
export type GoodsReceipt = {
  id: string;
  userId: string;
  supplierId?: string;
  supplierName?: string; // Denormalized for display
  receivedDate: Date | Timestamp;
  totalItems: number;
  totalQuantity: number;
  items: GoodsReceiptItemSnapshot[]; // A copy of the items for history
};

// Type for displaying history in the table
export type GoodsReceiptHistory = {
    id: string;
    receivedDate: Date;
    supplierName: string;
    totalItems: number;
    totalQuantity: number;
}
