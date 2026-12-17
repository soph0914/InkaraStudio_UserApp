// File summary: shopProducts.ts - Sample products for Shop A to Shop D until real brand data is connected.

export type ShopProduct = {
  id: string;
  name: string;
  category: "Tops" | "Bottoms" | "Dresses" | "Shoes" | "Outerwear";
  sub_category: string;
  color: string;
  price: number;
  // Sample sales count and date added, until real data is connected
  sold: number;
  added: string;
};

export type Shop = {
  name: string;
  // One sentence shown on the All shops tab
  tagline: string;
  products: ShopProduct[];
};

// Each shop has 8 sample products. Products 1 to 3 show on the upload page, all 8 show on the shop page.
export type ShopKey = "A" | "B" | "C" | "D";

export const SHOPS: Record<ShopKey, Shop> = {
  A: {
    name: "Shop A",
    tagline: "Everyday essentials for the whole week.",
    products: [
      { id: "A1", name: "Product 1", category: "Tops", sub_category: "Shirt", color: "Blue", price: 25, sold: 163, added: "2026-09-04" },
      { id: "A2", name: "Product 2", category: "Tops", sub_category: "Blouse", color: "White", price: 30, sold: 41, added: "2026-09-07" },
      { id: "A3", name: "Product 3", category: "Outerwear", sub_category: "Denim Jacket", color: "Navy", price: 45, sold: 109, added: "2026-09-10" },
      { id: "A4", name: "Product 4", category: "Bottoms", sub_category: "Skirt", color: "Beige", price: 38, sold: 155, added: "2026-09-13" },
      { id: "A5", name: "Product 5", category: "Tops", sub_category: "Sweater", color: "Grey", price: 42, sold: 32, added: "2026-09-16" },
      { id: "A6", name: "Product 6", category: "Bottoms", sub_category: "Chinos", color: "Olive", price: 40, sold: 83, added: "2026-09-19" },
      { id: "A7", name: "Product 7", category: "Dresses", sub_category: "Summer Dress", color: "Green", price: 55, sold: 151, added: "2026-09-22" },
      { id: "A8", name: "Product 8", category: "Shoes", sub_category: "Sneakers", color: "White", price: 35, sold: 184, added: "2026-09-25" },
    ],
  },
  B: {
    name: "Shop B",
    tagline: "Smart casual pieces for work and weekends.",
    products: [
      { id: "B1", name: "Product 1", category: "Tops", sub_category: "Polo Shirt", color: "Red", price: 28, sold: 23, added: "2026-09-13" },
      { id: "B2", name: "Product 2", category: "Bottoms", sub_category: "Trousers", color: "Black", price: 48, sold: 96, added: "2026-09-16" },
      { id: "B3", name: "Product 3", category: "Outerwear", sub_category: "Bomber Jacket", color: "Khaki", price: 65, sold: 166, added: "2026-09-19" },
      { id: "B4", name: "Product 4", category: "Bottoms", sub_category: "Midi Skirt", color: "Brown", price: 36, sold: 190, added: "2026-09-22" },
      { id: "B5", name: "Product 5", category: "Tops", sub_category: "Hoodie", color: "Cream", price: 39, sold: 66, added: "2026-09-25" },
      { id: "B6", name: "Product 6", category: "Bottoms", sub_category: "Jeans", color: "Light Blue", price: 50, sold: 130, added: "2026-09-28" },
      { id: "B7", name: "Product 7", category: "Outerwear", sub_category: "Blazer", color: "Charcoal", price: 70, sold: 23, added: "2026-10-01" },
      { id: "B8", name: "Product 8", category: "Shoes", sub_category: "Boots", color: "Tan", price: 80, sold: 86, added: "2026-10-04" },
    ],
  },
  C: {
    name: "Shop C",
    tagline: "Relaxed layers and easy summer basics.",
    products: [
      { id: "C1", name: "Product 1", category: "Tops", sub_category: "Tee", color: "Black", price: 22, sold: 54, added: "2026-09-22" },
      { id: "C2", name: "Product 2", category: "Tops", sub_category: "Linen Shirt", color: "White", price: 34, sold: 119, added: "2026-09-25" },
      { id: "C3", name: "Product 3", category: "Outerwear", sub_category: "Trench Coat", color: "Beige", price: 90, sold: 48, added: "2026-09-28" },
      { id: "C4", name: "Product 4", category: "Bottoms", sub_category: "Shorts", color: "Navy", price: 26, sold: 37, added: "2026-10-01" },
      { id: "C5", name: "Product 5", category: "Dresses", sub_category: "Wrap Dress", color: "Floral", price: 60, sold: 124, added: "2026-10-04" },
      { id: "C6", name: "Product 6", category: "Bottoms", sub_category: "Cargo Pants", color: "Khaki", price: 44, sold: 161, added: "2026-10-07" },
      { id: "C7", name: "Product 7", category: "Tops", sub_category: "Crop Top", color: "Pink", price: 18, sold: 188, added: "2026-10-10" },
      { id: "C8", name: "Product 8", category: "Shoes", sub_category: "Loafers", color: "Brown", price: 58, sold: 101, added: "2026-10-13" },
    ],
  },
  D: {
    name: "Shop D",
    tagline: "Dresses, sandals and go-anywhere pieces.",
    products: [
      { id: "D1", name: "Product 1", category: "Tops", sub_category: "Knit Vest", color: "Mint", price: 32, sold: 101, added: "2026-10-01" },
      { id: "D2", name: "Product 2", category: "Bottoms", sub_category: "Pleated Trousers", color: "Grey", price: 46, sold: 168, added: "2026-10-04" },
      { id: "D3", name: "Product 3", category: "Dresses", sub_category: "Maxi Dress", color: "Coral", price: 72, sold: 67, added: "2026-10-07" },
      { id: "D4", name: "Product 4", category: "Outerwear", sub_category: "Puffer Jacket", color: "Black", price: 88, sold: 136, added: "2026-10-10" },
      { id: "D5", name: "Product 5", category: "Tops", sub_category: "Tank Top", color: "Yellow", price: 15, sold: 116, added: "2026-10-13" },
      { id: "D6", name: "Product 6", category: "Bottoms", sub_category: "Denim Shorts", color: "Blue", price: 30, sold: 184, added: "2026-10-16" },
      { id: "D7", name: "Product 7", category: "Shoes", sub_category: "Sandals", color: "Beige", price: 27, sold: 54, added: "2026-10-19" },
      { id: "D8", name: "Product 8", category: "Outerwear", sub_category: "Raincoat", color: "Lime", price: 52, sold: 132, added: "2026-10-22" },
    ],
  },
};

export const SHOP_KEYS = Object.keys(SHOPS) as ShopKey[];
