import type { Timestamp } from "firebase/firestore";

export type UserProfile = {
  uid: string;
  email: string | null;
  displayName: string | null;
  registrationDate?: Date | Timestamp;
};

export type InventoryItem = {
  id: string;
  name: string;
  quantity: number;
  expirationDate: Date | Timestamp;
  category: string;
  userId: string;
};

export type StockLog = {
  id: string;
  inventoryItemId: string;
  userId: string;
  countDate: Date | Timestamp;
  oldQuantity: number;
  newQuantity: number;
  notes?: string;
};
