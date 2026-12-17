// File summary: shopStorage.ts - Saves the shops and products the user liked, and the shops they opened recently, on the phone.
import * as SecureStore from "expo-secure-store";

export const SAVED_SHOPS_KEY = "shops.saved";
export const SAVED_PRODUCTS_KEY = "shops.savedProducts";
export const RECENT_SHOPS_KEY = "shops.recent";

// How many recently opened shops are shown under Browse brands
export const RECENT_SHOP_LIMIT = 6;

export const readList = async (key: string): Promise<string[]> => {
  try {
    const raw = await SecureStore.getItemAsync(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
};

export const writeList = async (key: string, items: string[]) => {
  try {
    await SecureStore.setItemAsync(key, JSON.stringify(items));
  } catch (error) {
    console.error("Shop storage save error:", error);
  }
};

// Moves the shop to the front of the recent list and keeps only the last 6
export const recordRecentShop = async (shopKey: string) => {
  const recent = await readList(RECENT_SHOPS_KEY);
  const updated = [shopKey, ...recent.filter((key) => key !== shopKey)].slice(0, RECENT_SHOP_LIMIT);
  await writeList(RECENT_SHOPS_KEY, updated);
};

// Adds or removes one id from a saved list and returns the new list
export const toggleInList = async (key: string, id: string) => {
  const current = await readList(key);
  const updated = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  await writeList(key, updated);
  return updated;
};
