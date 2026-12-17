// File summary: wardrobe.tsx - Wardrobe screen that lists the user's clothes with search, filters and favourites.
import { Image as CachedImage } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import BottomTabBar from "../../src/app/BottomTabBar";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";
import { uploadImageFile } from "../utils/imageUploader";

const FILTER_CATEGORIES = [
  "All",
  "Tops",
  "Bottoms",
  "Dresses",
  "Shoes",
  "Jacket",
];

const ITEM_CATEGORIES = [
  "Tops",
  "Bottoms",
  "Dresses",
  "Shoes",
  "Jacket",
];

const SEASONS = ["Spring", "Summer", "Fall", "Winter"];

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

type DuplicationMatch = {
  item_id?: number | null;
  item_name?: string | null;
  category?: string | null;
  sub_category?: string | null;
  color?: string | null;
  image_url?: string | null;
  similarity_score?: number | null;
};

type DuplicationCheckResult = {
  has_duplicate?: boolean;
  max_similarity?: number;
  alert_threshold?: number;
  advice?: string;
  matching_items?: DuplicationMatch[];
};

const DUPLICATE_ALERT_THRESHOLD = 80;

export default function WardrobeScreen() {
  const router = useRouter();

  const [wardrobeItems, setWardrobeItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeFilter, setActiveFilter] = useState("All");
  const [modalVisible, setModalVisible] = useState(false);

  const [itemName, setItemName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [pickedImage, setPickedImage] = useState<string | null>(null);
  const [brand, setBrand] = useState("");
  const [color, setColor] = useState("");
  const [pattern, setPattern] = useState("");
  const [material, setMaterial] = useState("");
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] =
    useState<string | null>(null);
  const [detectedSubCategory, setDetectedSubCategory] =
    useState<string | null>(null);
  const [analysisError, setAnalysisError] =
    useState<string | null>(null);
  const [aiAnalysisApplied, setAiAnalysisApplied] =
    useState(false);

  // When the duplicate checker finds similar wardrobe items,
  // "Review Wardrobe" closes the add form without deleting the draft
  // and highlights the actual existing items in the wardrobe grid.
  const [duplicateReview, setDuplicateReview] =
    useState<DuplicationCheckResult | null>(null);
  const [
    duplicateReviewApproved,
    setDuplicateReviewApproved,
  ] = useState(false);

  const [updatingFavoriteIds, setUpdatingFavoriteIds] =
    useState<Set<number>>(new Set());

  const getToken = async () => {
    return await SecureStore.getItemAsync("authToken");
  };

  const loadWardrobe = useCallback(async () => {
    try {
      const token = await getToken();

      if (!token) {
        Alert.alert(
          "Login required",
          "Please log in again to view your wardrobe."
        );
        return;
      }

      const response = await fetch(`${API_URL}/api/wardrobe`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Failed to load wardrobe."
        );
      }

      setWardrobeItems(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Load wardrobe error:", error);

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to load wardrobe."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWardrobe();
    }, [loadWardrobe])
  );

  const resetForm = () => {
    setItemName("");
    setSelectedCategory(null);
    setPickedImage(null);
    setBrand("");
    setColor("");
    setPattern("");
    setMaterial("");
    setSelectedSeasons([]);
    setUploadedImageUrl(null);
    setDetectedSubCategory(null);
    setAnalysisError(null);
    setAiAnalysisApplied(false);
    setAnalyzingImage(false);
    setDuplicateReview(null);
    setDuplicateReviewApproved(false);
  };

  const toggleSeason = (season: string) => {
    setSelectedSeasons((prev) =>
      prev.includes(season)
        ? prev.filter((s) => s !== season)
        : [...prev, season]
    );
  };

  const normalizeDetectedCategory = (
    value?: string | null
  ) => {
    const text = String(value || "")
      .trim()
      .toLowerCase();

    if (!text) return null;

    if (
      text === "tops" ||
      text === "top" ||
      text.includes("shirt") ||
      text.includes("tee") ||
      text.includes("blouse") ||
      text.includes("hoodie") ||
      text.includes("polo") ||
      text.includes("sweater")
    ) {
      return "Tops";
    }

    if (
      text === "bottoms" ||
      text === "bottom" ||
      text.includes("jean") ||
      text.includes("pant") ||
      text.includes("trouser") ||
      text.includes("short") ||
      text.includes("skirt") ||
      text.includes("legging")
    ) {
      return "Bottoms";
    }

    if (
      text === "dresses" ||
      text === "dress" ||
      text.includes("dress") ||
      text.includes("gown")
    ) {
      return "Dresses";
    }

    if (
      text === "shoes" ||
      text === "shoe" ||
      text.includes("sneaker") ||
      text.includes("trainer") ||
      text.includes("boot") ||
      text.includes("loafer") ||
      text.includes("sandal") ||
      text.includes("heel")
    ) {
      return "Shoes";
    }

    if (
      text === "outerwear" ||
      text === "jacket" ||
      text === "jackets" ||
      text.includes("jacket") ||
      text.includes("coat") ||
      text.includes("blazer")
    ) {
      return "Jacket";
    }

    return null;
  };

  const normalizeDetectedSeasons = (
    value: unknown
  ) => {
    const raw = Array.isArray(value)
      ? value
      : typeof value === "string"
        ? value.split(",")
        : [];

    const normalized: string[] = raw
      .map((entry) =>
        String(entry).trim().toLowerCase()
      )
      .flatMap((entry) => {
        if (entry.startsWith("spring")) {
          return ["Spring"];
        }

        if (entry.startsWith("summer")) {
          return ["Summer"];
        }

        if (
          entry.startsWith("fall") ||
          entry.startsWith("autumn")
        ) {
          return ["Fall"];
        }

        if (entry.startsWith("winter")) {
          return ["Winter"];
        }

        return [];
      });

    return [...new Set(normalized)];
  };

  const analyzePickedImage = async (
    imageUri: string
  ) => {
    try {
      setAnalyzingImage(true);
      setAnalysisError(null);
      setAiAnalysisApplied(false);
      setUploadedImageUrl(null);
      setDetectedSubCategory(null);

      // Upload once. The same URL is reused when the user
      // confirms and saves the wardrobe item.
      // Upload endpoint already performs clothing analysis. Reuse its result
      // instead of repeating the same expensive AI inference over the URL.
      const uploadResult = await uploadWardrobeImage(imageUri);
      const imageUrl = uploadResult.imageUrl;
      setUploadedImageUrl(imageUrl);

      if (uploadResult.warnings.length > 0) {
        setAnalysisError(uploadResult.warnings.join(" "));
      }

      const analysis = uploadResult.suggestedAttributes || {};
      const category = normalizeDetectedCategory(
        analysis?.category ||
          analysis?.predicted_category ||
          analysis?.clothing_category ||
          analysis?.label
      );

      const subCategory =
        analysis?.sub_category ||
        analysis?.subcategory ||
        analysis?.item_type ||
        null;

      const detectedColor =
        analysis?.primary_color ||
        analysis?.dominant_color ||
        analysis?.color ||
        null;

      const detectedPattern =
        analysis?.pattern ||
        analysis?.pattern_name ||
        null;

      const detectedSeasons =
        normalizeDetectedSeasons(
          analysis?.season ||
            analysis?.seasons ||
            analysis?.recommended_seasons
        );

      // Category, sub-category and primary color are the
      // safest fields to use automatically. Material is
      // intentionally left for the user to confirm manually.
      if (category) {
        setSelectedCategory(category);
      }

      if (
        typeof subCategory === "string" &&
        subCategory.trim()
      ) {
        setDetectedSubCategory(
          subCategory.trim()
        );

        if (!itemName.trim()) {
          setItemName(subCategory.trim());
        }
      }

      if (
        typeof detectedColor === "string" &&
        detectedColor.trim() &&
        detectedColor.trim().toLowerCase() !==
          "unknown"
      ) {
        setColor(detectedColor.trim());
      }

      if (
        typeof detectedPattern === "string" &&
        detectedPattern.trim() &&
        detectedPattern.trim().toLowerCase() !==
          "unknown"
      ) {
        setPattern(detectedPattern.trim());
      }

      if (detectedSeasons.length > 0) {
        setSelectedSeasons(detectedSeasons);
      }

      setAiAnalysisApplied(
        Boolean(
          category ||
            subCategory ||
            detectedColor ||
            detectedPattern ||
            detectedSeasons.length > 0
        )
      );
    } catch (error) {
      console.error(
        "Wardrobe AI analysis error:",
        error
      );

      // Keep the uploaded URL when upload succeeded but
      // analysis failed, so Add Item does not upload twice.
      setAnalysisError(
        error instanceof Error
          ? error.message
          : "AI analysis failed. You can still fill the form manually."
      );
    } finally {
      setAnalyzingImage(false);
    }
  };

  const handleTakePhoto = async () => {
    const permission =
      await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Camera permission is required to take a photo."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.9,
      allowsEditing: false,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setDuplicateReview(null);
      setDuplicateReviewApproved(false);
      setPickedImage(uri);
      void analyzePickedImage(uri);
    }
  };

  const handleChooseFromLibrary = async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Photo library permission is required."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
      allowsEditing: false,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setDuplicateReview(null);
      setDuplicateReviewApproved(false);
      setPickedImage(uri);
      void analyzePickedImage(uri);
    }
  };

  const handlePickImage = () => {
    Alert.alert("Add Photo", "Choose an option", [
      {
        text: "Take Photo",
        onPress: handleTakePhoto,
      },
      {
        text: "Choose from Library",
        onPress: handleChooseFromLibrary,
      },
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  };

  const uploadWardrobeImage = async (imageUri: string) => {
    const token = await getToken();

    if (!token) {
      throw new Error("Please log in again.");
    }

    const data = await uploadImageFile(
      `${API_URL}/api/upload/wardrobe`,
      imageUri,
      token,
      "image"
    );

    const imageUrl =
      data.image_url ||
      data.publicUrl ||
      data.public_url ||
      data.url;

    if (!imageUrl) {
      throw new Error(
        "Image uploaded but no image URL was returned."
      );
    }

    return {
      imageUrl,
      suggestedAttributes: data.suggested_attributes || null,
      warnings: Array.isArray(data.processing_warnings)
        ? data.processing_warnings.filter((v: unknown): v is string => typeof v === "string")
        : [],
    };
  };

  const confirmPotentialDuplicate = (
    result: DuplicationCheckResult
  ) => {
    return new Promise<
      "review" | "add" | "cancel"
    >((resolve) => {
      const bestMatch =
        Array.isArray(result.matching_items) &&
        result.matching_items.length > 0
          ? result.matching_items[0]
          : null;

      const similarity = Math.round(
        Number(
          bestMatch?.similarity_score ??
            result.max_similarity ??
            0
        )
      );

      const matchName =
        bestMatch?.item_name || "an existing item";

      const matchCount =
        result.matching_items?.length || 1;

      const message = [
        `This looks similar to "${matchName}" already in your wardrobe.`,
        similarity > 0
          ? `Closest match: ${similarity}%.`
          : null,
        matchCount > 1
          ? `${matchCount} similar wardrobe items were found.`
          : null,
        "",
        "You can review the actual wardrobe items before deciding.",
      ]
        .filter((line) => line !== null)
        .join("\n");

      Alert.alert(
        "Similar Wardrobe Item",
        message,
        [
          {
            text: "Review Wardrobe",
            onPress: () => resolve("review"),
          },
          {
            text: "Add Anyway",
            style: "destructive",
            onPress: () => resolve("add"),
          },
          {
            text: "Cancel",
            style: "cancel",
            onPress: () => resolve("cancel"),
          },
        ],
        {
          cancelable: true,
          onDismiss: () => resolve("cancel"),
        }
      );
    });
  };

  const checkForWardrobeDuplicate = async ({
    token,
    imageUrl,
    backendCategory,
  }: {
    token: string;
    imageUrl: string;
    backendCategory: string;
  }): Promise<DuplicationCheckResult | null> => {
    try {
      const response = await fetch(
        `${API_URL}/api/ai/duplication-check`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            item_name:
              itemName.trim() ||
              detectedSubCategory ||
              "Untitled item",
            category: backendCategory,
            sub_category:
              detectedSubCategory || null,
            color: color.trim() || null,
            image_url: imageUrl,
            wardrobe_items: wardrobeItems.map(
              (item) => ({
                item_id: item.item_id,
                item_name: item.item_name,
                category: item.category,
                sub_category:
                  item.sub_category || null,
                color: item.color || null,
                image_url:
                  item.image_url || null,
              })
            ),
          }),
        }
      );

      const responseText = await response.text();

      let data: DuplicationCheckResult & {
        error?: string;
      } = {};

      try {
        data = JSON.parse(responseText);
      } catch {
        return null;
      }

      if (!response.ok) {
        console.warn(
          "Wardrobe duplicate check skipped:",
          data?.error ||
            `HTTP ${response.status}`
        );
        return null;
      }

      return data;
    } catch (error) {
      // Duplicate detection should never prevent a user
      // from adding clothing if the AI service is offline.
      console.warn(
        "Wardrobe duplicate check unavailable:",
        error
      );
      return null;
    }
  };

  const toggleFavorite = async (
    item: WardrobeItem
  ) => {
    if (updatingFavoriteIds.has(item.item_id)) {
      return;
    }

    const nextFavorite = !Boolean(item.favorite);

    setWardrobeItems((previous) =>
      previous.map((wardrobeItem) =>
        wardrobeItem.item_id === item.item_id
          ? {
              ...wardrobeItem,
              favorite: nextFavorite,
            }
          : wardrobeItem
      )
    );

    setUpdatingFavoriteIds((previous) => {
      const next = new Set(previous);
      next.add(item.item_id);
      return next;
    });

    try {
      const token = await getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(
        `${API_URL}/api/wardrobe/${item.item_id}/favorite`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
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
        typeof data?.item?.favorite === "boolean"
          ? data.item.favorite
          : nextFavorite;

      setWardrobeItems((previous) =>
        previous.map((wardrobeItem) =>
          wardrobeItem.item_id === item.item_id
            ? {
                ...wardrobeItem,
                favorite: serverFavorite,
              }
            : wardrobeItem
        )
      );
    } catch (error) {
      setWardrobeItems((previous) =>
        previous.map((wardrobeItem) =>
          wardrobeItem.item_id === item.item_id
            ? {
                ...wardrobeItem,
                favorite: Boolean(item.favorite),
              }
            : wardrobeItem
        )
      );

      Alert.alert(
        "Favorite Update Failed",
        error instanceof Error
          ? error.message
          : "Could not update favorite."
      );
    } finally {
      setUpdatingFavoriteIds((previous) => {
        const next = new Set(previous);
        next.delete(item.item_id);
        return next;
      });
    }
  };

  const handleAddItem = async () => {
    if (
      !pickedImage ||
      !selectedCategory ||
      submitting
    ) {
      return;
    }

    try {
      setSubmitting(true);

      const token = await getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      // Reuse the upload performed during AI analysis.
      // Only upload now if analysis never completed an upload.
      const imageUrl =
        uploadedImageUrl ||
        (await uploadWardrobeImage(pickedImage)).imageUrl;

      const backendCategory =
        selectedCategory === "Jacket"
          ? "Outerwear"
          : selectedCategory;

      if (!duplicateReviewApproved) {
        const duplicateResult =
          await checkForWardrobeDuplicate({
            token,
            imageUrl,
            backendCategory,
          });

        const duplicateSimilarity = Math.round(
          Number(
            duplicateResult?.matching_items?.[0]
              ?.similarity_score ??
              duplicateResult?.max_similarity ??
              0
          )
        );

        const alertThreshold = Math.max(
          DUPLICATE_ALERT_THRESHOLD,
          Number(
            duplicateResult?.alert_threshold ??
              DUPLICATE_ALERT_THRESHOLD
          )
        );

        if (
          duplicateResult?.has_duplicate &&
          duplicateSimilarity >= alertThreshold
        ) {
          const duplicateAction =
            await confirmPotentialDuplicate(
              duplicateResult
            );

          if (duplicateAction === "review") {
            setDuplicateReview(duplicateResult);
            setDuplicateReviewApproved(true);

            const reviewCategory =
              backendCategory === "Outerwear"
                ? "Jacket"
                : backendCategory;

            if (
              FILTER_CATEGORIES.includes(
                reviewCategory
              )
            ) {
              setActiveFilter(reviewCategory);
            }

            setModalVisible(false);
            return;
          }

          if (duplicateAction !== "add") {
            return;
          }

          setDuplicateReviewApproved(true);
        }
      }

      const response = await fetch(
        `${API_URL}/api/wardrobe`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            item_name:
              itemName.trim() || "Untitled item",

            category: backendCategory,

            sub_category:
              detectedSubCategory || null,
            brand: brand.trim() || null,
            color: color.trim() || null,
            pattern: pattern.trim() || null,
            material: material.trim() || null,

            season:
              selectedSeasons.length > 0
                ? selectedSeasons.join(", ")
                : null,

            image_url: imageUrl,
            source_type: "Upload",
            shopping_url: null,
            price: null,
            favorite: false,
          }),
        }
      );

      const responseText = await response.text();

      let data: any = {};

      try {
        data = JSON.parse(responseText);
      } catch {
        data = {
          error: response.ok
            ? undefined
            : `Server returned an invalid response (${response.status})`,
        };
      }

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "Failed to add wardrobe item."
        );
      }

      resetForm();
      setModalVisible(false);

      await loadWardrobe();
    } catch (error) {
      console.error(
        "Add wardrobe item error:",
        error
      );

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to add wardrobe item."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    !!pickedImage &&
    !!selectedCategory &&
    !submitting &&
    !analyzingImage;

  const getDisplayCategory = (
    category: string | null
  ) => {
    if (!category) return "Uncategorized";

    const value = category.trim().toLowerCase();

    if (
      value === "top" ||
      value === "tops"
    ) {
      return "Tops";
    }

    if (
      value === "bottom" ||
      value === "bottoms" ||
      value === "pants" ||
      value === "trousers"
    ) {
      return "Bottoms";
    }

    if (
      value === "dress" ||
      value === "dresses"
    ) {
      return "Dresses";
    }

    if (
      value === "shoe" ||
      value === "shoes" ||
      value === "sneakers"
    ) {
      return "Shoes";
    }

    if (
      value === "jacket" ||
      value === "jackets" ||
      value === "outerwear" ||
      value === "coat" ||
      value === "coats"
    ) {
      return "Jacket";
    }

    return category;
  };

  const duplicateReviewMatches =
    duplicateReview?.matching_items || [];

  const duplicateSimilarityById =
    new Map<number, number>(
      duplicateReviewMatches
        .filter(
          (
            item
          ): item is DuplicationMatch & {
            item_id: number;
          } =>
            typeof item.item_id === "number"
        )
        .map((item) => [
          item.item_id,
          Math.round(
            Number(
              item.similarity_score || 0
            )
          ),
        ])
    );

  const duplicateReviewMatchIds =
    new Set(
      duplicateSimilarityById.keys()
    );

  const baseFilteredClothes =
    activeFilter === "All"
      ? wardrobeItems
      : wardrobeItems.filter(
        (item) =>
          getDisplayCategory(item.category) ===
          activeFilter
      );

  const filteredClothes =
    duplicateReview
      ? [...baseFilteredClothes].sort(
          (left, right) => {
            const leftScore =
              duplicateSimilarityById.get(
                left.item_id
              );
            const rightScore =
              duplicateSimilarityById.get(
                right.item_id
              );

            const leftIsMatch =
              typeof leftScore === "number";
            const rightIsMatch =
              typeof rightScore === "number";

            if (
              leftIsMatch !== rightIsMatch
            ) {
              return leftIsMatch ? -1 : 1;
            }

            if (
              leftIsMatch &&
              rightIsMatch &&
              leftScore !== rightScore
            ) {
              return (
                (rightScore || 0) -
                (leftScore || 0)
              );
            }

            return 0;
          }
        )
      : baseFilteredClothes;

  const getDuplicateSimilarity = (
    itemId: number
  ) => {
    const score =
      duplicateSimilarityById.get(itemId);

    return typeof score === "number" &&
      score > 0
      ? score
      : null;
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />

        <Text style={styles.title}>
          Closet
        </Text>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.addText}>+</Text>
        </TouchableOpacity>
      </View>

      {duplicateReview && (
        <View style={styles.duplicateReviewBanner}>
          <View style={styles.duplicateReviewIcon}>
            <Ionicons
              name="layers-outline"
              size={20}
              color={FASHION_THEME.primary}
            />
          </View>

          <View style={styles.duplicateReviewContent}>
            <Text style={styles.duplicateReviewTitle}>
              Review similar wardrobe items
            </Text>

            <Text style={styles.duplicateReviewText}>
              {duplicateReviewMatches.length} similar{" "}
              {duplicateReviewMatches.length === 1
                ? "item is"
                : "items are"}{" "}
              shown first below, ordered from highest to lowest
              similarity. Tap an item to open its full wardrobe
              details.
            </Text>

            <View style={styles.duplicateReviewActions}>
              <TouchableOpacity
                style={styles.resumeDraftButton}
                onPress={() =>
                  setModalVisible(true)
                }
              >
                <Ionicons
                  name="create-outline"
                  size={15}
                  color={FASHION_THEME.onPrimary}
                />
                <Text style={styles.resumeDraftText}>
                  Review Add Item
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.exitReviewButton}
                onPress={() => {
                  resetForm();
                  setActiveFilter("All");
                  setModalVisible(false);
                }}
              >
                <Text style={styles.exitReviewText}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={
          styles.categoryRow
        }
      >
        {FILTER_CATEGORIES.map((item) => (
          <TouchableOpacity
            key={item}
            onPress={() =>
              setActiveFilter(item)
            }
            style={[
              styles.category,
              activeFilter === item &&
              styles.activeCategory,
            ]}
          >
            <Text
              style={[
                styles.categoryText,
                activeFilter === item &&
                styles.activeText,
              ]}
            >
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.favoriteInfoRow}>
        <Ionicons
          name="heart-outline"
          size={14}
          color={FASHION_THEME.primary}
        />
        <Text style={styles.favoriteInfoText}>
          Favorite pieces influence Discover more strongly.
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.wardrobeScroll}
      >
        {loading ? (
          <View
            style={styles.loadingContainer}
          >
            <ActivityIndicator
              size="large"
              color={FASHION_THEME.primary}
            />
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredClothes.length === 0 && (
              <Text
                style={styles.emptyText}
              >
                {activeFilter === "All"
                  ? "Your wardrobe is empty. Tap + to add your first item."
                  : `No ${activeFilter.toLowerCase()} yet.`}
              </Text>
            )}

            {filteredClothes.map((item) => {
              const isDuplicateMatch =
                duplicateReviewMatchIds.has(
                  item.item_id
                );

              const duplicateSimilarity =
                getDuplicateSimilarity(
                  item.item_id
                );

              return (
              <TouchableOpacity
                key={item.item_id}
                style={[
                  styles.card,
                  isDuplicateMatch &&
                    styles.duplicateMatchCard,
                ]}
                onPress={() =>
                  router.push({
                    pathname:
                      "/wardrobe_details",
                    params: {
                      // Support both parameter names so the details
                      // screen remains compatible with older/newer routes.
                      id: String(item.item_id),
                      itemId: String(item.item_id),
                    },
                  })
                }
              >
                {isDuplicateMatch && (
                  <View
                    style={
                      styles.duplicateSimilarityBadge
                    }
                  >
                    <Ionicons
                      name="scan-outline"
                      size={12}
                      color={FASHION_THEME.primaryDark}
                    />
                    <Text
                      style={
                        styles.duplicateSimilarityText
                      }
                    >
                      {duplicateSimilarity
                        ? `${duplicateSimilarity}% similar`
                        : "Similar item"}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[
                    styles.favoriteButton,
                    Boolean(item.favorite) &&
                      styles.favoriteButtonActive,
                  ]}
                  disabled={updatingFavoriteIds.has(
                    item.item_id
                  )}
                  onPress={(event) => {
                    event.stopPropagation();
                    void toggleFavorite(item);
                  }}
                  activeOpacity={0.8}
                >
                  {updatingFavoriteIds.has(
                    item.item_id
                  ) ? (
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
                      size={18}
                      color={
                        item.favorite
                          ? FASHION_THEME.primary
                          : FASHION_THEME.muted
                      }
                    />
                  )}
                </TouchableOpacity>

                {item.image_url ? (
                  <CachedImage
                    source={{ uri: item.image_url }}
                    style={styles.clothImage}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                    recyclingKey={String(item.item_id)}
                  />
                ) : (
                  <View
                    style={[
                      styles.clothImage,
                      styles.imagePlaceholder,
                    ]}
                  >
                    <Ionicons
                      name="shirt-outline"
                      size={45}
                      color={FASHION_THEME.softText}
                    />
                  </View>
                )}

                <Text style={styles.name}>
                  {item.item_name}
                </Text>

                <Text style={styles.type}>
                  {getDisplayCategory(
                    item.category
                  )}
                </Text>
              </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <View style={styles.tabBarWrap}>
        <BottomTabBar active="wardrobe" />
      </View>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            style={styles.modalCard}
            contentContainerStyle={{
              paddingBottom: 40,
            }}
          >
            <View
              style={
                styles.modalHeaderRow
              }
            >
              <Text
                style={styles.modalTitle}
              >
                Add to Wardrobe
              </Text>

              <TouchableOpacity
                onPress={() => {
                  resetForm();
                  setModalVisible(false);
                }}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color={FASHION_THEME.muted}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.photoPicker}
              onPress={handlePickImage}
            >
              {pickedImage ? (
                <Image
                  source={{
                    uri: pickedImage,
                  }}
                  style={
                    styles.photoPreview
                  }
                />
              ) : (
                <>
                  <Ionicons
                    name="camera-outline"
                    size={22}
                    color={FASHION_THEME.softText}
                  />

                  <Text
                    style={
                      styles.photoPickerText
                    }
                  >
                    Add Photo
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {analyzingImage ? (
              <View style={styles.aiStatusCard}>
                <ActivityIndicator
                  size="small"
                  color={FASHION_THEME.primary}
                />
                <View style={styles.aiStatusTextWrap}>
                  <Text style={styles.aiStatusTitle}>
                    Analyzing clothing
                  </Text>
                  <Text style={styles.aiStatusText}>
                    Detecting category, type, color, pattern, and season.
                  </Text>
                </View>
              </View>
            ) : analysisError ? (
              <View
                style={[
                  styles.aiStatusCard,
                  styles.aiStatusCardError,
                ]}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={20}
                  color={FASHION_THEME.warning}
                />
                <View style={styles.aiStatusTextWrap}>
                  <Text style={styles.aiStatusTitle}>
                    AI analysis unavailable
                  </Text>
                  <Text style={styles.aiStatusText}>
                    {analysisError} You can continue manually.
                  </Text>
                </View>
              </View>
            ) : aiAnalysisApplied ? (
              <View
                style={[
                  styles.aiStatusCard,
                  styles.aiStatusCardSuccess,
                ]}
              >
                <Ionicons
                  name="sparkles"
                  size={20}
                  color={FASHION_THEME.primary}
                />
                <View style={styles.aiStatusTextWrap}>
                  <Text style={styles.aiStatusTitle}>
                    AI suggestions applied
                  </Text>
                  <Text style={styles.aiStatusText}>
                    Review the detected details before saving.
                  </Text>
                </View>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>
              Item name (optional)
            </Text>

            <TextInput
              value={itemName}
              onChangeText={setItemName}
              placeholder="e.g. White Oversized Shirt"
              style={styles.input}
            />

            <View style={styles.labelRow}>
              <Text style={styles.inputLabel}>
                Category
              </Text>
              {aiAnalysisApplied && (
                <Text style={styles.aiDetectedHint}>
                  AI detected · tap to correct
                </Text>
              )}
            </View>

            <View style={styles.chipRow}>
              {ITEM_CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() =>
                    setSelectedCategory(cat)
                  }
                  style={[
                    styles.categoryChip,

                    selectedCategory ===
                    cat &&
                    styles.categoryChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryChipText,

                      selectedCategory ===
                      cat &&
                      styles.categoryChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.labelRow}>
              <Text style={styles.inputLabel}>
                Type / Sub-category (optional)
              </Text>

              {aiAnalysisApplied &&
                !!detectedSubCategory && (
                  <Text style={styles.aiDetectedHint}>
                    AI suggested · editable
                  </Text>
                )}
            </View>

            <TextInput
              value={detectedSubCategory || ""}
              onChangeText={setDetectedSubCategory}
              placeholder="e.g. Polo, T-shirt, Jeans"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Brand (optional)
            </Text>

            <TextInput
              value={brand}
              onChangeText={setBrand}
              placeholder="e.g. Levi's"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Color (optional)
            </Text>

            <TextInput
              value={color}
              onChangeText={setColor}
              placeholder="e.g. Navy Blue"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Pattern (optional)
            </Text>

            <TextInput
              value={pattern}
              onChangeText={setPattern}
              placeholder="e.g. Striped, Solid, Floral"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Material (optional)
            </Text>

            <TextInput
              value={material}
              onChangeText={setMaterial}
              placeholder="e.g. Cotton"
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Seasons (optional)
            </Text>

            <View style={styles.chipRow}>
              {SEASONS.map((season) => (
                <TouchableOpacity
                  key={season}
                  onPress={() =>
                    toggleSeason(season)
                  }
                  style={[
                    styles.categoryChip,

                    selectedSeasons.includes(
                      season
                    ) &&
                    styles.categoryChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryChipText,

                      selectedSeasons.includes(
                        season
                      ) &&
                      styles.categoryChipTextActive,
                    ]}
                  >
                    {season}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[
                styles.submitButton,

                !canSubmit &&
                styles.submitButtonDisabled,
              ]}
              onPress={handleAddItem}
              disabled={!canSubmit}
            >
              {submitting ? (
                <ActivityIndicator
                  color={FASHION_THEME.onPrimary}
                />
              ) : (
                <Text
                  style={
                    styles.submitButtonText
                  }
                >
                  Add Item
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.pageBackground,
    paddingHorizontal: 20,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },

  title: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  tabBarWrap: {
    marginHorizontal: -20,
  },

  headerSpacer: {
    width: 44,
    height: 44,
  },

  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: FASHION_THEME.primary,
    justifyContent: "center",
    alignItems: "center",
  },

  addText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 30,
    lineHeight: 34,
  },

  duplicateReviewBanner: {
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.accentSoft,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },

  duplicateReviewIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  duplicateReviewContent: {
    flex: 1,
  },

  duplicateReviewTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  duplicateReviewText: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.muted,
  },

  duplicateReviewActions: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  resumeDraftButton: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  resumeDraftText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 11,
    fontWeight: "700",
  },

  exitReviewButton: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    alignItems: "center",
    justifyContent: "center",
  },

  exitReviewText: {
    color: FASHION_THEME.muted,
    fontSize: 11,
    fontWeight: "700",
  },

  categoryScroll: {
    flexGrow: 0,
    height: 64,
    marginTop: 10,
  },

  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingRight: 20,
    gap: 8,
  },

  category: {
    minHeight: 36,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: FASHION_THEME.surface,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },

  activeCategory: {
    backgroundColor: FASHION_THEME.primary,
  },

  categoryText: {
    color: FASHION_THEME.muted,
    fontSize: 14,
    lineHeight: 20,
  },

  activeText: {
    color: FASHION_THEME.onPrimary,
  },

  wardrobeScroll: {
    flex: 1,
  },

  emptyText: {
    color: FASHION_THEME.softText,
    fontSize: 14,
    textAlign: "center",
    marginTop: 40,
    width: "100%",
  },

  loadingContainer: {
    paddingTop: 80,
    alignItems: "center",
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 15,
  },

  card: {
    width: "47%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    position: "relative",
  },

  duplicateMatchCard: {
    borderWidth: 2,
    borderColor: FASHION_THEME.primary,
    backgroundColor: FASHION_THEME.background,
  },

  favoriteButton: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 6,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: FASHION_THEME.surfaceOverlay,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    alignItems: "center",
    justifyContent: "center",
  },

  favoriteButtonActive: {
    backgroundColor: FASHION_THEME.accentSoft,
    borderColor: FASHION_THEME.border,
  },

  favoriteInfoRow: {
    marginTop: -2,
    marginBottom: 8,
    paddingHorizontal: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  favoriteInfoText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: FASHION_THEME.muted,
  },

  duplicateSimilarityBadge: {
    alignSelf: "flex-start",
    marginBottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.accentSoft,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  duplicateSimilarityText: {
    fontSize: 10,
    fontWeight: "700",
    color: FASHION_THEME.primaryDark,
  },

  clothImage: {
    width: "100%",
    height: 210,
    borderRadius: 15,
    resizeMode: "contain",
    backgroundColor: FASHION_THEME.surface,
  },

  imagePlaceholder: {
    backgroundColor: FASHION_THEME.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },

  name: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 10,
    color: FASHION_THEME.text,
  },

  type: {
    color: FASHION_THEME.softText,
    marginTop: 4,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: FASHION_THEME.overlay,
    justifyContent: "flex-end",
  },

  modalCard: {
    backgroundColor: FASHION_THEME.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "85%",
  },

  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  photoPicker: {
    height: 140,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    gap: 4,
    overflow: "hidden",
  },

  photoPickerText: {
    fontSize: 12,
    color: FASHION_THEME.softText,
  },

  photoPreview: {
    width: "100%",
    height: "100%",
  },

  inputLabel: {
    fontSize: 12,
    color: FASHION_THEME.muted,
    marginBottom: 4,
    marginTop: 12,
  },

  input: {
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: FASHION_THEME.text,
  },

  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },

  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  categoryChipActive: {
    backgroundColor: FASHION_THEME.primary,
  },

  categoryChipText: {
    fontSize: 13,
    fontWeight: "500",
    color: FASHION_THEME.muted,
  },

  categoryChipTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  aiStatusCard: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.accentSoft,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },

  aiStatusCardSuccess: {
    backgroundColor: FASHION_THEME.accentSoft,
  },

  aiStatusCardError: {
    backgroundColor: FASHION_THEME.warningSoft,
  },

  aiStatusTextWrap: {
    flex: 1,
  },

  aiStatusTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  aiStatusText: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.muted,
  },

  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },

  aiDetectedHint: {
    marginTop: 18,
    fontSize: 11,
    color: FASHION_THEME.primary,
    fontWeight: "600",
  },

  detectedDetailRow: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.background,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  detectedDetailLabel: {
    fontSize: 12,
    color: FASHION_THEME.muted,
  },

  detectedDetailValue: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  submitButton: {
    marginTop: 24,
    backgroundColor: FASHION_THEME.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },

  submitButtonDisabled: {
    backgroundColor: FASHION_THEME.border,
  },

  submitButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
});