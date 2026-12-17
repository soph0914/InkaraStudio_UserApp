// File summary: shops.tsx - Shops tab. For you and All shops show products in a two-column grid with category and sort options; Saved shops lists the shops the user saved.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import BottomTabBar from "../../src/app/BottomTabBar";
import { FASHION_THEME } from "../constants/fashionTheme";
import { SHOP_KEYS, SHOPS, ShopKey, ShopProduct } from "../data/shopProducts";
import {
  RECENT_SHOPS_KEY,
  RECENT_SHOP_LIMIT,
  SAVED_SHOPS_KEY,
  readList,
  toggleInList,
} from "../utils/shopStorage";
import { cartCount, readCart } from "../utils/cartStorage";

type IconName = keyof typeof Ionicons.glyphMap;
type ShopTab = "forYou" | "all" | "saved";
type CategoryKey = "Clothing" | "Shoes" | "Bags" | "Accessories";
type SortKey = "topSales" | "newest" | "priceLow" | "priceHigh";

type ListedProduct = ShopProduct & { shopKey: ShopKey; shopName: string };

const CATEGORIES: { key: CategoryKey; label: string; icon: IconName }[] = [
  { key: "Clothing", label: "Clothing", icon: "shirt-outline" },
  { key: "Shoes", label: "Shoes", icon: "walk-outline" },
  { key: "Bags", label: "Bags", icon: "bag-handle-outline" },
  { key: "Accessories", label: "Accessories", icon: "glasses-outline" },
];

const SORT_OPTIONS: { key: SortKey; label: string; icon: IconName }[] = [
  { key: "topSales", label: "Top sales", icon: "flame-outline" },
  { key: "newest", label: "Newest", icon: "sparkles-outline" },
  { key: "priceLow", label: "Price: low to high", icon: "arrow-up-outline" },
  { key: "priceHigh", label: "Price: high to low", icon: "arrow-down-outline" },
];

const ALL_PRODUCTS: ListedProduct[] = SHOP_KEYS.flatMap((key) =>
  SHOPS[key].products.map((product) => ({
    ...product,
    shopKey: key,
    shopName: SHOPS[key].name,
  }))
);

const isShopKey = (value: string): value is ShopKey =>
  (SHOP_KEYS as string[]).includes(value);

// Bags and accessories are not in the sample data yet, so they show an empty state
const matchesCategory = (product: ShopProduct, category: CategoryKey | null) => {
  if (!category) return true;
  if (category === "Shoes") return product.category === "Shoes";
  if (category === "Clothing") return product.category !== "Shoes";
  return false;
};

const productIcon = (product: ShopProduct): IconName => {
  if (product.category === "Shoes") return "walk-outline";
  if (product.category === "Bottoms") return "reorder-two-outline";
  return "shirt-outline";
};

export default function ShopsScreen() {
  const router = useRouter();

  const [tab, setTab] = useState<ShopTab>("forYou");
  const [category, setCategory] = useState<CategoryKey | null>(null);
  const [query, setQuery] = useState("");
  const [sortKeys, setSortKeys] = useState<SortKey[]>(["topSales"]);
  const [sortOpen, setSortOpen] = useState(false);
  const [savedShops, setSavedShops] = useState<string[]>([]);
  const [recentShops, setRecentShops] = useState<string[]>([]);
  const [cartQty, setCartQty] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        const [shops, recent] = await Promise.all([
          readList(SAVED_SHOPS_KEY),
          readList(RECENT_SHOPS_KEY),
        ]);
        const cart = await readCart();

        if (active) {
          setSavedShops(shops);
          setRecentShops(recent);
          setCartQty(cartCount(cart));
        }
      })();

      return () => {
        active = false;
      };
    }, [])
  );

  const openShop = (key: ShopKey) => {
    router.push({ pathname: "/shop", params: { shopId: key } });
  };

  const toggleShop = async (key: ShopKey) => {
    setSavedShops(await toggleInList(SAVED_SHOPS_KEY, key));
  };

  // Up to 3 sort options can be picked at once
  // Only one sort option can be chosen; tapping it again clears the sort
  const toggleSortKey = (key: SortKey) => {
    setSortKeys((current) => (current.includes(key) ? [] : [key]));
  };

  const q = query.trim().toLowerCase();

  let products = ALL_PRODUCTS.filter((product) => matchesCategory(product, category));
  if (q) {
    products = products.filter((product) =>
      [product.name, product.sub_category, product.color, product.category, product.shopName].some(
        (text) => text.toLowerCase().includes(q)
      )
    );
  }

  const comparators: Record<SortKey, (x: ListedProduct, y: ListedProduct) => number> = {
    topSales: (x, y) => y.sold - x.sold,
    newest: (x, y) => y.added.localeCompare(x.added),
    priceLow: (x, y) => x.price - y.price,
    priceHigh: (x, y) => y.price - x.price,
  };
  // Options are applied in the order the user picked them
  products = [...products].sort((x, y) => {
    for (const key of sortKeys) {
      const diff = comparators[key](x, y);
      if (diff !== 0) return diff;
    }
    return 0;
  });

  // Browse brands shows only the last shops the user opened
  const browseShops = recentShops.filter(isShopKey).slice(0, RECENT_SHOP_LIMIT);

  const savedShopKeys = SHOP_KEYS.filter((key) => savedShops.includes(key)).filter(
    (key) => !q || SHOPS[key].name.toLowerCase().includes(q)
  );

  const allShopKeys = SHOP_KEYS.filter((key) => !q || SHOPS[key].name.toLowerCase().includes(q));

  const currentSortLabel = sortKeys.length === 0 ? "Sort" : `Sort (${sortKeys.length})`;

  const emptyProductText = category
    ? `No ${category.toLowerCase()} yet.`
    : "No products match your search.";

  const renderCategories = () => (
    <View style={styles.categoryRow}>
      {CATEGORIES.map((item) => {
        const selected = category === item.key;
        return (
          <TouchableOpacity
            key={item.key}
            style={styles.categoryItem}
            onPress={() => setCategory(selected ? null : item.key)}
          >
            <View style={[styles.categoryCircle, selected && styles.categoryCircleActive]}>
              <Ionicons name={item.icon} size={24} color={FASHION_THEME.primary} />
            </View>
            <Text style={styles.categoryLabel}>{item.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderSortButton = () => (
    <TouchableOpacity style={styles.sortChip} onPress={() => setSortOpen(true)} activeOpacity={0.8}>
      <Ionicons name="swap-vertical-outline" size={12} color={FASHION_THEME.primary} />
      <Text style={styles.sortChipText}>{currentSortLabel}</Text>
      <Ionicons name="chevron-down" size={12} color={FASHION_THEME.primary} />
    </TouchableOpacity>
  );

  // Two-column product grid used by For you and All shops
  const renderProductGrid = () =>
    products.length === 0 ? (
      <Text style={styles.emptyText}>{emptyProductText}</Text>
    ) : (
      <View style={styles.productGrid}>
        {products.map((product) => {
          return (
            <TouchableOpacity
              key={`${product.shopKey}-${product.id}`}
              style={styles.productCard}
              onPress={() => router.push({ pathname: "/product", params: { shopId: product.shopKey, productId: product.id } })}
              activeOpacity={0.85}
            >
              <View style={styles.productImage}>
                <Ionicons name={productIcon(product)} size={56} color={FASHION_THEME.primary} />
              </View>

              <Text style={styles.productBrand}>{product.shopName}</Text>
              <Text style={styles.productName} numberOfLines={1}>
                {product.color} {product.sub_category}
              </Text>
              <Text style={styles.productPrice}>${product.price}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* HEADER */}

        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View style={styles.headerSide} />

            <Text style={styles.title}>Shops</Text>

            <TouchableOpacity style={styles.cartButton} onPress={() => router.push("/cart")} activeOpacity={0.85}>
              <Ionicons name="cart-outline" size={22} color={FASHION_THEME.primary} />
              {cartQty > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartQty > 9 ? "9+" : cartQty}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={18} color={FASHION_THEME.softText} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search products or shops"
              placeholderTextColor={FASHION_THEME.softText}
              style={styles.searchInput}
              returnKeyType="search"
            />
          </View>
        </View>

        {/* TABS */}

        <View style={styles.tabRow}>
          {([
            { key: "forYou", label: "For you" },
            { key: "all", label: "All shops" },
            { key: "saved", label: "Saved shops" },
          ] as { key: ShopTab; label: string }[]).map((item) => {
            const selected = tab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={styles.tabButton}
                onPress={() => setTab(item.key)}
              >
                <Text style={[styles.tabText, selected && styles.tabTextActive]}>{item.label}</Text>
                {selected && <View style={styles.tabUnderline} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {tab === "forYou" && (
          <>
            {renderCategories()}

            <Text style={styles.sectionTitle}>Browse shops</Text>

            {browseShops.length === 0 ? (
              <Text style={styles.emptyText}>Shops you open will show here.</Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.brandRow}
              >
                {browseShops.map((key) => (
                  <TouchableOpacity key={key} style={styles.brandChip} onPress={() => openShop(key)}>
                    <Text style={styles.brandChipText}>{SHOPS[key].name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Products for you</Text>
              {renderSortButton()}
            </View>

            {renderProductGrid()}
          </>
        )}

        {tab === "all" && (
          <>
            <Text style={styles.sectionTitle}>All shops</Text>

            {allShopKeys.length === 0 ? (
              <Text style={styles.emptyText}>No shops match your search.</Text>
            ) : (
              <View style={styles.shopGrid}>
                {allShopKeys.map((key) => {
                  const saved = savedShops.includes(key);
                  return (
                    <TouchableOpacity
                      key={key}
                      style={styles.shopTile}
                      onPress={() => openShop(key)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.shopTileArt}>
                        <View style={styles.tileTextBlock}>
                          <Text style={styles.tileName}>{SHOPS[key].name}</Text>
                          <Text style={styles.tileTagline} numberOfLines={2}>
                            {SHOPS[key].tagline}
                          </Text>
                          <Text style={styles.tileLink}>View shop →</Text>
                        </View>

                        <View style={styles.tileArtIcon}>
                          <Ionicons name="storefront-outline" size={48} color={FASHION_THEME.primary} />
                        </View>

                        <TouchableOpacity style={styles.tileHeart} onPress={() => toggleShop(key)} hitSlop={8}>
                          <Ionicons
                            name={saved ? "heart" : "heart-outline"}
                            size={16}
                            color={FASHION_THEME.primary}
                          />
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}

        {tab === "saved" && (
          <View style={styles.shopList}>
            {savedShopKeys.length === 0 ? (
              <Text style={styles.emptyText}>
                {savedShops.length === 0
                  ? "Tap the heart on a shop page to save it here."
                  : "No saved shops match your search."}
              </Text>
            ) : (
              savedShopKeys.map((key) => (
                <TouchableOpacity
                  key={key}
                  style={styles.shopCard}
                  onPress={() => openShop(key)}
                  activeOpacity={0.85}
                >
                  <View style={styles.shopIcon}>
                    <Ionicons name="storefront-outline" size={22} color={FASHION_THEME.primary} />
                  </View>

                  <View style={styles.shopTextBlock}>
                    <Text style={styles.shopName}>{SHOPS[key].name}</Text>
                    <Text style={styles.shopMeta}>{SHOPS[key].products.length} products</Text>
                  </View>

                  <TouchableOpacity onPress={() => toggleShop(key)} hitSlop={8}>
                    <Ionicons name="heart" size={22} color={FASHION_THEME.primary} />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* SORT OPTIONS */}

      <Modal visible={sortOpen} transparent animationType="fade" onRequestClose={() => setSortOpen(false)}>
        <TouchableOpacity style={styles.popupBackdrop} activeOpacity={1} onPress={() => setSortOpen(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.popup}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>Sort by</Text>
              <Text style={styles.popupHint}>Choose one</Text>
            </View>

            {SORT_OPTIONS.map((option) => {
              const selected = sortKeys.includes(option.key);
              return (
                <TouchableOpacity
                  key={option.key}
                  style={styles.popupRow}
                  onPress={() => toggleSortKey(option.key)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.checkbox, selected && styles.checkboxActive]}>
                    {selected && <Ionicons name="checkmark" size={12} color={FASHION_THEME.onPrimary} />}
                  </View>
                  <Text style={[styles.popupText, selected && styles.popupTextActive]}>{option.label}</Text>
                </TouchableOpacity>
              );
            })}

            <View style={styles.popupFooter}>
              <TouchableOpacity onPress={() => setSortKeys([])} hitSlop={6}>
                <Text style={styles.popupReset}>Reset</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.popupDone} onPress={() => setSortOpen(false)}>
                <Text style={styles.popupDoneText}>Done</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <BottomTabBar active="shops" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.pageBackground,
  },

  scrollContent: {
    paddingTop: 0,
  },

  header: {
    backgroundColor: FASHION_THEME.pageBackground,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerSide: {
    width: 44,
    height: 44,
  },

  cartButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  cartBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.primary,
  },

  cartBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  title: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.surface,
  },

  searchInput: {
    flex: 1,
    fontSize: 14,
    color: FASHION_THEME.text,
  },

  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 12,
    marginTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  tabButton: {
    flex: 1,
    alignItems: "center",
    paddingTop: 12,
  },

  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: FASHION_THEME.softText,
    paddingBottom: 12,
  },

  tabTextActive: {
    color: FASHION_THEME.primary,
    fontWeight: "700",
  },

  tabUnderline: {
    height: 3,
    width: "70%",
    borderRadius: 2,
    backgroundColor: FASHION_THEME.primary,
  },

  categoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 18,
  },

  categoryItem: {
    alignItems: "center",
    gap: 6,
  },

  categoryCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },

  categoryCircleActive: {
    borderColor: FASHION_THEME.primary,
  },

  categoryLabel: {
    fontSize: 12,
    color: FASHION_THEME.text,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.text,
    paddingHorizontal: 24,
    marginTop: 22,
  },

  brandRow: {
    paddingHorizontal: 24,
    gap: 8,
    marginTop: 10,
  },

  brandChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  brandChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: 24,
  },

  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  filterText: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.primary,
  },

  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    marginTop: 12,
    rowGap: 14,
  },

  productCard: {
    width: "48%",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    paddingBottom: 10,
    overflow: "hidden",
  },

  productImage: {
    height: 150,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  productBrand: {
    fontSize: 11,
    color: FASHION_THEME.softText,
    paddingHorizontal: 10,
    marginTop: 8,
  },

  productName: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
    paddingHorizontal: 10,
    marginTop: 2,
  },

  productPrice: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.primary,
    paddingHorizontal: 10,
    marginTop: 4,
  },

  shopList: {
    paddingHorizontal: 24,
    marginTop: 16,
    gap: 12,
  },

  shopCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  shopIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  shopTextBlock: {
    flex: 1,
  },

  shopName: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  shopMeta: {
    fontSize: 12,
    color: FASHION_THEME.softText,
    marginTop: 2,
  },

  emptyText: {
    fontSize: 13,
    color: FASHION_THEME.softText,
    textAlign: "center",
    paddingVertical: 20,
    paddingHorizontal: 24,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end",
  },

  sheetTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
    marginBottom: 6,
  },

  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  sheetText: {
    fontSize: 15,
    color: FASHION_THEME.text,
  },

  sheetTextActive: {
    color: FASHION_THEME.primary,
    fontWeight: "700",
  },
  shopGrid: {
    flexDirection: "column",
    paddingHorizontal: 24,
    marginTop: 12,
    rowGap: 14,
  },

  shopTile: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    overflow: "hidden",
  },

  shopTileArt: {
    height: 130,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 8,
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  tileTextBlock: {
    flex: 1,
    paddingRight: 36,
  },

  tileArtIcon: {
    width: 80,
    alignItems: "center",
    justifyContent: "center",
  },

  tileHeart: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: FASHION_THEME.pageBackground,
    alignItems: "center",
    justifyContent: "center",
  },


  tileName: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  tileTagline: {
    fontSize: 13,
    lineHeight: 18,
    color: FASHION_THEME.softText,
    marginTop: 4,
  },

  tileLink: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.primary,
    marginTop: 6,
  },

  shopTileFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  sortChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  sortChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: FASHION_THEME.primary,
  },

  sheet: {
    backgroundColor: FASHION_THEME.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
  },

  sheetHandle: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: FASHION_THEME.border,
    marginBottom: 12,
  },

  sortOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 4,
  },

  sortOptionActive: {
    backgroundColor: FASHION_THEME.accentSoft,
  },

  sortIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  sortIconWrapActive: {
    backgroundColor: FASHION_THEME.primary,
  },

  sortOptionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  sortOptionTextActive: {
    color: FASHION_THEME.primary,
    fontWeight: "700",
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },

  popup: {
    width: 280,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.surface,
    padding: 16,
  },

  popupHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 6,
  },

  popupTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  popupHint: {
    fontSize: 11,
    color: FASHION_THEME.softText,
  },

  popupRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
  },

  popupRowLocked: {
    opacity: 0.4,
  },

  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  checkboxActive: {
    backgroundColor: FASHION_THEME.primary,
  },

  popupText: {
    flex: 1,
    fontSize: 13,
    color: FASHION_THEME.text,
  },

  popupTextActive: {
    color: FASHION_THEME.primary,
    fontWeight: "600",
  },

  popupFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },

  popupReset: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.softText,
  },

  popupDone: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primary,
  },

  popupDoneText: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },
});
