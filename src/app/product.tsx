// File summary: product.tsx - Product details page: photos, brand, colour, size, details, see-it-on-your-twin, Add to cart and Buy.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";
import { SHOPS, ShopKey, ShopProduct } from "../data/shopProducts";
import { addCartItem, cartCount, readCart } from "../utils/cartStorage";

type IconName = keyof typeof Ionicons.glyphMap;

const SIZES = ["XS", "S", "M", "L", "XL"];
const PHOTO_COUNT = 4;

// Colour swatches for the sample product colours
const COLOR_HEX: Record<string, string> = {
  Blue: "#3B6FB6",
  White: "#FFFFFF",
  Navy: "#1F2A44",
  Beige: "#D8C3A5",
  Grey: "#9CA3AF",
  Olive: "#6B7A3A",
  Green: "#2E7D4F",
  Red: "#C0392B",
  Black: "#1C1C1C",
  Khaki: "#B7A77A",
  Brown: "#7B4B2A",
  Cream: "#F3EBDD",
  "Light Blue": "#9CC9E8",
  Charcoal: "#3A3F44",
  Tan: "#C8A27A",
  Pink: "#E8A0B4",
  Floral: "#E9B8C9",
  Mint: "#A8E0C8",
  Coral: "#F08A6B",
  Yellow: "#F2D35C",
  Lime: "#B5D85A",
};

const getAuthToken = async () => {
  try {
    return await SecureStore.getItemAsync("authToken");
  } catch {
    return null;
  }
};

const productIcon = (product: ShopProduct): IconName => {
  if (product.category === "Shoes") return "walk-outline";
  if (product.category === "Bottoms") return "reorder-two-outline";
  return "shirt-outline";
};

export default function ProductDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const shopKey: ShopKey =
    typeof params.shopId === "string" && params.shopId in SHOPS ? (params.shopId as ShopKey) : "A";
  const productId = typeof params.productId === "string" ? params.productId : "";
  const shop = SHOPS[shopKey];
  const product = shop.products.find((item) => item.id === productId) ?? null;

  // Suggestions come only from this same shop, never from other shops
  const suggestions = shop.products.filter((item) => item.id !== productId).slice(0, 6);

  const [photoIndex, setPhotoIndex] = useState(0);
  const [size, setSize] = useState("M");
  const [quantity, setQuantity] = useState(1);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [badgeCount, setBadgeCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      readCart().then((items) => setBadgeCount(cartCount(items)));
    }, [])
  );

  const header = (
    <View style={styles.header}>
      <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.iconButton} onPress={() => router.push("/cart")}>
        <Ionicons name="cart-outline" size={20} color={FASHION_THEME.text} />
        {badgeCount > 0 && (
          <View style={styles.cartBadge}>
            <Text style={styles.cartBadgeText}>{badgeCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );

  if (!product) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        {header}
        <Text style={styles.emptyText}>This product is not available.</Text>
      </SafeAreaView>
    );
  }

  // Adds the item to the local cart. The first time an item is added, it is also saved to the try-on wishlist.
  const addToCart = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const items = await readCart();
      const alreadyInCart = items.some(
        (line) => line.shopKey === shopKey && line.productId === product.id && line.size === size
      );

      if (!alreadyInCart) {
        const token = await getAuthToken();
        if (token) {
          // Best effort: the local cart still works if the try-on wishlist is unavailable
          await fetch(`${API_URL}/api/wishlist`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              item_name: product.name,
              brand: shop.name,
              price: product.price,
              ai_category: product.category,
              sub_category: product.sub_category,
              color: product.color,
            }),
          }).catch((error) => console.warn("Wishlist sync error:", error));
        }
      }

      const updated = await addCartItem({ shopKey, productId: product.id, size, qty: quantity });
      setBadgeCount(cartCount(updated));
      setBannerVisible(true);
    } catch (error) {
      Alert.alert("Cart", error instanceof Error ? error.message : "Could not add this item.");
    } finally {
      setBusy(false);
    }
  };

  // Buy opens checkout with this item only
  const buyNow = () => {
    router.push({
      pathname: "/checkout",
      params: {
        items: JSON.stringify([{ shopKey, productId: product.id, size, qty: quantity }]),
      },
    });
  };

  const swatch = COLOR_HEX[product.color] ?? "#CCCCCC";

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {header}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* MAIN PHOTO */}

        <View style={styles.mainPhoto}>
          <Ionicons name={productIcon(product)} size={120} color={FASHION_THEME.primary} />
          <View style={styles.photoCounter}>
            <Text style={styles.photoCounterText}>
              {photoIndex + 1} / {PHOTO_COUNT}
            </Text>
          </View>
        </View>

        {/* THUMBNAILS */}

        <View style={styles.thumbRow}>
          {Array.from({ length: PHOTO_COUNT }).map((_, index) => {
            const selected = photoIndex === index;
            return (
              <TouchableOpacity
                key={index}
                style={[styles.thumb, selected && styles.thumbActive]}
                onPress={() => setPhotoIndex(index)}
              >
                <Ionicons name={productIcon(product)} size={26} color={FASHION_THEME.primary} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* BRAND */}

        <View style={styles.brandRow}>
          <View style={styles.brandAvatar}>
            <Text style={styles.brandAvatarText}>{shop.name.slice(-1)}</Text>
          </View>
          <Text style={styles.brandName}>{shop.name}</Text>
          <TouchableOpacity
            style={styles.visitRow}
            onPress={() => router.push({ pathname: "/shop", params: { shopId: shopKey } })}
          >
            <Text style={styles.visitText}>Visit shop</Text>
            <Ionicons name="arrow-forward" size={14} color={FASHION_THEME.primary} />
          </TouchableOpacity>
        </View>

        {/* NAME AND PRICE */}

        <View style={styles.titleRow}>
          <Text style={styles.productTitle}>
            {product.color} {product.sub_category}
          </Text>
          <Text style={styles.productPrice}>${product.price}</Text>
        </View>

        {/* COLOUR */}

        <Text style={styles.label}>Colour: {product.color}</Text>
        <View style={styles.swatchRow}>
          <View style={[styles.swatch, { backgroundColor: swatch }]} />
        </View>

        {/* SIZE */}

        <View style={styles.sizeHeader}>
          <Text style={styles.label}>Size</Text>
          <TouchableOpacity onPress={() => Alert.alert("Size guide", "The size guide is coming soon.")}>
            <Text style={styles.sizeGuide}>Size guide</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sizeRow}>
          {SIZES.map((item) => {
            const selected = size === item;
            return (
              <TouchableOpacity
                key={item}
                style={[styles.sizeChip, selected && styles.sizeChipActive]}
                onPress={() => setSize(item)}
              >
                <Text style={[styles.sizeText, selected && styles.sizeTextActive]}>{item}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.description}>
          {product.sub_category} in {product.color.toLowerCase()}. Easy everyday styling.
        </Text>

        {/* DETAILS */}

        <TouchableOpacity style={styles.accordion} onPress={() => setDetailsOpen((open) => !open)}>
          <Text style={styles.accordionTitle}>Details</Text>
          <Ionicons
            name={detailsOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={FASHION_THEME.primary}
          />
        </TouchableOpacity>
        {detailsOpen && (
          <Text style={styles.accordionBody}>
            {product.category} · {product.sub_category} · {product.color}. Machine wash cold, lay flat to dry, do
            not bleach.
          </Text>
        )}

        {/* TWIN PREVIEW */}

        <TouchableOpacity style={styles.twinCard} onPress={() => router.push("/tryon")} activeOpacity={0.85}>
          <View style={styles.twinThumb}>
            <Ionicons name="person-outline" size={56} color={FASHION_THEME.softText} />
          </View>

          <View style={styles.twinTextBlock}>
            <Text style={styles.twinTitle}>See it on your twin</Text>
            <Text style={styles.twinSubtitle}>Preview this piece on your digital twin</Text>
          </View>

          <Ionicons name="arrow-forward" size={20} color={FASHION_THEME.primary} />
        </TouchableOpacity>

        {suggestions.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>You might also like</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestRow}>
              {suggestions.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.suggestCard}
                  onPress={() => router.push({ pathname: "/product", params: { shopId: shopKey, productId: item.id } })}
                >
                  <View style={styles.suggestImage}>
                    <Ionicons name={productIcon(item)} size={32} color={FASHION_THEME.primary} />
                  </View>
                  <Text style={styles.suggestBrand}>{shop.name}</Text>
                  <Text style={styles.suggestName} numberOfLines={1}>
                    {item.color} {item.sub_category}
                  </Text>
                  <Text style={styles.suggestPrice}>${item.price}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {bannerVisible && (
          <View style={styles.addedBanner}>
            <View style={styles.addedCheck}>
              <Ionicons name="checkmark" size={14} color={FASHION_THEME.onPrimary} />
            </View>
            <Text style={styles.addedText}>Added to cart</Text>
            <TouchableOpacity onPress={() => router.push("/cart")} hitSlop={8}>
              <Text style={styles.viewCartText}>View cart</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setBannerVisible(false)} hitSlop={8}>
              <Ionicons name="close" size={16} color={FASHION_THEME.softText} />
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* BOTTOM BAR */}

      <View style={styles.bottomBar}>
        <View style={styles.stepper}>
          <TouchableOpacity onPress={() => setQuantity((value) => Math.max(1, value - 1))} hitSlop={6}>
            <Ionicons name="remove" size={18} color={FASHION_THEME.text} />
          </TouchableOpacity>
          <Text style={styles.stepperValue}>{quantity}</Text>
          <TouchableOpacity onPress={() => setQuantity((value) => Math.min(9, value + 1))} hitSlop={6}>
            <Ionicons name="add" size={18} color={FASHION_THEME.text} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.cartButton}
          onPress={addToCart}
          disabled={busy}
          activeOpacity={0.85}
        >
          <Text style={styles.cartButtonText}>{busy ? "Adding..." : "Add to cart"}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.buyButton} onPress={buyNow} activeOpacity={0.85}>
          <Text style={styles.buyText}>Buy</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surface,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 8,
  },

  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  cartBadge: {
    position: "absolute",
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  cartBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },

  mainPhoto: {
    height: 320,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  photoCounter: {
    position: "absolute",
    right: 12,
    bottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.surface,
  },

  photoCounterText: {
    fontSize: 11,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  thumbRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },

  thumb: {
    flex: 1,
    height: 62,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  thumbActive: {
    borderColor: FASHION_THEME.primary,
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  brandAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  brandAvatarText: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  brandName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  visitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  visitText: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },

  productTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  productPrice: {
    fontSize: 20,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: FASHION_THEME.text,
    marginTop: 12,
  },

  swatchRow: {
    flexDirection: "row",
    marginTop: 8,
  },

  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: FASHION_THEME.primary,
  },

  sizeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },

  sizeGuide: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.primary,
    textDecorationLine: "underline",
  },

  sizeRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },

  sizeChip: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  sizeChipActive: {
    backgroundColor: FASHION_THEME.primary,
    borderColor: FASHION_THEME.primary,
  },

  sizeText: {
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  sizeTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  description: {
    fontSize: 13,
    color: FASHION_THEME.text,
    marginTop: 12,
  },

  accordion: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  accordionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  accordionBody: {
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.softText,
    paddingVertical: 10,
  },

  twinCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 16,
    padding: 12,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  twinThumb: {
    width: 84,
    height: 104,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  twinTextBlock: {
    flex: 1,
  },

  twinTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  twinSubtitle: {
    fontSize: 12,
    lineHeight: 16,
    color: FASHION_THEME.softText,
    marginTop: 4,
  },

  addedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  addedCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  addedText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  viewCartText: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.primary,
    textDecorationLine: "underline",
  },

  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 46,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  stepperValue: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  cartButton: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: FASHION_THEME.primary,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  cartButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  buyButton: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  buyText: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
    marginTop: 20,
    marginBottom: 10,
  },

  suggestRow: {
    gap: 10,
  },

  suggestCard: {
    width: 130,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.surface,
    padding: 8,
  },

  suggestImage: {
    height: 100,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  suggestBrand: {
    fontSize: 10,
    color: FASHION_THEME.softText,
    marginTop: 6,
  },

  suggestName: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  suggestPrice: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.primary,
    marginTop: 2,
  },

  emptyText: {
    fontSize: 14,
    color: FASHION_THEME.softText,
    textAlign: "center",
    marginTop: 40,
  },
});
