// File summary: upload.tsx - Upload tab. Top icons open the try-on cart and wardrobe panels, a try-on card opens the try-on page, and Shop A / Shop B rows open their product pages.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FASHION_THEME } from "../constants/fashionTheme";
import BottomTabBar from "../../src/app/BottomTabBar";

export default function UploadScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}

        <View style={styles.headerRow}>
          <Text style={styles.title}>Try On</Text>
        </View>

        {/* TRY-ON CARD */}

        <View style={styles.tryOnCard}>
          <View style={styles.avatarPlaceholder}>
            <Ionicons
              name="person-outline"
              size={110}
              color={FASHION_THEME.softText}
            />
          </View>

          <TouchableOpacity
            style={styles.tryOnButton}
            onPress={() => router.push("/tryon")}
            activeOpacity={0.85}
          >
            <Text style={styles.tryOnButtonText}>Try on</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <BottomTabBar active="upload" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surface,
    paddingHorizontal: 24,
  },

  scrollContent: {
    paddingTop: 8,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  tryOnCard: {
    marginTop: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surfaceMuted,
    padding: 16,
    alignItems: "center",
    gap: 14,
  },

  avatarPlaceholder: {
    width: "100%",
    height: 420,
    borderRadius: 14,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  tryOnButton: {
    alignSelf: "stretch",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.accent,
    alignItems: "center",
  },

  tryOnButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FASHION_THEME.text,
    marginTop: 24,
    marginBottom: 4,
  },

  shopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },

  shopName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  previewRow: {
    flexDirection: "row",
    gap: 6,
  },

  previewBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },

  previewNumber: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },
});
