// File summary: tryon.tsx - Virtual Try-On screen where the user picks garments and sees them on the avatar.
import CachedRemoteImage from "../components/CachedRemoteImage";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import * as SecureStore from "expo-secure-store";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  ImageSourcePropType,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import BottomTabBar from "./BottomTabBar";
import { FASHION_THEME } from "../constants/fashionTheme";
import { uploadImageFile } from "../utils/imageUploader";
import { readCart } from "../utils/cartStorage";
import { SHOPS } from "../data/shopProducts";

const CATEGORIES = [
  "All",
  "Tops",
  "Bottoms",
  "Dresses",
  "Shoes",
  "Jacket",
] as const;

type ClothingCategory =
  | "Tops"
  | "Bottoms"
  | "Dresses"
  | "Shoes"
  | "Jacket";

const TRYON_CATEGORIES: ClothingCategory[] = [
  "Tops",
  "Bottoms",
  "Dresses",
  "Shoes",
  "Jacket",
];

type FilterCategory = "All" | ClothingCategory;

type SourcePanel = "saved" | "wishlist" | "wardrobe" | null;

type SourceType = "wardrobe" | "wishlist" | "upload";

type WardrobeItem = {
  item_id: number;
  item_name: string;
  category?: string | null;
  sub_category?: string | null;
  brand?: string | null;
  color?: string | null;
  image_url?: string | null;
};

type WishlistItem = {
  wishlist_id: number;
  item_name: string;
  brand?: string | null;
  source?: string | null;
  price?: string | number | null;
  image_url?: string | null;
  ai_category?: string | null;
};

type SelectedItem = {
  tryon_selected_item_id: number;
  session_id: number;
  source_type: SourceType;
  source_item_id?: number | null;
  category: ClothingCategory;
  item_name?: string | null;
  image_url?: string | null;
};

type AddSelectedItemArgs = {
  sourceType: SourceType;
  sourceItemId?: number | null;
  category: ClothingCategory;
  itemName: string;
  imageUrl?: string | null;
};

type TemporaryUploadDraft = {
  imageUrl: string;
  category: ClothingCategory | null;
  itemName: string;
  subCategory?: string | null;
  color?: string | null;
  pattern?: string | null;
  material?: string | null;
  season?: string | null;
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
  max_similarity?: number | null;
  alert_threshold?: number | null;
  advice?: string | null;
  matching_items?: DuplicationMatch[] | null;
};

const DUPLICATE_ALERT_THRESHOLD = 80;

type SavedOutfitItem = {
  item_id: number;
  item_name: string;
  category: string;
  sub_category?: string | null;
  color?: string | null;
  image_url?: string | null;
};

type SavedOutfit = {
  saved_outfit_id: number;
  user_id: number;
  recommendation_id: string;
  outfit_name: string;
  image_key?: string | null;
  items?: SavedOutfitItem[] | null;
  created_at?: string | null;
};

type SavedTryOn = {
  session_id: number;
  result_image?: string | null;
  is_saved?: boolean;
  saved_at?: string | null;
  created_at?: string | null;
  selected_items?: SelectedItem[];
};

const SAVED_OUTFIT_IMAGES: Record<string, ImageSourcePropType> = {
  c1: require("../../assets/images/shirt1.jpg"),
  c2: require("../../assets/images/look1.jpg"),
  d1: require("../../assets/images/look3.jpg"),
  d2: require("../../assets/images/shirt2.jpg"),
  w1: require("../../assets/images/look2.jpg"),
  w2: require("../../assets/images/shirt3.jpg"),
  p1: require("../../assets/images/look4.jpg"),
  p2: require("../../assets/images/shoe1.jpg"),
  shirt1: require("../../assets/images/shirt1.jpg"),
  "shirt1.jpg": require("../../assets/images/shirt1.jpg"),
  look1: require("../../assets/images/look1.jpg"),
  "look1.jpg": require("../../assets/images/look1.jpg"),
  look2: require("../../assets/images/look2.jpg"),
  "look2.jpg": require("../../assets/images/look2.jpg"),
  look3: require("../../assets/images/look3.jpg"),
  "look3.jpg": require("../../assets/images/look3.jpg"),
  look4: require("../../assets/images/look4.jpg"),
  "look4.jpg": require("../../assets/images/look4.jpg"),
  shirt2: require("../../assets/images/shirt2.jpg"),
  "shirt2.jpg": require("../../assets/images/shirt2.jpg"),
  shirt3: require("../../assets/images/shirt3.jpg"),
  "shirt3.jpg": require("../../assets/images/shirt3.jpg"),
  shoe1: require("../../assets/images/shoe1.jpg"),
  "shoe1.jpg": require("../../assets/images/shoe1.jpg"),
};

export default function TryOnScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const wardrobeItemIdsParam =
    typeof params.wardrobeItemIds === "string"
      ? params.wardrobeItemIds
      : null;

  const recommendationIdParam =
    typeof params.recommendationId === "string"
      ? params.recommendationId
      : null;

  const tryOnSessionIdParam =
    typeof params.tryonSessionId === "string"
      ? params.tryonSessionId
      : null;

  const panelParam =
    typeof params.panel === "string" ? params.panel : null;
  const initialPanel: SourcePanel =
    panelParam === "wishlist" ||
    panelParam === "wardrobe"
      ? panelParam
      : "wardrobe";
  const [activeSource, setActiveSource] =
    useState<SourcePanel>(initialPanel);

  const [wardrobeFilter, setWardrobeFilter] =
    useState<FilterCategory>("All");

  const [wishlistFilter, setWishlistFilter] =
    useState<FilterCategory>("All");

  const [wardrobeItems, setWardrobeItems] =
    useState<WardrobeItem[]>([]);

  const [wishlistItems, setWishlistItems] =
    useState<WishlistItem[]>([]);

  const [savedOutfits, setSavedOutfits] =
    useState<SavedOutfit[]>([]);

  const [savedTryOns, setSavedTryOns] =
    useState<SavedTryOn[]>([]);

  const [savedPanelTab, setSavedPanelTab] =
    useState<"tryons" | "outfits">("tryons");

  const [savedOutfitPreview, setSavedOutfitPreview] =
    useState<ImageSourcePropType | null>(null);

  const [selectedSavedOutfitId, setSelectedSavedOutfitId] =
    useState<number | null>(null);

  const [currentSessionId, setCurrentSessionId] =
    useState<number | null>(null);

  // Keep the active session available immediately across async taps.
  // React state updates are asynchronous, so using a ref here prevents
  // Wardrobe/Wishlist selections from accidentally creating separate sessions.
  const currentSessionIdRef = useRef<number | null>(null);
  const sessionCreationPromiseRef =
    useRef<Promise<number | null> | null>(null);

  // Serialize add/remove requests so fast taps are not dropped and
  // backend mutations happen in the exact order the user tapped them.
  const selectionMutationQueueRef =
    useRef<Promise<void>>(Promise.resolve());

  const appliedHomeRecommendationRef =
    useRef<string | null>(null);

  const appliedTryOnHistoryRef =
    useRef<number | null>(null);

  const addSelectedItemRef =
    useRef<
      ((args: AddSelectedItemArgs) => Promise<void>) | null
    >(null);

  const [selectedItems, setSelectedItems] =
    useState<SelectedItem[]>([]);

  const [tryOnResultImage, setTryOnResultImage] =
    useState<string | null>(null);

  const [userAvatar, setUserAvatar] =
    useState<string | null>(null);

  const [pickedImage, setPickedImage] =
    useState<string | null>(null);

  const [temporaryUploads, setTemporaryUploads] =
    useState<TemporaryUploadDraft[]>([]);

  const [uploadedSavedTargets, setUploadedSavedTargets] =
    useState<
      Record<
        string,
        {
          wardrobe?: boolean;
          wishlist?: boolean;
        }
      >
    >({});

  const [savingUploadedTarget, setSavingUploadedTarget] =
    useState<string | null>(null);

  const [currentIsSaved, setCurrentIsSaved] =
    useState(false);

  const [viewingSavedSession, setViewingSavedSession] =
    useState(false);

  const [viewingHistorySession, setViewingHistorySession] =
    useState(false);

  const [wardrobeLoading, setWardrobeLoading] =
    useState(true);

  const [wishlistLoading, setWishlistLoading] =
    useState(true);

  const [savedLoading, setSavedLoading] =
    useState(true);

  const [creatingSession, setCreatingSession] =
    useState(false);

  const [changingSelection, setChangingSelection] =
    useState(false);

  const [checkingResult, setCheckingResult] =
    useState(false);

  const [tryOnProgress, setTryOnProgress] =
    useState(0);

  const [tryOnProgressLabel, setTryOnProgressLabel] =
    useState("Preparing your try-on...");

  const [savingOutfit, setSavingOutfit] =
    useState(false);

  const [uploadingImage, setUploadingImage] =
    useState(false);

  useEffect(() => {
    if (!checkingResult) {
      return;
    }

    setTryOnProgress(8);
    setTryOnProgressLabel(
      "Preparing avatar and outfit..."
    );

    const timer = setInterval(() => {
      setTryOnProgress((previous) => {
        let next = previous;

        if (previous < 30) {
          next = Math.min(30, previous + 6);
        } else if (previous < 58) {
          next = Math.min(58, previous + 4);
        } else if (previous < 78) {
          next = Math.min(78, previous + 3);
        } else if (previous < 92) {
          next = Math.min(92, previous + 1);
        }

        if (next < 30) {
          setTryOnProgressLabel(
            "Preparing avatar and outfit..."
          );
        } else if (next < 58) {
          setTryOnProgressLabel(
            "Applying selected clothing..."
          );
        } else if (next < 78) {
          setTryOnProgressLabel(
            "Refining layers and fit..."
          );
        } else {
          setTryOnProgressLabel(
            "Finishing your look..."
          );
        }

        return next;
      });
    }, 700);

    return () => {
      clearInterval(timer);
    };
  }, [checkingResult]);

  // =========================================================
  // HELPERS
  // =========================================================

  const getToken = async () => {
    return SecureStore.getItemAsync("authToken");
  };

  const isRemoteImage = (url?: string | null) => {
    if (!url) return false;

    return (
      url.startsWith("http://") ||
      url.startsWith("https://")
    );
  };

  const normalizeCategory = useCallback((
    value?: string | null
  ): ClothingCategory | null => {
    if (!value) return null;

    const text = value.trim().toLowerCase();

    if (
      text === "top" ||
      text === "tops" ||
      text.includes("shirt") ||
      text.includes("t-shirt") ||
      text.includes("blouse") ||
      text.includes("hoodie") ||
      text.includes("polo")
    ) {
      return "Tops";
    }

    if (
      text === "bottom" ||
      text === "bottoms" ||
      text.includes("pants") ||
      text.includes("trousers") ||
      text.includes("jeans") ||
      text.includes("shorts") ||
      text.includes("skirt")
    ) {
      return "Bottoms";
    }

    if (
      text === "dress" ||
      text === "dresses" ||
      text.includes("dress")
    ) {
      return "Dresses";
    }

    if (
      text === "shoe" ||
      text === "shoes" ||
      text.includes("sneaker") ||
      text.includes("boot") ||
      text.includes("heel")
    ) {
      return "Shoes";
    }

    if (
      text === "outerwear" ||
      text === "outwear" ||
      text.includes("jacket") ||
      text.includes("coat") ||
      text.includes("blazer")
    ) {
      return "Jacket";
    }

    return null;
  }, []);

  // The UI consistently uses “Jacket”. The existing try-on backend may still
  // store the legacy category name “Outerwear”, so translate only at the API boundary.
  const toBackendCategory = (category: ClothingCategory) => {
    return category === "Jacket" ? "Outerwear" : category;
  };

  const normalizeSelectedItem = useCallback(
    (item: any): SelectedItem => ({
      ...item,
      category:
        normalizeCategory(item?.category) || item?.category,
    }),
    [normalizeCategory]
  );

  const getWardrobeCategory = useCallback((item: WardrobeItem) => {
    return (
      normalizeCategory(item.category) ||
      normalizeCategory(item.sub_category)
    );
  }, [normalizeCategory]);

  const getWishlistCategory = (item: WishlistItem) => {
    return normalizeCategory(item.ai_category);
  };

  const selectedCategoryExists = (
    category: ClothingCategory
  ) => {
    return selectedItems.some(
      (item) => item.category === category
    );
  };

  const isCategoryCompatible = (
    category: ClothingCategory
  ) => {
    const hasDress = selectedCategoryExists("Dresses");
    const hasTop = selectedCategoryExists("Tops");
    const hasBottom = selectedCategoryExists("Bottoms");

    if (category === "Dresses") {
      if (hasTop || hasBottom) {
        return false;
      }
    }

    if (
      category === "Tops" ||
      category === "Bottoms"
    ) {
      if (hasDress) {
        return false;
      }
    }

    return true;
  };

  const isWardrobeItemSelected = (
    item: WardrobeItem
  ) => {
    return selectedItems.some(
      (selected) =>
        selected.source_type === "wardrobe" &&
        selected.source_item_id === item.item_id
    );
  };

  const isWishlistItemSelected = (
    item: WishlistItem
  ) => {
    return selectedItems.some(
      (selected) =>
        selected.source_type === "wishlist" &&
        selected.source_item_id === item.wishlist_id
    );
  };

  const isCategoryUnavailable = (
    category: ClothingCategory | null,
    isCurrentlySelected: boolean
  ) => {
    if (!category) {
      return true;
    }

    if (isCurrentlySelected) {
      return false;
    }

    if (selectedCategoryExists(category)) {
      return true;
    }

    return !isCategoryCompatible(category);
  };

  const clearGeneratedResult = () => {
    setTryOnResultImage(null);
    setCurrentIsSaved(false);
  };

  // =========================================================
  // SESSION
  // =========================================================

  const createSession = async (): Promise<number | null> => {
    try {
      setCreatingSession(true);

      const token = await getToken();

      if (!token) {
        Alert.alert(
          "Login Required",
          "Please log in again."
        );

        return null;
      }

      const response = await fetch(
        `${API_URL}/api/tryon`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (data?.code === "AVATAR_REQUIRED") {
          Alert.alert(
            "Avatar Required",
            data?.error ||
              "Generate your avatar before starting Virtual Try-On.",
            [
              {
                text: "Cancel",
                style: "cancel",
              },
              {
                text: "Generate Avatar",
                onPress: () =>
                  router.push("/profile-view"),
              },
            ]
          );
        } else {
          Alert.alert(
            "Try-On Error",
            data?.error ||
              "Could not create try-on session."
          );
        }

        return null;
      }

      const sessionId = data?.session?.session_id;

      if (!sessionId) {
        return null;
      }

      if (data?.session?.avatar_image) {
        setUserAvatar(
          data.session.avatar_image
        );
      }

      // Update the ref before React re-renders so another quick tap
      // immediately reuses this exact same session.
      currentSessionIdRef.current = sessionId;
      setCurrentSessionId(sessionId);

      setSelectedItems([]);
      setTryOnResultImage(null);
      setCurrentIsSaved(false);
      setViewingSavedSession(false);
      setViewingHistorySession(false);

      return sessionId;
    } catch (error) {
      console.error("Create session error:", error);

      Alert.alert(
        "Connection Error",
        "Could not create the try-on session."
      );

      return null;
    } finally {
      setCreatingSession(false);
    }
  };

  const ensureSession = async (): Promise<number | null> => {
    // Reuse the active clothing-selection session.
    if (
      currentSessionIdRef.current &&
      !viewingSavedSession &&
      !viewingHistorySession
    ) {
      return currentSessionIdRef.current;
    }

    // If two taps happen before the first POST finishes, both await
    // the same promise instead of creating two separate sessions.
    if (sessionCreationPromiseRef.current) {
      return sessionCreationPromiseRef.current;
    }

    const creationPromise = createSession();
    sessionCreationPromiseRef.current = creationPromise;

    try {
      return await creationPromise;
    } finally {
      sessionCreationPromiseRef.current = null;
    }
  };

  // =========================================================
  // LOAD WARDROBE
  // =========================================================

  const loadWardrobe = useCallback(async () => {
    try {
      setWardrobeLoading(true);

      const token = await getToken();

      if (!token) {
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
        return;
      }

      setWardrobeItems(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error("Wardrobe load error:", error);
    } finally {
      setWardrobeLoading(false);
    }
  }, [router]);

  // =========================================================
  // LOAD WISHLIST
  // =========================================================

  // Stable number for a shop product, so a selection keeps pointing at the same item
  const cartItemId = (shopKey: string, productId: string) =>
    shopKey.charCodeAt(0) * 1000 + Number(productId.replace(/\D/g, ""));

  // The Cart panel shows the items the user added to the shopping cart
  const loadWishlist = useCallback(async () => {
    try {
      setWishlistLoading(true);

      const cart = await readCart();
      const byId = new Map<number, WishlistItem>();

      for (const line of cart) {
        const product = SHOPS[line.shopKey]?.products.find(
          (item) => item.id === line.productId
        );
        if (!product) continue;

        const id = cartItemId(line.shopKey, line.productId);
        if (byId.has(id)) continue;

        byId.set(id, {
          wishlist_id: id,
          item_name: `${product.color} ${product.sub_category}`,
          brand: SHOPS[line.shopKey].name,
          price: product.price,
          image_url: null,
          ai_category: product.category,
        });
      }

      setWishlistItems(Array.from(byId.values()));
    } catch (error) {
      console.error("Cart load error:", error);
    } finally {
      setWishlistLoading(false);
    }
  }, []);

  // =========================================================
  // LOAD GENERATED AVATAR
  // =========================================================

  const loadUserAvatar = useCallback(async () => {
    try {
      const token = await getToken();

      if (!token) {
        return;
      }

      const response = await fetch(
        `${API_URL}/api/profile`,
        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        return;
      }

      setUserAvatar(
        data?.avatar_generated === true
          ? data?.avatar_image || null
          : null
      );
    } catch (error) {
      console.error(
        "Try-on avatar load error:",
        error
      );
    }
  }, []);

  // =========================================================
  // LOAD HOME SAVED OUTFITS
  // =========================================================

  const loadSavedOutfits = useCallback(async () => {
    try {
      setSavedLoading(true);

      const token = await getToken();

      if (!token) {
        setSavedOutfits([]);
        setSavedTryOns([]);
        return;
      }

      const [
        savedOutfitsResponse,
        savedTryOnsResponse,
      ] = await Promise.all([
        fetch(
          `${API_URL}/api/saved-outfits`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        ),
        fetch(
          `${API_URL}/api/tryon/saved`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        ),
      ]);

      const [
        savedOutfitsData,
        savedTryOnsData,
      ] = await Promise.all([
        savedOutfitsResponse.json(),
        savedTryOnsResponse.json(),
      ]);

      if (!savedOutfitsResponse.ok) {
        console.error(
          "Saved outfits API error:",
          savedOutfitsData
        );
        setSavedOutfits([]);
      } else {
        setSavedOutfits(
          Array.isArray(savedOutfitsData)
            ? savedOutfitsData
            : Array.isArray(
                savedOutfitsData
                  ?.saved_outfits
              )
              ? savedOutfitsData
                  .saved_outfits
              : []
        );
      }

      if (!savedTryOnsResponse.ok) {
        console.error(
          "Saved try-ons API error:",
          savedTryOnsData
        );
        setSavedTryOns([]);
      } else {
        setSavedTryOns(
          Array.isArray(savedTryOnsData)
            ? savedTryOnsData
            : []
        );
      }
    } catch (error) {
      console.error(
        "Saved items load error:",
        error
      );
      setSavedOutfits([]);
      setSavedTryOns([]);
    } finally {
      setSavedLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWardrobe();
      loadWishlist();
      loadSavedOutfits();
      loadUserAvatar();

      // A try-on can be unsaved from the Saved Outfits screen while this
      // history route remains mounted underneath it. Refresh the persisted
      // flag whenever this screen regains focus so the button never goes stale.
      if (tryOnSessionIdParam) {
        const requestedSessionId =
          Number(
            tryOnSessionIdParam
          );

        if (
          Number.isInteger(
            requestedSessionId
          ) &&
          requestedSessionId > 0
        ) {
          void (async () => {
            try {
              const token =
                await getToken();

              if (!token) {
                return;
              }

              const response =
                await fetch(
                  `${API_URL}/api/tryon/${requestedSessionId}`,
                  {
                    headers: {
                      Authorization:
                        `Bearer ${token}`,
                    },
                  }
                );

              if (!response.ok) {
                return;
              }

              const data =
                await response.json();

              setCurrentIsSaved(
                Boolean(
                  data?.is_saved
                )
              );
            } catch (error) {
              console.warn(
                "Try-on saved-state refresh failed:",
                error
              );
            }
          })();
        }
      }
    }, [
      loadWardrobe,
      loadWishlist,
      loadSavedOutfits,
      loadUserAvatar,
      tryOnSessionIdParam,
    ])
  );

  // =========================================================
  // ADD ITEM
  // =========================================================

  const addSelectedItem = async ({
    sourceType,
    sourceItemId,
    category,
    itemName,
    imageUrl,
  }: AddSelectedItemArgs) => {
    
    if (selectedSavedOutfitId !== null) {
      return;
    }

    setSavedOutfitPreview(null);

    const mutation = async () => {
      try {
        setChangingSelection(true);

        const sessionId = await ensureSession();

        if (!sessionId) {
          return;
        }

        const token = await getToken();

        if (!token) return;

        const response = await fetch(
          `${API_URL}/api/tryon/${sessionId}/items`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              source_type: sourceType,
              source_item_id: sourceItemId || null,
              category: toBackendCategory(category),
              item_name: itemName,
              image_url: imageUrl || null,
            }),
          }
        );

        const data = await response.json();

        if (!response.ok) {
          Alert.alert(
            "Cannot Select Item",
            data?.error ||
            "This item cannot be added."
          );

          return;
        }

        // Prevent duplicate local entries if the same response is observed twice.
        setSelectedItems((previous) => {
          const withoutSameCategory = previous.filter(
            (item) => item.category !== category
          );

          return [
            ...withoutSameCategory,
            normalizeSelectedItem(data.item),
          ];
        });

        clearGeneratedResult();
      } catch (error) {
        console.error("Add selected item error:", error);

        Alert.alert(
          "Selection Error",
          "Could not add this item."
        );
      } finally {
        setChangingSelection(false);
      }
    };

    const queued = selectionMutationQueueRef.current.then(
      mutation,
      mutation
    );

    selectionMutationQueueRef.current = queued.catch(
      () => undefined
    );

    await queued;
  };

  useEffect(() => {
    addSelectedItemRef.current = addSelectedItem;
  });

  useEffect(() => {
    if (!tryOnSessionIdParam) {
      return;
    }

    const requestedSessionId = Number(tryOnSessionIdParam);

    if (
      !Number.isInteger(requestedSessionId) ||
      requestedSessionId <= 0 ||
      appliedTryOnHistoryRef.current === requestedSessionId
    ) {
      return;
    }

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const token = await getToken();

          if (!token) {
            return;
          }

          const response = await fetch(
            `${API_URL}/api/tryon/${requestedSessionId}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

          const data = await response.json();

          if (!response.ok) {
            Alert.alert(
              "Try-On History",
              data?.error ||
                "Could not load this try-on result."
            );
            return;
          }

          if (!data?.result_image) {
            Alert.alert(
              "Try-On History",
              "This try-on result is no longer available."
            );
            return;
          }

          appliedTryOnHistoryRef.current = requestedSessionId;
          currentSessionIdRef.current = requestedSessionId;
          setCurrentSessionId(requestedSessionId);
          setSelectedItems(
            Array.isArray(data.selected_items)
              ? data.selected_items.map(normalizeSelectedItem)
              : []
          );
          setTryOnResultImage(data.result_image);
          setPickedImage(null);
          setTemporaryUploads([]);
          setUploadedSavedTargets({});
          setSelectedSavedOutfitId(null);
          setSavedOutfitPreview(null);
          setCurrentIsSaved(Boolean(data.is_saved));
          setViewingSavedSession(false);
          setViewingHistorySession(true);
          setActiveSource(null);
        } catch (error) {
          console.error("Try-on history load error:", error);
          Alert.alert(
            "Try-On History",
            "Could not connect to the server."
          );
        }
      })();
    }, 0);

    return () => clearTimeout(timer);
  }, [tryOnSessionIdParam, normalizeSelectedItem]);

  useEffect(() => {
    if (
      tryOnSessionIdParam ||
      wardrobeLoading ||
      wardrobeItems.length === 0 ||
      !wardrobeItemIdsParam ||
      !addSelectedItemRef.current
    ) {
      return;
    }

    const recommendationKey = `${
      recommendationIdParam || "home"
    }:${wardrobeItemIdsParam}`;

    if (
      appliedHomeRecommendationRef.current ===
      recommendationKey
    ) {
      return;
    }

    const timer = setTimeout(() => {
      void (async () => {
        const requestedIds = wardrobeItemIdsParam
          .split(",")
          .map((value) => Number(value.trim()))
          .filter(
            (value) =>
              Number.isInteger(value) && value > 0
          );

        if (requestedIds.length === 0) {
          return;
        }

        const recommendedItems = requestedIds
          .map((itemId) =>
            wardrobeItems.find(
              (item) => item.item_id === itemId
            )
          )
          .filter(
            (
              item
            ): item is WardrobeItem => Boolean(item)
          );

        if (recommendedItems.length === 0) {
          Alert.alert(
            "Outfit unavailable",
            "The recommended wardrobe items could not be found."
          );
          return;
        }

        // Mark first so state changes while adding items do not
        // cause this Home recommendation to be applied twice.
        appliedHomeRecommendationRef.current =
          recommendationKey;

        // Start a fresh try-on selection for the Home outfit.
        currentSessionIdRef.current = null;
        setCurrentSessionId(null);

        setSelectedItems([]);
        setSelectedSavedOutfitId(null);
        setSavedOutfitPreview(null);
        setTryOnResultImage(null);
        setPickedImage(null);
        setTemporaryUploads([]);
        setUploadedSavedTargets({});
        setCurrentIsSaved(false);
        setViewingSavedSession(false);
        setActiveSource("wardrobe");

        for (const item of recommendedItems) {
          const category =
            getWardrobeCategory(item);

          if (!category) {
            continue;
          }

          await addSelectedItemRef.current?.({
            sourceType: "wardrobe",
            sourceItemId: item.item_id,
            category,
            itemName: item.item_name,
            imageUrl: item.image_url,
          });
        }
      })();
    }, 0);

    return () => clearTimeout(timer);
  }, [
    wardrobeLoading,
    wardrobeItems,
    wardrobeItemIdsParam,
    recommendationIdParam,
    tryOnSessionIdParam,
    getWardrobeCategory,
  ]);

  // =========================================================
  // REMOVE ITEM
  // =========================================================

  const removeSelectedCategory = async (
    category: ClothingCategory
  ) => {
    if (viewingHistorySession) {
      return;
    }

    const mutation = async () => {
      const sessionId =
        currentSessionIdRef.current ||
        currentSessionId;

      if (!sessionId) {
        return;
      }

      try {
        setChangingSelection(true);

        const token = await getToken();

        if (!token) return;

        const response = await fetch(
          `${API_URL}/api/tryon/${sessionId}/items/${encodeURIComponent(
            toBackendCategory(category)
          )}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          Alert.alert(
            "Remove Failed",
            data?.error ||
            "Could not remove this item."
          );

          return;
        }

        setSelectedItems((previous) =>
          previous.filter(
            (item) => item.category !== category
          )
        );

        // Once a category is edited manually, this is no longer the
        // untouched saved outfit. Re-enable Wardrobe/Wishlist/Camera.
        setSelectedSavedOutfitId(null);
        setSavedOutfitPreview(null);

        clearGeneratedResult();
      } catch (error) {
        console.error("Remove item error:", error);

        Alert.alert(
          "Remove Failed",
          "Could not remove this item."
        );
      } finally {
        setChangingSelection(false);
      }
    };

    const queued = selectionMutationQueueRef.current.then(
      mutation,
      mutation
    );

    selectionMutationQueueRef.current = queued.catch(
      () => undefined
    );

    await queued;
  };

  // =========================================================
  // WARDROBE PRESS
  // =========================================================

  const handleWardrobeItemPress = async (
    item: WardrobeItem
  ) => {
    const category = getWardrobeCategory(item);

    if (!category) {
      Alert.alert(
        "Category Required",
        "This wardrobe item does not have a supported try-on category."
      );

      return;
    }

    const selected =
      isWardrobeItemSelected(item);

    if (selected) {
      await removeSelectedCategory(category);
      return;
    }

    if (
      isCategoryUnavailable(
        category,
        false
      )
    ) {
      return;
    }

    await addSelectedItem({
      sourceType: "wardrobe",
      sourceItemId: item.item_id,
      category,
      itemName: item.item_name,
      imageUrl: item.image_url,
    });
  };

  // =========================================================
  // WISHLIST PRESS
  // =========================================================

  const handleWishlistItemPress = async (
    item: WishlistItem
  ) => {
    if (!isRemoteImage(item.image_url)) {
      Alert.alert(
        "Photo needed",
        "This cart item has no photo yet, so it cannot be tried on."
      );
      return;
    }

    const category = getWishlistCategory(item);

    if (!category) {
      Alert.alert(
        "Category Not Ready",
        "This cart item has not been categorized yet."
      );

      return;
    }

    const selected =
      isWishlistItemSelected(item);

    if (selected) {
      await removeSelectedCategory(category);
      return;
    }

    if (
      isCategoryUnavailable(
        category,
        false
      )
    ) {
      return;
    }

    await addSelectedItem({
      sourceType: "wishlist",
      sourceItemId: item.wishlist_id,
      category,
      itemName: item.item_name,
      imageUrl: item.image_url,
    });
  };

  // =========================================================
  // FILTERING
  // =========================================================

  const filteredWardrobeItems =
    wardrobeItems.filter((item) => {
      if (wardrobeFilter === "All") {
        return true;
      }

      return (
        getWardrobeCategory(item) ===
        wardrobeFilter
      );
    });

  const filteredWishlistItems =
    wishlistItems.filter((item) => {
      if (wishlistFilter === "All") {
        return true;
      }

      return (
        getWishlistCategory(item) ===
        wishlistFilter
      );
    });

  // =========================================================
  // GENERATE TRY-ON RESULT
  // =========================================================

  const handleGenerateTryOn = async () => {
    if (!currentSessionId) {
      Alert.alert(
        "No Outfit Selected",
        "Select clothing first."
      );
      return;
    }

    if (selectedItems.length === 0) {
      Alert.alert(
        "No Outfit Selected",
        "Select at least one clothing item."
      );
      return;
    }

    if (!userAvatar) {
      Alert.alert(
        "Avatar Required",
        "Generate your avatar in Profile before using Virtual Try-On.",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Generate Avatar",
            onPress: () =>
              router.push("/profile-view"),
          },
        ]
      );
      return;
    }

    try {
      setTryOnProgress(8);
      setTryOnProgressLabel(
        "Preparing avatar and outfit..."
      );
      setCheckingResult(true);

      const token = await getToken();

      if (!token) return;

      const response = await fetch(
        `${API_URL}/api/tryon/${currentSessionId}/generate`,
        {
          method: "POST",
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        Alert.alert(
          "Try-On Failed",
          data?.details ||
            data?.error ||
            "Could not generate the try-on result."
        );
        return;
      }

      if (!data?.result_image) {
        Alert.alert(
          "Try-On Failed",
          "The server did not return a result image."
        );
        return;
      }

      setTryOnProgress(100);
      setTryOnProgressLabel(
        "Your virtual try-on is ready."
      );

      await new Promise((resolve) =>
        setTimeout(resolve, 300)
      );

      setTryOnResultImage(
        data.result_image
      );
      setCurrentIsSaved(
        Boolean(
          data.session?.is_saved
        )
      );
    } catch (error) {
      console.error(
        "Generate try-on error:",
        error
      );

      Alert.alert(
        "Try-On Failed",
        "Could not connect to the server."
      );
    } finally {
      setCheckingResult(false);
    }
  };

  // =========================================================
  // SAVE RESULT
  // =========================================================

  const handleSaveTryOn = async () => {
    if (
      !currentSessionId ||
      !tryOnResultImage
    ) {
      Alert.alert(
        "Try-On Not Ready",
        "Complete the virtual try-on before changing its saved state."
      );

      return;
    }

    try {
      setSavingOutfit(true);

      const token = await getToken();

      if (!token) return;

      const action =
        currentIsSaved
          ? "unsave"
          : "save";

      const response = await fetch(
        `${API_URL}/api/tryon/${currentSessionId}/${action}`,
        {
          method: "PATCH",
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        Alert.alert(
          currentIsSaved
            ? "Unsave Failed"
            : "Save Failed",
          data?.error ||
          "Could not update this outfit."
        );
        return;
      }

      const nextSaved =
        Boolean(
          data?.session?.is_saved
        );

      setCurrentIsSaved(
        nextSaved
      );

      await loadSavedOutfits();

      Alert.alert(
        nextSaved
          ? "Saved"
          : "Removed from Saved",
        nextSaved
          ? "Your virtual try-on outfit has been saved."
          : "This virtual try-on is no longer saved."
      );
    } catch (error) {
      console.error(
        "Toggle try-on save error:",
        error
      );

      Alert.alert(
        "Save Update Failed",
        "Could not connect to the server."
      );
    } finally {
      setSavingOutfit(false);
    }
  };

  const normalizeDuplicateText = (value: unknown) =>
    String(value || "")
      .trim()
      .toLowerCase();

  const findExactWardrobeDuplicate = (
    itemName: string,
    imageUrl: string,
    category: ClothingCategory
  ): { itemName: string } | null => {
    const normalizedName =
      normalizeDuplicateText(itemName);
    const canUseName =
      normalizedName.length > 0 &&
      normalizedName !== "uploaded clothing";

    const match = wardrobeItems.find((item) => {
      const sameImage = Boolean(
        imageUrl &&
          item.image_url &&
          item.image_url === imageUrl
      );
      const sameNameAndCategory = Boolean(
        canUseName &&
          normalizeDuplicateText(item.item_name) ===
            normalizedName &&
          getWardrobeCategory(item) === category
      );

      return sameImage || sameNameAndCategory;
    });

    return match
      ? {
          itemName:
            match.item_name ||
            "Existing wardrobe item",
        }
      : null;
  };

  const openWardrobeDuplicateReview = () => {
    setActiveSource("wardrobe");
    setWardrobeFilter("All");
  };

  const confirmExactWardrobeDuplicate = (
    match: { itemName: string }
  ): Promise<"view" | "add" | "cancel"> =>
    new Promise((resolve) => {
      Alert.alert(
        "Already in Wardrobe",
        `"${match.itemName}" appears to be the same item you are trying to save.`,
        [
          {
            text: "Review Wardrobe",
            onPress: () => resolve("view"),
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

  const checkVirtualTryOnWardrobeDuplicate = async ({
    token,
    itemName,
    imageUrl,
    category,
    subCategory,
    color,
  }: {
    token: string;
    itemName: string;
    imageUrl: string;
    category: ClothingCategory;
    subCategory?: string | null;
    color?: string | null;
  }): Promise<DuplicationCheckResult | null> => {
    try {
      const response = await fetch(
        `${API_URL}/api/ai/duplication-check`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            item_name: itemName,
            category: toBackendCategory(category),
            sub_category: subCategory || null,
            color: color || null,
            image_url: imageUrl,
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
          "Virtual Try-On wardrobe duplicate check skipped:",
          data?.error ||
            `HTTP ${response.status}`
        );
        return null;
      }

      return data;
    } catch (error) {
      console.warn(
        "Virtual Try-On wardrobe duplicate check unavailable:",
        error
      );
      return null;
    }
  };

  const getDuplicateSimilarity = (
    result: DuplicationCheckResult | null
  ) =>
    Math.round(
      Number(
        result?.matching_items?.[0]
          ?.similarity_score ??
          result?.max_similarity ??
          0
      )
    );

  const isActionableDuplicate = (
    result: DuplicationCheckResult | null
  ) => {
    if (!result?.has_duplicate) {
      return false;
    }

    const similarity =
      getDuplicateSimilarity(result);
    const threshold = Math.max(
      DUPLICATE_ALERT_THRESHOLD,
      Number(
        result.alert_threshold ??
          DUPLICATE_ALERT_THRESHOLD
      )
    );

    return (
      similarity === 0 ||
      similarity >= threshold
    );
  };

  const confirmPotentialWardrobeDuplicate = (
    result: DuplicationCheckResult
  ): Promise<"view" | "add" | "cancel"> =>
    new Promise((resolve) => {
      const bestMatch =
        result.matching_items?.[0] || null;
      const similarity =
        getDuplicateSimilarity(result);
      const matchName =
        bestMatch?.item_name ||
        "an existing wardrobe item";

      Alert.alert(
        "Similar Wardrobe Item",
        [
          `This looks similar to "${matchName}".`,
          similarity > 0
            ? `Closest match: ${similarity}%.`
            : null,
          "",
          "Saving this would create another similar item in your wardrobe.",
        ]
          .filter((line) => line !== null)
          .join("\n"),
        [
          {
            text: "Review Wardrobe",
            onPress: () => resolve("view"),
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

  const handleSaveUploadedItem = async (
    target: "wardrobe" | "wishlist",
    uploadedSelectedItem: SelectedItem
  ) => {
    if (!uploadedSelectedItem.image_url) {
      Alert.alert(
        "Uploaded Item Required",
        "This uploaded clothing item no longer has an image."
      );
      return;
    }

    const category = normalizeCategory(
      uploadedSelectedItem.category
    );

    if (!category) {
      Alert.alert(
        "Category Required",
        "Choose a clothing category before saving this item."
      );
      return;
    }

    const matchingDraft =
      temporaryUploads.find(
        (draft) =>
          draft.imageUrl ===
          uploadedSelectedItem.image_url
      ) || null;

    const itemName =
      uploadedSelectedItem.item_name ||
      matchingDraft?.itemName ||
      "Uploaded clothing";

    const imageKey =
      uploadedSelectedItem.image_url;

    try {
      setSavingUploadedTarget(
        `${target}:${imageKey}`
      );

      const token = await getToken();

      if (!token) return;

      let approvedWardrobeDuplicate = false;

      // Duplicate detection is intentionally limited to Wardrobe saves.
      // Wishlist saves should proceed directly without duplicate checks.
      if (target === "wardrobe") {
        const exactWardrobeDuplicate =
          findExactWardrobeDuplicate(
            itemName,
            imageKey,
            category
          );

        if (exactWardrobeDuplicate) {
          const action =
            await confirmExactWardrobeDuplicate(
              exactWardrobeDuplicate
            );

          if (action === "view") {
            openWardrobeDuplicateReview();
            return;
          }

          if (action !== "add") {
            return;
          }

          approvedWardrobeDuplicate = true;
        } else {
          const wardrobeDuplicate =
            await checkVirtualTryOnWardrobeDuplicate({
              token,
              itemName,
              imageUrl: imageKey,
              category,
              subCategory:
                matchingDraft?.subCategory || null,
              color: matchingDraft?.color || null,
            });

          if (
            isActionableDuplicate(
              wardrobeDuplicate
            )
          ) {
            const action =
              await confirmPotentialWardrobeDuplicate(
                wardrobeDuplicate!
              );

            if (action === "view") {
              openWardrobeDuplicateReview();
              return;
            }

            if (action !== "add") {
              return;
            }

            approvedWardrobeDuplicate = true;
          }
        }
      }

      const endpoint =
        target === "wardrobe"
          ? `${API_URL}/api/wardrobe`
          : `${API_URL}/api/wishlist`;

      const body =
        target === "wardrobe"
          ? {
              item_name: itemName,
              category:
                toBackendCategory(category),
              sub_category:
                matchingDraft?.subCategory ||
                null,
              brand: null,
              color:
                matchingDraft?.color || null,
              pattern:
                matchingDraft?.pattern || null,
              material:
                matchingDraft?.material || null,
              season:
                matchingDraft?.season || null,
              image_url: imageKey,
              source_type: "Upload",
              favorite: false,
            }
          : {
              item_name: itemName,
              brand: null,
              source:
                "virtual-try-on-upload",
              price: null,
              image_url: imageKey,
              ai_category:
                toBackendCategory(category),
              sub_category:
                matchingDraft?.subCategory ||
                null,
              color:
                matchingDraft?.color || null,
              // Virtual Try-On Wishlist saves do not run duplication checks.
              skip_duplicate_check: true,
            };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            `Could not save this item to ${target}.`
        );
      }

      setUploadedSavedTargets((previous) => ({
        ...previous,
        [imageKey]: {
          ...(previous[imageKey] || {}),
          [target]: true,
        },
      }));

      if (target === "wardrobe") {
        await loadWardrobe();
      } else {
        await loadWishlist();
      }

      const warning =
        !approvedWardrobeDuplicate &&
        data?.duplication_warning?.has_duplicate
          ? data.duplication_warning.advice
          : null;

      Alert.alert(
        target === "wardrobe"
          ? "Saved to Wardrobe"
          : "Added to Cart",
        warning
          ? `${itemName} was saved successfully.\n\n${warning}`
          : `${itemName} was saved successfully.`
      );
    } catch (error) {
      console.error(
        "Save uploaded item error:",
        error
      );

      Alert.alert(
        "Save Failed",
        error instanceof Error
          ? error.message
          : "Could not save this uploaded item."
      );
    } finally {
      setSavingUploadedTarget(null);
    }
  };
  // =========================================================
  // HOME SAVED OUTFIT PREVIEW
  // =========================================================

  const getSavedOutfitImage = (item: SavedOutfit) => {
    const imageKey =
      item.image_key?.trim();

    if (
      imageKey &&
      isRemoteImage(
        imageKey
      )
    ) {
      return {
        uri: imageKey,
      };
    }

    if (
      imageKey &&
      SAVED_OUTFIT_IMAGES[
        imageKey
      ]
    ) {
      return SAVED_OUTFIT_IMAGES[
        imageKey
      ];
    }

    return (
      SAVED_OUTFIT_IMAGES[
        item.recommendation_id
      ] || null
    );
  };

  const getSavedOutfitItems = (
    item: SavedOutfit
  ) => {
    if (!Array.isArray(item.items)) {
      return [];
    }

    const priority: Record<
      string,
      number
    > = {
      Outerwear: 1,
      Jackets: 1,
      Jacket: 1,
      Tops: 2,
      Top: 2,
      Dresses: 2,
      Dress: 2,
      Bottoms: 3,
      Bottom: 3,
      Shoes: 4,
      Shoe: 4,
    };

    return [...item.items]
      .filter(
        (savedItem) =>
          Number.isInteger(
            savedItem.item_id
          ) &&
          savedItem.item_id > 0
      )
      .sort(
        (left, right) =>
          (
            priority[
              left.category
            ] || 99
          ) -
          (
            priority[
              right.category
            ] || 99
          )
      );
  };

  const handleSavedTryOnPress = (
    session: SavedTryOn
  ) => {
    if (
      !session.result_image
    ) {
      Alert.alert(
        "Saved Try-On Unavailable",
        "This saved try-on result no longer has an image."
      );
      return;
    }

    const normalizedItems =
      Array.isArray(
        session.selected_items
      )
        ? session.selected_items.map(
            normalizeSelectedItem
          )
        : [];

    currentSessionIdRef.current =
      session.session_id;

    setCurrentSessionId(
      session.session_id
    );
    setSelectedItems(
      normalizedItems
    );
    setTryOnResultImage(
      session.result_image
    );
    setPickedImage(null);
    setTemporaryUploads([]);
    setUploadedSavedTargets({});
    setSelectedSavedOutfitId(null);
    setSavedOutfitPreview(null);
    setCurrentIsSaved(
      Boolean(
        session.is_saved
      )
    );
    setViewingSavedSession(true);
    setViewingHistorySession(true);
    setActiveSource(null);
  };

  const handleSavedOutfitPress = async (item: SavedOutfit) => {
    // Tapping the active saved outfit again removes its loaded garments.
    if (selectedSavedOutfitId === item.saved_outfit_id) {
      const categoriesToRemove: ClothingCategory[] = Array.from(
        new Set<ClothingCategory>(
          selectedItems.map(
            (selected) => selected.category
          )
        )
      );

      for (const category of categoriesToRemove) {
        await removeSelectedCategory(category);
      }

      setSelectedItems([]);
      setSelectedSavedOutfitId(null);
      setSavedOutfitPreview(null);
      setTryOnResultImage(null);
      setCurrentIsSaved(false);
      return;
    }

    try {
      setChangingSelection(true);

      const sessionId = await ensureSession();

      if (!sessionId) {
        return;
      }

      const token = await getToken();

      if (!token) {
        return;
      }

      const response = await fetch(
        `${API_URL}/api/tryon/${sessionId}/saved-outfit/${item.saved_outfit_id}`,
        {
          method: "POST",
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        Alert.alert(
          "Cannot Try On Saved Outfit",
          data?.error ||
          "This saved outfit could not be loaded for Virtual Try-On."
        );
        return;
      }

      const appliedItems =
        Array.isArray(
          data?.selected_items
        )
          ? data.selected_items.map(
              normalizeSelectedItem
            )
          : [];

      if (appliedItems.length === 0) {
        Alert.alert(
          "No Try-On Items",
          "This saved outfit does not contain usable wardrobe items."
        );
        return;
      }

      setSelectedItems(
        appliedItems
      );
      setSelectedSavedOutfitId(
        item.saved_outfit_id
      );

      // Keep the generated avatar on stage. The saved outfit is now represented
      // by actual selected garments and will be rendered by FitRoom/FASHN.
      setSavedOutfitPreview(null);
      setTryOnResultImage(null);
      setPickedImage(null);
      setTemporaryUploads([]);
      setUploadedSavedTargets({});
      setCurrentIsSaved(false);
      setViewingSavedSession(false);
      setViewingHistorySession(false);
      setActiveSource("wardrobe");
    } catch (error) {
      console.error(
        "Apply saved outfit error:",
        error
      );

      Alert.alert(
        "Cannot Try On Saved Outfit",
        "Could not connect to the server."
      );
    } finally {
      setChangingSelection(false);
    }
  };

  // =========================================================
  // IMAGE UPLOAD
  // =========================================================

  const uploadTryOnImage = async (
    localUri: string
  ): Promise<{
    imageUrl: string;
    suggestedAttributes: any;
  } | null> => {
    try {
      setUploadingImage(true);

      const token = await getToken();

      if (!token) return null;

      const data = await uploadImageFile(
        `${API_URL}/api/upload/tryon`,
        localUri,
        token,
        "image"
      );

      const imageUrl =
        data?.uploaded_image ||
        data?.image_url ||
        data?.url ||
        data?.publicUrl ||
        data?.public_url ||
        null;

      if (!imageUrl) {
        throw new Error(
          "The clothing image uploaded, but no image URL was returned."
        );
      }

      return {
        imageUrl,
        suggestedAttributes:
          data?.suggested_attributes ||
          null,
      };
    } catch (error) {
      console.error(
        "Upload error:",
        error
      );

      Alert.alert(
        "Upload Failed",
        error instanceof Error
          ? error.message
          : "Could not upload this clothing image."
      );

      return null;
    } finally {
      setUploadingImage(false);
    }
  };

  const processUploadedImage = async (
    localUri: string
  ) => {
    setSavedOutfitPreview(null);
    setPickedImage(null);
    setTryOnResultImage(null);
    setCurrentIsSaved(false);
    setActiveSource(null);
    setUploadedSavedTargets({});

    const uploaded =
      await uploadTryOnImage(
        localUri
      );

    if (!uploaded) {
      return;
    }

    const attributes =
      uploaded.suggestedAttributes ||
      {};

    const detectedCategory =
      normalizeCategory(
        attributes.category ||
        attributes.predicted_category ||
        attributes.clothing_category
      );

    const subCategory =
      typeof attributes.sub_category ===
        "string"
        ? attributes.sub_category.trim()
        : typeof attributes.subcategory ===
            "string"
          ? attributes.subcategory.trim()
          : null;

    const detectedName =
      (
        typeof attributes.item_name ===
          "string" &&
        attributes.item_name.trim()
      )
        ? attributes.item_name.trim()
        : subCategory ||
          "Uploaded clothing";

    const detectedColor =
      typeof attributes.primary_color ===
        "string"
        ? attributes.primary_color.trim()
        : typeof attributes.color ===
            "string"
          ? attributes.color.trim()
          : null;

    const nextDraft: TemporaryUploadDraft = {
      imageUrl:
        uploaded.imageUrl,
      category:
        detectedCategory,
      itemName:
        detectedName,
      subCategory:
        subCategory || null,
      color:
        detectedColor &&
        detectedColor.toLowerCase() !==
          "unknown"
          ? detectedColor
          : null,
      pattern:
        typeof attributes.pattern ===
          "string"
          ? attributes.pattern.trim()
          : null,
      material:
        typeof attributes.material ===
          "string"
          ? attributes.material.trim()
          : null,
      season:
        Array.isArray(
          attributes.season_tags
        )
          ? attributes.season_tags
              .filter(
                (value: unknown) =>
                  typeof value ===
                    "string"
              )
              .join(", ")
          : null,
    };

    setTemporaryUploads(
      (previous) => [
        ...previous.filter(
          (draft) =>
            draft.imageUrl !==
            nextDraft.imageUrl
        ),
        nextDraft,
      ]
    );;
  };

  const isTemporaryUploadSelected = (
    upload: TemporaryUploadDraft
  ) => {
    return selectedItems.some(
      (item) =>
        item.source_type ===
          "upload" &&
        item.image_url ===
          upload.imageUrl
    );
  };

  const updateTemporaryUploadCategory = (
    imageUrl: string,
    category: ClothingCategory
  ) => {
    setTemporaryUploads(
      (previous) =>
        previous.map(
          (draft) =>
            draft.imageUrl ===
            imageUrl
              ? {
                  ...draft,
                  category,
                }
              : draft
        )
    );
  };

  const chooseTemporaryUploadCategory = (
    upload: TemporaryUploadDraft
  ) => {
    if (
      isTemporaryUploadSelected(
        upload
      )
    ) {
      return;
    }

    Alert.alert(
      "Clothing Category",
      "Choose the category for this uploaded item.",
      [
        ...TRYON_CATEGORIES.map(
          (category) => ({
            text: category,
            onPress: () =>
              updateTemporaryUploadCategory(
                upload.imageUrl,
                category
              ),
          })
        ),
        {
          text: "Cancel",
          style: "cancel" as const,
        },
      ]
    );
  };

  const handleAddUploadedItem = async (
    upload: TemporaryUploadDraft
  ) => {
    if (!upload.category) {
      Alert.alert(
        "Choose a Category",
        "Select the clothing category before adding this item to Virtual Try-On."
      );
      return;
    }

    if (
      isCategoryUnavailable(
        upload.category,
        false
      )
    ) {
      Alert.alert(
        "Category Already Used",
        `Only one item per category can be selected. Remove the existing ${upload.category} item first.`
      );
      return;
    }

    await addSelectedItem({
      sourceType: "upload",
      sourceItemId: null,
      category:
        upload.category,
      itemName:
        upload.itemName,
      imageUrl:
        upload.imageUrl,
    });
  };

  const discardTemporaryUpload = async (
    upload: TemporaryUploadDraft
  ) => {
    if (
      isTemporaryUploadSelected(
        upload
      ) &&
      upload.category
    ) {
      await removeSelectedCategory(
        upload.category
      );
    }

    setTemporaryUploads(
      (previous) =>
        previous.filter(
          (draft) =>
            draft.imageUrl !==
            upload.imageUrl
        )
    );
  };

  const handleTakePhoto = async () => {
    const permission =
      await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission Required",
        "Camera permission is required."
      );

      return;
    }

    const result =
      await ImagePicker.launchCameraAsync({
        quality: 0.9,
        allowsEditing: false,
      });

    if (result.canceled) return;

    await processUploadedImage(
      result.assets[0].uri
    );
  };

  const handleChoosePhoto = async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission Required",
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

    if (result.canceled) return;

    await processUploadedImage(
      result.assets[0].uri
    );
  };

  const handleUploadPress = () => {
    Alert.alert(
      "Upload Photo",
      "Choose an option",
      [
        {
          text: "Take Photo",
          onPress: handleTakePhoto,
        },
        {
          text: "Choose from Library",
          onPress: handleChoosePhoto,
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ]
    );
  };

  const startNewTryOn = () => {
    currentSessionIdRef.current = null;
    setCurrentSessionId(null);
    setSelectedItems([]);
    setTryOnResultImage(null);
    setPickedImage(null);
    setTemporaryUploads([]);
    setUploadedSavedTargets({});
    setSavedOutfitPreview(null);
    setSelectedSavedOutfitId(null);
    setCurrentIsSaved(false);
    setViewingSavedSession(false);
    setViewingHistorySession(false);
    setActiveSource("wardrobe");
  };

  // =========================================================
  // SOURCE PANEL
  // =========================================================

  const toggleSource = (
    source: SourcePanel
  ) => {
    setActiveSource((previous) =>
      previous === source
        ? null
        : source
    );
  };

  const isBusy =
    changingSelection ||
    creatingSession ||
    checkingResult ||
    savingOutfit ||
    uploadingImage ||
    savingUploadedTarget !== null;

  const savedOutfitLocked =
    selectedSavedOutfitId !== null;

  const selectedUploadedItems =
    selectedItems.filter(
      (item) =>
        item.source_type ===
        "upload"
    );

  // =========================================================
  // UI
  // =========================================================

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      <View style={styles.header}>
        <View style={styles.headerSide} />

        <Text style={styles.headerTitle}>
          Digital Fitting
        </Text>

        <View style={styles.headerSide} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          styles.scrollContent
        }
      >
        {/* PREVIEW */}

        <View style={styles.stage}>
          {tryOnResultImage ? (
            <CachedRemoteImage
              source={{
                uri: tryOnResultImage,
              }}
              style={styles.stageImage}
              resizeMode="contain"
            />
          ) : savedOutfitPreview ? (
            <CachedRemoteImage
              source={savedOutfitPreview}
              style={styles.stageImage}
              resizeMode="contain"
            />
          ) : pickedImage ? (
            <CachedRemoteImage
              source={{
                uri: pickedImage,
              }}
              style={styles.stageImage}
              resizeMode="contain"
            />
          ) : userAvatar ? (
            <CachedRemoteImage
              source={{
                uri: userAvatar,
              }}
              style={styles.stageImage}
              resizeMode="contain"
            />
          ) : (
            <View
              style={
                styles.avatarPlaceholder
              }
            >
              <Ionicons
                name="person-outline"
                size={78}
                color={FASHION_THEME.softText}
              />

              <Text
                style={
                  styles.placeholderText
                }
              >
                Avatar / Try-On Preview
              </Text>
            </View>
          )}

          <View
            style={styles.sourcePill}
          >
            <TouchableOpacity
              style={[
                styles.sourceIcon,
                savedOutfitLocked &&
                styles.sourceIconDisabled,
              ]}
              onPress={handleUploadPress}
              disabled={
                isBusy ||
                savedOutfitLocked ||
                viewingHistorySession
              }
            >
              <Ionicons
                name="camera-outline"
                size={21}
                color={FASHION_THEME.onPrimary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sourceIcon,
                activeSource ===
                "wishlist" &&
                styles.sourceIconActive,
                savedOutfitLocked &&
                styles.sourceIconDisabled,
              ]}
              onPress={() =>
                toggleSource("wishlist")
              }
              disabled={
                savedOutfitLocked ||
                viewingHistorySession
              }
            >
              <Ionicons
                name="cart-outline"
                size={21}
                color={FASHION_THEME.onPrimary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sourceIcon,
                activeSource ===
                "wardrobe" &&
                styles.sourceIconActive,
                savedOutfitLocked &&
                styles.sourceIconDisabled,
              ]}
              onPress={() =>
                toggleSource("wardrobe")
              }
              disabled={
                savedOutfitLocked ||
                viewingHistorySession
              }
            >
              <Ionicons
                name="shirt-outline"
                size={21}
                color={FASHION_THEME.onPrimary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {selectedItems.length >
          0 &&
          !viewingHistorySession &&
          (!tryOnResultImage ||
            checkingResult) && (
            <View
              style={
                styles.tryOnActionPanel
              }
            >
              <TouchableOpacity
                style={[
                  styles.tryOnButton,
                  isBusy &&
                    styles.tryOnButtonDisabled,
                ]}
                onPress={
                  handleGenerateTryOn
                }
                disabled={isBusy}
              >
                {checkingResult ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      FASHION_THEME.onPrimary
                    }
                  />
                ) : (
                  <Ionicons
                    name="sparkles-outline"
                    size={18}
                    color={
                      FASHION_THEME.onPrimary
                    }
                  />
                )}

                <Text
                  style={
                    styles.tryOnButtonText
                  }
                >
                  {checkingResult
                    ? `Generating · ${tryOnProgress}%`
                    : "Generate Virtual Try-On"}
                </Text>
              </TouchableOpacity>

              {checkingResult && (
                <View
                  style={
                    styles.progressCard
                  }
                >
                  <View
                    style={
                      styles.progressHeader
                    }
                  >
                    <Text
                      style={
                        styles.progressTitle
                      }
                    >
                      {
                        tryOnProgressLabel
                      }
                    </Text>

                    <Text
                      style={
                        styles.progressPercent
                      }
                    >
                      {tryOnProgress}%
                    </Text>
                  </View>

                  <View
                    style={
                      styles.progressTrack
                    }
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width:
                            `${tryOnProgress}%`,
                        },
                      ]}
                    />
                  </View>

                  <Text
                    style={
                      styles.progressHint
                    }
                  >
                    Estimated progress while the try-on service prepares your result.
                  </Text>
                </View>
              )}
            </View>
          )}

        {/* TEMPORARY UPLOADS */}

        {temporaryUploads.length >
          0 &&
          !viewingHistorySession && (
            <View
              style={
                styles.uploadDraftSection
              }
            >
              <Text
                style={
                  styles.uploadDraftSectionTitle
                }
              >
                Uploaded Clothing
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={
                  false
                }
                contentContainerStyle={
                  styles.uploadDraftList
                }
              >
                {temporaryUploads.map(
                  (upload) => {
                    const selected =
                      isTemporaryUploadSelected(
                        upload
                      );

                    return (
                      <View
                        key={
                          upload.imageUrl
                        }
                        style={
                          styles.uploadDraftCard
                        }
                      >
                        <View
                          style={
                            styles.uploadDraftHeader
                          }
                        >
                          <CachedRemoteImage
                            source={{
                              uri: upload.imageUrl,
                            }}
                            style={
                              styles.uploadDraftImage
                            }
                            resizeMode="contain"
                          />

                          <View
                            style={
                              styles.uploadDraftInfo
                            }
                          >
                            <Text
                              style={
                                styles.uploadDraftLabel
                              }
                            >
                              Uploaded Item
                            </Text>

                            <Text
                              style={
                                styles.uploadDraftName
                              }
                              numberOfLines={
                                2
                              }
                            >
                              {
                                upload.itemName
                              }
                            </Text>

                            <Text
                              style={
                                styles.uploadDraftHint
                              }
                              numberOfLines={
                                2
                              }
                            >
                              {upload.category
                                ? `AI detected ${upload.category}.`
                                : "Choose a category before trying it on."}
                            </Text>
                          </View>

                          <TouchableOpacity
                            style={
                              styles.uploadDiscardButton
                            }
                            onPress={() =>
                              void discardTemporaryUpload(
                                upload
                              )
                            }
                            disabled={
                              isBusy
                            }
                          >
                            <Ionicons
                              name="close"
                              size={18}
                              color={FASHION_THEME.muted}
                            />
                          </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                          style={[
                            styles.uploadCategoryButton,
                            upload.category &&
                            styles.uploadCategoryButtonSelected,
                          ]}
                          onPress={() =>
                            chooseTemporaryUploadCategory(
                              upload
                            )
                          }
                          disabled={
                            isBusy ||
                            selected
                          }
                        >
                          <Ionicons
                            name="pricetag-outline"
                            size={15}
                            color={
                              upload.category
                                ? FASHION_THEME.onPrimary
                                : FASHION_THEME.text
                            }
                          />

                          <Text
                            style={[
                              styles.uploadCategoryButtonText,
                              upload.category &&
                              styles.uploadCategoryButtonTextSelected,
                            ]}
                          >
                            {upload.category ||
                              "Choose Category"}
                          </Text>

                          {!selected && (
                            <Ionicons
                              name="chevron-down"
                              size={14}
                              color={
                                upload.category
                                  ? FASHION_THEME.onPrimary
                                  : FASHION_THEME.muted
                              }
                            />
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.uploadAddButton,
                            (
                              !upload.category ||
                              selected ||
                              isBusy
                            ) &&
                            styles.tryOnButtonDisabled,
                          ]}
                          onPress={() =>
                            void handleAddUploadedItem(
                              upload
                            )
                          }
                          disabled={
                            !upload.category ||
                            selected ||
                            isBusy
                          }
                        >
                          <Ionicons
                            name={
                              selected
                                ? "checkmark-circle-outline"
                                : "add-circle-outline"
                            }
                            size={18}
                            color={FASHION_THEME.onPrimary}
                          />

                          <Text
                            style={
                              styles.uploadAddButtonText
                            }
                          >
                            {selected
                              ? "Added to Try-On"
                              : "Add to Try-On"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  }
                )}
              </ScrollView>
            </View>
          )}

        {/* SELECTED OUTFIT */}

        {selectedItems.length > 0 && (
          <View
            style={
              styles.selectedSection
            }
          >
            <Text
              style={
                styles.selectedTitle
              }
            >
              Selected Outfit
            </Text>

            <View
              style={
                styles.selectedSummary
              }
            >
              {selectedItems.map(
                (item) => (
                  <TouchableOpacity
                    key={
                      item.tryon_selected_item_id
                    }
                    style={
                      styles.selectedChip
                    }
                    onPress={() =>
                      removeSelectedCategory(
                        item.category
                      )
                    }
                    disabled={
                      isBusy ||
                      viewingHistorySession
                    }
                  >
                    <Text
                      style={
                        styles.selectedChipText
                      }
                    >
                      {item.category}
                    </Text>

                    <Ionicons
                      name="close"
                      size={13}
                      color={FASHION_THEME.onPrimary}
                    />
                  </TouchableOpacity>
                )
              )}
            </View>
          </View>
        )}

        {/* RESULT ACTIONS */}

        {tryOnResultImage && (
          <View
            style={
              styles.resultActions
            }
          >
            {!viewingHistorySession && (
              <TouchableOpacity
                style={
                  styles.secondaryButton
                }
                onPress={
                handleGenerateTryOn
              }
                disabled={isBusy}
              >
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={FASHION_THEME.text}
                />

                <Text
                  style={
                    styles.secondaryButtonText
                  }
                >
                  Try Again
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.saveResultButton,
                currentIsSaved &&
                styles.savedButton,
              ]}
              onPress={
                handleSaveTryOn
              }
              disabled={
                isBusy
              }
            >
              <Ionicons
                name={
                  currentIsSaved
                    ? "bookmark"
                    : "bookmark-outline"
                }
                size={18}
                color={FASHION_THEME.onPrimary}
              />

              <Text
                style={
                  styles.saveResultButtonText
                }
              >
                {savingOutfit
                  ? "Updating..."
                  : currentIsSaved
                    ? "Unsave"
                    : "Save"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {tryOnResultImage &&
          selectedUploadedItems.length > 0 && (
            <View
              style={
                styles.uploadSaveSection
              }
            >
              <Text
                style={
                  styles.uploadSaveTitle
                }
              >
                Keep uploaded items?
              </Text>

              <Text
                style={
                  styles.uploadSaveHint
                }
              >
                Save only the clothing items you want in your permanent collection.
              </Text>

              {selectedUploadedItems.map(
                (uploadedItem) => {
                  const imageKey =
                    uploadedItem.image_url ||
                    `upload-${uploadedItem.tryon_selected_item_id}`;

                  const savedState =
                    uploadedItem.image_url
                      ? uploadedSavedTargets[
                          uploadedItem.image_url
                        ] || {}
                      : {};

                  const wardrobeSavingKey =
                    uploadedItem.image_url
                      ? `wardrobe:${uploadedItem.image_url}`
                      : "";

                  const wishlistSavingKey =
                    uploadedItem.image_url
                      ? `wishlist:${uploadedItem.image_url}`
                      : "";

                  return (
                    <View
                      key={
                        imageKey
                      }
                      style={
                        styles.uploadSaveItem
                      }
                    >
                      <View
                        style={
                          styles.uploadSaveItemHeader
                        }
                      >
                        {uploadedItem.image_url && (
                          <CachedRemoteImage
                            source={{
                              uri: uploadedItem.image_url,
                            }}
                            style={
                              styles.uploadSaveItemImage
                            }
                            resizeMode="contain"
                          />
                        )}

                        <View
                          style={{
                            flex: 1,
                          }}
                        >
                          <Text
                            style={
                              styles.uploadSaveItemName
                            }
                            numberOfLines={1}
                          >
                            {uploadedItem.item_name ||
                              uploadedItem.category}
                          </Text>

                          <Text
                            style={
                              styles.uploadSaveItemCategory
                            }
                          >
                            {
                              uploadedItem.category
                            }
                          </Text>
                        </View>
                      </View>

                      <View
                        style={
                          styles.uploadSaveActions
                        }
                      >
                        <TouchableOpacity
                          style={[
                            styles.uploadSaveTargetButton,
                            savedState.wardrobe &&
                            styles.uploadSaveTargetButtonDone,
                          ]}
                          onPress={() =>
                            handleSaveUploadedItem(
                              "wardrobe",
                              uploadedItem
                            )
                          }
                          disabled={
                            isBusy ||
                            Boolean(
                              savedState.wardrobe
                            )
                          }
                        >
                          <Ionicons
                            name={
                              savedState.wardrobe
                                ? "checkmark-circle"
                                : "file-tray-stacked-outline"
                            }
                            size={17}
                            color={FASHION_THEME.text}
                          />

                          <Text
                            style={
                              styles.uploadSaveTargetText
                            }
                          >
                            {savingUploadedTarget ===
                            wardrobeSavingKey
                              ? "Saving..."
                              : savedState.wardrobe
                                ? "In Wardrobe"
                                : "Save to Wardrobe"}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.uploadSaveTargetButton,
                            savedState.wishlist &&
                            styles.uploadSaveTargetButtonDone,
                          ]}
                          onPress={() =>
                            handleSaveUploadedItem(
                              "wishlist",
                              uploadedItem
                            )
                          }
                          disabled={
                            isBusy ||
                            Boolean(
                              savedState.wishlist
                            )
                          }
                        >
                          <Ionicons
                            name={
                              savedState.wishlist
                                ? "checkmark-circle"
                                : "star-outline"
                            }
                            size={17}
                            color={FASHION_THEME.text}
                          />

                          <Text
                            style={
                              styles.uploadSaveTargetText
                            }
                          >
                            {savingUploadedTarget ===
                            wishlistSavingKey
                              ? "Saving..."
                              : savedState.wishlist
                                ? "In Cart"
                                : "Add to Cart"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                }
              )}
            </View>
          )}

        {viewingHistorySession && (
          <TouchableOpacity
            style={styles.tryOnButton}
            onPress={startNewTryOn}
            activeOpacity={0.88}
          >
            <Ionicons
              name="add-circle-outline"
              size={18}
              color={FASHION_THEME.onPrimary}
            />
            <Text style={styles.tryOnButtonText}>
              Start New Try-On
            </Text>
          </TouchableOpacity>
        )}

        {/* WARDROBE */}

        {activeSource ===
          "wardrobe" && (
            <View
              style={styles.section}
            >
              <Text
                style={
                  styles.sectionTitle
                }
              >
                Wardrobe
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={
                  false
                }
                contentContainerStyle={
                  styles.filterRow
                }
              >
                {CATEGORIES.map(
                  (category) => (
                    <TouchableOpacity
                      key={category}
                      style={[
                        styles.filterChip,
                        wardrobeFilter ===
                        category &&
                        styles.filterChipActive,
                      ]}
                      onPress={() =>
                        setWardrobeFilter(
                          category
                        )
                      }
                    >
                      <Text
                        style={[
                          styles.filterText,
                          wardrobeFilter ===
                          category &&
                          styles.filterTextActive,
                        ]}
                      >
                        {category}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </ScrollView>

              {wardrobeLoading ? (
                <Text
                  style={
                    styles.emptyText
                  }
                >
                  Loading wardrobe...
                </Text>
              ) : filteredWardrobeItems.length ===
                0 ? (
                <Text
                  style={
                    styles.emptyText
                  }
                >
                  No wardrobe items in
                  this category.
                </Text>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={
                    false
                  }
                >
                  {filteredWardrobeItems.map(
                    (item) => {
                      const category =
                        getWardrobeCategory(
                          item
                        );

                      const selected =
                        isWardrobeItemSelected(
                          item
                        );

                      const disabled =
                        savedOutfitLocked ||
                        isCategoryUnavailable(
                          category,
                          selected
                        );

                      return (
                        <TouchableOpacity
                          key={
                            item.item_id
                          }
                          style={[
                            styles.itemCard,
                            selected &&
                            styles.itemCardSelected,
                            disabled &&
                            styles.itemCardDisabled,
                          ]}
                          disabled={disabled}
                          onPress={() =>
                            handleWardrobeItemPress(
                              item
                            )
                          }
                        >
                          <View
                            style={
                              styles.itemImageWrapper
                            }
                          >
                            {isRemoteImage(
                              item.image_url
                            ) ? (
                              <CachedRemoteImage
                                source={{
                                  uri:
                                    item.image_url!,
                                }}
                                style={
                                  styles.itemImage
                                }
                              />
                            ) : (
                              <View
                                style={[
                                  styles.itemImage,
                                  styles.imagePlaceholder,
                                ]}
                              >
                                <Ionicons
                                  name="shirt-outline"
                                  size={30}
                                  color={FASHION_THEME.softText}
                                />
                              </View>
                            )}

                            {selected && (
                              <View
                                style={
                                  styles.selectedBadge
                                }
                              >
                                <Ionicons
                                  name="checkmark"
                                  size={16}
                                  color={FASHION_THEME.onPrimary}
                                />
                              </View>
                            )}
                          </View>

                          <Text
                            style={
                              styles.itemName
                            }
                            numberOfLines={
                              1
                            }
                          >
                            {
                              item.item_name
                            }
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                  )}
                </ScrollView>
              )}
            </View>
          )}

        {/* WISHLIST */}

        {activeSource ===
          "wishlist" && (
            <View
              style={styles.section}
            >
              <Text
                style={
                  styles.sectionTitle
                }
              >
                Cart
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={
                  false
                }
                contentContainerStyle={
                  styles.filterRow
                }
              >
                {CATEGORIES.map(
                  (category) => (
                    <TouchableOpacity
                      key={category}
                      style={[
                        styles.filterChip,
                        wishlistFilter ===
                        category &&
                        styles.filterChipActive,
                      ]}
                      onPress={() =>
                        setWishlistFilter(
                          category
                        )
                      }
                    >
                      <Text
                        style={[
                          styles.filterText,
                          wishlistFilter ===
                          category &&
                          styles.filterTextActive,
                        ]}
                      >
                        {category}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </ScrollView>

              {wishlistLoading ? (
                <Text
                  style={
                    styles.emptyText
                  }
                >
                  Loading cart...
                </Text>
              ) : filteredWishlistItems.length ===
                0 ? (
                <Text
                  style={
                    styles.emptyText
                  }
                >
                  No cart items in
                  this category yet.
                </Text>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={
                    false
                  }
                >
                  {filteredWishlistItems.map(
                    (item) => {
                      const category =
                        getWishlistCategory(
                          item
                        );

                      const selected =
                        isWishlistItemSelected(
                          item
                        );

                      const disabled =
                        savedOutfitLocked ||
                        isCategoryUnavailable(
                          category,
                          selected
                        );

                      return (
                        <TouchableOpacity
                          key={
                            item.wishlist_id
                          }
                          style={[
                            styles.itemCard,
                            selected &&
                            styles.itemCardSelected,
                            disabled &&
                            styles.itemCardDisabled,
                          ]}
                          disabled={disabled}
                          onPress={() =>
                            handleWishlistItemPress(
                              item
                            )
                          }
                        >
                          <View
                            style={
                              styles.itemImageWrapper
                            }
                          >
                            {isRemoteImage(
                              item.image_url
                            ) ? (
                              <CachedRemoteImage
                                source={{
                                  uri:
                                    item.image_url!,
                                }}
                                style={
                                  styles.itemImage
                                }
                              />
                            ) : (
                              <View
                                style={[
                                  styles.itemImage,
                                  styles.imagePlaceholder,
                                ]}
                              >
                                <Ionicons
                                  name="heart-outline"
                                  size={30}
                                  color={FASHION_THEME.softText}
                                />
                              </View>
                            )}

                            {selected && (
                              <View
                                style={
                                  styles.selectedBadge
                                }
                              >
                                <Ionicons
                                  name="checkmark"
                                  size={16}
                                  color={FASHION_THEME.onPrimary}
                                />
                              </View>
                            )}

                            {!category && (
                              <View
                                style={
                                  styles.aiBadge
                                }
                              >
                                <Text
                                  style={
                                    styles.aiBadgeText
                                  }
                                >
                                  AI
                                </Text>
                              </View>
                            )}
                          </View>

                          <Text
                            style={
                              styles.itemName
                            }
                            numberOfLines={
                              1
                            }
                          >
                            {
                              item.item_name
                            }
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                  )}
                </ScrollView>
              )}
            </View>
          )}

        {/* SAVED */}

      </ScrollView>
      <View style={styles.tabBarWrap}>
        <BottomTabBar active="tryon" />
      </View>
    </SafeAreaView>
  );
}

// ===========================================================
// STYLES
// ===========================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.pageBackground,
    paddingHorizontal: 16,
  },

  scrollContent: {
    paddingBottom: 24,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },

  tabBarWrap: {
    marginHorizontal: -16,
  },

  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  title: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  headerSide: {
    width: 44,
    height: 44,
  },

  stage: {
    marginTop: 12,
    height: 600,
    borderRadius: 22,
    backgroundColor: FASHION_THEME.surfaceMuted,
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  stageImage: {
    width: "100%",
    height: "100%",
  },

  avatarPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  placeholderText: {
    marginTop: 10,
    color: FASHION_THEME.softText,
    fontSize: 13,
  },

  sourcePill: {
    position: "absolute",
    top: 12,
    right: 0,
    backgroundColor: FASHION_THEME.primaryOverlay,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 14,
  },

  sourceIcon: {
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    borderRadius: 999,
  },

  sourceIconActive: {
    backgroundColor: FASHION_THEME.accentTranslucent,
  },

  sourceIconDisabled: {
    opacity: 0.35,
  },

  uploadDraftSection: {
    marginTop: 14,
  },

  uploadDraftSectionTitle: {
    marginBottom: 8,
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  uploadDraftList: {
    gap: 10,
    paddingRight: 8,
  },

  uploadDraftCard: {
    width: 270,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    borderRadius: 16,
    padding: 12,
    backgroundColor: FASHION_THEME.surface,
  },

  uploadDraftHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  uploadDraftImage: {
    width: 72,
    height: 88,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.background,
  },

  uploadDraftInfo: {
    flex: 1,
  },

  uploadDraftLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.muted,
    textTransform: "uppercase",
  },

  uploadDraftName: {
    marginTop: 3,
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  uploadDraftHint: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 15,
    color: FASHION_THEME.muted,
  },

  uploadDiscardButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  uploadCategoryButton: {
    marginTop: 12,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.surfaceMuted,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  uploadCategoryButtonSelected: {
    backgroundColor: FASHION_THEME.accent,
  },

  uploadCategoryButtonText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  uploadCategoryButtonTextSelected: {
    color: FASHION_THEME.onPrimary,
  },

  uploadAddButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primary,
  },

  uploadAddButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 12,
    fontWeight: "700",
  },

  selectedSection: {
    marginTop: 14,
  },

  selectedTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
    marginBottom: 8,
  },

  selectedSummary: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },

  selectedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: FASHION_THEME.primary,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },

  selectedChipText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 11,
    fontWeight: "600",
  },

  tryOnActionPanel: {
    marginTop: 12,
  },

  tryOnButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primary,
    shadowColor: FASHION_THEME.primaryDark,
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 3,
  },

  tryOnButtonDisabled: {
    opacity: 0.5,
  },

  tryOnButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 14,
    fontWeight: "700",
  },

  progressCard: {
    marginTop: 10,
    padding: 13,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },

  progressTitle: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  progressPercent: {
    fontSize: 11,
    fontWeight: "800",
    color: FASHION_THEME.primaryDark,
  },

  progressTrack: {
    marginTop: 9,
    height: 8,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primarySoft,
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: FASHION_THEME.accent,
  },

  progressHint: {
    marginTop: 7,
    fontSize: 9,
    lineHeight: 13,
    color: FASHION_THEME.muted,
  },

  resultActions: {
    marginTop: 14,
    flexDirection: "row",
    gap: 10,
  },

  uploadSaveSection: {
    marginTop: 14,
    padding: 12,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.background,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  uploadSaveTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  uploadSaveHint: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 15,
    color: FASHION_THEME.muted,
  },

  uploadSaveItem: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: FASHION_THEME.border,
  },

  uploadSaveItemHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  uploadSaveItemImage: {
    width: 46,
    height: 54,
    borderRadius: 8,
    backgroundColor: FASHION_THEME.surface,
  },

  uploadSaveItemName: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  uploadSaveItemCategory: {
    marginTop: 2,
    fontSize: 10,
    color: FASHION_THEME.muted,
  },

  uploadSaveActions: {
    marginTop: 10,
    flexDirection: "row",
    gap: 8,
  },

  uploadSaveTargetButton: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  uploadSaveTargetButtonDone: {
    backgroundColor: FASHION_THEME.successSoft,
    borderColor: FASHION_THEME.success,
  },

  uploadSaveTargetText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.text,
    textAlign: "center",
  },

  secondaryButton: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    paddingVertical: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  secondaryButtonText: {
    color: FASHION_THEME.primaryDark,
    fontSize: 13,
    fontWeight: "700",
  },

  saveResultButton: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primary,
  },

  saveResultButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },

  savedButton: {
    backgroundColor: FASHION_THEME.success,
  },

  section: {
    marginTop: 18,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
    marginBottom: 8,
  },

  savedSegmentedControl: {
    flexDirection: "row",
    gap: 6,
    padding: 4,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.surfaceMuted,
    marginBottom: 12,
  },

  savedSegmentButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    paddingHorizontal: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  savedSegmentButtonActive: {
    backgroundColor: FASHION_THEME.primary,
  },

  savedSegmentText: {
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.muted,
  },

  savedSegmentTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  savedCountBadge: {
    minWidth: 19,
    height: 19,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  savedCountBadgeActive: {
    backgroundColor: FASHION_THEME.onPrimarySubtle,
  },

  savedCountBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: FASHION_THEME.muted,
  },

  savedCountBadgeTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  savedCompactRow: {
    gap: 10,
    paddingRight: 8,
  },

  savedCompactCard: {
    width: 150,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    overflow: "hidden",
  },

  savedCompactCardSelected: {
    borderColor: FASHION_THEME.primary,
    borderWidth: 2,
  },

  savedCompactVisual: {
    width: "100%",
    height: 155,
    backgroundColor: FASHION_THEME.background,
    position: "relative",
    overflow: "hidden",
  },

  savedCompactImage: {
    width: "100%",
    height: "100%",
    backgroundColor: FASHION_THEME.background,
  },

  savedCompactOutfitGrid: {
    width: "100%",
    height: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: FASHION_THEME.background,
  },

  savedCompactOutfitTile: {
    width: "50%",
    height: "50%",
    padding: 3,
    borderWidth: 0.5,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  savedCompactOutfitImage: {
    width: "100%",
    height: "100%",
  },

  savedTypeBadge: {
    position: "absolute",
    left: 8,
    bottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primaryOverlay,
  },

  savedOutfitTypeBadge: {
    backgroundColor: FASHION_THEME.accentOverlay,
  },

  savedTypeBadgeText: {
    fontSize: 8,
    fontWeight: "800",
    color: FASHION_THEME.onPrimary,
    letterSpacing: 0.3,
  },

  savedSelectedBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  savedCompactBody: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
  },

  savedCompactTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  savedCompactMeta: {
    marginTop: 4,
    fontSize: 9,
    fontWeight: "600",
    color: FASHION_THEME.muted,
  },

  savedEmptyState: {
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: FASHION_THEME.background,
    paddingHorizontal: 18,
  },

  savedEmptyTitle: {
    marginTop: 7,
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  savedEmptyText: {
    marginTop: 4,
    fontSize: 10,
    lineHeight: 14,
    color: FASHION_THEME.softText,
    textAlign: "center",
  },

  filterRow: {
    gap: 8,
    paddingBottom: 12,
  },

  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: FASHION_THEME.surfaceMuted,
    borderRadius: 999,
  },

  filterChipActive: {
    backgroundColor: FASHION_THEME.primary,
  },

  filterText: {
    fontSize: 12,
    color: FASHION_THEME.muted,
    fontWeight: "600",
  },

  filterTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  itemCard: {
    width: 100,
    marginRight: 12,
    borderRadius: 14,
  },

  itemCardSelected: {
    borderWidth: 2,
    borderColor: FASHION_THEME.primary,
    padding: 2,
  },

  itemCardDisabled: {
    opacity: 0.55,
  },

  itemImageWrapper: {
    position: "relative",
  },

  itemImage: {
    width: 100,
    height: 120,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },

  selectedBadge: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  aiBadge: {
    position: "absolute",
    top: 7,
    left: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: FASHION_THEME.overlayStrong,
    borderRadius: 999,
  },

  aiBadgeText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 9,
    fontWeight: "700",
  },

  itemName: {
    marginTop: 6,
    color: FASHION_THEME.text,
    fontSize: 11,
    fontWeight: "600",
  },

  emptyText: {
    color: FASHION_THEME.softText,
    fontSize: 12,
  },
  headerIcons: { flexDirection: "row", gap: 8, width: 88, justifyContent: "flex-end" },
  headerIcon: {
    width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
    backgroundColor: FASHION_THEME.surface, borderWidth: 1, borderColor: FASHION_THEME.border,
  },
});