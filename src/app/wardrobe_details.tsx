// File summary: wardrobe_details.tsx - Detail screen for one wardrobe item, including duplicate and similar-item information.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

type WardrobeItem = {
  item_id: number;
  user_id: number;
  item_name: string;
  category: string | null;
  sub_category: string | null;
  brand: string | null;
  color: string | null;
  pattern: string | null;
  material: string | null;
  season: string | null;
  image_url: string | null;
  source_type: string | null;
  shopping_url: string | null;
  price: number | null;
  favorite: boolean | null;
};

type DetailTileProps = {
  icon:
    | "color-palette-outline"
    | "grid-outline"
    | "layers-outline"
    | "leaf-outline"
    | "pricetag-outline";
  label: string;
  value: string;
  accent?: string;
};

const COLOR_SWATCHES: Record<string, string> = {
  black: "#111827",
  white: "#F9FAFB",
  gray: "#9CA3AF",
  grey: "#9CA3AF",
  red: "#EF4444",
  pink: "#EC4899",
  orange: "#F97316",
  yellow: "#EAB308",
  green: "#22C55E",
  blue: "#3B82F6",
  "light blue": "#93C5FD",
  navy: "#1E3A8A",
  purple: "#A855F7",
  brown: "#92400E",
  beige: "#D6C7A1",
  cream: "#F5E6C8",
};

const normalizeDisplayValue = (
  value: string | null | undefined
) => value?.trim() || null;

const getColorSwatch = (
  value: string | null | undefined
) => {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) return FASHION_THEME.borderStrong;

  const direct = COLOR_SWATCHES[normalized];

  if (direct) return direct;

  const matchedKey = Object.keys(COLOR_SWATCHES).find(
    (key) =>
      normalized.includes(key) ||
      key.includes(normalized)
  );

  return matchedKey
    ? COLOR_SWATCHES[matchedKey]
    : FASHION_THEME.borderStrong;
};

export default function WardrobeDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const itemId = Number(params.id);

  const [item, setItem] =
    useState<WardrobeItem | null>(null);
  const [loading, setLoading] =
    useState(!Number.isNaN(itemId));
  const [deleting, setDeleting] =
    useState(false);
  const [updatingFavorite, setUpdatingFavorite] =
    useState(false);

  const loadItem = useCallback(async () => {
    try {
      setLoading(true);

      const token =
        await SecureStore.getItemAsync(
          "authToken"
        );

      if (!token) {
        Alert.alert(
          "Login required",
          "Please log in again."
        );
        router.replace("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/wardrobe`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "Failed to load wardrobe item"
        );
      }

      const items: WardrobeItem[] =
        Array.isArray(data) ? data : [];

      const foundItem = items.find(
        (wardrobeItem) =>
          wardrobeItem.item_id === itemId
      );

      if (!foundItem) {
        Alert.alert(
          "Item not found",
          "This wardrobe item no longer exists."
        );
        router.back();
        return;
      }

      setItem(foundItem);
    } catch (error) {
      console.error(
        "Wardrobe details error:",
        error
      );

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to load wardrobe item."
      );
    } finally {
      setLoading(false);
    }
  }, [itemId, router]);

  useFocusEffect(
    useCallback(() => {
      if (Number.isNaN(itemId)) {
        return;
      }

      const timer = setTimeout(() => {
        void loadItem();
      }, 0);

      return () => clearTimeout(timer);
    }, [itemId, loadItem])
  );

  const toggleFavorite = async () => {
    if (!item || updatingFavorite) return;

    const previousFavorite =
      Boolean(item.favorite);
    const nextFavorite =
      !previousFavorite;

    setItem({
      ...item,
      favorite: nextFavorite,
    });

    try {
      setUpdatingFavorite(true);

      const token =
        await SecureStore.getItemAsync(
          "authToken"
        );

      if (!token) {
        throw new Error(
          "Please log in again."
        );
      }

      const response = await fetch(
        `${API_URL}/api/wardrobe/${item.item_id}/favorite`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            favorite: nextFavorite,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Could not update favorite."
        );
      }

      const serverFavorite =
        typeof data?.item?.favorite ===
        "boolean"
          ? data.item.favorite
          : nextFavorite;

      setItem((current) =>
        current
          ? {
              ...current,
              favorite: serverFavorite,
            }
          : current
      );
    } catch (error) {
      setItem((current) =>
        current
          ? {
              ...current,
              favorite: previousFavorite,
            }
          : current
      );

      Alert.alert(
        "Favorite Update Failed",
        error instanceof Error
          ? error.message
          : "Could not update favorite."
      );
    } finally {
      setUpdatingFavorite(false);
    }
  };

  const handleDelete = () => {
    if (!item) return;

    Alert.alert(
      "Delete Item",
      `Delete "${item.item_name}" from your wardrobe? This cannot be undone.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteItem();
          },
        },
      ]
    );
  };

  const deleteItem = async () => {
    if (!item || deleting) return;

    try {
      setDeleting(true);

      const token =
        await SecureStore.getItemAsync(
          "authToken"
        );

      if (!token) {
        Alert.alert(
          "Login required",
          "Please log in again."
        );
        return;
      }

      const response = await fetch(
        `${API_URL}/api/wardrobe/${item.item_id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "Failed to delete item"
        );
      }

      Alert.alert(
        "Item deleted",
        "The item has been removed from your wardrobe.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      console.error(
        "Delete wardrobe error:",
        error
      );

      Alert.alert(
        "Delete Failed",
        error instanceof Error
          ? error.message
          : "Failed to delete wardrobe item."
      );
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={styles.container}
      >
        <View style={styles.loadingContainer}>
          <View style={styles.loadingIcon}>
            <ActivityIndicator
              size="small"
              color={FASHION_THEME.primary}
            />
          </View>
          <Text style={styles.loadingTitle}>
            Loading item
          </Text>
          <Text style={styles.loadingText}>
            Getting wardrobe details...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!item) {
    return (
      <SafeAreaView
        style={styles.container}
      >
        <View style={styles.loadingContainer}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="shirt-outline"
              size={34}
              color={FASHION_THEME.softText}
            />
          </View>

          <Text style={styles.loadingTitle}>
            Item not found
          </Text>

          <Text style={styles.loadingText}>
            This wardrobe item may have
            been removed.
          </Text>

          <TouchableOpacity
            style={styles.backButtonSimple}
            onPress={() => router.back()}
          >
            <Text
              style={
                styles.backButtonSimpleText
              }
            >
              Back to Wardrobe
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const brand =
    normalizeDisplayValue(item.brand);
  const color =
    normalizeDisplayValue(item.color);
  const pattern =
    normalizeDisplayValue(item.pattern);
  const material =
    normalizeDisplayValue(item.material);
  const season =
    normalizeDisplayValue(item.season);
  const subCategory =
    normalizeDisplayValue(
      item.sub_category
    );

  const detailTiles: DetailTileProps[] = [];

  if (color) {
    detailTiles.push({
      icon: "color-palette-outline",
      label: "Color",
      value: color,
      accent: getColorSwatch(color),
    });
  }

  if (pattern) {
    detailTiles.push({
      icon: "grid-outline",
      label: "Pattern",
      value: pattern,
    });
  }

  if (material) {
    detailTiles.push({
      icon: "layers-outline",
      label: "Material",
      value: material,
    });
  }

  if (season) {
    detailTiles.push({
      icon: "leaf-outline",
      label: "Season",
      value: season,
    });
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => router.back()}
          activeOpacity={0.8}
          accessibilityLabel="Go back"
        >
          <Ionicons
            name="chevron-back"
            size={24}
            color={FASHION_THEME.text}
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Item Details
        </Text>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() =>
              router.push({
                pathname: "/wardrobe_edit",
                params: {
                  id: String(item.item_id),
                },
              })
            }
            activeOpacity={0.8}
            accessibilityLabel="Edit wardrobe item"
          >
            <Ionicons
              name="pencil-outline"
              size={20}
              color={FASHION_THEME.text}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.headerButton,
              styles.headerActionSpacing,
              item.favorite &&
                styles.favoriteHeaderButton,
            ]}
            onPress={() => {
              void toggleFavorite();
            }}
            disabled={updatingFavorite}
            activeOpacity={0.8}
            accessibilityLabel={
              item.favorite
                ? "Remove from favorites"
                : "Add to favorites"
            }
          >
            {updatingFavorite ? (
              <ActivityIndicator
                size="small"
                color={FASHION_THEME.primary}
              />
            ) : (
              <Ionicons
                name={
                  item.favorite
                    ? "heart"
                    : "heart-outline"
                }
                size={21}
                color={
                  item.favorite
                    ? FASHION_THEME.primary
                    : FASHION_THEME.text
                }
              />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          styles.scrollContent
        }
      >
        <View style={styles.imageCard}>
          {item.image_url ? (
            <Image
              source={{
                uri: item.image_url,
              }}
              style={styles.image}
              resizeMode="contain"
            />
          ) : (
            <View
              style={
                styles.imagePlaceholder
              }
            >
              <View
                style={
                  styles.imagePlaceholderIcon
                }
              >
                <Ionicons
                  name="shirt-outline"
                  size={52}
                  color={FASHION_THEME.softText}
                />
              </View>
              <Text
                style={
                  styles.imagePlaceholderText
                }
              >
                No image available
              </Text>
            </View>
          )}

          <View
            style={styles.imageCategoryBadge}
          >
            <Text
              style={
                styles.imageCategoryText
              }
              numberOfLines={1}
            >
              {item.category || "Wardrobe"}
            </Text>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.titleBlock}>
            <Text
              style={styles.itemName}
              numberOfLines={2}
            >
              {item.item_name}
            </Text>

            {(subCategory || brand) && (
              <Text
                style={styles.itemSubtitle}
                numberOfLines={2}
              >
                {[subCategory, brand]
                  .filter(Boolean)
                  .join(" • ")}
              </Text>
            )}
          </View>

          {detailTiles.length > 0 && (
            <View style={styles.section}>
              <View
                style={
                  styles.sectionHeaderRow
                }
              >
                <Text
                  style={
                    styles.sectionTitle
                  }
                >
                  Details
                </Text>

                <View
                  style={
                    styles.sectionAccent
                  }
                />
              </View>

              <View
                style={
                  styles.detailsGrid
                }
              >
                {detailTiles.map(
                  (detail) => (
                    <DetailTile
                      key={detail.label}
                      {...detail}
                    />
                  )
                )}
              </View>
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Wardrobe Info
            </Text>

            <View style={styles.infoCard}>
              {brand && (
                <InfoRow
                  icon="pricetag-outline"
                  label="Brand"
                  value={brand}
                />
              )}

              <InfoRow
                icon="heart-outline"
                label="Favorite"
                value={
                  item.favorite
                    ? "Favorite item"
                    : "Not favorite"
                }
                last={
                  !item.source_type &&
                  item.price == null
                }
              />

              {item.source_type && (
                <InfoRow
                  icon="albums-outline"
                  label="Source"
                  value={item.source_type}
                  last={
                    item.price == null
                  }
                />
              )}

              {item.price != null && (
                <InfoRow
                  icon="cash-outline"
                  label="Price"
                  value={`฿${Number(
                    item.price
                  ).toLocaleString(
                    "en-US"
                  )}`}
                  last
                />
              )}
            </View>
          </View>

          <View
            style={styles.favoriteHint}
          >
            <View
              style={
                styles.favoriteHintIcon
              }
            >
              <Ionicons
                name={
                  item.favorite
                    ? "heart"
                    : "heart-outline"
                }
                size={18}
                color={FASHION_THEME.primary}
              />
            </View>

            <View
              style={
                styles.favoriteHintTextWrap
              }
            >
              <Text
                style={
                  styles.favoriteHintTitle
                }
              >
                {item.favorite
                  ? "Favorite preference active"
                  : "Make it a favorite"}
              </Text>

              <Text
                style={
                  styles.favoriteHintText
                }
              >
                {item.favorite
                  ? "This piece has extra influence on your personalized recommendations."
                  : "Favorites have extra influence on Discover and outfit recommendations."}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.deleteButton,
              deleting &&
                styles.disabledButton,
            ]}
            onPress={handleDelete}
            disabled={deleting}
            activeOpacity={0.85}
          >
            {deleting ? (
              <ActivityIndicator
                color={FASHION_THEME.primary}
              />
            ) : (
              <>
                <Ionicons
                  name="trash-outline"
                  size={19}
                  color={FASHION_THEME.primary}
                />

                <Text
                  style={
                    styles.deleteButtonText
                  }
                >
                  Delete Item
                </Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.deleteHint}>
            This permanently removes the item
            from your wardrobe.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailTile({
  icon,
  label,
  value,
  accent,
}: DetailTileProps) {
  return (
    <View style={styles.detailTile}>
      <View
        style={
          styles.detailTileHeader
        }
      >
        <View
          style={
            styles.detailTileIcon
          }
        >
          <Ionicons
            name={icon}
            size={16}
            color={FASHION_THEME.muted}
          />
        </View>

        <Text
          style={styles.detailTileLabel}
        >
          {label}
        </Text>
      </View>

      <View
        style={
          styles.detailTileValueRow
        }
      >
        {accent && (
          <View
            style={[
              styles.colorSwatch,
              {
                backgroundColor: accent,
              },
            ]}
          />
        )}

        <Text
          style={styles.detailTileValue}
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon:
    | "pricetag-outline"
    | "heart-outline"
    | "albums-outline"
    | "cash-outline";
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.infoRow,
        last && styles.infoRowLast,
      ]}
    >
      <View style={styles.infoLabelWrap}>
        <View style={styles.infoIcon}>
          <Ionicons
            name={icon}
            size={16}
            color={FASHION_THEME.muted}
          />
        </View>

        <Text style={styles.infoLabel}>
          {label}
        </Text>
      </View>

      <Text
        style={styles.infoValue}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.primarySoft,
  },

  header: {
    height: 66,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    backgroundColor: FASHION_THEME.primarySoft,
  },

  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    shadowColor: FASHION_THEME.primaryDark,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    elevation: 2,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },

  headerActionSpacing: {
    marginLeft: 8,
  },

  favoriteHeaderButton: {
    backgroundColor: FASHION_THEME.primarySoft,
    borderColor: FASHION_THEME.border,
  },

  headerTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: FASHION_THEME.text,
    letterSpacing: -0.25,
  },

  scrollContent: {
    paddingBottom: 50,
  },

  imageCard: {
    marginHorizontal: 18,
    marginTop: 6,
    height: 390,
    borderRadius: 28,
    backgroundColor: FASHION_THEME.surface,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    shadowColor: FASHION_THEME.primaryDark,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: {
      width: 0,
      height: 7,
    },
    elevation: 3,
  },

  image: {
    width: "100%",
    height: "100%",
    backgroundColor: FASHION_THEME.surface,
  },

  imagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: FASHION_THEME.background,
  },

  imagePlaceholderIcon: {
    width: 94,
    height: 94,
    borderRadius: 47,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
  },

  imagePlaceholderText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.softText,
  },

  imageCategoryBadge: {
    position: "absolute",
    left: 14,
    bottom: 14,
    maxWidth: "70%",
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  imageCategoryText: {
    fontSize: 12,
    fontWeight: "800",
    color: FASHION_THEME.primaryDark,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },

  titleBlock: {
    marginBottom: 24,
  },

  itemName: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "900",
    color: FASHION_THEME.text,
    letterSpacing: -0.7,
  },

  itemSubtitle: {
    marginTop: 7,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    color: FASHION_THEME.muted,
  },

  section: {
    marginBottom: 24,
  },

  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: FASHION_THEME.text,
  },

  sectionAccent: {
    marginLeft: 9,
    width: 28,
    height: 3,
    borderRadius: 99,
    backgroundColor: FASHION_THEME.accent,
  },

  detailsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  detailTile: {
    width: "48.5%",
    minHeight: 106,
    padding: 14,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    marginBottom: 10,
  },

  detailTileHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  detailTileIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.background,
  },

  detailTileLabel: {
    marginLeft: 8,
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.muted,
  },

  detailTileValueRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
  },

  colorSwatch: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  detailTileValue: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
    color: FASHION_THEME.text,
  },

  infoCard: {
    marginTop: 12,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  infoRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  infoRowLast: {
    borderBottomWidth: 0,
  },

  infoLabelWrap: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  },

  infoIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.background,
  },

  infoLabel: {
    marginLeft: 9,
    fontSize: 14,
    fontWeight: "600",
    color: FASHION_THEME.muted,
  },

  infoValue: {
    marginLeft: 16,
    maxWidth: "52%",
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "800",
    textAlign: "right",
    color: FASHION_THEME.text,
    textTransform: "capitalize",
  },

  favoriteHint: {
    marginBottom: 24,
    padding: 15,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: FASHION_THEME.primarySoft,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  favoriteHintIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
  },

  favoriteHintTextWrap: {
    flex: 1,
    marginLeft: 11,
  },

  favoriteHintTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: FASHION_THEME.primaryDark,
  },

  favoriteHintText: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.primaryDark,
  },

  deleteButton: {
    height: 54,
    borderRadius: 17,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1.5,
    borderColor: FASHION_THEME.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButtonText: {
    marginLeft: 8,
    color: FASHION_THEME.primary,
    fontSize: 15,
    fontWeight: "800",
  },

  deleteHint: {
    marginTop: 8,
    marginBottom: 8,
    textAlign: "center",
    fontSize: 11,
    lineHeight: 16,
    color: FASHION_THEME.softText,
  },

  disabledButton: {
    opacity: 0.55,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 30,
  },

  loadingIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  loadingTitle: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: "800",
    color: FASHION_THEME.text,
  },

  loadingText: {
    marginTop: 5,
    maxWidth: 260,
    textAlign: "center",
    color: FASHION_THEME.muted,
    fontSize: 13,
    lineHeight: 19,
  },

  backButtonSimple: {
    marginTop: 20,
    minHeight: 46,
    paddingHorizontal: 22,
    borderRadius: 14,
    justifyContent: "center",
    backgroundColor: FASHION_THEME.primary,
  },

  backButtonSimpleText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
});
