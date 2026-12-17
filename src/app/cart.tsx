// File summary: cart.tsx - Shopping cart grouped by shop, with selection, quantities and checkout.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FASHION_THEME } from "../constants/fashionTheme";
import { SHOP_KEYS, SHOPS, ShopKey, ShopProduct } from "../data/shopProducts";
import { CartItem, readCart, removeCartItem, updateCartQty } from "../utils/cartStorage";

type IconName = keyof typeof Ionicons.glyphMap;

const productIcon = (product: ShopProduct): IconName => {
  if (product.category === "Shoes") return "walk-outline";
  if (product.category === "Bottoms") return "reorder-two-outline";
  return "shirt-outline";
};

const findProduct = (item: CartItem): ShopProduct | null =>
  SHOPS[item.shopKey]?.products.find((product) => product.id === item.productId) ?? null;

const lineKey = (item: CartItem) => `${item.shopKey}-${item.productId}-${item.size}`;

export default function CartScreen() {
  const router = useRouter();

  const [items, setItems] = useState<CartItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      readCart().then((list) => {
        setItems(list);
        setSelected(list.map(lineKey));
      });
    }, [])
  );

  const lines = items
    .map((item) => ({ item, product: findProduct(item), key: lineKey(item) }))
    .filter((line): line is { item: CartItem; product: ShopProduct; key: string } => line.product !== null);

  const selectedLines = lines.filter((line) => selected.includes(line.key));
  const subtotal = selectedLines.reduce((sum, line) => sum + line.product.price * line.item.qty, 0);
  const selectedCount = selectedLines.reduce((sum, line) => sum + line.item.qty, 0);
  const allSelected = lines.length > 0 && selectedLines.length === lines.length;

  // Shops that have items in the cart, in shop order
  const shopsInCart = SHOP_KEYS.filter((key) => lines.some((line) => line.item.shopKey === key));


  const toggleLine = (key: string) => {
    setSelected((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
    );
  };

  const toggleAll = () => {
    setSelected(allSelected ? [] : lines.map((line) => line.key));
  };

  const toggleShop = (shopKey: ShopKey) => {
    const keys = lines.filter((line) => line.item.shopKey === shopKey).map((line) => line.key);
    const everySelected = keys.every((key) => selected.includes(key));
    setSelected((current) =>
      everySelected
        ? current.filter((key) => !keys.includes(key))
        : [...current.filter((key) => !keys.includes(key)), ...keys]
    );
  };

  const changeQty = async (item: CartItem, qty: number) => {
    const updated = await updateCartQty(item, Math.max(1, qty));
    setItems(updated);
  };

  const removeLine = (item: CartItem, name: string) => {
    Alert.alert("Remove item", `Remove ${name} from your cart?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          const updated = await removeCartItem(item);
          setItems(updated);
          setSelected((current) => current.filter((key) => key !== lineKey(item)));
        },
      },
    ]);
  };

  const checkout = () => {
    if (selectedLines.length === 0) return;
    const payload = selectedLines.map((line) => ({
      shopKey: line.item.shopKey,
      productId: line.item.productId,
      size: line.item.size,
      qty: line.item.qty,
    }));
    router.push({ pathname: "/checkout", params: { items: JSON.stringify(payload) } });
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {/* HEADER */}

      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Cart</Text>
        <Text style={styles.headerCount}>{lines.length} items</Text>
      </View>

      {lines.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bag-handle-outline" size={48} color={FASHION_THEME.primary} />
          </View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySubtitle}>Find something you love and add it here.</Text>
          <TouchableOpacity style={styles.browseButton} onPress={() => router.push("/shops")}>
            <Text style={styles.browseText}>Browse shops</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* SHOPS AND ITEMS */}

          {shopsInCart.map((shopKey) => {
            const shopLines = lines.filter((line) => line.item.shopKey === shopKey);
            const everySelected = shopLines.every((line) => selected.includes(line.key));
            return (
              <View key={shopKey} style={styles.shopBlock}>
                <View style={styles.shopHeader}>
                  <TouchableOpacity onPress={() => toggleShop(shopKey)} hitSlop={8}>
                    <CheckBox checked={everySelected} />
                  </TouchableOpacity>
                  <Ionicons name="storefront-outline" size={16} color={FASHION_THEME.primary} />
                  <TouchableOpacity onPress={() => router.push({ pathname: "/shop", params: { shopId: shopKey } })}>
                    <Text style={styles.shopName}>{SHOPS[shopKey].name}</Text>
                  </TouchableOpacity>
                </View>

                {shopLines.map((line) => {
                  const checked = selected.includes(line.key);
                  return (
                    <View key={line.key} style={styles.itemCard}>
                      <TouchableOpacity onPress={() => toggleLine(line.key)} hitSlop={8} style={styles.itemCheck}>
                        <CheckBox checked={checked} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.itemImage}
                        onPress={() =>
                          router.push({
                            pathname: "/product",
                            params: { shopId: line.item.shopKey, productId: line.item.productId },
                          })
                        }
                      >
                        <Ionicons name={productIcon(line.product)} size={34} color={FASHION_THEME.primary} />
                      </TouchableOpacity>

                      <View style={styles.itemInfo}>
                        <Text style={styles.itemName} numberOfLines={1}>
                          {line.product.color} {line.product.sub_category}
                        </Text>
                        <Text style={styles.itemMeta}>
                          Size {line.item.size} · {line.product.category}
                        </Text>
                        <Text style={styles.itemPrice}>${line.product.price}</Text>

                        <View style={styles.itemActions}>
                          <View style={styles.stepper}>
                            <TouchableOpacity
                              onPress={() => changeQty(line.item, line.item.qty - 1)}
                              hitSlop={6}
                            >
                              <Ionicons name="remove" size={16} color={FASHION_THEME.text} />
                            </TouchableOpacity>
                            <Text style={styles.stepperValue}>{line.item.qty}</Text>
                            <TouchableOpacity
                              onPress={() => changeQty(line.item, Math.min(9, line.item.qty + 1))}
                              hitSlop={6}
                            >
                              <Ionicons name="add" size={16} color={FASHION_THEME.text} />
                            </TouchableOpacity>
                          </View>

                          <TouchableOpacity
                            onPress={() => removeLine(line.item, line.product.name)}
                            hitSlop={8}
                          >
                            <Ionicons name="trash-outline" size={18} color={FASHION_THEME.softText} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}

          <View style={{ height: 20 }} />
        </ScrollView>
      )}

      {/* CHECKOUT BAR */}

      {lines.length > 0 && (
        <View style={styles.checkoutBar}>
          <TouchableOpacity style={styles.allRow} onPress={toggleAll} hitSlop={6}>
            <CheckBox checked={allSelected} />
            <Text style={styles.allText}>All</Text>
          </TouchableOpacity>

          <View style={styles.totalBlock}>
            <Text style={styles.totalLabel}>Total ({selectedCount})</Text>
            <Text style={styles.totalValue}>${subtotal.toFixed(2)}</Text>
          </View>

          <TouchableOpacity
            style={[styles.checkoutButton, selectedLines.length === 0 && styles.checkoutButtonDisabled]}
            onPress={checkout}
            disabled={selectedLines.length === 0}
            activeOpacity={0.85}
          >
            <Text style={styles.checkoutText}>Checkout</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

// Small square checkbox used across the cart
function CheckBox({ checked }: { checked: boolean }) {
  return (
    <View style={[styles.checkbox, checked && styles.checkboxActive]}>
      {checked && <Ionicons name="checkmark" size={12} color={FASHION_THEME.onPrimary} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: FASHION_THEME.surface,
  },

  iconButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  headerCount: {
    fontSize: 12,
    color: FASHION_THEME.softText,
  },

  scrollContent: {
    padding: 16,
    gap: 12,
  },







  shopBlock: {
    borderRadius: 16,
    backgroundColor: FASHION_THEME.surface,
    padding: 12,
    gap: 10,
  },

  shopHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  shopName: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: FASHION_THEME.border,
  },

  itemCheck: {
    paddingRight: 2,
  },

  itemImage: {
    width: 72,
    height: 84,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  itemInfo: {
    flex: 1,
    gap: 2,
  },

  itemName: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  itemMeta: {
    fontSize: 11,
    color: FASHION_THEME.softText,
  },

  itemPrice: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.primary,
    marginTop: 2,
  },

  itemActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },

  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  stepperValue: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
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

  checkoutBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: FASHION_THEME.surface,
    borderTopWidth: 1,
    borderTopColor: FASHION_THEME.border,
  },

  allRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  allText: {
    fontSize: 13,
    color: FASHION_THEME.text,
  },

  totalBlock: {
    flex: 1,
    alignItems: "flex-end",
  },

  totalLabel: {
    fontSize: 11,
    color: FASHION_THEME.softText,
  },

  totalValue: {
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  checkoutButton: {
    paddingHorizontal: 22,
    height: 44,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  checkoutButtonDisabled: {
    opacity: 0.4,
  },

  checkoutText: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 8,
  },

  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  emptySubtitle: {
    fontSize: 13,
    color: FASHION_THEME.softText,
    textAlign: "center",
  },

  browseButton: {
    marginTop: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.primary,
  },

  browseText: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },
});
