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
  email: string;
  phone?: string;
};
