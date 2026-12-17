// File summary: wardrobe_edit.tsx - Screen for editing the details of one wardrobe item.
import { Ionicons } from "@expo/vector-icons";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

const CATEGORIES = [
  "Tops",
  "Bottoms",
  "Dresses",
  "Shoes",
  "Jacket",
] as const;

const SEASONS = [
  "Spring",
  "Summer",
  "Fall",
  "Winter",
] as const;

type Category = (typeof CATEGORIES)[number];
type Season = (typeof SEASONS)[number];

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

const normalizeUiCategory = (
  category: string | null | undefined
): Category => {
  const normalized =
    category?.trim().toLowerCase() || "";

  if (
    normalized === "outerwear" ||
    normalized === "jacket" ||
    normalized === "jackets"
  ) {
    return "Jacket";
  }

  const match = CATEGORIES.find(
    (value) =>
      value.toLowerCase() === normalized
  );

  return match || "Tops";
};

const toBackendCategory = (
  category: Category
) => {
  return category === "Jacket"
    ? "Outerwear"
    : category;
};

const parseSeasons = (
  value: string | null | undefined
): Season[] => {
  if (!value) return [];

  const found = value
    .split(",")
    .map((part) => part.trim())
    .filter((part): part is Season =>
      SEASONS.includes(part as Season)
    );

  return [...new Set(found)];
};

const optionalText = (value: string) =>
  value.trim() || null;

export default function WardrobeEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const itemId = Number(params.id);

  const [item, setItem] =
    useState<WardrobeItem | null>(null);

  const [loading, setLoading] = useState(
    !Number.isNaN(itemId)
  );
  const [saving, setSaving] =
    useState(false);

  const [itemName, setItemName] =
    useState("");
  const [category, setCategory] =
    useState<Category>("Tops");
  const [subCategory, setSubCategory] =
    useState("");
  const [brand, setBrand] =
    useState("");
  const [color, setColor] =
    useState("");
  const [pattern, setPattern] =
    useState("");
  const [material, setMaterial] =
    useState("");
  const [selectedSeasons, setSelectedSeasons] =
    useState<Season[]>([]);

  const loadItem = useCallback(async () => {
    try {
      setLoading(true);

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
        `${API_URL}/api/wardrobe`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const responseText =
        await response.text();

      let data: unknown = [];

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Server returned an invalid response (${response.status}).`
        );
      }

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Failed to load wardrobe item.";

        throw new Error(message);
      }

      const items: WardrobeItem[] =
        Array.isArray(data) ? data : [];

      const found = items.find(
        (entry) =>
          entry.item_id === itemId
      );

      if (!found) {
        throw new Error(
          "This wardrobe item no longer exists."
        );
      }

      setItem(found);
      setItemName(found.item_name || "");
      setCategory(
        normalizeUiCategory(found.category)
      );
      setSubCategory(
        found.sub_category || ""
      );
      setBrand(found.brand || "");
      setColor(found.color || "");
      setPattern(found.pattern || "");
      setMaterial(found.material || "");
      setSelectedSeasons(
        parseSeasons(found.season)
      );
    } catch (error) {
      console.error(
        "Load editable wardrobe item error:",
        error
      );

      Alert.alert(
        "Could Not Load Item",
        error instanceof Error
          ? error.message
          : "Failed to load wardrobe item.",
        [
          {
            text: "Back",
            onPress: () => router.back(),
          },
        ]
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

  const toggleSeason = (
    season: Season
  ) => {
    setSelectedSeasons((current) =>
      current.includes(season)
        ? current.filter(
            (value) => value !== season
          )
        : [...current, season]
    );
  };

  const handleSave = async () => {
    if (!item || saving) return;

    const trimmedName = itemName.trim();

    if (!trimmedName) {
      Alert.alert(
        "Item Name Required",
        "Enter a name for this wardrobe item."
      );
      return;
    }

    try {
      setSaving(true);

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
        `${API_URL}/api/wardrobe/${item.item_id}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            item_name: trimmedName,
            category:
              toBackendCategory(category),
            sub_category:
              optionalText(subCategory),
            brand: optionalText(brand),
            color: optionalText(color),
            pattern: optionalText(pattern),
            material:
              optionalText(material),
            season:
              selectedSeasons.length > 0
                ? selectedSeasons.join(", ")
                : null,

            // Preserve fields that this screen
            // intentionally does not edit.
            image_url:
              item.image_url || null,
            source_type:
              item.source_type || "Upload",
            shopping_url:
              item.shopping_url || null,
            price: item.price ?? null,
            favorite:
              Boolean(item.favorite),
          }),
        }
      );

      const responseText =
        await response.text();

      let data: any = {};

      try {
        data = JSON.parse(responseText);
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
            data?.message ||
            `Could not update item (${response.status}).`
        );
      }

      Alert.alert(
        "Item Updated",
        "Your wardrobe item details have been saved.",
        [
          {
            text: "Done",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      console.error(
        "Update wardrobe item error:",
        error
      );

      Alert.alert(
        "Update Failed",
        error instanceof Error
          ? error.message
          : "Could not update wardrobe item."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={styles.container}
      >
        <View
          style={
            styles.centeredState
          }
        >
          <ActivityIndicator
            color={FASHION_THEME.primary}
          />
          <Text
            style={styles.stateTitle}
          >
            Loading item
          </Text>
          <Text
            style={styles.stateText}
          >
            Preparing editable wardrobe
            details...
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
        <View
          style={
            styles.centeredState
          }
        >
          <View
            style={
              styles.stateIcon
            }
          >
            <Ionicons
              name="shirt-outline"
              size={32}
              color={FASHION_THEME.softText}
            />
          </View>

          <Text
            style={styles.stateTitle}
          >
            Item unavailable
          </Text>

          <TouchableOpacity
            style={styles.simpleBackButton}
            onPress={() => router.back()}
          >
            <Text
              style={
                styles.simpleBackButtonText
              }
            >
              Back
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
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
        >
          <Ionicons
            name="close"
            size={23}
            color={FASHION_THEME.text}
          />
        </TouchableOpacity>

        <View style={styles.headerText}>
          <Text
            style={styles.headerTitle}
          >
            Edit Item
          </Text>
          <Text
            style={styles.headerSubtitle}
          >
            Correct or refine AI details
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.saveHeaderButton,
            saving &&
              styles.disabledButton,
          ]}
          onPress={() => {
            void handleSave();
          }}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator
              size="small"
              color={FASHION_THEME.onPrimary}
            />
          ) : (
            <Text
              style={
                styles.saveHeaderText
              }
            >
              Save
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
        keyboardVerticalOffset={8}
      >
        <ScrollView
          showsVerticalScrollIndicator={
            false
          }
          keyboardShouldPersistTaps="handled"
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
                <Ionicons
                  name="shirt-outline"
                  size={46}
                  color={FASHION_THEME.softText}
                />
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
              style={
                styles.imageNotice
              }
            >
              <Ionicons
                name="lock-closed-outline"
                size={14}
                color={FASHION_THEME.muted}
              />
              <Text
                style={
                  styles.imageNoticeText
                }
              >
                Image stays unchanged
              </Text>
            </View>
          </View>

          <View style={styles.aiNotice}>
            <View
              style={
                styles.aiNoticeIcon
              }
            >
              <Ionicons
                name="sparkles-outline"
                size={18}
                color={FASHION_THEME.primaryDark}
              />
            </View>

            <View
              style={
                styles.aiNoticeTextWrap
              }
            >
              <Text
                style={
                  styles.aiNoticeTitle
                }
              >
                Review AI-detected details
              </Text>
              <Text
                style={
                  styles.aiNoticeText
                }
              >
                Change any attribute that
                was classified incorrectly.
                Your edits will be used by
                wardrobe recommendations.
              </Text>
            </View>
          </View>

          <FormSection
            title="Basic Information"
            subtitle="Name and clothing type"
          >
            <FormField
              label="Item Name"
              value={itemName}
              onChangeText={setItemName}
              placeholder="e.g. Navy Oxford Shirt"
              required
            />

            <Text
              style={styles.fieldLabel}
            >
              Category
              <Text
                style={
                  styles.requiredMark
                }
              >
                {" "}*
              </Text>
            </Text>

            <View
              style={
                styles.categoryWrap
              }
            >
              {CATEGORIES.map(
                (option) => {
                  const active =
                    category === option;

                  return (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.choiceChip,
                        active &&
                          styles.choiceChipActive,
                      ]}
                      onPress={() =>
                        setCategory(option)
                      }
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.choiceChipText,
                          active &&
                            styles.choiceChipTextActive,
                        ]}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>

            <FormField
              label="Type / Sub-category"
              value={subCategory}
              onChangeText={
                setSubCategory
              }
              placeholder="e.g. T-shirt, Jeans, Blazer"
            />

            <FormField
              label="Brand"
              value={brand}
              onChangeText={setBrand}
              placeholder="Optional"
              last
            />
          </FormSection>

          <FormSection
            title="Appearance"
            subtitle="Visual attributes used by AI matching"
          >
            <FormField
              label="Color"
              value={color}
              onChangeText={setColor}
              placeholder="e.g. Navy"
            />

            <FormField
              label="Pattern"
              value={pattern}
              onChangeText={setPattern}
              placeholder="e.g. Solid, Striped"
            />

            <FormField
              label="Material"
              value={material}
              onChangeText={setMaterial}
              placeholder="e.g. Cotton, Denim"
              last
            />
          </FormSection>

          <FormSection
            title="Season"
            subtitle="Select every suitable season"
          >
            <View
              style={
                styles.seasonWrap
              }
            >
              {SEASONS.map(
                (season) => {
                  const active =
                    selectedSeasons.includes(
                      season
                    );

                  return (
                    <TouchableOpacity
                      key={season}
                      style={[
                        styles.seasonChip,
                        active &&
                          styles.seasonChipActive,
                      ]}
                      onPress={() =>
                        toggleSeason(season)
                      }
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={
                          active
                            ? "checkmark-circle"
                            : "ellipse-outline"
                        }
                        size={17}
                        color={
                          active
                            ? FASHION_THEME.primary
                            : FASHION_THEME.softText
                        }
                      />

                      <Text
                        style={[
                          styles.seasonChipText,
                          active &&
                            styles.seasonChipTextActive,
                        ]}
                      >
                        {season}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>
          </FormSection>

          <TouchableOpacity
            style={[
              styles.primarySaveButton,
              saving &&
                styles.disabledButton,
            ]}
            onPress={() => {
              void handleSave();
            }}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator
                color={FASHION_THEME.onPrimary}
              />
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={20}
                  color={FASHION_THEME.onPrimary}
                />
                <Text
                  style={
                    styles.primarySaveText
                  }
                >
                  Save Changes
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => router.back()}
            disabled={saving}
            activeOpacity={0.8}
          >
            <Text
              style={
                styles.cancelButtonText
              }
            >
              Cancel
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FormSection({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text
        style={styles.sectionTitle}
      >
        {title}
      </Text>
      <Text
        style={styles.sectionSubtitle}
      >
        {subtitle}
      </Text>

      <View style={styles.formCard}>
        {children}
      </View>
    </View>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  required = false,
  last = false,
}: {
  label: string;
  value: string;
  onChangeText: (
    value: string
  ) => void;
  placeholder: string;
  required?: boolean;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.fieldBlock,
        last &&
          styles.fieldBlockLast,
      ]}
    >
      <Text
        style={styles.fieldLabel}
      >
        {label}
        {required && (
          <Text
            style={
              styles.requiredMark
            }
          >
            {" "}*
          </Text>
        )}
      </Text>

      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={FASHION_THEME.softText}
        autoCapitalize="sentences"
        returnKeyType="done"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.primarySoft,
  },

  keyboardView: {
    flex: 1,
  },

  header: {
    minHeight: 70,
    paddingHorizontal: 18,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: FASHION_THEME.primarySoft,
  },

  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  headerText: {
    flex: 1,
    marginHorizontal: 12,
  },

  headerTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: FASHION_THEME.text,
    letterSpacing: -0.25,
  },

  headerSubtitle: {
    marginTop: 2,
    fontSize: 11,
    color: FASHION_THEME.muted,
  },

  saveHeaderButton: {
    minWidth: 62,
    height: 42,
    paddingHorizontal: 15,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.primary,
  },

  saveHeaderText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 13,
    fontWeight: "900",
  },

  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 48,
  },

  imageCard: {
    height: 270,
    marginTop: 8,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  image: {
    width: "100%",
    height: "100%",
  },

  imagePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.background,
  },

  imagePlaceholderText: {
    marginTop: 9,
    fontSize: 12,
    color: FASHION_THEME.softText,
  },

  imageNotice: {
    position: "absolute",
    left: 12,
    bottom: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor:
      "rgba(255,255,255,0.95)",
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  imageNoticeText: {
    marginLeft: 5,
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.muted,
  },

  aiNotice: {
    marginTop: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 18,
    backgroundColor: FASHION_THEME.primarySoft,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  aiNoticeIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
  },

  aiNoticeTextWrap: {
    flex: 1,
    marginLeft: 10,
  },

  aiNoticeTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: FASHION_THEME.primaryDark,
  },

  aiNoticeText: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.primaryDark,
  },

  section: {
    marginTop: 24,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: FASHION_THEME.text,
  },

  sectionSubtitle: {
    marginTop: 3,
    marginBottom: 10,
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.muted,
  },

  formCard: {
    paddingHorizontal: 15,
    borderRadius: 20,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  fieldBlock: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  fieldBlockLast: {
    borderBottomWidth: 0,
  },

  fieldLabel: {
    marginTop: 14,
    marginBottom: 7,
    fontSize: 12,
    fontWeight: "800",
    color: FASHION_THEME.muted,
  },

  requiredMark: {
    color: FASHION_THEME.primary,
  },

  input: {
    minHeight: 46,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    fontSize: 14,
    color: FASHION_THEME.text,
    backgroundColor: FASHION_THEME.background,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  categoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -4,
    paddingBottom: 12,
  },

  choiceChip: {
    margin: 4,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.background,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  choiceChipActive: {
    backgroundColor: FASHION_THEME.primarySoft,
    borderColor: FASHION_THEME.border,
  },

  choiceChipText: {
    fontSize: 12,
    fontWeight: "800",
    color: FASHION_THEME.muted,
  },

  choiceChipTextActive: {
    color: FASHION_THEME.primaryDark,
  },

  seasonWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingVertical: 10,
    marginHorizontal: -4,
  },

  seasonChip: {
    minWidth: "46%",
    margin: 4,
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.background,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  seasonChipActive: {
    backgroundColor: FASHION_THEME.primarySoft,
    borderColor: FASHION_THEME.border,
  },

  seasonChipText: {
    marginLeft: 7,
    fontSize: 12,
    fontWeight: "800",
    color: FASHION_THEME.muted,
  },

  seasonChipTextActive: {
    color: FASHION_THEME.primaryDark,
  },

  primarySaveButton: {
    height: 54,
    marginTop: 26,
    borderRadius: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.primary,
  },

  primarySaveText: {
    marginLeft: 8,
    fontSize: 15,
    fontWeight: "900",
    color: FASHION_THEME.onPrimary,
  },

  cancelButton: {
    height: 48,
    marginTop: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  cancelButtonText: {
    fontSize: 14,
    fontWeight: "800",
    color: FASHION_THEME.muted,
  },

  disabledButton: {
    opacity: 0.55,
  },

  centeredState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },

  stateIcon: {
    width: 70,
    height: 70,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  stateTitle: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: "900",
    color: FASHION_THEME.text,
  },

  stateText: {
    marginTop: 5,
    maxWidth: 250,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    color: FASHION_THEME.muted,
  },

  simpleBackButton: {
    marginTop: 18,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.primary,
  },

  simpleBackButtonText: {
    fontSize: 13,
    fontWeight: "900",
    color: FASHION_THEME.onPrimary,
  },
});
