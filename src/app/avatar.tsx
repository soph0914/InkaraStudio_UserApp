// File summary: avatar.tsx - Avatar page (opened from Home and Settings): shows the avatar, body measurements and wardrobe analytics, with a button to create or manage the avatar.
import CachedRemoteImage from "../components/CachedRemoteImage";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import BottomTabBar from "../../src/app/BottomTabBar";
import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

type ProfileData = {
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
  gender?: "Male" | "Female" | null;
  shopping_gender?: "Male" | "Female" | "Unisex" | null;
  profile_image?: string | null;
  avatar_image?: string | null;
  avatar_generated?: boolean | null;
  body_shape?: string | null;
};

type AnalyticsData = {
  total_items: number;
  category_composition: {
    category: string;
    count: number;
    percentage: number;
  }[];
};

const BODY_SHAPES = [
  { key: "rectangle", label: "Rectangle", hint: "Shoulders and hips similar" },
  { key: "hourglass", label: "Hourglass", hint: "Balanced bust and hips, narrow waist" },
  { key: "triangle", label: "Triangle", hint: "Hips wider than shoulders" },
  { key: "inverted_triangle", label: "Inverted triangle", hint: "Shoulders wider than hips" },
  { key: "oval", label: "Oval", hint: "Fuller midsection" },
];

function formatMeasurement(
  value: number | string | null | undefined,
  unit: string
) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Not set";
  }

  const numericValue =
    Number(value);

  if (
    Number.isNaN(
      numericValue
    )
  ) {
    return "Not set";
  }

  return `${Math.round(numericValue)} ${unit}`;
}

function formatShoppingPreference(
  value?: ProfileData["shopping_gender"]
) {
  if (value === "Male") {
    return "Men's";
  }

  if (value === "Female") {
    return "Women's";
  }

  if (value === "Unisex") {
    return "Any / Unisex";
  }

  return "Not set";
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View
      style={
        styles.detailRow
      }
    >
      <Text
        style={
          styles.detailLabel
        }
      >
        {label}
      </Text>

      <Text
        style={
          styles.detailValue
        }
      >
        {value || "Not set"}
      </Text>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();

  const [profile, setProfile] =
    useState<ProfileData | null>(
      null
    );

  const [analytics, setAnalytics] =
    useState<AnalyticsData | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [savingShape, setSavingShape] =
    useState(false);

  const saveBodyShape = async (key: string) => {
    if (savingShape || profile?.body_shape === key) {
      return;
    }

    try {
      setSavingShape(true);

      const token =
        await SecureStore.getItemAsync("authToken");

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/profile/body-shape`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ body_shape: key }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Could not save the body shape"
        );
      }

      setProfile((current) =>
        current ? { ...current, body_shape: key } : current
      );
    } catch (error) {
      Alert.alert(
        "Body shape",
        error instanceof Error
          ? error.message
          : "Could not save the body shape"
      );
    } finally {
      setSavingShape(false);
    }
  };

  const loadProfileAndAnalytics =
    useCallback(async () => {
      try {
        setLoading(true);

        const token =
          await SecureStore.getItemAsync(
            "authToken"
          );

        if (!token) {
          router.replace(
            "/login"
          );
          return;
        }

        const [
          profileResponse,
          analyticsResponse,
        ] = await Promise.all([
          fetch(
            `${API_URL}/api/profile`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          ),
          fetch(
            `${API_URL}/api/ai/analytics`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          ),
        ]);

        const [
          profileData,
          analyticsData,
        ] = await Promise.all([
          profileResponse.json(),
          analyticsResponse.json(),
        ]);

        if (
          !profileResponse.ok
        ) {
          throw new Error(
            profileData?.error ||
              "Failed to load profile."
          );
        }

        setProfile(
          profileData
        );

        if (
          analyticsResponse.ok
        ) {
          setAnalytics({
            total_items:
              Number(
                analyticsData
                  ?.total_items ||
                  0
              ),
            category_composition:
              Array.isArray(
                analyticsData
                  ?.category_composition
              )
                ? analyticsData.category_composition
                : [],
          });
        } else {
          setAnalytics(null);
        }
      } catch (error) {
        console.error(
          "Profile load error:",
          error
        );

        Alert.alert(
          "Profile",
          error instanceof Error
            ? error.message
            : "Failed to load profile."
        );
      } finally {
        setLoading(false);
      }
    }, [router]);

  useFocusEffect(
    useCallback(() => {
      loadProfileAndAnalytics();
    }, [
      loadProfileAndAnalytics,
    ])
  );

  const handleLogout = () => {
    Alert.alert(
      "Log Out",
      "Are you sure you want to log out?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            await SecureStore.deleteItemAsync(
              "authToken"
            );
            await SecureStore.deleteItemAsync(
              "user"
            );

            router.replace(
              "/login"
            );
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView
        style={
          styles.container
        }
        edges={["top"]}
      >
        <View
          style={
            styles.loadingContainer
          }
        >
          <ActivityIndicator
            size="large"
            color={FASHION_THEME.text}
          />

          <Text
            style={
              styles.loadingText
            }
          >
            Loading profile...
          </Text>
        </View>

        <BottomTabBar
          active="profile"
        />
      </SafeAreaView>
    );
  }

  const avatarReady =
    profile?.avatar_generated ===
      true &&
    Boolean(
      profile?.avatar_image
    );

  const stylesText =
    profile?.style_preferences
      ?.trim() ||
    "Not set";

  return (
    <SafeAreaView
      style={
        styles.container
      }
      edges={["top"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={
          false
        }
        contentContainerStyle={
          styles.scrollContent
        }
      >
        <View
          style={
            styles.headerRow
          }
        >
          <Text
            style={
              styles.title
            }
          >
            My Profile
          </Text>

          <TouchableOpacity
            style={
              styles.logoutButton
            }
            onPress={
              handleLogout
            }
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color={FASHION_THEME.danger}
            />
          </TouchableOpacity>
        </View>

        <View
          style={
            styles.identityCard
          }
        >
          <View
            style={
              styles.profilePhoto
            }
          >
            {profile?.profile_image ? (
              <CachedRemoteImage
                source={{
                  uri:
                    profile.profile_image,
                }}
                style={
                  styles.profilePhotoImage
                }
              />
            ) : (
              <Ionicons
                name="person-outline"
                size={36}
                color={FASHION_THEME.muted}
              />
            )}
          </View>

          <View
            style={
              styles.identityText
            }
          >
            <Text
              style={
                styles.profileName
              }
              numberOfLines={1}
            >
              {profile?.full_name ||
                "User"}
            </Text>

            <Text
              style={
                styles.profileEmail
              }
              numberOfLines={1}
            >
              {profile?.email ||
                "No email"}
            </Text>
          </View>

        </View>

        <Text
          style={
            styles.sectionHeading
          }
        >
          Body Measurements
        </Text>

        <View
          style={
            styles.detailsCard
          }
        >
          <DetailRow
            label="Height"
            value={formatMeasurement(
              profile?.height,
              "cm"
            )}
          />

          <DetailRow
            label="Weight"
            value={formatMeasurement(
              profile?.weight,
              "kg"
            )}
          />

          <DetailRow
            label="Chest"
            value={formatMeasurement(
              profile?.chest,
              "cm"
            )}
          />

          <DetailRow
            label="Waist"
            value={formatMeasurement(
              profile?.waist,
              "cm"
            )}
          />

          <DetailRow
            label="Hip"
            value={formatMeasurement(
              profile?.hip,
              "cm"
            )}
          />

          <DetailRow
            label="Shoulder"
            value={formatMeasurement(
              profile?.shoulder_width,
              "cm"
            )}
          />
        </View>

        <Text
          style={
            styles.sectionHeading
          }
        >
          Body Shape
        </Text>

        <View
          style={
            styles.detailsCard
          }
        >
          <Text style={styles.shapeHelp}>
            Pick the shape closest to you so your Meet Your Twin looks more like you.
          </Text>

          <View style={styles.shapeGrid}>
            {BODY_SHAPES.map((shape) => {
              const selected =
                profile?.body_shape === shape.key;

              return (
                <TouchableOpacity
                  key={shape.key}
                  style={[
                    styles.shapeOption,
                    selected && styles.shapeOptionSelected,
                  ]}
                  onPress={() => saveBodyShape(shape.key)}
                  disabled={savingShape}
                >
                  <Text
                    style={[
                      styles.shapeLabel,
                      selected && styles.shapeLabelSelected,
                    ]}
                  >
                    {shape.label}
                  </Text>
                  <Text style={styles.shapeHint}>{shape.hint}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View
          style={
            styles.avatarCard
          }
        >
          <View
            style={
              styles.cardHeader
            }
          >
            <View>
              <Text
                style={
                  styles.sectionTitle
                }
              >
                Meet Your Twin
              </Text>

              <Text
                style={
                  styles.sectionSubtitle
                }
              >
                Your full-body avatar used for Virtual Try-On.
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                avatarReady
                  ? styles.statusReady
                  : styles.statusNeedsSetup,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  avatarReady
                    ? styles.statusDotReady
                    : styles.statusDotNeedsSetup,
                ]}
              />

              <Text
                style={
                  styles.statusText
                }
              >
                {avatarReady
                  ? "Ready"
                  : "Needs setup"}
              </Text>
            </View>
          </View>

          <View
            style={
              styles.avatarPreview
            }
          >
            {avatarReady ? (
              <CachedRemoteImage
                source={{
                  uri:
                    profile
                      ?.avatar_image ||
                    "",
                }}
                style={
                  styles.avatarImage
                }
                resizeMode="contain"
              />
            ) : (
              <View
                style={
                  styles.avatarPlaceholder
                }
              >
                <Ionicons
                  name="body-outline"
                  size={50}
                  color={FASHION_THEME.softText}
                />

                <Text
                  style={
                    styles.avatarPlaceholderText
                  }
                >
                  Create or regenerate your avatar before using Virtual Try-On.
                </Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={
              styles.manageAvatarButton
            }
            onPress={() =>
              router.push(
                "/profile-view"
              )
            }
          >
            <Ionicons
              name={
                avatarReady
                  ? "options-outline"
                  : "sparkles-outline"
              }
              size={17}
              color={FASHION_THEME.onPrimary}
            />

            <Text
              style={
                styles.manageAvatarText
              }
            >
              {avatarReady
                ? "Manage Avatar"
                : "Create Avatar"}
            </Text>
          </TouchableOpacity>
        </View>

        <Text
          style={
            styles.sectionHeading
          }
        >
          Wardrobe Overview
        </Text>

        <View
          style={
            styles.analyticsCard
          }
        >
          <View
            style={
              styles.analyticsTotalRow
            }
          >
            <View>
              <Text
                style={
                  styles.analyticsLabel
                }
              >
                Total wardrobe items
              </Text>

              <Text
                style={
                  styles.analyticsHelp
                }
              >
                Category distribution across your closet.
              </Text>
            </View>

            <Text
              style={
                styles.analyticsTotal
              }
            >
              {analytics?.total_items ||
                0}
            </Text>
          </View>

          {analytics
            ?.category_composition
            ?.length ? (
            analytics.category_composition.map(
              (category) => (
                <View
                  key={
                    category.category
                  }
                  style={
                    styles.compositionRow
                  }
                >
                  <View
                    style={
                      styles.compositionHeader
                    }
                  >
                    <Text
                      style={
                        styles.compositionName
                      }
                    >
                      {
                        category.category
                      }
                    </Text>

                    <Text
                      style={
                        styles.compositionMeta
                      }
                    >
                      {category.count} · {category.percentage}%
                    </Text>
                  </View>

                  <View
                    style={
                      styles.barBackground
                    }
                  >
                    <View
                      style={[
                        styles.barFill,
                        {
                          width:
                            `${Math.max(
                              3,
                              category.percentage
                            )}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              )
            )
          ) : (
            <Text
              style={
                styles.emptyAnalyticsText
              }
            >
              Add wardrobe items to see your closet composition.
            </Text>
          )}
        </View>

        <View
          style={{
            height: 110,
          }}
        />
      </ScrollView>

      <BottomTabBar
        active="profile"
      />
    </SafeAreaView>
  );
}

const styles =
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: FASHION_THEME.surface,
      paddingHorizontal: 20,
    },

    scrollContent: {
      paddingBottom: 30,
    },

    headerRow: {
      marginTop: 14,
      marginBottom: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "space-between",
    },

    title: {
      fontSize: 22,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    logoutButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: FASHION_THEME.dangerSoft,
      alignItems: "center",
      justifyContent:
        "center",
    },

    identityCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.surface,
    },

    profilePhoto: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: FASHION_THEME.surfaceMuted,
      alignItems: "center",
      justifyContent:
        "center",
      overflow: "hidden",
    },

    profilePhotoImage: {
      width: "100%",
      height: "100%",
    },

    identityText: {
      flex: 1,
      marginLeft: 12,
      marginRight: 8,
    },

    profileName: {
      fontSize: 17,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    profileEmail: {
      marginTop: 3,
      fontSize: 12,
      color: FASHION_THEME.muted,
    },

    editProfileButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.surfaceMuted,
    },

    editProfileText: {
      fontSize: 11,
      fontWeight: "700",
      color: FASHION_THEME.text,
    },

    avatarCard: {
      marginTop: 18,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.background,
    },

    cardHeader: {
      flexDirection: "row",
      alignItems:
        "flex-start",
      justifyContent:
        "space-between",
      gap: 10,
    },

    sectionTitle: {
      fontSize: 15,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    sectionSubtitle: {
      marginTop: 3,
      maxWidth: 220,
      fontSize: 11,
      lineHeight: 16,
      color: FASHION_THEME.muted,
    },

    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 999,
    },

    statusReady: {
      backgroundColor: FASHION_THEME.successSoft,
    },

    statusNeedsSetup: {
      backgroundColor: FASHION_THEME.warningSoft,
    },

    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },

    statusDotReady: {
      backgroundColor: FASHION_THEME.success,
    },

    statusDotNeedsSetup: {
      backgroundColor: FASHION_THEME.warning,
    },

    statusText: {
      fontSize: 9,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    avatarPreview: {
      marginTop: 13,
      height: 300,
      borderRadius: 16,
      backgroundColor: FASHION_THEME.surface,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
    },

    avatarImage: {
      width: "100%",
      height: "100%",
    },

    avatarPlaceholder: {
      flex: 1,
      alignItems: "center",
      justifyContent:
        "center",
      paddingHorizontal: 26,
    },

    avatarPlaceholderText: {
      marginTop: 10,
      fontSize: 11,
      lineHeight: 16,
      color: FASHION_THEME.softText,
      textAlign: "center",
    },

    manageAvatarButton: {
      marginTop: 12,
      minHeight: 44,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "center",
      gap: 7,
    },

    manageAvatarText: {
      fontSize: 12,
      fontWeight: "800",
      color: FASHION_THEME.onPrimary,
    },

    sectionHeading: {
      marginTop: 24,
      marginBottom: 8,
      fontSize: 15,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    detailsCard: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      paddingHorizontal: 14,
      backgroundColor: FASHION_THEME.surface,
    },

    detailRow: {
      minHeight: 47,
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "space-between",
      gap: 16,
      borderBottomWidth: 1,
      borderBottomColor: FASHION_THEME.border,
    },

    detailLabel: {
      fontSize: 12,
      color: FASHION_THEME.muted,
    },

    detailValue: {
      flex: 1,
      fontSize: 12,
      fontWeight: "700",
      color: FASHION_THEME.text,
      textAlign: "right",
    },

    analyticsCard: {
      borderRadius: 18,
      padding: 15,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.background,
    },

    analyticsTotalRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "space-between",
      marginBottom: 16,
      paddingBottom: 13,
      borderBottomWidth: 1,
      borderBottomColor: FASHION_THEME.border,
    },

    analyticsLabel: {
      fontSize: 13,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    analyticsHelp: {
      marginTop: 3,
      fontSize: 10,
      color: FASHION_THEME.muted,
    },

    analyticsTotal: {
      fontSize: 28,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    compositionRow: {
      marginBottom: 12,
    },

    compositionHeader: {
      flexDirection: "row",
      justifyContent:
        "space-between",
      marginBottom: 5,
    },

    compositionName: {
      fontSize: 11,
      fontWeight: "700",
      color: FASHION_THEME.text,
    },

    compositionMeta: {
      fontSize: 10,
      fontWeight: "600",
      color: FASHION_THEME.muted,
    },

    barBackground: {
      height: 7,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.border,
      overflow: "hidden",
    },

    barFill: {
      height: "100%",
      borderRadius: 999,
      backgroundColor: FASHION_THEME.primary,
    },

    emptyAnalyticsText: {
      fontSize: 11,
      lineHeight: 16,
      color: FASHION_THEME.softText,
      textAlign: "center",
      paddingVertical: 12,
    },

    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent:
        "center",
    },

    loadingText: {
      marginTop: 12,
      fontSize: 13,
      color: FASHION_THEME.muted,
    },

    shapeHelp: {
      fontSize: 12,
      lineHeight: 17,
      color: FASHION_THEME.softText,
      marginBottom: 12,
    },

    shapeGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },

    shapeOption: {
      width: "48%",
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.surface,
    },

    shapeOptionSelected: {
      borderColor: FASHION_THEME.accent,
      backgroundColor: FASHION_THEME.accentSoft,
    },

    shapeLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: FASHION_THEME.text,
    },

    shapeLabelSelected: {
      color: FASHION_THEME.primary,
    },

    shapeHint: {
      fontSize: 11,
      lineHeight: 15,
      color: FASHION_THEME.softText,
      marginTop: 4,
    },
  });
