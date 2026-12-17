// File summary: wishlist.tsx - Wishlist and Discover screen for browsing products and saving items to buy.
import CachedRemoteImage from "../components/CachedRemoteImage";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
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

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";
import { uploadImageFile } from "../utils/imageUploader";

type WishlistItem = {
  wishlist_id: number;
  user_id: number;
  item_name: string;
  brand: string | null;
  source: string | null;
  price: string | number | null;
  image_url: string | null;
  ai_category?: string | null;
  created_at?: string | null;
};

type WishlistCategory =
  | "Tops"
  | "Bottoms"
  | "Dresses"
  | "Shoes"
  | "Outerwear";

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

const WISHLIST_CATEGORIES: WishlistCategory[] = [
  "Tops",
  "Bottoms",
  "Dresses",
  "Shoes",
  "Outerwear",
];

const DUPLICATE_ALERT_THRESHOLD = 80;

type WishlistSortMode =
  | "newest"
  | "price-low"
  | "price-high"
  | "name";

const WISHLIST_SORT_LABELS: Record<
  WishlistSortMode,
  string
> = {
  newest: "Newest",
  "price-low": "Price: Low to High",
  "price-high": "Price: High to Low",
  name: "Name: A to Z",
};

export default function WishlistScreen() {
  const router = useRouter();

  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [modalVisible, setModalVisible] = useState(false);

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [source, setSource] = useState("");
  const [price, setPrice] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] =
    useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<WishlistCategory | null>(null);
  const [subCategory, setSubCategory] = useState("");
  const [color, setColor] = useState("");
  const [analyzingImage, setAnalyzingImage] =
    useState(false);
  const [analysisError, setAnalysisError] =
    useState<string | null>(null);
  const [duplicateReview, setDuplicateReview] =
    useState<DuplicationCheckResult | null>(null);
  const [reviewModalVisible, setReviewModalVisible] =
    useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] =
    useState<"All" | WishlistCategory>("All");
  const [sortMode, setSortMode] =
    useState<WishlistSortMode>("newest");
  const [editModalVisible, setEditModalVisible] =
    useState(false);
  const [editingItem, setEditingItem] =
    useState<WishlistItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editBrand, setEditBrand] = useState("");
  const [editSource, setEditSource] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCategory, setEditCategory] =
    useState<WishlistCategory | null>(null);
  const [savingEdit, setSavingEdit] =
    useState(false);
  const [movingId, setMovingId] =
    useState<number | null>(null);

  const getToken = async () => {
    return await SecureStore.getItemAsync("authToken");
  };

  // =========================================================
  // LOAD WISHLIST
  // =========================================================

  const loadWishlist = useCallback(async () => {
    try {
      setLoading(true);

      const token = await getToken();

      if (!token) {
        Alert.alert(
          "Login required",
          "Please log in again to view your wishlist."
        );
        return;
      }

      const response = await fetch(`${API_URL}/api/wishlist`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Failed to load wishlist."
        );
      }

      setItems(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Wishlist load error:", error);

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to load wishlist."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWishlist();
    }, [loadWishlist])
  );

  // =========================================================
  // FORM
  // =========================================================

  const resetForm = () => {
    setName("");
    setBrand("");
    setSource("");
    setPrice("");
    setImageUri(null);
    setUploadedImageUrl(null);
    setSelectedCategory(null);
    setSubCategory("");
    setColor("");
    setAnalysisError(null);
    setAnalyzingImage(false);
    setDuplicateReview(null);
    setReviewModalVisible(false);
  };

  const normalizeWishlistCategory = (
    value: unknown
  ): WishlistCategory | null => {
    const normalized = String(
      value || ""
    ).trim().toLowerCase();

    if (normalized === "top" || normalized === "tops") {
      return "Tops";
    }

    if (
      normalized === "bottom" ||
      normalized === "bottoms" ||
      normalized === "pants" ||
      normalized === "trousers" ||
      normalized === "shorts" ||
      normalized === "jeans"
    ) {
      return "Bottoms";
    }

    if (
      normalized === "dress" ||
      normalized === "dresses"
    ) {
      return "Dresses";
    }

    if (
      normalized === "shoe" ||
      normalized === "shoes" ||
      normalized === "footwear"
    ) {
      return "Shoes";
    }

    if (
      normalized === "outerwear" ||
      normalized === "jacket" ||
      normalized === "jackets" ||
      normalized === "coat"
    ) {
      return "Outerwear";
    }

    return null;
  };

  const applySuggestedAttributes = (
    attributes: any
  ) => {
    if (!attributes || typeof attributes !== "object") {
      return;
    }

    const detectedCategory =
      normalizeWishlistCategory(
        attributes.category ||
          attributes.predicted_category ||
          attributes.clothing_category
      );

    const detectedSubCategory =
      attributes.sub_category ||
      attributes.subcategory ||
      attributes.item_type ||
      "";

    const detectedColor =
      attributes.primary_color ||
      attributes.dominant_color ||
      attributes.color ||
      "";

    if (detectedCategory) {
      setSelectedCategory(detectedCategory);
    }

    if (
      typeof detectedSubCategory === "string" &&
      detectedSubCategory.trim()
    ) {
      const value = detectedSubCategory.trim();
      setSubCategory(value);

      if (!name.trim()) {
        setName(value);
      }
    }

    if (
      typeof detectedColor === "string" &&
      detectedColor.trim() &&
      detectedColor.trim().toLowerCase() !== "unknown"
    ) {
      setColor(detectedColor.trim());
    }
  };

  // =========================================================
  // IMAGE PICKER
  // =========================================================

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
      setImageUri(uri);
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

    const result =
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.9,
        allowsEditing: false,
      });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setImageUri(uri);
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

  // =========================================================
  // UPLOAD IMAGE
  // =========================================================

  const uploadWishlistImage = async (
    uri: string
  ): Promise<{
    imageUrl: string;
    suggestedAttributes: any;
  }> => {
    const token = await getToken();

    if (!token) {
      throw new Error("Please log in again.");
    }

    const data = await uploadImageFile(
      `${API_URL}/api/upload/wishlist`,
      uri,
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
      suggestedAttributes:
        data.suggested_attributes || null,
    };
  };

  const analyzePickedImage = async (
    uri: string
  ) => {
    try {
      setAnalyzingImage(true);
      setAnalysisError(null);
      setUploadedImageUrl(null);
      setDuplicateReview(null);

      const result =
        await uploadWishlistImage(uri);

      setUploadedImageUrl(result.imageUrl);
      applySuggestedAttributes(
        result.suggestedAttributes
      );

      if (!result.suggestedAttributes) {
        setAnalysisError(
          "The image was uploaded, but clothing details could not be detected. You can enter them manually."
        );
      }
    } catch (error) {
      console.error(
        "Wishlist image analysis error:",
        error
      );

      setAnalysisError(
        error instanceof Error
          ? error.message
          : "Wishlist image analysis failed."
      );
    } finally {
      setAnalyzingImage(false);
    }
  };

  // =========================================================
  // ADD ITEM
  // =========================================================

  const checkForWardrobeDuplicate = async ({
    token,
    imageUrl,
    category,
  }: {
    token: string;
    imageUrl: string;
    category: WishlistCategory;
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
              name.trim() ||
              subCategory.trim() ||
              "Wishlist item",
            category,
            sub_category:
              subCategory.trim() || null,
            color: color.trim() || null,
            image_url: imageUrl,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.warn(
          "Wishlist duplicate check skipped:",
          data?.error ||
            `HTTP ${response.status}`
        );
        return null;
      }

      return data;
    } catch (error) {
      console.warn(
        "Wishlist duplicate check unavailable:",
        error
      );
      return null;
    }
  };

  const confirmPotentialDuplicate = (
    result: DuplicationCheckResult
  ): Promise<"review" | "add" | "cancel"> => {
    return new Promise((resolve) => {
      const bestMatch =
        result.matching_items?.[0] || null;

      const similarity = Math.round(
        Number(
          bestMatch?.similarity_score ??
            result.max_similarity ??
            0
        )
      );

      const matchName =
        bestMatch?.item_name ||
        "an existing wardrobe item";

      Alert.alert(
        "Similar Wardrobe Item",
        [
          `This wishlist item looks similar to "${matchName}".`,
          similarity > 0
            ? `Closest match: ${similarity}%.`
            : null,
          "",
          "Review what you already own before deciding whether to save it for purchase.",
        ]
          .filter((line) => line !== null)
          .join("\n"),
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

  const saveWishlistDraft = async (
    forceAdd = false
  ) => {
    if (submitting) return;

    if (!name.trim()) {
      Alert.alert(
        "Missing item name",
        "Please enter an item name."
      );
      return;
    }

    const trimmedPrice = price.trim();
    const numericPrice =
      trimmedPrice === ""
        ? null
        : Number(trimmedPrice);

    if (
      trimmedPrice !== "" &&
      Number.isNaN(numericPrice)
    ) {
      Alert.alert(
        "Invalid price",
        "Please enter a valid number."
      );
      return;
    }

    try {
      setSubmitting(true);

      const token = await getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      let imageUrl = uploadedImageUrl;
      let categoryForRequest =
        selectedCategory;

      if (imageUri && !imageUrl) {
        const uploadResult =
          await uploadWishlistImage(imageUri);

        imageUrl = uploadResult.imageUrl;
        setUploadedImageUrl(imageUrl);

        const detectedCategory =
          normalizeWishlistCategory(
            uploadResult.suggestedAttributes
              ?.category
          );

        if (
          !categoryForRequest &&
          detectedCategory
        ) {
          categoryForRequest =
            detectedCategory;
          setSelectedCategory(
            detectedCategory
          );
        }

        applySuggestedAttributes(
          uploadResult.suggestedAttributes
        );
      }

      let skipBackendDuplicateCheck =
        forceAdd;

      if (
        !forceAdd &&
        imageUrl &&
        categoryForRequest
      ) {
        const duplicateResult =
          await checkForWardrobeDuplicate({
            token,
            imageUrl,
            category: categoryForRequest,
          });

        const bestSimilarity = Math.round(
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
          bestSimilarity >= alertThreshold
        ) {
          const action =
            await confirmPotentialDuplicate(
              duplicateResult
            );

          if (action === "review") {
            setDuplicateReview(
              duplicateResult
            );
            setModalVisible(false);
            setReviewModalVisible(true);
            return;
          }

          if (action !== "add") {
            return;
          }

          skipBackendDuplicateCheck = true;
        } else if (duplicateResult) {
          skipBackendDuplicateCheck = true;
        }
      }

      const response = await fetch(
        `${API_URL}/api/wishlist`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            item_name: name.trim(),
            brand: brand.trim() || null,
            source: source.trim() || null,
            price: numericPrice,
            image_url: imageUrl,
            ai_category: categoryForRequest,
            sub_category:
              subCategory.trim() || null,
            color: color.trim() || null,
            skip_duplicate_check:
              skipBackendDuplicateCheck,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Failed to add wishlist item."
        );
      }

      if (
        data.duplication_warning
          ?.has_duplicate
      ) {
        Alert.alert(
          "Smart Purchase Assistance",
          data.duplication_warning.advice
        );
      }

      resetForm();
      setModalVisible(false);
      setReviewModalVisible(false);

      await loadWishlist();
    } catch (error) {
      console.error(
        "Add wishlist item error:",
        error
      );

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to add wishlist item."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddItem = () => {
    void saveWishlistDraft(false);
  };

  const handleAddAnywayFromReview = () => {
    void saveWishlistDraft(true);
  };

  // =========================================================
  // DELETE ITEM
  // =========================================================

  const deleteWishlistItem = async (
    wishlistId: number
  ) => {
    try {
      setDeletingId(wishlistId);

      const token = await getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(
        `${API_URL}/api/wishlist/${wishlistId}`,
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
          "Failed to remove wishlist item."
        );
      }

      setItems((previousItems) =>
        previousItems.filter(
          (item) =>
            item.wishlist_id !== wishlistId
        )
      );
    } catch (error) {
      console.error(
        "Wishlist delete error:",
        error
      );

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to remove wishlist item."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleDelete = (
    wishlistId: number,
    itemName: string
  ) => {
    Alert.alert(
      "Remove from Wishlist",
      `Remove "${itemName}" from your wishlist?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () =>
            deleteWishlistItem(wishlistId),
        },
      ]
    );
  };

  const openEditItem = (item: WishlistItem) => {
    setEditingItem(item);
    setEditName(item.item_name || "");
    setEditBrand(item.brand || "");
    setEditSource(item.source || "");
    setEditPrice(
      item.price === null ||
        item.price === undefined
        ? ""
        : String(item.price)
    );
    setEditCategory(
      normalizeWishlistCategory(
        item.ai_category
      )
    );
    setEditModalVisible(true);
  };

  const saveEditedItem = async () => {
    if (!editingItem || savingEdit) return;

    if (!editName.trim()) {
      Alert.alert(
        "Missing item name",
        "Please enter an item name."
      );
      return;
    }

    const trimmedPrice = editPrice.trim();
    const numericPrice =
      trimmedPrice === ""
        ? null
        : Number(trimmedPrice);

    if (
      trimmedPrice !== "" &&
      (
        Number.isNaN(numericPrice) ||
        Number(numericPrice) < 0
      )
    ) {
      Alert.alert(
        "Invalid price",
        "Please enter a valid non-negative number."
      );
      return;
    }

    try {
      setSavingEdit(true);

      const token = await getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(
        `${API_URL}/api/wishlist/${editingItem.wishlist_id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            item_name: editName.trim(),
            brand: editBrand.trim() || null,
            source: editSource.trim() || null,
            price: numericPrice,
            ai_category: editCategory,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Failed to update wishlist item."
        );
      }

      if (data.item) {
        setItems((previous) =>
          previous.map((item) =>
            item.wishlist_id ===
            editingItem.wishlist_id
              ? data.item
              : item
          )
        );
      }

      setEditModalVisible(false);
      setEditingItem(null);
    } catch (error) {
      console.error(
        "Wishlist edit error:",
        error
      );

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to update wishlist item."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const movePurchasedItemToWardrobe = async (
    item: WishlistItem
  ) => {
    if (movingId !== null) return;

    if (!item.ai_category) {
      Alert.alert(
        "Category required",
        "Edit this wishlist item and choose a category before moving it to your wardrobe."
      );
      return;
    }

    Alert.alert(
      "Purchased this item?",
      `Move "${item.item_name}" to your wardrobe and remove it from your wishlist?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Move to Wardrobe",
          onPress: async () => {
            try {
              setMovingId(item.wishlist_id);

              const token = await getToken();

              if (!token) {
                throw new Error(
                  "Please log in again."
                );
              }

              const response = await fetch(
                `${API_URL}/api/wishlist/${item.wishlist_id}/move-to-wardrobe`,
                {
                  method: "POST",
                  headers: {
                    Authorization:
                      `Bearer ${token}`,
                  },
                }
              );

              const data =
                await response.json();

              if (!response.ok) {
                throw new Error(
                  data?.error ||
                    "Failed to move item to wardrobe."
                );
              }

              setItems((previous) =>
                previous.filter(
                  (wishlistItem) =>
                    wishlistItem.wishlist_id !==
                    item.wishlist_id
                )
              );

              Alert.alert(
                "Moved to Wardrobe",
                "The purchased item is now in your wardrobe."
              );
            } catch (error) {
              console.error(
                "Move wishlist item error:",
                error
              );

              Alert.alert(
                "Error",
                error instanceof Error
                  ? error.message
                  : "Failed to move item to wardrobe."
              );
            } finally {
              setMovingId(null);
            }
          },
        },
      ]
    );
  };

  const showSortOptions = () => {
    Alert.alert(
      "Sort Wishlist",
      "Choose how to order your saved items.",
      [
        {
          text: "Newest",
          onPress: () =>
            setSortMode("newest"),
        },
        {
          text: "Price: Low to High",
          onPress: () =>
            setSortMode("price-low"),
        },
        {
          text: "Price: High to Low",
          onPress: () =>
            setSortMode("price-high"),
        },
        {
          text: "Name: A to Z",
          onPress: () =>
            setSortMode("name"),
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ]
    );
  };

  const visibleItems = useMemo(() => {
    const filtered =
      activeCategoryFilter === "All"
        ? [...items]
        : items.filter(
            (item) =>
              item.ai_category ===
              activeCategoryFilter
          );

    return filtered.sort((left, right) => {
      if (sortMode === "price-low") {
        const leftPrice =
          left.price === null ||
          left.price === undefined
            ? Number.POSITIVE_INFINITY
            : Number(left.price);
        const rightPrice =
          right.price === null ||
          right.price === undefined
            ? Number.POSITIVE_INFINITY
            : Number(right.price);

        return leftPrice - rightPrice;
      }

      if (sortMode === "price-high") {
        const leftPrice =
          left.price === null ||
          left.price === undefined
            ? Number.NEGATIVE_INFINITY
            : Number(left.price);
        const rightPrice =
          right.price === null ||
          right.price === undefined
            ? Number.NEGATIVE_INFINITY
            : Number(right.price);

        return rightPrice - leftPrice;
      }

      if (sortMode === "name") {
        return left.item_name.localeCompare(
          right.item_name
        );
      }

      return (
        new Date(
          right.created_at || 0
        ).getTime() -
        new Date(
          left.created_at || 0
        ).getTime()
      );
    });
  }, [
    activeCategoryFilter,
    items,
    sortMode,
  ]);

  // =========================================================
  // PRICE
  // =========================================================

  const formatPrice = (
    value: string | number | null
  ) => {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      return "";
    }

    const numericValue = Number(value);

    if (Number.isNaN(numericValue)) {
      return `฿${value}`;
    }

    return `฿${numericValue.toLocaleString(
      "en-US",
      {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }
    )}`;
  };

  // =========================================================
  // CARD
  // =========================================================

  const renderWishlistItem = ({
    item,
  }: {
    item: WishlistItem;
  }) => {
    return (
      <View style={styles.card}>
        {item.image_url ? (
          <CachedRemoteImage
            source={{ uri: item.image_url }}
            style={styles.thumbnail}
          />
        ) : (
          <View
            style={[
              styles.thumbnail,
              styles.thumbnailPlaceholder,
            ]}
          >
            <Ionicons
              name="shirt-outline"
              size={30}
              color={FASHION_THEME.softText}
            />
          </View>
        )}

        <View style={styles.cardContent}>
          <View style={styles.cardTopRow}>
            <Text
              style={styles.itemName}
              numberOfLines={1}
            >
              {item.item_name}
            </Text>

            {item.price !== null &&
              item.price !== undefined ? (
              <Text style={styles.itemPrice}>
                {formatPrice(item.price)}
              </Text>
            ) : null}
          </View>

          <Text
            style={styles.itemSource}
            numberOfLines={1}
          >
            {item.brand || "No brand"}
            {item.source
              ? ` · Source: ${item.source}`
              : ""}
          </Text>

          {item.ai_category ? (
            <Text style={styles.categoryText}>
              {item.ai_category}
            </Text>
          ) : null}
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.cardActionButton}
            onPress={() =>
              openEditItem(item)
            }
            accessibilityLabel="Edit wishlist item"
          >
            <Ionicons
              name="create-outline"
              size={18}
              color={FASHION_THEME.muted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cardActionButton}
            disabled={
              movingId === item.wishlist_id
            }
            onPress={() =>
              void movePurchasedItemToWardrobe(
                item
              )
            }
            accessibilityLabel="Move purchased item to wardrobe"
          >
            {movingId ===
            item.wishlist_id ? (
              <ActivityIndicator
                size="small"
                color={FASHION_THEME.primary}
              />
            ) : (
              <Ionicons
                name="bag-check-outline"
                size={18}
                color={FASHION_THEME.primary}
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cardActionButton}
            disabled={
              deletingId === item.wishlist_id
            }
            onPress={() =>
              handleDelete(
                item.wishlist_id,
                item.item_name
              )
            }
            accessibilityLabel="Delete wishlist item"
          >
            {deletingId ===
            item.wishlist_id ? (
              <ActivityIndicator
                size="small"
                color={FASHION_THEME.softText}
              />
            ) : (
              <Ionicons
                name="trash-outline"
                size={18}
                color={FASHION_THEME.softText}
              />
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      {/* HEADER */}

      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={FASHION_THEME.text}
          />
        </TouchableOpacity>

        <View style={styles.headerTitleRow}>
          <Ionicons
            name="heart"
            size={19}
            color={FASHION_THEME.text}
          />

          <Text style={styles.title}>
            My Wishlist
          </Text>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() =>
            setModalVisible(true)
          }
        >
          <Ionicons
            name="add"
            size={27}
            color={FASHION_THEME.onPrimary}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.wishlistControls}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={
            styles.filterRow
          }
        >
          {(
            [
              "All",
              ...WISHLIST_CATEGORIES,
            ] as const
          ).map((category) => {
            const active =
              activeCategoryFilter === category;

            return (
              <TouchableOpacity
                key={category}
                style={[
                  styles.filterChip,
                  active &&
                    styles.filterChipActive,
                ]}
                onPress={() =>
                  setActiveCategoryFilter(
                    category
                  )
                }
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active &&
                      styles.filterChipTextActive,
                  ]}
                >
                  {category}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TouchableOpacity
          style={styles.sortButton}
          onPress={showSortOptions}
        >
          <Ionicons
            name="swap-vertical-outline"
            size={16}
            color={FASHION_THEME.text}
          />
          <Text style={styles.sortButtonText}>
            {WISHLIST_SORT_LABELS[
              sortMode
            ]}
          </Text>
        </TouchableOpacity>
      </View>

      {/* CONTENT */}

      <View style={styles.content}>
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator
              size="large"
              color={FASHION_THEME.primary}
            />

            <Text style={styles.loadingText}>
              Loading wishlist...
            </Text>
          </View>
        ) : (
          <FlatList
            data={visibleItems}
            keyExtractor={(item) =>
              String(item.wishlist_id)
            }
            renderItem={renderWishlistItem}
            showsVerticalScrollIndicator={
              false
            }
            contentContainerStyle={
              visibleItems.length === 0
                ? styles.emptyListContent
                : styles.listContent
            }
            ItemSeparatorComponent={() => (
              <View style={{ height: 12 }} />
            )}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <View
                  style={
                    styles.emptyIconContainer
                  }
                >
                  <Ionicons
                    name="heart-outline"
                    size={36}
                    color={FASHION_THEME.softText}
                  />
                </View>

                <Text
                  style={styles.emptyText}
                >
                  {items.length === 0
                    ? "Your wishlist is empty."
                    : "No wishlist items match this filter."}
                </Text>

                <Text
                  style={
                    styles.emptySubtext
                  }
                >
                  {items.length === 0
                    ? "Tap + to add your first item."
                    : "Choose another category or add a new item."}
                </Text>
              </View>
            }
            ListFooterComponent={
              <View style={{ height: 100 }} />
            }
          />
        )}
      </View>

      <BottomTabBar active="tryon" />

      {/* ADD ITEM MODAL */}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          resetForm();
          setModalVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            style={styles.modalCard}
            contentContainerStyle={
              styles.modalContent
            }
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={
                styles.modalHeaderRow
              }
            >
              <Text
                style={styles.modalTitle}
              >
                Add to Wishlist
              </Text>

              <TouchableOpacity
                onPress={() => {
                  resetForm();
                  setModalVisible(false);
                }}
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={FASHION_THEME.muted}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.photoPicker}
              onPress={handlePickImage}
            >
              {imageUri ? (
                <CachedRemoteImage
                  source={{ uri: imageUri }}
                  style={
                    styles.photoPreview
                  }
                />
              ) : (
                <>
                  <Ionicons
                    name="camera-outline"
                    size={25}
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
                    Analyzing item
                  </Text>
                  <Text style={styles.aiStatusText}>
                    Detecting category, type, and color for purchase assistance.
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
                  name="information-circle-outline"
                  size={18}
                  color={FASHION_THEME.warning}
                />
                <Text style={styles.aiStatusErrorText}>
                  {analysisError}
                </Text>
              </View>
            ) : uploadedImageUrl ? (
              <View style={styles.aiStatusCard}>
                <Ionicons
                  name="sparkles-outline"
                  size={18}
                  color={FASHION_THEME.primary}
                />
                <Text style={styles.aiStatusText}>
                  AI suggestions applied. Review them before saving.
                </Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>
              Item name
            </Text>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Tailored Black Blazer"
              placeholderTextColor={FASHION_THEME.softText}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Category
            </Text>

            <View style={styles.categoryPickerRow}>
              {WISHLIST_CATEGORIES.map(
                (category) => {
                  const active =
                    selectedCategory === category;

                  return (
                    <TouchableOpacity
                      key={category}
                      style={[
                        styles.categoryChip,
                        active &&
                          styles.categoryChipActive,
                      ]}
                      onPress={() =>
                        setSelectedCategory(category)
                      }
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          active &&
                            styles.categoryChipTextActive,
                        ]}
                      >
                        {category}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>

            <Text style={styles.inputLabel}>
              Type / sub-category
            </Text>

            <TextInput
              value={subCategory}
              onChangeText={setSubCategory}
              placeholder="e.g. Denim Shorts"
              placeholderTextColor={FASHION_THEME.softText}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Color
            </Text>

            <TextInput
              value={color}
              onChangeText={setColor}
              placeholder="e.g. Black"
              placeholderTextColor={FASHION_THEME.softText}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Brand
            </Text>

            <TextInput
              value={brand}
              onChangeText={setBrand}
              placeholder="e.g. COS"
              placeholderTextColor={FASHION_THEME.softText}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Source
            </Text>

            <TextInput
              value={source}
              onChangeText={setSource}
              placeholder="e.g. Zara"
              placeholderTextColor={FASHION_THEME.softText}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>
              Price
            </Text>

            <TextInput
              value={price}
              onChangeText={setPrice}
              placeholder="e.g. 128"
              placeholderTextColor={FASHION_THEME.softText}
              keyboardType="decimal-pad"
              style={styles.input}
            />

            <Text style={styles.currencyHint}>
              Price will be displayed in ฿
            </Text>

            <TouchableOpacity
              style={[
                styles.submitButton,
                (!name.trim() ||
                  submitting ||
                  analyzingImage) &&
                styles.submitButtonDisabled,
              ]}
              onPress={handleAddItem}
              disabled={
                !name.trim() ||
                submitting ||
                analyzingImage
              }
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

      <Modal
        visible={
          editModalVisible &&
          Boolean(editingItem)
        }
        animationType="slide"
        transparent
        onRequestClose={() =>
          setEditModalVisible(false)
        }
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            style={styles.modalCard}
            contentContainerStyle={
              styles.modalContent
            }
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>
                Edit Wishlist Item
              </Text>

              <TouchableOpacity
                onPress={() =>
                  setEditModalVisible(false)
                }
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={FASHION_THEME.muted}
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>
              Item name
            </Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              style={styles.input}
              placeholder="Item name"
              placeholderTextColor={FASHION_THEME.softText}
            />

            <Text style={styles.inputLabel}>
              Category
            </Text>
            <View style={styles.categoryPickerRow}>
              {WISHLIST_CATEGORIES.map(
                (category) => {
                  const active =
                    editCategory === category;

                  return (
                    <TouchableOpacity
                      key={category}
                      style={[
                        styles.categoryChip,
                        active &&
                          styles.categoryChipActive,
                      ]}
                      onPress={() =>
                        setEditCategory(category)
                      }
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          active &&
                            styles.categoryChipTextActive,
                        ]}
                      >
                        {category}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>

            <Text style={styles.inputLabel}>
              Brand
            </Text>
            <TextInput
              value={editBrand}
              onChangeText={setEditBrand}
              style={styles.input}
              placeholder="Brand"
              placeholderTextColor={FASHION_THEME.softText}
            />

            <Text style={styles.inputLabel}>
              Source
            </Text>
            <TextInput
              value={editSource}
              onChangeText={setEditSource}
              style={styles.input}
              placeholder="Store or source"
              placeholderTextColor={FASHION_THEME.softText}
            />

            <Text style={styles.inputLabel}>
              Price
            </Text>
            <TextInput
              value={editPrice}
              onChangeText={setEditPrice}
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="Price"
              placeholderTextColor={FASHION_THEME.softText}
            />

            <TouchableOpacity
              style={[
                styles.submitButton,
                (!editName.trim() ||
                  savingEdit) &&
                  styles.submitButtonDisabled,
              ]}
              disabled={
                !editName.trim() ||
                savingEdit
              }
              onPress={() =>
                void saveEditedItem()
              }
            >
              {savingEdit ? (
                <ActivityIndicator
                  color={FASHION_THEME.onPrimary}
                />
              ) : (
                <Text
                  style={
                    styles.submitButtonText
                  }
                >
                  Save Changes
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={
          reviewModalVisible &&
          Boolean(duplicateReview)
        }
        animationType="slide"
        transparent
        onRequestClose={() =>
          setReviewModalVisible(false)
        }
      >
        <View style={styles.modalOverlay}>
          <View style={styles.reviewModalCard}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  Review Wardrobe
                </Text>
                <Text style={styles.reviewSubtitle}>
                  Similar items are ordered from highest to lowest similarity.
                </Text>
              </View>

              <TouchableOpacity
                onPress={() =>
                  setReviewModalVisible(false)
                }
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={FASHION_THEME.muted}
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.reviewList}
            >
              {[...(
                duplicateReview?.matching_items || []
              )]
                .sort(
                  (left, right) =>
                    Number(
                      right.similarity_score || 0
                    ) -
                    Number(
                      left.similarity_score || 0
                    )
                )
                .map((match) => (
                  <View
                    key={String(match.item_id)}
                    style={styles.reviewMatchCard}
                  >
                    {match.image_url ? (
                      <CachedRemoteImage
                        source={{ uri: match.image_url }}
                        style={styles.reviewMatchImage}
                      />
                    ) : (
                      <View
                        style={[
                          styles.reviewMatchImage,
                          styles.thumbnailPlaceholder,
                        ]}
                      >
                        <Ionicons
                          name="shirt-outline"
                          size={26}
                          color={FASHION_THEME.softText}
                        />
                      </View>
                    )}

                    <View style={styles.reviewMatchContent}>
                      <Text
                        style={styles.reviewMatchName}
                        numberOfLines={1}
                      >
                        {match.item_name || "Wardrobe item"}
                      </Text>
                      <Text
                        style={styles.reviewMatchMeta}
                        numberOfLines={1}
                      >
                        {[
                          match.sub_category,
                          match.color,
                        ]
                          .filter(Boolean)
                          .join(" · ") ||
                          match.category ||
                          "Wardrobe"}
                      </Text>
                    </View>

                    <View style={styles.reviewScoreBadge}>
                      <Text style={styles.reviewScoreText}>
                        {Math.round(
                          Number(
                            match.similarity_score || 0
                          )
                        )}
                        %
                      </Text>
                    </View>
                  </View>
                ))}
            </ScrollView>

            <View style={styles.reviewActions}>
              <TouchableOpacity
                style={styles.reviewSecondaryButton}
                onPress={() => {
                  setReviewModalVisible(false);
                  setModalVisible(true);
                }}
              >
                <Text style={styles.reviewSecondaryText}>
                  Back to Item
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reviewPrimaryButton}
                disabled={submitting}
                onPress={handleAddAnywayFromReview}
              >
                {submitting ? (
                  <ActivityIndicator color={FASHION_THEME.onPrimary} />
                ) : (
                  <Text style={styles.reviewPrimaryText}>
                    Add Anyway
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surface,
  },

  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 18,
  },

  backButton: {
    width: 42,
    height: 42,
    justifyContent: "center",
    alignItems: "flex-start",
  },

  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  addButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: FASHION_THEME.primary,
    justifyContent: "center",
    alignItems: "center",
  },

  wishlistControls: {
    paddingHorizontal: 24,
    paddingBottom: 10,
  },

  filterRow: {
    gap: 8,
    paddingRight: 6,
  },

  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  filterChipActive: {
    backgroundColor: FASHION_THEME.primary,
    borderColor: FASHION_THEME.primary,
  },

  filterChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.muted,
  },

  filterChipTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  sortButton: {
    marginTop: 10,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.background,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  sortButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  content: {
    flex: 1,
  },

  listContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },

  emptyListContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },

  card: {
    minHeight: 96,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: FASHION_THEME.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    padding: 12,
  },

  thumbnail: {
    width: 76,
    height: 76,
    borderRadius: 14,
    resizeMode: "cover",
  },

  thumbnailPlaceholder: {
    backgroundColor: FASHION_THEME.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },

  cardContent: {
    flex: 1,
    marginLeft: 14,
  },

  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },

  itemName: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  itemPrice: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  itemSource: {
    color: FASHION_THEME.softText,
    fontSize: 13,
    marginTop: 6,
  },

  categoryText: {
    color: FASHION_THEME.primary,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 5,
  },

  cardActions: {
    marginLeft: 8,
    gap: 4,
  },

  cardActionButton: {
    width: 34,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },

  centerState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 12,
    color: FASHION_THEME.softText,
    fontSize: 14,
  },

  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: 100,
  },

  emptyIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: FASHION_THEME.background,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },

  emptyText: {
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  emptySubtext: {
    fontSize: 14,
    color: FASHION_THEME.softText,
    marginTop: 6,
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
    paddingHorizontal: 24,
    paddingTop: 24,
    maxHeight: "88%",
  },

  modalContent: {
    paddingBottom: 40,
  },

  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  modalTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  photoPicker: {
    height: 145,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: FASHION_THEME.background,
    gap: 6,
  },

  photoPreview: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },

  photoPickerText: {
    color: FASHION_THEME.softText,
    fontSize: 13,
  },

  inputLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: FASHION_THEME.muted,
    marginTop: 15,
    marginBottom: 6,
  },

  input: {
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: FASHION_THEME.text,
    backgroundColor: FASHION_THEME.surface,
  },

  aiStatusCard: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.accentSoft,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  aiStatusCardError: {
    backgroundColor: FASHION_THEME.warningSoft,
    borderColor: FASHION_THEME.border,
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
    flex: 1,
    marginTop: 2,
    fontSize: 12,
    color: FASHION_THEME.muted,
  },

  aiStatusErrorText: {
    flex: 1,
    fontSize: 12,
    color: FASHION_THEME.warning,
  },

  categoryPickerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  categoryChipActive: {
    backgroundColor: FASHION_THEME.primary,
    borderColor: FASHION_THEME.primary,
  },

  categoryChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.muted,
  },

  categoryChipTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  reviewModalCard: {
    backgroundColor: FASHION_THEME.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 28,
    maxHeight: "82%",
  },

  reviewSubtitle: {
    marginTop: 4,
    marginRight: 20,
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.muted,
  },

  reviewList: {
    gap: 10,
    paddingBottom: 16,
  },

  reviewMatchCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.background,
    padding: 10,
  },

  reviewMatchImage: {
    width: 64,
    height: 64,
    borderRadius: 12,
    resizeMode: "cover",
  },

  reviewMatchContent: {
    flex: 1,
    marginLeft: 12,
  },

  reviewMatchName: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  reviewMatchMeta: {
    marginTop: 4,
    fontSize: 12,
    color: FASHION_THEME.muted,
  },

  reviewScoreBadge: {
    minWidth: 52,
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  reviewScoreText: {
    fontSize: 12,
    fontWeight: "800",
    color: FASHION_THEME.primaryDark,
  },

  reviewActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },

  reviewSecondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    alignItems: "center",
    justifyContent: "center",
  },

  reviewSecondaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  reviewPrimaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  reviewPrimaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  currencyHint: {
    marginTop: 7,
    fontSize: 11,
    color: FASHION_THEME.softText,
  },

  submitButton: {
    marginTop: 24,
    backgroundColor: FASHION_THEME.primary,
    borderRadius: 14,
    paddingVertical: 16,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 52,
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