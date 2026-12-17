// File summary: plans.tsx - Shows the Free, Plus and Pro plans. Prices and purchasing are not set up yet.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FASHION_THEME } from "../constants/fashionTheme";

type Plan = {
  name: string;
  tagline: string;
  features: string[];
  highlight?: boolean;
};

const PLANS: Plan[] = [
  {
    name: "Free",
    tagline: "Get started with your wardrobe",
    features: ["Build your wardrobe", "Browse shops", "Basic try-on"],
  },
  {
    name: "Plus",
    tagline: "Style more, every day",
    features: ["Everything in Free", "More try-ons each month", "Outfit suggestions for your calendar"],
    highlight: true,
  },
  {
    name: "Pro",
    tagline: "For the fashion lover",
    features: ["Everything in Plus", "Unlimited try-ons", "Early access to new features"],
  },
];

export default function PlansScreen() {
  const router = useRouter();

  const choose = (plan: Plan) => {
    Alert.alert(plan.name, "Plan purchases are not available yet.");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Plans</Text>
        <View style={styles.iconButton} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {PLANS.map((plan) => (
          <View key={plan.name} style={[styles.card, plan.highlight && styles.cardHighlight]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.planName, plan.highlight && styles.planNameHighlight]}>{plan.name}</Text>
              {plan.highlight && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Popular</Text>
                </View>
              )}
            </View>
            <Text style={styles.tagline}>{plan.tagline}</Text>

            {plan.features.map((feature) => (
              <View key={feature} style={styles.featureRow}>
                <Ionicons name="checkmark-circle" size={16} color={FASHION_THEME.primary} />
                <Text style={styles.featureText}>{feature}</Text>
              </View>
            ))}

            <TouchableOpacity
              style={[styles.button, plan.highlight && styles.buttonHighlight]}
              onPress={() => choose(plan)}
              activeOpacity={0.85}
            >
              <Text style={[styles.buttonText, plan.highlight && styles.buttonTextHighlight]}>
                {plan.name === "Free" ? "Current plan" : `Choose ${plan.name}`}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FASHION_THEME.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  iconButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", color: FASHION_THEME.text },
  scrollContent: { padding: 20, gap: 14 },
  card: {
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },
  cardHighlight: { borderColor: FASHION_THEME.primary, borderWidth: 2 },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  planName: { fontSize: 20, fontWeight: "700", color: FASHION_THEME.text },
  planNameHighlight: { color: FASHION_THEME.primary },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: FASHION_THEME.accentSoft,
  },
  badgeText: { fontSize: 11, fontWeight: "700", color: FASHION_THEME.accentDark },
  tagline: { fontSize: 13, color: FASHION_THEME.softText, marginTop: 4, marginBottom: 12 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  featureText: { flex: 1, fontSize: 14, color: FASHION_THEME.text },
  button: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: FASHION_THEME.primary,
  },
  buttonHighlight: { backgroundColor: FASHION_THEME.primary },
  buttonText: { fontSize: 14, fontWeight: "700", color: FASHION_THEME.primary },
  buttonTextHighlight: { color: FASHION_THEME.onPrimary },
});
