// File summary: shop.tsx - Shop page that lists a shop's products. Tap a product to open its details; the heart saves the shop.
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FASHION_THEME } from "../constants/fashionTheme";
import { SHOPS, ShopKey } from "../data/shopProducts";
import { SAVED_SHOPS_KEY, readList, recordRecentShop, toggleInList } from "../utils/shopStorage";

export default function ShopScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  // Shop A is the default if no shop is given
  const shopKey: ShopKey =
    typeof params.shopId === "string" && params.shopId in SHOPS
      ? (params.shopId as ShopKey)
      : "A";
  const shop = SHOPS[shopKey];

  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    readList(SAVED_SHOPS_KEY).then((list) => setIsSaved(list.includes(shopKey)));
  }, [shopKey]);

  const toggleSaveShop = async () => {
    const updated = await toggleInList(SAVED_SHOPS_KEY, shopKey);
    setIsSaved(updated.includes(shopKey));
  };

  // Remember this shop for Browse brands on the Shops page
  useEffect(() => {
    recordRecentShop(shopKey);
  }, [shopKey]);
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
        </TouchableOpacity>

        <Text style={styles.title}>{shop.name}</Text>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity style={styles.iconButton} onPress={toggleSaveShop}>
            <Ionicons name={isSaved ? "heart" : "heart-outline"} size={20} color={FASHION_THEME.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {shop.products.map((product, index) => (
          <TouchableOpacity
            key={product.id}
            style={styles.card}
            activeOpacity={0.9}
            onPress={() => router.push({ pathname: "/product", params: { shopId: shopKey, productId: product.id } })}
          >
            <View style={styles.numberTile}>
              <Text style={styles.numberText}>{index + 1}</Text>
            </View>

            <View style={styles.info}>
              <Text style={styles.productName}>{product.name}</Text>
              <Text style={styles.productMeta}>
                {product.sub_category} · {product.color} · {product.category}
              </Text>
              <Text style={styles.productPrice}>${product.price}</Text>
            </View>
          </TouchableOpacity>
        ))}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FASHION_THEME.pageBackground },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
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
  title: { fontSize: 18, fontWeight: "700", color: FASHION_THEME.text },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48%",
    flexDirection: "column",
    padding: 10,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },
  numberTile: {
    width: "100%",
    height: 120,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.accentSoft,
  },
  numberText: { fontSize: 18, fontWeight: "700", color: FASHION_THEME.primary },
  info: { marginTop: 8 },
  productName: { fontSize: 15, fontWeight: "700", color: FASHION_THEME.text },
  productMeta: { fontSize: 12, color: FASHION_THEME.softText, marginTop: 2 },
  productPrice: { fontSize: 14, fontWeight: "700", color: FASHION_THEME.primary, marginTop: 4 },
});
