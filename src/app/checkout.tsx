// File summary: checkout.tsx - Checkout page opened by Buy (single item) or Checkout (cart). Shows the order summary; payment and delivery details are added next.
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";

import { API_URL } from "../config/apiConfig";

import { FASHION_THEME } from "../constants/fashionTheme";
import { SHOPS, ShopKey, ShopProduct } from "../data/shopProducts";

type OrderLine = { shopKey: ShopKey; productId: string; size: string; qty: number };

const parseItems = (raw: unknown): OrderLine[] => {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrderLine[]) : [];
  } catch {
    return [];
  }
};

export default function CheckoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const lines = parseItems(params.items);

  const [vouchers, setVouchers] = useState<{ reward_id: number; discount_percent: number | null; voucher_code: string | null }[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync("authToken");
        const response = await fetch(`${API_URL}/api/lucky/status`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (response.ok && Array.isArray(data.rewards)) {
          setVouchers(data.rewards.filter((item: { reward_type: string }) => item.reward_type === "voucher"));
        }
      } catch {
        // Checkout still works without the voucher list
      }
    })();
  }, []);

  const rows = lines
    .map((line) => {
      const product: ShopProduct | undefined = SHOPS[line.shopKey]?.products.find(
        (item) => item.id === line.productId
      );
      return product ? { line, product } : null;
    })
    .filter((row): row is { line: OrderLine; product: ShopProduct } => row !== null);

  const total = rows.reduce((sum, row) => sum + row.product.price * row.line.qty, 0);

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={styles.iconButton} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Order summary</Text>

        {rows.length === 0 ? (
          <Text style={styles.emptyText}>No items to check out.</Text>
        ) : (
          rows.map(({ line, product }) => (
            <View key={`${line.shopKey}-${line.productId}-${line.size}`} style={styles.row}>
              <View style={styles.rowImage}>
                <Ionicons name="shirt-outline" size={26} color={FASHION_THEME.primary} />
              </View>
              <View style={styles.rowInfo}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {product.color} {product.sub_category}
                </Text>
                <Text style={styles.rowMeta}>
                  {SHOPS[line.shopKey].name} · Size {line.size} · Qty {line.qty}
                </Text>
              </View>
              <Text style={styles.rowPrice}>${(product.price * line.qty).toFixed(2)}</Text>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Your vouchers</Text>
        {vouchers.length === 0 ? (
          <Text style={styles.emptyText}>No vouchers yet. Win one on the lucky spin.</Text>
        ) : (
          vouchers.map((voucher) => (
            <View key={voucher.reward_id} style={styles.voucherRow}>
              <Ionicons name="pricetag" size={18} color="#E9A23B" />
              <View style={styles.rowInfo}>
                <Text style={styles.rowName}>{voucher.discount_percent}% off</Text>
                <Text style={styles.rowMeta}>Code: {voucher.voucher_code}</Text>
              </View>
            </View>
          ))
        )}

        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
        </View>

        <View style={styles.comingCard}>
          <Ionicons name="construct-outline" size={18} color={FASHION_THEME.primary} />
          <Text style={styles.comingText}>Delivery and payment details are coming next.</Text>
        </View>
      </ScrollView>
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
    paddingHorizontal: 16,
    paddingVertical: 8,
  },

  iconButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  scrollContent: {
    padding: 16,
    gap: 12,
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  rowImage: {
    width: 56,
    height: 64,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  rowInfo: {
    flex: 1,
  },

  rowName: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  rowMeta: {
    fontSize: 11,
    color: FASHION_THEME.softText,
    marginTop: 2,
  },

  rowPrice: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  totalCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  totalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  totalValue: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  comingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: FASHION_THEME.border,
  },

  comingText: {
    flex: 1,
    fontSize: 12,
    color: FASHION_THEME.softText,
  },

  voucherRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E9A23B",
    backgroundColor: "#FFF4DE",
  },

  emptyText: {
    fontSize: 13,
    color: FASHION_THEME.softText,
    textAlign: "center",
    marginTop: 20,
  },
});
