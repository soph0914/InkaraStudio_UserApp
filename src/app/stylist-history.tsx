// File summary: stylist-history.tsx - Screen that lists earlier AI Stylist conversations so the user can reopen them.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import BottomTabBar from "../../src/app/BottomTabBar";
import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

type StylistConversation = {
  conversation_id: number;
  title: string;
  created_at?: string | null;
  updated_at?: string | null;
  message_count?: number;
  last_message?: string | null;
};

const formatConversationDate = (value?: string | null) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
  });
};

export default function StylistHistoryScreen() {
  const router = useRouter();

  const [conversations, setConversations] = useState<
    StylistConversation[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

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

      setConversations(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error("Stylist history load error:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not load conversation history."
      );
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory])
  );

  const openConversation = (
    conversationId: number
  ) => {
    router.push({
      pathname: "/stylist",
      params: {
        conversationId:
          conversationId.toString(),
      },
    });
  };

  const startNewChat = () => {
    router.push({
      pathname: "/stylist",
      params: {
        newChat: "1",
      },
    });
  };

  const deleteConversation = async (
    conversation: StylistConversation
  ) => {
    Alert.alert(
      "Delete conversation?",
      "This removes the conversation and its saved messages.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                const token =
                  await SecureStore.getItemAsync(
                    "authToken"
                  );

                if (!token) return;

                const response = await fetch(
                  `${API_URL}/api/stylist-conversations/${conversation.conversation_id}`,
                  {
                    method: "DELETE",
                    headers: {
                      Authorization: `Bearer ${token}`,
                    },
                  }
                );

                const data =
                  await response.json();

                if (!response.ok) {
                  throw new Error(
                    data?.error ||
                      "Could not delete conversation."
                  );
                }

                setConversations((previous) =>
                  previous.filter(
                    (item) =>
                      item.conversation_id !==
                      conversation.conversation_id
                  )
                );
              } catch (error) {
                Alert.alert(
                  "Delete Failed",
                  error instanceof Error
                    ? error.message
                    : "Could not delete conversation."
                );
              }
            })();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.main}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.circleButton}
            onPress={() => router.back()}
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={FASHION_THEME.text}
            />
          </TouchableOpacity>

          <View style={styles.headerText}>
            <Text style={styles.title}>
              Stylist History
            </Text>
            <Text style={styles.subtitle}>
              Previous conversations with Eli
            </Text>
          </View>

          <TouchableOpacity
            style={styles.newButton}
            onPress={startNewChat}
          >
            <Ionicons
              name="add"
              size={20}
              color={FASHION_THEME.onPrimary}
            />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator
              size="small"
              color={FASHION_THEME.primary}
            />
            <Text style={styles.stateText}>
              Loading conversations...
            </Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.centerState}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color={FASHION_THEME.warning}
            />
            <Text style={styles.stateTitle}>
              History unavailable
            </Text>
            <Text style={styles.stateText}>
              {errorMessage}
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => {
                void loadHistory();
              }}
            >
              <Text style={styles.retryText}>
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : conversations.length === 0 ? (
          <View style={styles.centerState}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="chatbubbles-outline"
                size={34}
                color={FASHION_THEME.primary}
              />
            </View>
            <Text style={styles.stateTitle}>
              No conversations yet
            </Text>
            <Text style={styles.stateText}>
              Start a styling chat and it will
              appear here automatically.
            </Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={startNewChat}
            >
              <Ionicons
                name="sparkles"
                size={16}
                color={FASHION_THEME.onPrimary}
              />
              <Text style={styles.primaryButtonText}>
                Start New Chat
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={conversations}
            keyExtractor={(item) =>
              item.conversation_id.toString()
            }
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.card}
                activeOpacity={0.86}
                onPress={() =>
                  openConversation(
                    item.conversation_id
                  )
                }
              >
                <View style={styles.cardIcon}>
                  <Ionicons
                    name="sparkles"
                    size={18}
                    color={FASHION_THEME.primary}
                  />
                </View>

                <View style={styles.cardContent}>
                  <View style={styles.cardTitleRow}>
                    <Text
                      style={styles.cardTitle}
                      numberOfLines={1}
                    >
                      {item.title ||
                        "Styling conversation"}
                    </Text>

                    <Text style={styles.cardDate}>
                      {formatConversationDate(
                        item.updated_at
                      )}
                    </Text>
                  </View>

                  <Text
                    style={styles.preview}
                    numberOfLines={2}
                  >
                    {item.last_message ||
                      "Open this conversation"}
                  </Text>

                  <Text style={styles.messageCount}>
                    {item.message_count || 0} messages
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() =>
                    deleteConversation(item)
                  }
                >
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color={FASHION_THEME.softText}
                  />
                </TouchableOpacity>
              </TouchableOpacity>
            )}
          />
        )}
      </View>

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
    paddingTop: 54,
    paddingBottom: 18,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },

  circleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: FASHION_THEME.background,
    alignItems: "center",
    justifyContent: "center",
  },

  headerText: {
    flex: 1,
    marginLeft: 12,
  },

  title: {
    fontSize: 21,
    fontWeight: "800",
    color: FASHION_THEME.text,
  },

  subtitle: {
    marginTop: 2,
    fontSize: 12,
    color: FASHION_THEME.muted,
  },

  newButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  list: {
    padding: 16,
    paddingBottom: 28,
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    marginBottom: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  cardIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  cardContent: {
    flex: 1,
  },

  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  cardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  cardDate: {
    fontSize: 11,
    color: FASHION_THEME.softText,
  },

  preview: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: FASHION_THEME.muted,
  },

  messageCount: {
    marginTop: 5,
    fontSize: 11,
    fontWeight: "600",
    color: FASHION_THEME.primary,
  },

  deleteButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },

  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 34,
  },

  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  stateTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.text,
    textAlign: "center",
  },

  stateText: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    color: FASHION_THEME.muted,
    textAlign: "center",
  },

  retryButton: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  retryText: {
    color: FASHION_THEME.primary,
    fontWeight: "700",
  },

  primaryButton: {
    marginTop: 18,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.primary,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  primaryButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
});
