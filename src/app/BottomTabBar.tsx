// File summary: BottomTabBar.tsx - Bottom navigation bar with the five main tabs: Home, Shops, Try-on, Wardrobe and Settings.
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FASHION_THEME } from "../constants/fashionTheme";

type TabId = "home" | "shops" | "tryon" | "wardrobe" | "settings";

// Screen names that older pages pass in, mapped to the tab they belong to
type TabKey = TabId | "upload" | "profile" | "stylist";

// Icons come from Ionicons, or from MaterialCommunityIcons when Ionicons has no matching icon
type TabIcon =
  | { family: "ion"; name: keyof typeof Ionicons.glyphMap }
  | { family: "mci"; name: keyof typeof MaterialCommunityIcons.glyphMap };

const ACTIVE_TAB: Record<TabKey, TabId | null> = {
  home: "home",
  shops: "shops",
  upload: "shops",
  tryon: "tryon",
  wardrobe: "wardrobe",
  settings: "settings",
  profile: "settings",
  stylist: null,
};

const TABS: { key: TabId; label: string; route: string; inactive: TabIcon; active: TabIcon }[] = [
  { key: "home", label: "Home", route: "/home", inactive: { family: "ion", name: "home-outline" }, active: { family: "ion", name: "home" } },
  { key: "shops", label: "Shops", route: "/shops", inactive: { family: "ion", name: "storefront-outline" }, active: { family: "ion", name: "storefront" } },
  { key: "tryon", label: "Try-on", route: "/tryon", inactive: { family: "mci", name: "tshirt-crew-outline" }, active: { family: "mci", name: "tshirt-crew" } },
  { key: "wardrobe", label: "Wardrobe", route: "/wardrobe", inactive: { family: "mci", name: "hanger" }, active: { family: "mci", name: "hanger" } },
  { key: "settings", label: "Settings", route: "/settings", inactive: { family: "ion", name: "settings-outline" }, active: { family: "ion", name: "settings" } },
];

export default function BottomTabBar({ active, compact }: { active: TabKey; compact?: boolean }) {
  const router = useRouter();
  const activeTab = ACTIVE_TAB[active];
  // Lift the icons above the phone's bottom bar (home indicator area)
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, compact && styles.containerCompact, { paddingBottom: compact ? 4 : Math.max(insets.bottom, 8) }]}>
      {TABS.map((tab) => {
        const isActive = tab.key === activeTab;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            onPress={() => router.push(tab.route as any)}
            accessibilityLabel={tab.label}
          >
            <View style={styles.iconWrap}>
              {(() => {
                const icon = isActive ? tab.active : tab.inactive;
                const iconColor = isActive ? FASHION_THEME.accent : FASHION_THEME.softText;
                const iconSize = compact ? 18 : 22;
                // MaterialCommunityIcons draw smaller than Ionicons at the same size, so enlarge them to match
                return icon.family === "mci" ? (
                  <MaterialCommunityIcons name={icon.name} size={iconSize + 5} color={iconColor} />
                ) : (
                  <Ionicons name={icon.name} size={iconSize} color={iconColor} />
                );
              })()}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: { height: 22, justifyContent: "center", alignItems: "center" },
  container: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    paddingTop: 10,
  },
  containerCompact: { paddingTop: 4, paddingBottom: 4 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
});
