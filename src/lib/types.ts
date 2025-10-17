import type { Timestamp } from "firebase/firestore";

export type UserProfile = {
  uid: string;
  email: string | null;
  displayName: string | null;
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
  itemId: string;
  itemName: string;
  previousQuantity: number;
  newQuantity: number;
  updatedAt: Date | Timestamp;
  updatedBy: string; // userId
};
