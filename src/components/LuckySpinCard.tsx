// File summary: LuckySpinCard.tsx - "Daily Style Slot" card on the Home page. Pull the lever down or tap it to spin; the Try plate is display only. The server decides wins.
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useRef, useState } from "react";
import { Alert, Animated, PanResponder, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";
import StampIcon from "./StampIcon";
import DiscountBadge from "./DiscountBadge";

// Symbols on the reels: a stamp, or a discount percentage
type ReelSymbol = "stamp" | "5" | "10" | "15" | "25";

const STAMPS_PER_TRYON = 10;

type Status = {
  can_spin: boolean;
};

type SpinOutcome = {
  result: "stamp" | "voucher" | "lose";
  stamps?: number;
  reels: string[];
  reward: { discount_percent: number | null; voucher_code: string | null } | null;
};

const REEL_SYMBOLS: string[] = ["stamp", "5", "10", "15", "25"];
const toSymbol = (value: string): ReelSymbol => (REEL_SYMBOLS.includes(value) ? (value as ReelSymbol) : "stamp");

const SYMBOL_LIST: ReelSymbol[] = ["stamp", "5", "10", "15", "25"];

// Colours from the design
const CARD_BG = FASHION_THEME.accentSoft;
const TEXT_PLUM = FASHION_THEME.primary;
const SOFT_PLUM = "#9A6A80";
const MACHINE = FASHION_THEME.border;
const MACHINE_DARK = "#8CCFD2";
const GOLD = FASHION_THEME.accent;
const GOLD_DEEP = FASHION_THEME.primary;
const CREAM = "#FFF9F2";
const CREAM_EDGE = "#E8C9B5";
const KNOB = FASHION_THEME.primary;


// Lever geometry. The arm pivots at PIVOT_X / PIVOT_Y inside the lever column,
// and swings a full 180 degrees: up, round the right side, and down.
const MACHINE_WIDTH = 210;
const PIVOT_X = 20; // pivot inside the lever column
const PIVOT_Y = 126;
const LEVER_OFFSET = 18; // gap from the machine's right edge to the lever pivot
const ARM_LENGTH = 44; // pivot to knob centre
const KNOB_SIZE = 34;
const BOX = 2 * (ARM_LENGTH + KNOB_SIZE / 2); // square box centred on the pivot, rotated around its centre
const CENTER = BOX / 2;
const LEVER_MAX_ANGLE = 180;
const LEVER_TRAVEL = 120; // finger distance for a full pull
const PULL_NEEDED = 60; // finger distance that starts a spin
const TAP_SLOP = 8; // movement under this counts as a tap on the lever

const STATUS_TIMEOUT_MS = 8000;
const SPIN_TIMEOUT_MS = 15000;

// Calls the backend with the login token and gives up after a while instead of hanging
const requestJson = async (path: string, method: "GET" | "POST", timeoutMs: number) => {
  const token = await SecureStore.getItemAsync("authToken");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    return { ok: response.ok, data };
  } finally {
    clearTimeout(timer);
  }
};

const resultMessage = (outcome: SpinOutcome) => {
  if (outcome.result === "stamp") {
    return `You got a stamp! ${outcome.stamps ?? 0} of ${STAMPS_PER_TRYON} collected.`;
  }
  if (outcome.result === "voucher" && outcome.reward) {
    return `You won ${outcome.reward.discount_percent}% off! Code: ${outcome.reward.voucher_code}`;
  }
  return "No win this time. Try again.";
};

const SymbolIcon = ({ symbol }: { symbol: ReelSymbol }) => {
  if (symbol === "stamp") {
    return <StampIcon />;
  }
  return <DiscountBadge value={symbol} />;
};

const randomSymbol = (): ReelSymbol => SYMBOL_LIST[Math.floor(Math.random() * SYMBOL_LIST.length)];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// A loss must never show a full line of matching symbols on the top or bottom row.
// The top and bottom rows are only spinning filler, so change one symbol in any such line.
const breakLines = (grid: ReelSymbol[][]) => {
  const next = grid.map((column) => [...column]);
  for (const row of [0, 2]) {
    if (next[0][row] === next[1][row] && next[1][row] === next[2][row]) {
      const current = next[2][row];
      const options = SYMBOL_LIST.filter((symbol) => symbol !== current);
      next[2][row] = options[Math.floor(Math.random() * options.length)];
    }
  }
  return next;
};

export default function LuckySpinCard() {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  // Three reels, each showing three rows (top, middle, bottom) = 9 boxes
  const [cells, setCells] = useState<ReelSymbol[][]>([
    ["stamp", "5", "stamp"],
    ["10", "stamp", "15"],
    ["stamp", "25", "stamp"],
  ]);
  const [winning, setWinning] = useState(false);
  const stoppedRef = useRef<boolean[]>([false, false, false]);
  const [spinning, setSpinning] = useState(false);
  const [message, setMessage] = useState("Pull the lever down to spin.");
  // Lever progress: 0 = up, 1 = pulled all the way down
  const leverAnim = useRef(new Animated.Value(0)).current;

  const spinningRef = useRef(false);
  const canSpinRef = useRef(false);
  const spinRef = useRef<() => void>(() => {});

  const loadStatus = async () => {
    setStatusError(null);
    try {
      const { ok, data } = await requestJson("/api/lucky/status", "GET", STATUS_TIMEOUT_MS);
      if (!ok) {
        throw new Error(data?.error || "Could not load the lucky spin.");
      }
      setStatus(data as Status);
    } catch (error) {
      setStatus(null);
      setStatusError(
        error instanceof Error && error.name === "AbortError"
          ? "The server did not answer. Check that the backend is running and the app's server address is correct."
          : error instanceof Error
            ? error.message
            : "Could not load the lucky spin."
      );
    }
  };

  // Reload every time the Home page is shown
  useFocusEffect(
    useCallback(() => {
      void loadStatus();
    }, [])
  );

  const canSpin = !!status && status.can_spin && !spinning;
  canSpinRef.current = canSpin;

  // Lever springs back up
  const returnLever = () => {
    Animated.spring(leverAnim, { toValue: 0, friction: 6, tension: 80, useNativeDriver: true }).start();
  };
  const leverRotation = leverAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", `${LEVER_MAX_ANGLE}deg`],
  });

  const spin = async () => {
    if (spinningRef.current || !canSpinRef.current) return;

    spinningRef.current = true;
    setSpinning(true);
    setWinning(false);
    setMessage("Spinning...");
    stoppedRef.current = [false, false, false];

    // Each step moves the symbols up one row and adds a new symbol at the bottom
    const timer = setInterval(() => {
      setCells((prev) =>
        prev.map((column, c) => (stoppedRef.current[c] ? column : [column[1], column[2], randomSymbol()]))
      );
    }, 60);

    try {
      const [{ ok, data }] = await Promise.all([
        requestJson("/api/lucky/spin", "POST", SPIN_TIMEOUT_MS),
        wait(2400),
      ]);
      if (!ok) {
        throw new Error(data?.error || "Could not spin right now.");
      }
      const outcome = data as SpinOutcome;

      // Reels stop one after another, left to right, on the middle row
      for (let c = 0; c < 3; c++) {
        await wait(c === 0 ? 0 : 700);
        stoppedRef.current[c] = true;
        const finalSymbol = toSymbol(outcome.reels[c]);
        setCells((prev) =>
          prev.map((column, index) => (index === c ? [randomSymbol(), finalSymbol, randomSymbol()] : column))
        );
      }

      clearInterval(timer);
      await wait(200);
      if (outcome.result === "lose") {
        setCells((prev) => breakLines(prev));
      }
      setWinning(outcome.result !== "lose");
      setMessage(resultMessage(outcome));
      await loadStatus();
    } catch (error) {
      stoppedRef.current = [true, true, true];
      clearInterval(timer);
      setMessage("Could not spin this time.");
      Alert.alert("Lucky spin", error instanceof Error ? error.message : "Could not spin right now.");
      await loadStatus();
    } finally {
      clearInterval(timer);
      spinningRef.current = false;
      setSpinning(false);
      returnLever();
    }
  };
  spinRef.current = () => {
    void spin();
  };

  // Pulls the lever all the way down, then spins. It stays down until the spin finishes.
  const pullLever = () => {
    if (!canSpinRef.current) return;
    Animated.timing(leverAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    spinRef.current();
  };

  // Drag the lever down and let go to spin, or tap the lever to spin
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => canSpinRef.current,
      onMoveShouldSetPanResponder: () => canSpinRef.current,
      onPanResponderMove: (_, gesture) => {
        leverAnim.setValue(Math.max(0, Math.min(1, gesture.dy / LEVER_TRAVEL)));
      },
      onPanResponderRelease: (_, gesture) => {
        const tapped = Math.abs(gesture.dx) < TAP_SLOP && Math.abs(gesture.dy) < TAP_SLOP;
        if ((gesture.dy >= PULL_NEEDED || tapped) && canSpinRef.current) {
          pullLever();
        } else {
          returnLever();
        }
      },
      onPanResponderTerminate: () => returnLever(),
    })
  ).current;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <TouchableOpacity style={styles.rewardsLink} onPress={() => router.push("/rewards")} hitSlop={8}>
          <Text style={styles.rewardsLinkText}>My rewards</Text>
          <Text style={styles.rewardsLinkArrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.machineRow}>
        <View style={styles.machine}>
          <View style={styles.arch}>
            <View style={styles.dome} />
          </View>

          <View style={styles.banner}>
            <Text style={styles.bannerText}>Get ur rewards</Text>
          </View>

          <View style={styles.window}>
            {cells.map((column, c) => (
              <View key={c} style={styles.reelColumn}>
                <View style={styles.reelStrip}>
                  {column.map((symbol, r) => (
                    <View key={r} style={[styles.reelCell, winning && r === 1 && styles.reelCellWin]}>
                      <SymbolIcon symbol={symbol} />
                    </View>
                  ))}
                </View>
              </View>
            ))}
            <LinearGradient pointerEvents="none" colors={[MACHINE_DARK, "rgba(140,207,210,0)"]} style={styles.fadeTop} />
            <LinearGradient pointerEvents="none" colors={["rgba(140,207,210,0)", MACHINE_DARK]} style={styles.fadeBottom} />
          </View>

          <View style={styles.plate}>
            <Text style={styles.plateText}>{winning ? "Win" : "Try"}</Text>
          </View>
        </View>

        <View style={[styles.leverWrap, !canSpin && styles.leverDisabled]} {...panResponder.panHandlers}>
          <Animated.View style={[styles.leverGroup, { transform: [{ rotate: leverRotation }] }]}>
            <View style={styles.leverArm} />
            <View style={styles.leverBase} />
            <View style={styles.leverKnob}>
              <View style={styles.leverShine} />
            </View>
          </Animated.View>
        </View>
      </View>

      <Text style={styles.message}>{message}</Text>

      {statusError && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{statusError}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => void loadStatus()}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    padding: 16,
    borderRadius: 22,
    backgroundColor: CARD_BG,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },
  rewardsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  rewardsLinkText: {
    fontSize: 13,
    fontStyle: "italic",
    color: FASHION_THEME.primary,
  },
  rewardsLinkArrow: {
    fontSize: 16,
    color: FASHION_THEME.primary,
    marginTop: -2,
  },

  // Machine
  machineRow: {
    alignItems: "center",
  },
  machine: {
    width: MACHINE_WIDTH,
    backgroundColor: MACHINE,
    borderRadius: 18,
    paddingBottom: 16,
    paddingHorizontal: 12,
    borderWidth: 3,
    borderColor: GOLD,
    overflow: "hidden",
  },
  arch: {
    height: 26,
    marginHorizontal: -12,
    backgroundColor: MACHINE_DARK,
    alignItems: "center",
    overflow: "hidden",
  },
  dome: {
    position: "absolute",
    top: -26,
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: GOLD,
  },
  banner: {
    marginTop: 8,
    alignItems: "center",
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: GOLD,
    borderWidth: 2,
    borderColor: GOLD_DEEP,
  },
  bannerText: {
    fontSize: 14,
    fontWeight: "900",
    color: TEXT_PLUM,
    letterSpacing: 1,
  },
  window: {
    marginTop: 10,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 8,
    height: 96,
    borderRadius: 14,
    backgroundColor: MACHINE_DARK,
    borderWidth: 2,
    borderColor: GOLD,
    overflow: "hidden",
  },
  reelColumn: {
    flex: 1,
    overflow: "hidden",
  },
  // Three symbols per reel: the middle one is fully shown, the ones above and below are cut off
  reelStrip: {
    position: "absolute",
    top: -18,
    left: 0,
    right: 0,
  },
  reelCell: {
    height: 40,
    marginBottom: 4,
    borderRadius: 10,
    backgroundColor: CREAM,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: CREAM_EDGE,
  },
  fadeTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 26,
  },
  fadeBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 26,
  },
  reelCellWin: {
    borderColor: GOLD,
    borderWidth: 3,
  },
  plate: {
    marginTop: 12,
    alignSelf: "center",
    minWidth: 130,
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: GOLD,
    borderWidth: 2,
    borderColor: GOLD_DEEP,
  },
  plateText: {
    fontSize: 16,
    fontWeight: "800",
    color: TEXT_PLUM,
    letterSpacing: 1,
  },

  // Lever: sits on the right of the machine and swings from its base
  leverWrap: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "50%",
    marginLeft: MACHINE_WIDTH / 2 - PIVOT_X + LEVER_OFFSET,
    width: PIVOT_X + ARM_LENGTH + KNOB_SIZE / 2 + 4,
  },
  leverDisabled: {
    opacity: 0.45,
  },
  leverGroup: {
    position: "absolute",
    left: PIVOT_X - CENTER,
    top: PIVOT_Y - CENTER,
    width: BOX,
    height: BOX,
  },
  leverArm: {
    position: "absolute",
    left: CENTER - 4,
    top: CENTER - ARM_LENGTH + KNOB_SIZE / 2,
    width: 8,
    height: ARM_LENGTH - KNOB_SIZE / 2,
    borderRadius: 4,
    backgroundColor: GOLD,
    borderWidth: 1,
    borderColor: GOLD_DEEP,
  },
  leverBase: {
    position: "absolute",
    left: CENTER - 11,
    top: CENTER - 11,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: GOLD,
    borderWidth: 3,
    borderColor: GOLD_DEEP,
  },
  leverKnob: {
    position: "absolute",
    left: CENTER - KNOB_SIZE / 2,
    top: CENTER - ARM_LENGTH - KNOB_SIZE / 2,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    backgroundColor: KNOB,
    borderWidth: 3,
    borderColor: GOLD_DEEP,
  },
  leverShine: {
    position: "absolute",
    top: 6,
    left: 7,
    width: 10,
    height: 6,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.5)",
  },

  caption: {
    fontSize: 13,
    fontStyle: "italic",
    color: FASHION_THEME.softText,
    textAlign: "center",
    marginTop: 10,
  },
  message: {
    fontSize: 13,
    fontWeight: "600",
    color: FASHION_THEME.text,
    textAlign: "center",
    marginTop: 8,
    minHeight: 20,
  },
  errorBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: FASHION_THEME.dangerSoft,
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    fontSize: 12,
    color: FASHION_THEME.text,
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: FASHION_THEME.primary,
  },
  retryText: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.onPrimary,
  },
});
