// File summary: stylist.tsx - AI Stylist screen where the user chats to get and refine outfit suggestions.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as ImagePicker from "expo-image-picker";
import CachedRemoteImage from "../components/CachedRemoteImage";
import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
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

import BottomTabBar from "../../src/app/BottomTabBar";
import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

type ProfileGender = "Male" | "Female" | "Other" | "Prefer not to say";
type ShoppingGender = "Male" | "Female" | "Unisex";

type UserProfile = {
  user_id?: number;
  full_name?: string;
  email?: string;
  height?: number | string | null;
  weight?: number | string | null;
  chest?: number | string | null;
  waist?: number | string | null;
  hip?: number | string | null;
  shoulder_width?: number | string | null;
  style_preferences?: string | null;
  gender?: ProfileGender | null;
  shopping_gender?: ShoppingGender | null;
};

type WardrobeItem = {
  item_id: number;
  item_name: string;
  category?: string | null;
  sub_category?: string | null;
  brand?: string | null;
  color?: string | null;
  pattern?: string | null;
  material?: string | null;
  season?: string | null;
  image_url?: string | null;
  favorite?: boolean | null;
};

type WeatherContext = {
  temperature: number;
  condition: string;
};

type RecommendedOutfitItem = {
  item_id: number;
  item_name: string;
  category: string;
  sub_category?: string | null;
  color?: string | null;
  image_url?: string | null;
};

type RecommendedOutfit = {
  kind?: "outfit" | "wardrobe_insight";
  occasion?: string;
  weather_summary?: string | null;
  items?: RecommendedOutfitItem[];
  match_score?: number | null;
  reason?: string | null;
};

type ChatMessage = {
  id: string;
  sender: "user" | "ai";
  text: string;
  recommendedOutfit?: RecommendedOutfit;
};

type SavedConversationMessage = {
  message_id: number;
  sender: "user" | "ai";
  message_text: string;
  recommended_outfit?: RecommendedOutfit | null;
  created_at?: string | null;
};

type SavedConversation = {
  conversation_id: number;
  title: string;
  created_at?: string | null;
  updated_at?: string | null;
};

const DEFAULT_WEATHER: WeatherContext = {
  temperature: 24,
  condition: "Current conditions unavailable",
};

const weatherCodeToCondition = (code: number) => {
  if ([1, 2, 3].includes(code)) return "Partly Cloudy";
  if ([45, 48].includes(code)) return "Foggy";
  if (
    [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)
  ) {
    return "Rainy";
  }
  if ([71, 73, 75, 85, 86].includes(code)) return "Snowy";
  return "Sunny";
};

const inferOccasion = (text: string) => {
  const value = text.toLowerCase();

  if (/(date|dinner|romantic)/.test(value)) return "Date";
  if (/(work|office|presentation|meeting|interview|business)/.test(value)) {
    return "Work";
  }
  if (/(party|club|celebration|night out)/.test(value)) return "Party";
  if (/(trip|travel|vacation|pack)/.test(value)) return "Travel";
  if (/(formal|wedding|ceremony)/.test(value)) return "Formal";

  return "Everyday";
};

export default function StylistScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const requestedConversationId =
    typeof params.conversationId === "string"
      ? Number(params.conversationId)
      : null;

  const startFreshChat =
    params.newChat === "1";

  const [conversationId, setConversationId] =
    useState<number | null>(null);
  const [conversationLoading, setConversationLoading] =
    useState(true);

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // Outfit photo picked with the + button (preview only for now)
  const [pendingImageUri, setPendingImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const chatListRef =
    useRef<FlatList<ChatMessage>>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [weather, setWeather] =
    useState<WeatherContext>(DEFAULT_WEATHER);
  const [contextLoading, setContextLoading] = useState(true);
  const [contextError, setContextError] =
    useState<string | null>(null);

  const [savedOutfitIds, setSavedOutfitIds] =
    useState<Set<string>>(new Set());
  const [savingOutfitIds, setSavingOutfitIds] =
    useState<Set<string>>(new Set());

  const userName = profile?.full_name?.trim() || "User";

  const styleSummary = useMemo(() => {
    const value = profile?.style_preferences?.trim();
    return value || "No style preferences set";
  }, [profile?.style_preferences]);

  const loadWeather = useCallback(async () => {
    try {
      let permission =
        await Location.getForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        permission =
          await Location.requestForegroundPermissionsAsync();
      }

      if (permission.status !== "granted") {
        setWeather(DEFAULT_WEATHER);
        return;
      }

      const position =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`
      );

      if (!response.ok) {
        setWeather(DEFAULT_WEATHER);
        return;
      }

      const data = await response.json();
      const current = data?.current_weather || {};

      setWeather({
        temperature: Math.round(
          Number(current.temperature ?? 24)
        ),
        condition: weatherCodeToCondition(
          Number(current.weathercode ?? 0)
        ),
      });
    } catch (error) {
      console.error("Stylist weather error:", error);
      setWeather(DEFAULT_WEATHER);
    }
  }, []);

  const loadStylistContext = useCallback(async () => {
    try {
      setContextLoading(true);
      setContextError(null);

      const token =
        await SecureStore.getItemAsync("authToken");

      if (!token) {
        router.replace("/login");
        return;
      }

      const [profileResponse, wardrobeResponse] =
        await Promise.all([
          fetch(`${API_URL}/api/profile`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch(`${API_URL}/api/wardrobe`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
        ]);

      const profileData = await profileResponse.json();
      const wardrobeData = await wardrobeResponse.json();

      if (!profileResponse.ok) {
        throw new Error(
          profileData?.error ||
            "Could not load your profile."
        );
      }

      if (!wardrobeResponse.ok) {
        throw new Error(
          wardrobeData?.error ||
            "Could not load your wardrobe."
        );
      }

      setProfile(profileData);
      setWardrobe(
        Array.isArray(wardrobeData) ? wardrobeData : []
      );

      await loadWeather();
    } catch (error) {
      console.error("Stylist context error:", error);
      setContextError(
        error instanceof Error
          ? error.message
          : "Could not load your styling context."
      );
    } finally {
      setContextLoading(false);
    }
  }, [loadWeather, router]);

  const getStylistSavedOutfitId = (
    outfit: RecommendedOutfit
  ) => {
    const occasion = String(
      outfit.occasion || "stylist"
    )
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24);

    const itemIds = (outfit.items || [])
      .map((item) => item.item_id)
      .filter(
        (itemId) =>
          Number.isInteger(itemId) && itemId > 0
      )
      .sort((a, b) => a - b)
      .join("-");

    return `stylist-${occasion || "outfit"}-${itemIds}`;
  };

  const loadSavedStylistOutfits =
    useCallback(async () => {
      try {
        const token =
          await SecureStore.getItemAsync(
            "authToken"
          );

        if (!token) {
          setSavedOutfitIds(new Set());
          return;
        }

        const response = await fetch(
          `${API_URL}/api/saved-outfits`,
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

        const rows = Array.isArray(data)
          ? data
          : Array.isArray(data?.saved_outfits)
            ? data.saved_outfits
            : [];

        setSavedOutfitIds(
          new Set(
            rows
              .map(
                (row: {
                  recommendation_id?: string | null;
                }) => row.recommendation_id
              )
              .filter(
                (
                  value: string | null | undefined
                ): value is string =>
                  typeof value === "string" &&
                  value.length > 0
              )
          )
        );
      } catch (error) {
        console.error(
          "Stylist saved outfits load error:",
          error
        );
      }
    }, []);

  const toggleSavedStylistOutfit = async (
    outfit: RecommendedOutfit
  ) => {
    if (!outfit.items || outfit.items.length === 0) {
      return;
    }

    const recommendationId =
      getStylistSavedOutfitId(outfit);

    if (savingOutfitIds.has(recommendationId)) {
      return;
    }

    try {
      setSavingOutfitIds((previous) => {
        const next = new Set(previous);
        next.add(recommendationId);
        return next;
      });

      const token =
        await SecureStore.getItemAsync(
          "authToken"
        );

      if (!token) {
        router.replace("/login");
        return;
      }

      if (savedOutfitIds.has(recommendationId)) {
        const response = await fetch(
          `${API_URL}/api/saved-outfits/${encodeURIComponent(
            recommendationId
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
          throw new Error(
            data?.error ||
              "Could not remove saved outfit."
          );
        }

        setSavedOutfitIds((previous) => {
          const next = new Set(previous);
          next.delete(recommendationId);
          return next;
        });

        return;
      }

      const previewImage =
        outfit.items.find(
          (item) =>
            typeof item.image_url === "string" &&
            item.image_url.trim().length > 0
        )?.image_url || null;

      const response = await fetch(
        `${API_URL}/api/saved-outfits`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            recommendation_id: recommendationId,
            outfit_name: `${
              outfit.occasion || "AI Stylist"
            } Outfit`,
            image_key: previewImage,
            items: outfit.items.map((item) => ({
              item_id: item.item_id,
              item_name: item.item_name,
              category: item.category,
              sub_category:
                item.sub_category || null,
              color: item.color || null,
              image_url: item.image_url || null,
            })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Could not save this outfit."
        );
      }

      setSavedOutfitIds((previous) => {
        const next = new Set(previous);
        next.add(recommendationId);
        return next;
      });
    } catch (error) {
      console.error(
        "Stylist save outfit error:",
        error
      );
    } finally {
      setSavingOutfitIds((previous) => {
        const next = new Set(previous);
        next.delete(recommendationId);
        return next;
      });
    }
  };

  const loadConversation = useCallback(
    async (targetId: number) => {
      try {
        setConversationLoading(true);

        const token =
          await SecureStore.getItemAsync("authToken");

        if (!token) {
          router.replace("/login");
          return;
        }

        const response = await fetch(
          `${API_URL}/api/stylist-conversations/${targetId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data?.error ||
              "Could not load this conversation."
          );
        }

        const savedMessages: SavedConversationMessage[] =
          Array.isArray(data?.messages)
            ? data.messages
            : [];

        setConversationId(targetId);
        setMessages(
          savedMessages.map((item) => ({
            id: `saved-${item.message_id}`,
            sender: item.sender,
            text: item.message_text,
            recommendedOutfit:
              item.recommended_outfit || undefined,
          }))
        );
      } catch (error) {
        console.error(
          "Stylist conversation load error:",
          error
        );
        setConversationId(null);
        setMessages([]);
      } finally {
        setConversationLoading(false);
      }
    },
    [router]
  );

  const loadLatestConversation = useCallback(async () => {
    try {
      setConversationLoading(true);

      if (startFreshChat) {
        setConversationId(null);
        setMessages([]);
        return;
      }

      if (
        requestedConversationId &&
        Number.isInteger(requestedConversationId) &&
        requestedConversationId > 0
      ) {
        await loadConversation(
          requestedConversationId
        );
        return;
      }

      const token =
        await SecureStore.getItemAsync("authToken");

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/stylist-conversations`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Could not load conversation history."
        );
      }

      const conversations: SavedConversation[] =
        Array.isArray(data) ? data : [];

      if (conversations.length === 0) {
        setConversationId(null);
        setMessages([]);
        return;
      }

      await loadConversation(
        conversations[0].conversation_id
      );
    } catch (error) {
      console.error(
        "Latest stylist conversation load error:",
        error
      );
      setConversationId(null);
      setMessages([]);
    } finally {
      setConversationLoading(false);
    }
  }, [
    loadConversation,
    requestedConversationId,
    router,
    startFreshChat,
  ]);

  const createConversation = async (
    token: string
  ): Promise<number> => {
    const response = await fetch(
      `${API_URL}/api/stylist-conversations`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "New styling chat",
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error ||
          "Could not create conversation."
      );
    }

    const createdId =
      data?.conversation?.conversation_id;

    if (
      !Number.isInteger(createdId) ||
      createdId <= 0
    ) {
      throw new Error(
        "Conversation service returned an invalid ID."
      );
    }

    setConversationId(createdId);

    return createdId;
  };

  const saveConversationMessage = async (
    token: string,
    targetConversationId: number,
    chatMessage: ChatMessage
  ) => {
    const response = await fetch(
      `${API_URL}/api/stylist-conversations/${targetConversationId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sender: chatMessage.sender,
          message_text: chatMessage.text,
          recommended_outfit:
            chatMessage.recommendedOutfit || null,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error ||
          "Could not save conversation message."
      );
    }

    return data;
  };

  const beginNewChat = () => {
    setConversationId(null);
    setMessages([]);
    setMessage("");

    router.replace({
      pathname: "/stylist",
      params: {
        newChat: "1",
      },
    });
  };

  useFocusEffect(
    useCallback(() => {
      void loadStylistContext();
      void loadLatestConversation();
      void loadSavedStylistOutfits();
    }, [
      loadLatestConversation,
      loadSavedStylistOutfits,
      loadStylistContext,
    ])
  );

  const openOutfitInTryOn = (
    recommendedOutfit?: RecommendedOutfit
  ) => {
    const ids =
      recommendedOutfit?.items
        ?.map((item) => item.item_id)
        .filter(
          (id) => Number.isInteger(id) && id > 0
        ) || [];

    if (ids.length === 0) {
      return;
    }

    router.push({
      pathname: "/tryon",
      params: {
        wardrobeItemIds: ids.join(","),
        outfitTitle:
          recommendedOutfit?.occasion
            ? `${recommendedOutfit.occasion} Stylist Outfit`
            : "AI Stylist Outfit",
      },
    });
  };

  const sendMessage = async (textToSend?: string) => {
    const inputMsg = (textToSend || message).trim();

    if (!inputMsg || loading) return;

    const userMsgObj: ChatMessage = {
      id: `${Date.now()}-user`,
      sender: "user",
      text: inputMsg,
    };

    // Send only prior turns as history. The current user message is
    // already provided separately as user_message, so including it here would
    // duplicate the turn and make conversational reference resolution noisier.
    const historyForRequest = messages
      .slice(-12)
      .map((item) => ({
        role:
          item.sender === "user"
            ? "user"
            : "assistant",
        text: item.text,
        occasion:
          item.recommendedOutfit?.occasion || null,
        reason:
          item.recommendedOutfit?.reason || null,
        match_score:
          item.recommendedOutfit?.match_score ?? null,
        item_ids:
          item.recommendedOutfit?.items
            ?.map((wardrobeItem) => wardrobeItem.item_id)
            .filter(
              (itemId) =>
                Number.isInteger(itemId) && itemId > 0
            ) || [],
      }));

    setMessages((previous) => [
      ...previous,
      userMsgObj,
    ]);

    if (!textToSend) {
      setMessage("");
    }

    setLoading(true);

    let activeConversationId =
      conversationId;

    try {
      const token =
        await SecureStore.getItemAsync("authToken");

      if (!token) {
        router.replace("/login");
        return;
      }

      if (!activeConversationId) {
        activeConversationId =
          await createConversation(token);
      }

      await saveConversationMessage(
        token,
        activeConversationId,
        userMsgObj
      );

      const response = await fetch(
        `${API_URL}/api/ai/stylist-chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            user_message: inputMsg,
            occasion: inferOccasion(inputMsg),

            // The Python stylist already expects these context
            // fields. Previously the frontend did not send them,
            // so it often operated with empty wardrobe/profile data.
            wardrobe,
            user_profile: profile || {},
            weather,
            history: historyForRequest,
          }),
        }
      );

      const responseText = await response.text();

      let data: any = {};

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Stylist service returned an invalid response (${response.status}).`
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.error || "Stylist service unavailable."
        );
      }

      const aiMsgObj: ChatMessage = {
        id: `${Date.now()}-ai`,
        sender: "ai",
        text:
          data.ai_response ||
          "I could not build a styling response from the available context.",
        recommendedOutfit:
          data.recommended_outfit,
      };

      setMessages((previous) => [
        ...previous,
        aiMsgObj,
      ]);

      await saveConversationMessage(
        token,
        activeConversationId,
        aiMsgObj
      );
    } catch (error) {
      console.error("Stylist send error:", error);

      const errorMsgObj: ChatMessage = {
        id: `${Date.now()}-error`,
        sender: "ai",
        text:
          error instanceof Error
            ? `I couldn't complete that request: ${error.message}`
            : "I couldn't reach the stylist service. Please try again.",
      };

      setMessages((previous) => [
        ...previous,
        errorMsgObj,
      ]);

      try {
        const token =
          await SecureStore.getItemAsync("authToken");

        if (token) {
          if (!activeConversationId) {
            activeConversationId =
              await createConversation(token);
          }

          await saveConversationMessage(
            token,
            activeConversationId,
            errorMsgObj
          );
        }
      } catch (saveError) {
        console.error(
          "Stylist error message save failed:",
          saveError
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const renderRecommendedOutfit = (
    outfit?: RecommendedOutfit
  ) => {
    if (!outfit?.items || outfit.items.length === 0) {
      return null;
    }

    const isWardrobeInsight =
      outfit.kind === "wardrobe_insight" ||
      [
        "Style Profile",
        "Wardrobe Search",
        "Wardrobe Gaps",
      ].includes(String(outfit.occasion || ""));

    const isOutfit = !isWardrobeInsight;

    return (
      <View style={styles.outfitCardBox}>
        <View style={styles.outfitHeaderRow}>
          <Text style={styles.outfitCardHeader}>
            {isOutfit
              ? "Suggested from your wardrobe"
              : "From your wardrobe"}
          </Text>

          {!!outfit.weather_summary && (
            <Text style={styles.outfitMeta}>
              {outfit.weather_summary}
            </Text>
          )}
        </View>

        {isOutfit &&
        typeof outfit.match_score === "number" ? (
          <View style={styles.matchSummaryRow}>
            <View style={styles.matchBadge}>
              <Text style={styles.matchBadgeText}>
                {Math.round(
                  outfit.match_score
                )}
                % match
              </Text>
            </View>

            {!!outfit.occasion && (
              <Text style={styles.occasionText}>
                {outfit.occasion}
              </Text>
            )}
          </View>
        ) : null}

        {!!outfit.reason && isOutfit ? (
          <Text style={styles.outfitReason}>
            {outfit.reason}
          </Text>
        ) : null}

        {isOutfit ? (
          <View style={styles.outfitActions}>
            <TouchableOpacity
              style={[
                styles.saveOutfitButton,
                savedOutfitIds.has(
                  getStylistSavedOutfitId(outfit)
                ) &&
                  styles.saveOutfitButtonActive,
              ]}
              disabled={savingOutfitIds.has(
                getStylistSavedOutfitId(outfit)
              )}
              onPress={() => {
                void toggleSavedStylistOutfit(
                  outfit
                );
              }}
            >
              <Ionicons
                name={
                  savedOutfitIds.has(
                    getStylistSavedOutfitId(
                      outfit
                    )
                  )
                    ? "bookmark"
                    : "bookmark-outline"
                }
                size={16}
                color={
                  savedOutfitIds.has(
                    getStylistSavedOutfitId(
                      outfit
                    )
                  )
                    ? FASHION_THEME.primary
                    : FASHION_THEME.text
                }
              />
              <Text
                style={[
                  styles.saveOutfitButtonText,
                  savedOutfitIds.has(
                    getStylistSavedOutfitId(
                      outfit
                    )
                  ) &&
                    styles.saveOutfitButtonTextActive,
                ]}
              >
                {savingOutfitIds.has(
                  getStylistSavedOutfitId(
                    outfit
                  )
                )
                  ? "Saving..."
                  : savedOutfitIds.has(
                        getStylistSavedOutfitId(
                          outfit
                        )
                      )
                    ? "Saved"
                    : "Save Outfit"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tryButton}
              onPress={() =>
                openOutfitInTryOn(outfit)
              }
            >
              <Ionicons
                name="shirt-outline"
                size={16}
                color={FASHION_THEME.onPrimary}
              />
              <Text style={styles.tryButtonText}>
                Try On
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.outfitRow}>
          {outfit.items.map((wardrobeItem) => (
            <View
              key={`${wardrobeItem.item_id}-${wardrobeItem.category}`}
              style={styles.outfitItemPill}
            >
              {wardrobeItem.image_url ? (
                <Image
                  source={{
                    uri: wardrobeItem.image_url,
                  }}
                  style={styles.outfitItemImg}
                />
              ) : (
                <View
                  style={
                    styles.outfitImagePlaceholder
                  }
                >
                  <Ionicons
                    name="shirt-outline"
                    size={18}
                    color={FASHION_THEME.primary}
                  />
                </View>
              )}

              <View style={styles.outfitItemText}>
                <Text
                  style={styles.outfitItemName}
                  numberOfLines={1}
                >
                  {wardrobeItem.item_name}
                </Text>
                <Text
                  style={
                    styles.outfitItemCategory
                  }
                  numberOfLines={1}
                >
                  {[
                    wardrobeItem.sub_category,
                    wardrobeItem.category,
                    wardrobeItem.color,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {isOutfit ? (
          <View style={styles.followUpRow}>
            <TouchableOpacity
              style={styles.followUpButton}
              disabled={loading}
              onPress={() =>
                void sendMessage(
                  "Give me another option for the same occasion, using different pieces where possible."
                )
              }
            >
              <Ionicons
                name="refresh-outline"
                size={14}
                color={FASHION_THEME.primary}
              />
              <Text
                style={styles.followUpButtonText}
              >
                Another option
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.followUpButton}
              disabled={loading}
              onPress={() =>
                void sendMessage(
                  "Why does this outfit work for me?"
                )
              }
            >
              <Ionicons
                name="help-circle-outline"
                size={14}
                color={FASHION_THEME.primary}
              />
              <Text
                style={styles.followUpButtonText}
              >
                Why this works
              </Text>
            </TouchableOpacity>

            {outfit.items.some(
              (item) =>
                item.category === "Shoes"
            ) ? (
              <TouchableOpacity
                style={styles.followUpButton}
                disabled={loading}
                onPress={() =>
                  void sendMessage(
                    "Keep the shoes, but change the top and bottom."
                  )
                }
              >
                <Ionicons
                  name="swap-horizontal-outline"
                  size={14}
                  color={FASHION_THEME.primary}
                />
                <Text
                  style={
                    styles.followUpButtonText
                  }
                >
                  Keep shoes
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  // Lets the user pick an outfit photo to discuss with Eli
  const pickOutfitImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) {
      setPendingImageUri(result.assets[0].uri);
    }
  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView
        style={styles.main}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.circleButton}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={24} color={FASHION_THEME.text} />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Personal AI Stylist</Text>

          <TouchableOpacity
            style={styles.circleButton}
            onPress={() => router.push("/stylist-history")}
          >
            <Ionicons name="time-outline" size={22} color={FASHION_THEME.text} />
          </TouchableOpacity>
        </View>

        {conversationLoading ? (
          <View style={styles.welcomeContainer}>
            <ActivityIndicator
              size="small"
              color={FASHION_THEME.primary}
            />
            <Text style={styles.historyLoadingText}>
              Loading your conversation...
            </Text>
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.welcomeContainer}>
            <Text style={styles.welcomeGreeting}>Hi {userName}!</Text>
            <Text style={styles.welcomeText}>How can I help you?</Text>
          </View>
        ) : (
          <FlatList
            ref={chatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.chat}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            onContentSizeChange={() => {
              chatListRef.current?.scrollToEnd({
                animated: true,
              });
            }}
            renderItem={({ item }) => (
              <View
                style={[
                  styles.messageBubble,
                  item.sender === "user"
                    ? styles.userMessage
                    : styles.aiMessage,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    item.sender === "user"
                      ? styles.userText
                      : styles.aiText,
                  ]}
                >
                  {item.text}
                </Text>

                {renderRecommendedOutfit(
                  item.recommendedOutfit
                )}
              </View>
            )}
          />
        )}

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator
              size="small"
              color={FASHION_THEME.primary}
            />
            <Text style={styles.loadingText}>
              Eli is analyzing your wardrobe...
            </Text>
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.suggestionsScroll}
          contentContainerStyle={styles.suggestions}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.suggestionButton}
            onPress={() => void sendMessage("Recommend an outfit for me from my wardrobe.")}
            disabled={loading}
          >
            <Text style={styles.suggestionButtonText}>Recommend an outfit</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.suggestionButton}
            onPress={() => void pickOutfitImage()}
            disabled={loading}
          >
            <Text style={styles.suggestionButtonText}>Upload an outfit photo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.suggestionButton}
            onPress={() => void sendMessage("Tell me about the brand details and products you sell.")}
            disabled={loading}
          >
            <Text style={styles.suggestionButtonText}>Ask about brand details</Text>
          </TouchableOpacity>
        </ScrollView>

        {pendingImageUri ? (
          <View style={styles.pendingImageRow}>
            <CachedRemoteImage
              source={{ uri: pendingImageUri }}
              style={styles.pendingImage}
              resizeMode="cover"
            />
            <TouchableOpacity
              style={styles.pendingImageRemove}
              onPress={() => setPendingImageUri(null)}
            >
              <Ionicons name="close" size={14} color={FASHION_THEME.onPrimary} />
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.inputContainer}>
          <TouchableOpacity
            style={styles.plusButton}
            onPress={() => void pickOutfitImage()}
            disabled={loading}
          >
            <Ionicons name="add" size={24} color={FASHION_THEME.primary} />
          </TouchableOpacity>

          <TextInput
            style={styles.input}
            placeholder="Type a message"
            placeholderTextColor={FASHION_THEME.softText}
            value={message}
            onChangeText={setMessage}
            multiline
            editable={!loading}
          />

          <TouchableOpacity
            style={[
              styles.sendButton,
              (!message.trim() || loading) && styles.sendButtonDisabled,
            ]}
            onPress={() => {
              void sendMessage();
            }}
            disabled={!message.trim() || loading}
          >
            <Ionicons name="arrow-up" size={22} color={FASHION_THEME.onPrimary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <BottomTabBar active="stylist" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surface,
  },

  main: {
    flex: 1,
  },

  header: {
    height: 100,
    paddingTop: 45,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  circleButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: FASHION_THEME.background,
    justifyContent: "center",
    alignItems: "center",
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  smallCircleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: FASHION_THEME.background,
    justifyContent: "center",
    alignItems: "center",
  },

  historyLoadingText: {
    marginTop: 10,
    fontSize: 13,
    color: FASHION_THEME.muted,
  },

  profile: {
    flexDirection: "row",
    alignItems: "center",
  },

  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: FASHION_THEME.accentSoft,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },

  name: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  subtitle: {
    fontSize: 12,
    color: FASHION_THEME.primary,
    fontWeight: "600",
  },

  contextBar: {
    minHeight: 48,
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  contextPillRow: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    gap: 7,
  },

  contextPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: FASHION_THEME.accentSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  contextPillText: {
    fontSize: 11,
    fontWeight: "600",
    color: FASHION_THEME.primaryDark,
    maxWidth: 180,
  },

  contextLoadingText: {
    marginLeft: 18,
    fontSize: 12,
    color: FASHION_THEME.muted,
  },

  contextErrorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 18,
    minHeight: 48,
  },

  contextErrorText: {
    fontSize: 12,
    color: FASHION_THEME.warning,
    fontWeight: "600",
  },

  welcomeContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },

  sparkleIconBig: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  welcomeText: {
    fontSize: 22,
    fontWeight: "700",
    color: FASHION_THEME.text,
    textAlign: "center",
  },

  welcomeSubtext: {
    fontSize: 14,
    color: FASHION_THEME.muted,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },

  emptyWardrobeButton: {
    marginTop: 18,
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 13,
    backgroundColor: FASHION_THEME.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  emptyWardrobeButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },

  chat: {
    padding: 20,
    paddingBottom: 12,
  },

  messageBubble: {
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
    maxWidth: "90%",
  },

  userMessage: {
    alignSelf: "flex-end",
    backgroundColor: FASHION_THEME.primary,
    borderBottomRightRadius: 4,
  },

  aiMessage: {
    alignSelf: "flex-start",
    backgroundColor: FASHION_THEME.surfaceMuted,
    borderBottomLeftRadius: 4,
  },

  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },

  userText: {
    color: FASHION_THEME.onPrimary,
  },

  aiText: {
    color: FASHION_THEME.text,
  },

  outfitCardBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: FASHION_THEME.border,
  },

  outfitHeaderRow: {
    width: "100%",
  },

  outfitCardHeader: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  outfitMeta: {
    marginTop: 2,
    fontSize: 10,
    color: FASHION_THEME.muted,
  },

  matchSummaryRow: {
    marginTop: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  matchBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  matchBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: FASHION_THEME.primaryDark,
  },

  occasionText: {
    fontSize: 10,
    fontWeight: "700",
    color: FASHION_THEME.muted,
  },

  outfitReason: {
    marginTop: 7,
    fontSize: 11,
    lineHeight: 16,
    color: FASHION_THEME.muted,
  },

  outfitActions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    marginBottom: 2,
  },

  saveOutfitButton: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  saveOutfitButtonActive: {
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  saveOutfitButtonText: {
    color: FASHION_THEME.text,
    fontSize: 11,
    fontWeight: "700",
  },

  saveOutfitButtonTextActive: {
    color: FASHION_THEME.primary,
  },

  tryButton: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  tryButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 11,
    fontWeight: "700",
  },

  outfitRow: {
    marginTop: 10,
    gap: 8,
  },

  outfitItemPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: FASHION_THEME.surface,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  outfitItemImg: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: FASHION_THEME.background,
  },

  outfitImagePlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  outfitItemText: {
    flex: 1,
  },

  outfitItemName: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  outfitItemCategory: {
    marginTop: 2,
    fontSize: 10,
    color: FASHION_THEME.muted,
  },

  followUpRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 10,
  },

  followUpButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.background,
  },

  followUpButtonText: {
    fontSize: 10,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  loadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 20,
    marginBottom: 10,
  },

  loadingText: {
    fontSize: 13,
    color: FASHION_THEME.primary,
    fontWeight: "500",
  },

  suggestionsScroll: {
    flexGrow: 0,
    flexShrink: 0,
    maxHeight: 52,
    marginBottom: 8,
  },

  suggestions: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    gap: 8,
    alignItems: "center",
  },

  suggestionButton: {
    minHeight: 36,
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },

  suggestionButtonText: {
    fontSize: 13,
    color: FASHION_THEME.text,
    fontWeight: "600",
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 18,
    marginBottom: 10,
    backgroundColor: FASHION_THEME.background,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },

  input: {
    flex: 1,
    fontSize: 14,
    color: FASHION_THEME.text,
    maxHeight: 80,
  },

  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: FASHION_THEME.primary,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },

  sendButtonDisabled: {
    backgroundColor: FASHION_THEME.border,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },
  welcomeGreeting: {
    fontSize: 28,
    fontWeight: "800",
    color: FASHION_THEME.text,
    textAlign: "center",
  },
  plusButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  pendingImageRow: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 8,
  },
  pendingImage: {
    width: 64,
    height: 64,
    borderRadius: 12,
  },
  pendingImageRemove: {
    marginLeft: -12,
    marginTop: -40,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.primary,
  },
});
