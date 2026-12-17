// File summary: saved-outfits.tsx - Screen that shows saved outfits and lets the user reopen them or try them on.
import CachedRemoteImage from "../components/CachedRemoteImage";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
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
import { FASHION_THEME } from "../constants/fashionTheme";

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

type SavedTryOnItem = {
  tryon_selected_item_id: number;
  category: string;
  item_name?: string | null;
  image_url?: string | null;
};

type SavedTryOn = {
  session_id: number;
  result_image?: string | null;
  is_saved?: boolean;
  saved_at?: string | null;
  created_at?: string | null;
  selected_items?: SavedTryOnItem[];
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

export default function SavedOutfitsScreen() {
  const router = useRouter();

  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>([]);
  const [savedTryOns, setSavedTryOns] = useState<SavedTryOn[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [removingTryOnId, setRemovingTryOnId] =
    useState<number | null>(null);

  const [activeTab, setActiveTab] =
    useState<"tryons" | "outfits">("tryons");

  const getToken = async () => {
    return await SecureStore.getItemAsync("authToken");
  };

  const getSavedOutfitImage = (
    item: SavedOutfit
  ): ImageSourcePropType | null => {
    const imageKey = item.image_key?.trim();

    if (
      imageKey &&
      (imageKey.startsWith("http://") ||
        imageKey.startsWith("https://"))
    ) {
      return { uri: imageKey };
    }

    if (
      imageKey &&
      SAVED_OUTFIT_IMAGES[imageKey]
    ) {
      return SAVED_OUTFIT_IMAGES[imageKey];
    }

    if (
      SAVED_OUTFIT_IMAGES[item.recommendation_id]
    ) {
      return SAVED_OUTFIT_IMAGES[
        item.recommendation_id
      ];
    }

    return null;
  };

  const getOutfitItems = (
    item: SavedOutfit
  ): SavedOutfitItem[] => {
    if (!Array.isArray(item.items)) {
      return [];
    }

    const priority: Record<string, number> = {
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
          Number.isInteger(savedItem.item_id) &&
          savedItem.item_id > 0
      )
      .sort(
        (a, b) =>
          (priority[a.category] ?? 99) -
          (priority[b.category] ?? 99)
      );
  };

  const openSavedOutfitInTryOn = (
    item: SavedOutfit
  ) => {
    const wardrobeItemIds = getOutfitItems(item)
      .map((savedItem) => savedItem.item_id)
      .filter(
        (itemId) =>
          Number.isInteger(itemId) && itemId > 0
      );

    if (wardrobeItemIds.length === 0) {
      Alert.alert(
        "Outfit unavailable",
        "This older saved outfit does not contain the wardrobe item IDs needed for Try-On."
      );
      return;
    }

    router.push({
      pathname: "/tryon",
      params: {
        wardrobeItemIds: wardrobeItemIds.join(","),
        recommendationId: item.recommendation_id,
      },
    });
  };

  const openSavedTryOn = (
    session: SavedTryOn
  ) => {
    router.push({
      pathname: "/tryon",
      params: {
        tryonSessionId:
          String(
            session.session_id
          ),
      },
    });
  };

  const loadSavedOutfits = useCallback(
    async () => {
      try {
        setLoading(true);

        const token = await getToken();

        if (!token) {
          Alert.alert(
            "Login required",
            "Please log in again."
          );
          return;
        }

        const [
          savedOutfitResponse,
          savedTryOnResponse,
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
          savedOutfitData,
          savedTryOnData,
        ] = await Promise.all([
          savedOutfitResponse.json(),
          savedTryOnResponse.json(),
        ]);

        if (!savedOutfitResponse.ok) {
          throw new Error(
            savedOutfitData.error ||
            savedOutfitData.message ||
            "Failed to load saved outfits."
          );
        }

        if (!savedTryOnResponse.ok) {
          throw new Error(
            savedTryOnData.error ||
            savedTryOnData.message ||
            "Failed to load saved virtual try-ons."
          );
        }

        setSavedOutfits(
          Array.isArray(
            savedOutfitData
          )
            ? savedOutfitData
            : []
        );

        setSavedTryOns(
          Array.isArray(
            savedTryOnData
          )
            ? savedTryOnData
            : []
        );
      } catch (error) {
        console.error(
          "Saved items load error:",
          error
        );

        Alert.alert(
          "Error",
          error instanceof Error
            ? error.message
            : "Failed to load saved items."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useFocusEffect(
    useCallback(() => {
      loadSavedOutfits();
    }, [loadSavedOutfits])
  );

  const removeSavedOutfit = async (
    item: SavedOutfit
  ) => {
    try {
      setRemovingId(item.saved_outfit_id);

      const token = await getToken();

      if (!token) {
        throw new Error(
          "Please log in again."
        );
      }

      const response = await fetch(
        `${API_URL}/api/saved-outfits/${encodeURIComponent(
          item.recommendation_id
        )}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          "Failed to remove saved outfit."
        );
      }

      setSavedOutfits((previous) =>
        previous.filter(
          (saved) =>
            saved.saved_outfit_id !==
            item.saved_outfit_id
        )
      );
    } catch (error) {
      console.error(
        "Saved outfit remove error:",
        error
      );

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to remove saved outfit."
      );
    } finally {
      setRemovingId(null);
    }
  };

  const removeSavedTryOn = async (
    session: SavedTryOn
  ) => {
    try {
      setRemovingTryOnId(
        session.session_id
      );

      const token =
        await getToken();

      if (!token) {
        throw new Error(
          "Please log in again."
        );
      }

      const response =
        await fetch(
          `${API_URL}/api/tryon/${session.session_id}/unsave`,
          {
            method: "PATCH",
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

      const data =
        await response
          .json()
          .catch(
            () => ({})
          );

      if (!response.ok) {
        throw new Error(
          data.error ||
          "Failed to remove saved try-on."
        );
      }

      setSavedTryOns(
        (previous) =>
          previous.filter(
            (saved) =>
              saved.session_id !==
              session.session_id
          )
      );
    } catch (error) {
      console.error(
        "Saved try-on remove error:",
        error
      );

      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Failed to remove saved try-on."
      );
    } finally {
      setRemovingTryOnId(
        null
      );
    }
  };

  const confirmRemoveTryOn = (
    session: SavedTryOn
  ) => {
    Alert.alert(
      "Remove Saved Try-On",
      "Remove this virtual try-on from Saved Outfits?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style:
            "destructive",
          onPress: () =>
            removeSavedTryOn(
              session
            ),
        },
      ]
    );
  };

  const confirmRemove = (
    item: SavedOutfit
  ) => {
    Alert.alert(
      "Remove Saved Outfit",
      `Remove "${item.outfit_name}" from Saved Outfits?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () =>
            removeSavedOutfit(item),
        },
      ]
    );
  };

  const formatSavedDate = (
    value?: string | null
  ) => {
    if (!value) {
      return "";
    }

    const date = new Date(value);

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return "";
    }

    return date.toLocaleDateString(
      undefined,
      {
        month: "short",
        day: "numeric",
      }
    );
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={18}
            color={FASHION_THEME.text}
          />
        </TouchableOpacity>

        <Text style={styles.title}>
          Saved
        </Text>

        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator
            size="large"
            color={FASHION_THEME.text}
          />

          <Text style={styles.loadingText}>
            Loading saved outfits...
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={
            styles.content
          }
        >
          <View
            style={
              styles.segmentedControl
            }
          >
            <TouchableOpacity
              style={[
                styles.segmentButton,
                activeTab ===
                  "tryons" &&
                  styles.segmentButtonActive,
              ]}
              onPress={() =>
                setActiveTab(
                  "tryons"
                )
              }
            >
              <Ionicons
                name="sparkles-outline"
                size={16}
                color={
                  activeTab ===
                  "tryons"
                    ? FASHION_THEME.onPrimary
                    : FASHION_THEME.muted
                }
              />

              <Text
                style={[
                  styles.segmentText,
                  activeTab ===
                    "tryons" &&
                    styles.segmentTextActive,
                ]}
              >
                Virtual Try-Ons
              </Text>

              <View
                style={[
                  styles.countBadge,
                  activeTab ===
                    "tryons" &&
                    styles.countBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.countBadgeText,
                    activeTab ===
                      "tryons" &&
                      styles.countBadgeTextActive,
                  ]}
                >
                  {savedTryOns.length}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentButton,
                activeTab ===
                  "outfits" &&
                  styles.segmentButtonActive,
              ]}
              onPress={() =>
                setActiveTab(
                  "outfits"
                )
              }
            >
              <Ionicons
                name="shirt-outline"
                size={16}
                color={
                  activeTab ===
                  "outfits"
                    ? FASHION_THEME.onPrimary
                    : FASHION_THEME.muted
                }
              />

              <Text
                style={[
                  styles.segmentText,
                  activeTab ===
                    "outfits" &&
                    styles.segmentTextActive,
                ]}
              >
                Outfits
              </Text>

              <View
                style={[
                  styles.countBadge,
                  activeTab ===
                    "outfits" &&
                    styles.countBadgeActive,
                ]}
              >
                <Text
                  style={[
                    styles.countBadgeText,
                    activeTab ===
                      "outfits" &&
                      styles.countBadgeTextActive,
                  ]}
                >
                  {savedOutfits.length}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {activeTab ===
          "tryons" ? (
            savedTryOns.length ===
            0 ? (
              <View
                style={
                  styles.emptyState
                }
              >
                <View
                  style={
                    styles.emptyIcon
                  }
                >
                  <Ionicons
                    name="sparkles-outline"
                    size={28}
                    color={FASHION_THEME.softText}
                  />
                </View>

                <Text
                  style={
                    styles.emptyTitle
                  }
                >
                  No saved try-ons
                </Text>

                <Text
                  style={
                    styles.emptyText
                  }
                >
                  Save a generated Virtual Try-On result and it will appear here.
                </Text>
              </View>
            ) : (
              <View
                style={
                  styles.grid
                }
              >
                {savedTryOns.map(
                  (session) => {
                    const itemCount =
                      Array.isArray(
                        session
                          .selected_items
                      )
                        ? session
                            .selected_items
                            .length
                        : 0;

                    const savedDate =
                      formatSavedDate(
                        session.saved_at ||
                          session.created_at
                      );

                    return (
                      <TouchableOpacity
                        key={
                          `tryon-${session.session_id}`
                        }
                        style={
                          styles.card
                        }
                        activeOpacity={
                          0.88
                        }
                        onPress={() =>
                          openSavedTryOn(
                            session
                          )
                        }
                      >
                        <View
                          style={
                            styles.visualFrame
                          }
                        >
                          {session.result_image ? (
                            <CachedRemoteImage
                              source={{
                                uri: session.result_image,
                              }}
                              style={
                                styles.image
                              }
                              resizeMode="contain"
                            />
                          ) : (
                            <View
                              style={[
                                styles.image,
                                styles.imagePlaceholder,
                              ]}
                            >
                              <Ionicons
                                name="person-outline"
                                size={42}
                                color={FASHION_THEME.softText}
                              />
                            </View>
                          )}

                          <TouchableOpacity
                            style={
                              styles.removeButton
                            }
                            disabled={
                              removingTryOnId ===
                              session.session_id
                            }
                            onPress={() =>
                              confirmRemoveTryOn(
                                session
                              )
                            }
                          >
                            {removingTryOnId ===
                            session.session_id ? (
                              <ActivityIndicator
                                size="small"
                                color={FASHION_THEME.text}
                              />
                            ) : (
                              <Ionicons
                                name="bookmark"
                                size={16}
                                color={FASHION_THEME.text}
                              />
                            )}
                          </TouchableOpacity>

                          <View
                            style={
                              styles.typeBadge
                            }
                          >
                            <Ionicons
                              name="sparkles"
                              size={11}
                              color={FASHION_THEME.onPrimary}
                            />

                            <Text
                              style={
                                styles.typeBadgeText
                              }
                            >
                              TRY-ON
                            </Text>
                          </View>
                        </View>

                        <View
                          style={
                            styles.cardBody
                          }
                        >
                          <Text
                            style={
                              styles.name
                            }
                            numberOfLines={
                              1
                            }
                          >
                            Virtual Try-On
                          </Text>

                          <View
                            style={
                              styles.metaRow
                            }
                          >
                            <Text
                              style={
                                styles.metaText
                              }
                            >
                              {itemCount} {itemCount === 1 ? "item" : "items"}
                            </Text>

                            {savedDate ? (
                              <>
                                <View
                                  style={
                                    styles.metaDot
                                  }
                                />

                                <Text
                                  style={
                                    styles.metaText
                                  }
                                >
                                  {savedDate}
                                </Text>
                              </>
                            ) : null}
                          </View>

                          <Text
                            style={
                              styles.actionText
                            }
                          >
                            Tap to view
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  }
                )}
              </View>
            )
          ) : savedOutfits.length ===
            0 ? (
            <View
              style={
                styles.emptyState
              }
            >
              <View
                style={
                  styles.emptyIcon
                }
              >
                <Ionicons
                  name="bookmark-outline"
                  size={28}
                  color={FASHION_THEME.softText}
                />
              </View>

              <Text
                style={
                  styles.emptyTitle
                }
              >
                No bookmarked outfits
              </Text>

              <Text
                style={
                  styles.emptyText
                }
              >
                Bookmark an outfit from Home and it will appear here.
              </Text>
            </View>
          ) : (
            <View
              style={
                styles.grid
              }
            >
              {savedOutfits.map(
                (item) => {
                  const image =
                    getSavedOutfitImage(
                      item
                    );

                  const outfitItems =
                    getOutfitItems(
                      item
                    );

                  const savedDate =
                    formatSavedDate(
                      item.created_at
                    );

                  return (
                    <TouchableOpacity
                      key={
                        item.saved_outfit_id
                      }
                      style={
                        styles.card
                      }
                      activeOpacity={
                        0.88
                      }
                      onPress={() =>
                        openSavedOutfitInTryOn(
                          item
                        )
                      }
                    >
                      <View
                        style={
                          styles.visualFrame
                        }
                      >
                        {outfitItems.length >
                        0 ? (
                          <View
                            style={
                              styles.outfitPreview
                            }
                          >
                            {outfitItems
                              .slice(
                                0,
                                4
                              )
                              .map(
                                (
                                  savedItem
                                ) =>
                                  savedItem.image_url ? (
                                    <View
                                      key={
                                        savedItem.item_id
                                      }
                                      style={
                                        styles.outfitTile
                                      }
                                    >
                                      <CachedRemoteImage
                                        source={{
                                          uri: savedItem.image_url,
                                        }}
                                        style={
                                          styles.outfitItemImage
                                        }
                                        resizeMode="contain"
                                      />
                                    </View>
                                  ) : (
                                    <View
                                      key={
                                        savedItem.item_id
                                      }
                                      style={[
                                        styles.outfitTile,
                                        styles.imagePlaceholder,
                                      ]}
                                    >
                                      <Ionicons
                                        name="shirt-outline"
                                        size={23}
                                        color={FASHION_THEME.softText}
                                      />
                                    </View>
                                  )
                              )}
                          </View>
                        ) : image ? (
                          <CachedRemoteImage
                            source={
                              image
                            }
                            style={
                              styles.image
                            }
                            resizeMode="contain"
                          />
                        ) : (
                          <View
                            style={[
                              styles.image,
                              styles.imagePlaceholder,
                            ]}
                          >
                            <Ionicons
                              name="shirt-outline"
                              size={42}
                              color={FASHION_THEME.softText}
                            />
                          </View>
                        )}

                        <TouchableOpacity
                          style={
                            styles.removeButton
                          }
                          disabled={
                            removingId ===
                            item.saved_outfit_id
                          }
                          onPress={() =>
                            confirmRemove(
                              item
                            )
                          }
                        >
                          {removingId ===
                          item.saved_outfit_id ? (
                            <ActivityIndicator
                              size="small"
                              color={FASHION_THEME.text}
                            />
                          ) : (
                            <Ionicons
                              name="bookmark"
                              size={16}
                              color={FASHION_THEME.text}
                            />
                          )}
                        </TouchableOpacity>

                        <View
                          style={[
                            styles.typeBadge,
                            styles.outfitTypeBadge,
                          ]}
                        >
                          <Ionicons
                            name="shirt-outline"
                            size={11}
                            color={FASHION_THEME.onPrimary}
                          />

                          <Text
                            style={
                              styles.typeBadgeText
                            }
                          >
                            OUTFIT
                          </Text>
                        </View>
                      </View>

                      <View
                        style={
                          styles.cardBody
                        }
                      >
                        <Text
                          style={
                            styles.name
                          }
                          numberOfLines={
                            1
                          }
                        >
                          {
                            item.outfit_name
                          }
                        </Text>

                        <View
                          style={
                            styles.metaRow
                          }
                        >
                          <Text
                            style={
                              styles.metaText
                            }
                          >
                            {outfitItems.length} {outfitItems.length === 1 ? "item" : "items"}
                          </Text>

                          {savedDate ? (
                            <>
                              <View
                                style={
                                  styles.metaDot
                                }
                              />

                              <Text
                                style={
                                  styles.metaText
                                }
                              >
                                {savedDate}
                              </Text>
                            </>
                          ) : null}
                        </View>

                        <Text
                          style={
                            styles.actionText
                          }
                        >
                          Tap to try on
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surface,
    paddingHorizontal: 20,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },

  title: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.surfaceMuted,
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
    fontSize: 14,
    color: FASHION_THEME.softText,
  },

  content: {
    paddingTop: 18,
    paddingBottom: 40,
  },

  segmentedControl: {
    flexDirection: "row",
    gap: 8,
    padding: 4,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  segmentButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  segmentButtonActive: {
    backgroundColor: FASHION_THEME.primary,
  },

  segmentText: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.muted,
  },

  segmentTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  countBadge: {
    minWidth: 21,
    height: 21,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  countBadgeActive: {
    backgroundColor: FASHION_THEME.onPrimarySubtle,
  },

  countBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: FASHION_THEME.muted,
  },

  countBadgeTextActive: {
    color: FASHION_THEME.onPrimary,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 18,
  },

  card: {
    width: "48%",
    marginBottom: 16,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    overflow: "hidden",
  },

  visualFrame: {
    width: "100%",
    height: 188,
    backgroundColor: FASHION_THEME.background,
    position: "relative",
    overflow: "hidden",
  },

  image: {
    width: "100%",
    height: "100%",
    backgroundColor: FASHION_THEME.background,
  },

  imagePlaceholder: {
    backgroundColor: FASHION_THEME.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },

  outfitPreview: {
    width: "100%",
    height: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: FASHION_THEME.background,
  },

  outfitTile: {
    width: "50%",
    height: "50%",
    padding: 4,
    borderWidth: 0.5,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  outfitItemImage: {
    width: "100%",
    height: "100%",
  },

  removeButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.surfaceOverlay,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  typeBadge: {
    position: "absolute",
    left: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primaryOverlay,
  },

  outfitTypeBadge: {
    backgroundColor: FASHION_THEME.accentOverlay,
  },

  typeBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: FASHION_THEME.onPrimary,
    letterSpacing: 0.4,
  },

  cardBody: {
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 12,
  },

  name: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  metaRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
  },

  metaText: {
    fontSize: 10,
    fontWeight: "600",
    color: FASHION_THEME.muted,
  },

  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: FASHION_THEME.border,
  },

  actionText: {
    marginTop: 7,
    fontSize: 10,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  emptyState: {
    marginTop: 70,
    alignItems: "center",
    paddingHorizontal: 28,
  },

  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyTitle: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  emptyText: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 18,
    color: FASHION_THEME.softText,
    textAlign: "center",
  },
});
