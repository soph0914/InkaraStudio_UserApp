// File summary: cartStorage.ts - Keeps the shopping cart on the phone: each item's shop, product, size and quantity.
import * as SecureStore from "expo-secure-store";

import { ShopKey } from "../data/shopProducts";

export type CartItem = {
  shopKey: ShopKey;
  productId: string;
  size: string;
  qty: number;
};

const CART_KEY = "shops.cartItems";

export const readCart = async (): Promise<CartItem[]> => {
  try {
    const raw = await SecureStore.getItemAsync(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
};

export const writeCart = async (items: CartItem[]) => {
  try {
    await SecureStore.setItemAsync(CART_KEY, JSON.stringify(items));
  } catch (error) {
    console.error("Cart save error:", error);
  }
};

// Same product in the same size is one cart line
export const isSameLine = (a: CartItem, b: CartItem) =>
  a.shopKey === b.shopKey && a.productId === b.productId && a.size === b.size;

export const addCartItem = async (item: CartItem) => {
  const items = await readCart();
  const exists = items.some((line) => isSameLine(line, item));
  const updated = exists
    ? items.map((line) => (isSameLine(line, item) ? { ...line, qty: line.qty + item.qty } : line))
    : [...items, item];
  await writeCart(updated);
  return updated;
};

export const updateCartQty = async (target: CartItem, qty: number) => {
  const items = await readCart();
  const updated = items
    .map((line) => (isSameLine(line, target) ? { ...line, qty } : line))
    .filter((line) => line.qty > 0);
  await writeCart(updated);
  return updated;
};

export const removeCartItem = async (target: CartItem) => {
  const items = await readCart();
  const updated = items.filter((line) => !isSameLine(line, target));
  await writeCart(updated);
  return updated;
};

export const cartCount = (items: CartItem[]) => items.reduce((sum, line) => sum + line.qty, 0);
