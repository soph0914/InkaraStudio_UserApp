// File summary: settings.tsx - Settings tab. Account (avatar, style, profile), Plans, Support (feedback) and log out. New rows go in the SECTIONS list below.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  Switch,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import BottomTabBar from "../../src/app/BottomTabBar";
import { FASHION_THEME } from "../constants/fashionTheme";

type IconName = keyof typeof Ionicons.glyphMap;

// Saved on the phone; the app does not send these to the server yet
const NOTIFY_AVATAR_KEY = "settings.notifyAvatar";
const NOTIFY_TRYON_KEY = "settings.notifyTryOn";
const LANGUAGE_KEY = "settings.language";
const LANGUAGES = ["English", "Burmese", "Chinese"];

type SettingRow = {
  label: string;
  icon: IconName;
  route?: string;
};

type SettingSection = {
  title: string;
  rows: SettingRow[];
};

// Add new settings rows or sections to this list
const SECTIONS: SettingSection[] = [
  {
    title: "Account",
    rows: [
      { label: "Edit profile", icon: "create-outline", route: "/edit-profile" },
    ],
  },
  {
    title: "Plans",
    rows: [{ label: "Plus & Pro plans", icon: "sparkles-outline", route: "/plans" }],
  },
  {
    title: "Support",
    rows: [{ label: "Feedback", icon: "chatbubble-ellipses-outline", route: "/feedback" }],
  },
];

export default function SettingsScreen() {
  const router = useRouter();

  const [notifyAvatar, setNotifyAvatar] = useState(true);
  const [notifyTryOn, setNotifyTryOn] = useState(true);
  const [language, setLanguage] = useState("English");

  useEffect(() => {
    (async () => {
      const [avatar, tryOn, lang] = await Promise.all([
        SecureStore.getItemAsync(NOTIFY_AVATAR_KEY),
        SecureStore.getItemAsync(NOTIFY_TRYON_KEY),
        SecureStore.getItemAsync(LANGUAGE_KEY),
      ]);
      if (avatar !== null) setNotifyAvatar(avatar === "1");
      if (tryOn !== null) setNotifyTryOn(tryOn === "1");
      if (lang && LANGUAGES.includes(lang)) setLanguage(lang);
    })();
  }, []);

  const setToggle = async (key: string, value: boolean, setter: (v: boolean) => void) => {
    setter(value);
    await SecureStore.setItemAsync(key, value ? "1" : "0");
  };

  const chooseLanguage = () => {
    Alert.alert("Language", "Choose the app language", [
      ...LANGUAGES.map((name) => ({
        text: name,
        onPress: async () => {
          setLanguage(name);
          await SecureStore.setItemAsync(LANGUAGE_KEY, name);
        },
      })),
      { text: "Cancel", style: "cancel" as const },
    ]);
  };

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await SecureStore.deleteItemAsync("authToken");
          await SecureStore.deleteItemAsync("user");
          router.replace("/login");
        },
      },
    ]);
  };

  const onRowPress = (row: SettingRow) => {
    if (row.route) {
      router.push(row.route as any);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerSide} />
          <Text style={styles.title}>Settings</Text>
          <View style={styles.headerSide} />
        </View>

        {SECTIONS.map((section) => (
          <View key={section.title}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.card}>
              {section.rows.map((row, index) => (
                <TouchableOpacity
                  key={row.label}
                  style={[styles.row, index > 0 && styles.rowDivider]}
                  onPress={() => onRowPress(row)}
                >
                  <Ionicons name={row.icon} size={20} color={FASHION_THEME.primary} />
                  <Text style={styles.rowLabel}>{row.label}</Text>
                  <Ionicons name="chevron-forward" size={18} color={FASHION_THEME.softText} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={chooseLanguage}>
            <Ionicons name="language-outline" size={20} color={FASHION_THEME.primary} />
            <Text style={styles.rowLabel}>Language</Text>
            <Text style={styles.rowValue}>{language}</Text>
            <Ionicons name="chevron-forward" size={18} color={FASHION_THEME.softText} />
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Notifications</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="sparkles-outline" size={20} color={FASHION_THEME.primary} />
            <Text style={styles.rowLabel}>Avatar generated</Text>
            <Switch
              value={notifyAvatar}
              onValueChange={(value) => void setToggle(NOTIFY_AVATAR_KEY, value, setNotifyAvatar)}
              trackColor={{ false: FASHION_THEME.border, true: FASHION_THEME.accent }}
              thumbColor={FASHION_THEME.pageBackground}
            />
          </View>
          <View style={[styles.row, styles.rowDivider]}>
            <Ionicons name="shirt-outline" size={20} color={FASHION_THEME.primary} />
            <Text style={styles.rowLabel}>Try-on done</Text>
            <Switch
              value={notifyTryOn}
              onValueChange={(value) => void setToggle(NOTIFY_TRYON_KEY, value, setNotifyTryOn)}
              trackColor={{ false: FASHION_THEME.border, true: FASHION_THEME.accent }}
              thumbColor={FASHION_THEME.pageBackground}
            />
          </View>
        </View>

        <View style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color="#B3261E" />
            <Text style={[styles.rowLabel, styles.dangerText]}>Log out</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <BottomTabBar active="settings" />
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
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerSide: {
    width: 44,
    height: 44,
  },

  title: {
    fontSize: 18,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.softText,
    marginTop: 20,
    marginBottom: 8,
    textTransform: "uppercase",
  },

  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.pageBackground,
    marginBottom: 12,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },

  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: FASHION_THEME.border,
  },

  rowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: FASHION_THEME.text,
  },

  rowValue: {
    fontSize: 14,
    color: FASHION_THEME.softText,
  },

  dangerText: {
    color: "#B3261E",
  },
});
