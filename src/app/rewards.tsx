// File summary: rewards.tsx - My rewards: stamps (claim 10 for a free try-on), free try-ons, and discount vouchers.
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";
import StampIcon from "../components/StampIcon";

const STAMPS_NEEDED = 10;
const BLUSH = "#FDE8F0";
const ROSE_EDGE = "#F4A6C1";
const VOUCHER_COLOR = "#E9A23B";
const VOUCHER_SOFT = "#FFF4DE";

type Reward = {
  reward_id: number;
  reward_type: "free_tryon" | "voucher";
  discount_percent: number | null;
  voucher_code: string | null;
  expires_at: string;
};

type RewardStatus = {
  stamps: number;
  rewards: Reward[];
};

// Date a free try-on or voucher expires (7 days after it was won)
const expiryText = (iso: string) =>
  `Expires ${new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;

const SLOT_GAP = 10;

export default function RewardsScreen() {
  const router = useRouter();
  const [gridWidth, setGridWidth] = useState(0);
  // Five circles per row: the row width is split into five equal circles
  const slotSize = gridWidth > 0 ? (gridWidth - 4 * SLOT_GAP) / 5 : 52;
  const [status, setStatus] = useState<RewardStatus | null>(null);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const response = await fetch(`${API_URL}/api/lucky/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (response.ok) {
        setStatus({
          stamps: typeof data.stamps === "number" ? data.stamps : 0,
          rewards: Array.isArray(data.rewards) ? (data.rewards as Reward[]) : [],
        });
      }
    } catch {
      setStatus((current) => current ?? { stamps: 0, rewards: [] });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const stamps = status?.stamps ?? 0;
  const canClaim = stamps >= STAMPS_NEEDED && !claiming;
  const tryOns = (status?.rewards ?? []).filter((item) => item.reward_type === "free_tryon");
  const vouchers = (status?.rewards ?? []).filter((item) => item.reward_type === "voucher");

  const claimTryOn = async () => {
    setClaiming(true);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const response = await fetch(`${API_URL}/api/lucky/claim`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        Alert.alert("Claim", data.error || "Could not claim right now.");
        return;
      }
      Alert.alert("Free try-on", "Your free virtual try-on is ready below.");
      await load();
    } catch {
      Alert.alert("Claim", "Could not reach the server. Check the connection and try again.");
    } finally {
      setClaiming(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My rewards</Text>
        <View style={styles.iconButton} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 1. Stamps: win them on the slot, claim 10 for a free try-on */}
        <Text style={styles.sectionTitle}>Stamps</Text>
        <View style={styles.stampCard}>
          <View style={styles.stampGrid} onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
            {Array.from({ length: STAMPS_NEEDED }, (_, index) => {
              const filled = index < stamps;
              return (
                <View
                  key={index}
                  style={[
                    styles.stampSlot,
                    { width: slotSize, height: slotSize, borderRadius: slotSize / 2 },
                    filled && styles.stampSlotFilled,
                  ]}
                >
                  <StampIcon width={30} height={22} muted={!filled} />
                </View>
              );
            })}
          </View>
          <Text style={styles.stampText}>
            {Math.min(stamps, STAMPS_NEEDED)} of {STAMPS_NEEDED} stamps
          </Text>
          <TouchableOpacity
            style={[styles.claimButton, !canClaim && styles.claimDisabled]}
            onPress={() => void claimTryOn()}
            disabled={!canClaim}
            activeOpacity={0.85}
          >
            <Text style={styles.claimText}>{claiming ? "Claiming..." : "Claim free try-on"}</Text>
          </TouchableOpacity>
        </View>

        {/* 2. Free virtual try-ons */}
        <Text style={styles.sectionTitle}>Free virtual try-on</Text>
        {tryOns.length === 0 ? (
          <Text style={styles.emptyText}>No free try-ons yet. Collect 10 stamps and claim one.</Text>
        ) : (
          tryOns.map((item) => (
            <View
              key={item.reward_id}
              style={[styles.rewardCard, { backgroundColor: FASHION_THEME.accentSoft, borderColor: FASHION_THEME.accent }]}
            >
              <MaterialCommunityIcons name="tshirt-crew" size={22} color={FASHION_THEME.accent} />
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>1 free virtual try-on</Text>
                <Text style={styles.cardMeta}>Saved to your account</Text>
                <Text style={styles.cardMeta}>{expiryText(item.expires_at)}</Text>
              </View>
            </View>
          ))
        )}

        {/* 3. Discounts and vouchers */}
        <Text style={styles.sectionTitle}>Discounts & vouchers</Text>
        {vouchers.length === 0 ? (
          <Text style={styles.emptyText}>No vouchers yet. Win a discount on the Daily Style Slot.</Text>
        ) : (
          vouchers.map((voucher) => (
            <View
              key={voucher.reward_id}
              style={[styles.rewardCard, { backgroundColor: VOUCHER_SOFT, borderColor: VOUCHER_COLOR }]}
            >
              <Ionicons name="pricetag" size={22} color={VOUCHER_COLOR} />
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{voucher.discount_percent}% off</Text>
                <Text style={styles.cardMeta}>Code: {voucher.voucher_code}</Text>
                <Text style={styles.cardMeta}>Use it at checkout</Text>
                <Text style={styles.cardMeta}>{expiryText(voucher.expires_at)}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FASHION_THEME.pageBackground },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  iconButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700", color: FASHION_THEME.text },
  scrollContent: { padding: 20, gap: 12 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: FASHION_THEME.text, marginTop: 8 },

  stampCard: {
    padding: 14,
    gap: 10,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.accentSoft,
  },
  stampGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: SLOT_GAP,
  },
  stampSlot: {
    borderWidth: 1.5,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  stampSlotFilled: {
    backgroundColor: BLUSH,
    borderColor: ROSE_EDGE,
  },
  stampText: { fontSize: 14, fontWeight: "700", color: FASHION_THEME.text, textAlign: "center" },
  hintText: { fontSize: 12, color: FASHION_THEME.softText, textAlign: "center" },
  claimButton: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: FASHION_THEME.primary,
  },
  claimDisabled: { opacity: 0.45 },
  claimText: { fontSize: 14, fontWeight: "700", color: FASHION_THEME.onPrimary },

  rewardCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: FASHION_THEME.text },
  cardMeta: { fontSize: 12, color: FASHION_THEME.softText, marginTop: 2 },
  emptyText: { fontSize: 13, color: FASHION_THEME.softText },
});
