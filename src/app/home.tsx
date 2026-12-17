// File summary: home.tsx - Home screen. Shows the new-user layout until the user has wardrobe items or try-on photos, then the existing-user layout.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import BottomTabBar from "../../src/app/BottomTabBar";
import LuckySpinCard from "../components/LuckySpinCard";
import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

type Profile = {
  full_name?: string | null;
  avatar_image?: string | null;
};

type NextEvent = {
  event_date: string;
  event_name: string;
  note?: string | null;
};

type TryOnSession = {
  session_id: number;
  result_image?: string | null;
  created_at?: string | null;
};

type IconName = keyof typeof Ionicons.glyphMap;

const WEEK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DISCOVER_LOOKS: { label: string; icons: IconName[] }[] = [
  { label: "Everyday casual", icons: ["shirt-outline", "bag-handle-outline"] },
  { label: "Dinner ready", icons: ["sparkles-outline", "woman-outline"] },
  { label: "Weekend", icons: ["sunny-outline", "bicycle-outline"] },
];

// Date helpers use local time and return YYYY-MM-DD keys
const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

// Monday of the week that contains the given date
const startOfWeek = (date: Date) => {
  const copy = new Date(date);
  const daysSinceMonday = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - daysSinceMonday);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const greetingWord = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

const countItems = (data: unknown) => {
  if (Array.isArray(data)) return data.length;
  if (data && Array.isArray((data as { items?: unknown[] }).items)) {
    return (data as { items: unknown[] }).items.length;
  }
  return 0;
};

const daysUntilLabel = (eventDate: string) => {
  const [year, month, day] = eventDate.slice(0, 10).split("-").map(Number);
  const target = new Date(year, month - 1, day).getTime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((target - today.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `In ${diff} days`;
};

const dayChipLabel = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((today.getTime() - dateOnly.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return date.toLocaleDateString("en-US", { weekday: "long" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export default function HomeScreen() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [nextEvent, setNextEvent] = useState<NextEvent | null>(null);
  const [tryOns, setTryOns] = useState<TryOnSession[]>([]);
  const [wardrobeCount, setWardrobeCount] = useState(0);
  const [avatarHidden, setAvatarHidden] = useState(false);

  const loadHome = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("authToken");
      if (!token) return;

      const headers = { Authorization: `Bearer ${token}` };
      const today = toDateKey(new Date());

      const [profileRes, nextRes, tryOnRes, wardrobeRes] = await Promise.all([
        fetch(`${API_URL}/api/profile`, { headers }),
        fetch(`${API_URL}/api/calendar/next?today=${today}`, { headers }),
        fetch(`${API_URL}/api/tryon`, { headers }),
        fetch(`${API_URL}/api/wardrobe`, { headers }),
      ]);

      if (profileRes.ok) setProfile(await profileRes.json());
      if (nextRes.ok) setNextEvent(await nextRes.json());
      if (tryOnRes.ok) {
        const data = await tryOnRes.json();
        setTryOns(Array.isArray(data) ? data : []);
      }
      if (wardrobeRes.ok) {
        setWardrobeCount(countItems(await wardrobeRes.json()));
      }
    } catch (error) {
      console.error("Home load error:", error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHome();
    }, [loadHome])
  );

  // Existing users have at least one outfit photo (wardrobe item or try-on)
  const recentTryOns = tryOns.filter((session) => !!session.result_image).slice(0, 10);
  const isExistingUser = recentTryOns.length > 0 || wardrobeCount > 0;

  const displayName = profile?.full_name?.trim() || "there";
  const eventKey = nextEvent?.event_date ? nextEvent.event_date.slice(0, 10) : null;

  const today = toDateKey(new Date());
  const monday = startOfWeek(new Date());
  const weekDays = WEEK_LABELS.map((label, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = toDateKey(date);
    return { label, number: date.getDate(), key, isToday: key === today };
  });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}

        <View style={styles.headerRow}>
          <View style={styles.headerTextBlock}>
            <Text style={styles.greeting}>
              {isExistingUser
                ? `${greetingWord()} ${displayName},`
                : `Welcome ${displayName},`}
            </Text>
            <Text style={styles.subGreeting}>
              {isExistingUser
                ? "Your next look starts here."
                : "Plan your looks, your way."}
            </Text>
          </View>

          <View style={styles.headerActions}>
          <TouchableOpacity
              style={styles.bellButton}
              onPress={() =>
                Alert.alert("Notifications", "Notifications are coming soon.")
              }
            >
              <Ionicons
                name="notifications-outline"
                size={18}
                color={FASHION_THEME.text}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* OUTFIT CALENDAR */}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Outfit calendar</Text>

          <TouchableOpacity
            style={styles.addEventPill}
            onPress={() => router.push("/calendar")}
          >
            <Text style={styles.addEventText}>+ Add event</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.weekRow}>
          {weekDays.map((day) => {
            const hasEvent = eventKey === day.key;
            return (
              <View
                key={day.key}
                style={[styles.dayCell, day.isToday && styles.dayCellToday]}
              >
                <Text style={[styles.dayLabel, day.isToday && styles.dayTextToday]}>
                  {day.label}
                </Text>
                <Text style={[styles.dayNumber, day.isToday && styles.dayTextToday]}>
                  {day.number}
                </Text>
                <View
                  style={[
                    styles.dayDot,
                    hasEvent &&
                      (day.isToday ? styles.dayDotOnToday : styles.dayDotActive),
                  ]}
                />
              </View>
            );
          })}
        </View>

        {nextEvent ? (
          <View style={styles.eventCard}>
            <Ionicons
              name="calendar-outline"
              size={20}
              color={FASHION_THEME.primary}
            />

            <View style={styles.eventTextBlock}>
              <Text style={styles.eventTitle}>{nextEvent.event_name}</Text>
              <Text style={styles.eventMeta}>
                {daysUntilLabel(nextEvent.event_date)}
                {nextEvent.note ? ` · ${nextEvent.note}` : ""}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.planButton}
              onPress={() => router.push("/stylist")}
            >
              <Text style={styles.planButtonText}>Plan outfit</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.emptyEventCard}
            onPress={() => router.push("/calendar")}
          >
            <Ionicons
              name="calendar-outline"
              size={22}
              color={FASHION_THEME.primary}
            />
            <Text style={styles.emptyEventText}>Add your first event</Text>
          </TouchableOpacity>
        )}

        <LuckySpinCard />

        {/* YOUR TWIN */}

        {!avatarHidden && (
          <View style={styles.twinCard}>
            <View style={styles.twinFigure}>
              {profile?.avatar_image ? (
                <Image source={{ uri: profile.avatar_image }} style={styles.twinImage} resizeMode="contain" />
              ) : (
                <Ionicons name="person-outline" size={44} color={FASHION_THEME.softText} />
              )}
            </View>

            <View style={styles.twinDivider} />

            <View style={styles.twinTextBlock}>
              <Text style={styles.twinTitle}>Your twin</Text>
              <Text style={styles.twinBody}>
                {isExistingUser ? "Preview outfits on your twin." : "Create your twin to preview looks."}
              </Text>
              {!isExistingUser && (
                <TouchableOpacity onPress={() => setAvatarHidden(true)}>
                  <Text style={styles.skipText}>Skip for now</Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={styles.twinButton}
              onPress={() => router.push(isExistingUser ? "/avatar" : "/profile-view")}
            >
              <Text style={styles.twinButtonText}>{isExistingUser ? "View twin" : "Create twin"}</Text>
              <Ionicons name="chevron-forward" size={14} color={FASHION_THEME.onPrimary} />
            </TouchableOpacity>
          </View>
        )}

        {/* RECENTLY TRIED ON */}

        <Text style={styles.sectionTitleSolo}>Recently tried on</Text>

        {recentTryOns.length === 0 ? (
          <View style={styles.emptyTryOnCard}>
            <Ionicons
              name="shirt-outline"
              size={24}
              color={FASHION_THEME.primary}
            />
            <Text style={styles.emptyTitle}>Your try-ons will appear here.</Text>
            <Text style={styles.emptySubtitle}>Add clothes to get started.</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tryOnRow}
          >
            {recentTryOns.map((session) => (
              <View key={session.session_id} style={styles.tryOnCard}>
                <Image
                  source={{ uri: session.result_image as string }}
                  style={styles.tryOnImage}
                  resizeMode="cover"
                />
                <View style={styles.dayChip}>
                  <Text style={styles.dayChipText}>
                    {dayChipLabel(session.created_at)}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        {/* DISCOVER */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Discover for you</Text>
            <Text style={styles.sectionSubtitle}>Explore outfit ideas</Text>
          </View>

          <TouchableOpacity onPress={() => router.push("/upload")}>
            <Text style={styles.linkText}>Shops →</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.discoverRow}
        >
          {DISCOVER_LOOKS.map((look) => (
            <TouchableOpacity
              key={look.label}
              style={styles.discoverCard}
              onPress={() => router.push("/upload")}
              activeOpacity={0.85}
            >
              <View style={styles.discoverArt}>
                {look.icons.map((icon) => (
                  <Ionicons
                    key={icon}
                    name={icon}
                    size={40}
                    color={FASHION_THEME.primary}
                  />
                ))}
              </View>
              <View style={styles.discoverLabel}>
                <Text style={styles.discoverLabelText}>{look.label}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={styles.swipeHint}>Swipe for more looks</Text>

        {/* STYLE THIS PIECE */}

        <Text style={styles.sectionTitleSolo}>Fit Check</Text>
        <Text style={styles.sectionSubtitle}>
          {isExistingUser
            ? "Build a look around something you own."
            : "Start with a favourite item."}
        </Text>

        <View style={styles.styleCard}>
          <View style={styles.pieceRow}>
            {(["shirt-outline", "bag-handle-outline", "woman-outline"] as IconName[]).map(
              (icon) => (
                <View key={icon} style={styles.pieceTile}>
                  <Ionicons name={icon} size={26} color={FASHION_THEME.primary} />
                </View>
              )
            )}
          </View>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.push(isExistingUser ? "/tryon" : "/wardrobe")}
          >
            <Text style={styles.primaryButtonText}>
              {isExistingUser ? "Style a piece" : "Add your first piece"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      <BottomTabBar active="home" />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.pageBackground,
  },

  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 16,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 8,
  },

  headerTextBlock: {
    flex: 1,
  },

  greeting: {
    fontSize: 22,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  subGreeting: {
    fontSize: 13,
    color: FASHION_THEME.softText,
    marginTop: 2,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  bellButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  sectionTitleSolo: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
    marginTop: 22,
    marginBottom: 10,
  },

  sectionSubtitle: {
    fontSize: 12,
    color: FASHION_THEME.softText,
    marginTop: 2,
  },

  addEventPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FASHION_THEME.primary,
  },

  addEventText: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    padding: 8,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  dayCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    borderRadius: 12,
  },

  dayCellToday: {
    backgroundColor: FASHION_THEME.primary,
  },

  dayLabel: {
    fontSize: 11,
    color: FASHION_THEME.softText,
  },

  dayNumber: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
    marginTop: 2,
  },

  dayTextToday: {
    color: FASHION_THEME.onPrimary,
  },

  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 4,
    backgroundColor: "transparent",
  },

  dayDotActive: {
    backgroundColor: FASHION_THEME.accent,
  },

  dayDotOnToday: {
    backgroundColor: FASHION_THEME.onPrimary,
  },

  eventCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  eventTextBlock: {
    flex: 1,
  },

  eventTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  eventMeta: {
    fontSize: 12,
    color: FASHION_THEME.softText,
    marginTop: 2,
  },

  planButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.primary,
  },

  planButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  emptyEventCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 12,
    padding: 16,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  emptyEventText: {
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.primary,
  },

  twinCard: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    padding: 14,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.accentSoft,
  },
  twinFigure: {
    width: 78,
    height: 110,
    alignItems: "center",
    justifyContent: "center",
  },
  twinImage: {
    width: 78,
    height: 110,
  },
  twinDivider: {
    width: 1,
    height: 84,
    marginHorizontal: 12,
    backgroundColor: FASHION_THEME.border,
  },
  twinTextBlock: {
    flex: 1,
    gap: 4,
    paddingRight: 8,
  },
  twinTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },
  twinBody: {
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.softText,
  },
  twinButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.primary,
  },
  twinButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  avatarCard: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    padding: 16,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  avatarTextBlock: {
    flex: 1,
    gap: 8,
    paddingRight: 8,
  },

  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  cardBody: {
    fontSize: 12,
    lineHeight: 17,
    color: FASHION_THEME.softText,
  },

  primaryButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.primary,
  },

  primaryButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },

  outlineButton: {
    alignSelf: "flex-start",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: FASHION_THEME.primary,
  },

  outlineButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  skipText: {
    fontSize: 12,
    fontWeight: "600",
    color: FASHION_THEME.primary,
    textDecorationLine: "underline",
  },

  avatarImage: {
    width: 120,
    height: 160,
  },

  avatarPlaceholder: {
    width: 110,
    height: 140,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyTryOnCard: {
    alignItems: "center",
    gap: 6,
    padding: 22,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  emptyTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  emptySubtitle: {
    fontSize: 12,
    color: FASHION_THEME.softText,
  },

  tryOnRow: {
    gap: 10,
  },

  tryOnCard: {
    width: 150,
    height: 200,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  tryOnImage: {
    width: "100%",
    height: "100%",
  },

  dayChip: {
    position: "absolute",
    left: 8,
    bottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.surface,
  },

  dayChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  linkText: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.accentDark,
  },

  discoverRow: {
    gap: 12,
    marginTop: 12,
  },

  discoverCard: {
    width: 170,
    height: 200,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: FASHION_THEME.accentSoft,
  },

  discoverArt: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 12,
  },

  discoverLabel: {
    position: "absolute",
    left: 8,
    bottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.surface,
  },

  discoverLabelText: {
    fontSize: 11,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  swipeHint: {
    fontSize: 11,
    color: FASHION_THEME.softText,
    textAlign: "center",
    marginTop: 8,
  },

  styleCard: {
    gap: 14,
    padding: 16,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  pieceRow: {
    flexDirection: "row",
    gap: 10,
  },

  pieceTile: {
    width: 64,
    height: 72,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },
});
