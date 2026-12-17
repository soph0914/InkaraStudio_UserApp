// File summary: setup.tsx - Fun 3-step setup after sign-up: gender, style vibes and preferred language.
import { Ionicons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import type { ImageSourcePropType } from "react-native";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";
import { STYLE_IMAGES } from "../constants/styleImages";

type IconName = ComponentProps<typeof Ionicons>["name"];

const GENDERS: { label: string; value: string; icon: IconName }[] = [
  { label: "Female", value: "Female", icon: "female-outline" },
  { label: "Male", value: "Male", icon: "male-outline" },
];

const STYLES: { label: string; icon: IconName }[] = [
  { label: "Streetwear", icon: "flame-outline" },
  { label: "Sporty", icon: "fitness-outline" },
  { label: "Casual", icon: "shirt-outline" },
  { label: "Formal", icon: "briefcase-outline" },
  { label: "Y2K", icon: "sparkles-outline" },
  { label: "Vintage", icon: "cafe-outline" },
  { label: "Old Money", icon: "diamond-outline" },
  { label: "Elegance", icon: "rose-outline" },
];

const LANGUAGES: { label: string; value: string; hello: string }[] = [
  { label: "English", value: "English", hello: "Hello" },
  { label: "Burmese", value: "Burmese", hello: "မင်္ဂလာပါ" },
  { label: "Chinese", value: "Chinese", hello: "你好" },
  { label: "Thai", value: "Thai", hello: "สวัสดี" },
];

const STEP_TITLES = [
  "Who are you dressing?",
  "Pick your style vibes",
  "Which language feels like home?",
];

export default function SetupScreen() {
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState<string | null>(null);
  const [styles, setStyles] = useState<string[]>([]);
  const [language, setLanguage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fade = useRef(new Animated.Value(1)).current;

  const changeStep = (next: number) => {
    Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => {
      setStep(next);
      setError("");
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    });
  };

  const MAX_STYLES = 3;

  const toggleStyle = (style: string) => {
    if (styles.includes(style)) {
      setStyles((current) => current.filter((item) => item !== style));
      setError("");
      return;
    }
    if (styles.length >= MAX_STYLES) {
      setError(`You can choose up to ${MAX_STYLES} styles. Tap one to remove it first.`);
      return;
    }
    setStyles((current) => [...current, style]);
    setError("");
  };

  const canContinue =
    (step === 0 && !!gender) || (step === 1 && styles.length > 0) || (step === 2 && !!language);

  const handleNext = () => {
    if (!canContinue) {
      setError(step === 1 ? "Pick at least one vibe to continue." : "Choose one to continue.");
      return;
    }
    if (step < 2) {
      changeStep(step + 1);
      return;
    }
    finish();
  };

  const finish = async () => {
    setSaving(true);
    setError("");

    try {
      const token = await SecureStore.getItemAsync("authToken");
      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(`${API_URL}/api/profile/setup`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gender,
          style_preferences: styles,
          preferred_language: language,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not save your setup. Please try again.");
        return;
      }

      router.replace("/home");
    } catch (err) {
      console.error("Setup error:", err);
      setError("Cannot connect to the server. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const progress = (step + 2) / 4;

  return (
    <SafeAreaView style={s.container} edges={["top", "bottom"]}>
      <View style={s.top}>
        <View style={s.topBar}>
          <TouchableOpacity
            onPress={() => (step > 0 ? changeStep(step - 1) : router.replace("/register"))}
            style={s.backButton}
            hitSlop={10}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={FASHION_THEME.primary} />
          </TouchableOpacity>

          <Image
            source={require("../../assets/images/logo.png")}
            style={s.logoSmall}
            resizeMode="contain"
          />
        </View>

        <Text style={s.greet}>Let's get you dressed</Text>

        <View style={s.progressRow}>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${((step + 2) / 4) * 100}%` }]} />
          </View>
          <Text style={s.progressText}>Step {step + 2} of 4</Text>
        </View>

        <View style={s.heroIcon}>
          <Ionicons name="shirt-outline" size={44} color={FASHION_THEME.primary} />
        </View>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fade }}>
          <Text style={s.title}>{STEP_TITLES[step]}</Text>

          {step === 0 && (
            <View style={s.genderRow}>
              {GENDERS.map((item) => {
                const active = gender === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[s.genderCard, active && s.cardActive]}
                    onPress={() => setGender(item.value)}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name={item.icon}
                      size={36}
                      color={active ? FASHION_THEME.onPrimary : FASHION_THEME.primary}
                    />
                    <Text style={[s.genderLabel, active && s.textActive]}>{item.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {step === 1 && (
            <Text style={s.limitHint}>Choose up to 3 · {styles.length}/3 selected</Text>
          )}

          {step === 1 && (
            <View style={s.styleGrid}>
              {STYLES.map((item) => {
                const active = styles.includes(item.label);
                return (
                  <TouchableOpacity
                    key={item.label}
                    style={[s.styleTile, active && s.cardActive]}
                    onPress={() => toggleStyle(item.label)}
                    activeOpacity={0.85}
                  >
                    {STYLE_IMAGES[gender ?? ""]?.[item.label] ? (
                      <Image
                        source={STYLE_IMAGES[gender ?? ""]?.[item.label] as ImageSourcePropType}
                        style={s.styleImage}
                        resizeMode="contain"
                      />
                    ) : (
                      <View style={s.stylePlaceholder}>
                        <Ionicons
                          name={item.icon}
                          size={34}
                          color={active ? FASHION_THEME.onPrimary : FASHION_THEME.accent}
                        />
                      </View>
                    )}
                    <Text style={[s.styleLabel, active && s.textActive]}>{item.label}</Text>
                    {active && (
                      <View style={s.checkBadge}>
                        <Ionicons name="checkmark" size={14} color={FASHION_THEME.primary} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {step === 2 && (
            <View style={s.languageList}>
              {LANGUAGES.map((item) => {
                const active = language === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[s.languageCard, active && s.cardActive]}
                    onPress={() => setLanguage(item.value)}
                    activeOpacity={0.85}
                  >
                    <View style={s.languageText}>
                      <Text style={[s.helloText, active && s.textActive]}>{item.hello}</Text>
                      <Text style={[s.languageLabel, active && s.textActive]}>{item.label}</Text>
                    </View>
                    <Ionicons
                      name={active ? "radio-button-on" : "radio-button-off"}
                      size={22}
                      color={active ? FASHION_THEME.onPrimary : FASHION_THEME.softText}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {!!error && <Text style={s.error}>{error}</Text>}
        </Animated.View>
      </ScrollView>

      <View style={s.footer}>
        <TouchableOpacity
          style={[s.button, (!canContinue || saving) && s.buttonDisabled]}
          onPress={handleNext}
          disabled={saving}
          activeOpacity={0.86}
        >
          {saving ? (
            <ActivityIndicator color={FASHION_THEME.onPrimary} />
          ) : (
            <Text style={s.buttonText}>{step === 2 ? "Let's go" : "Next"}</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.pageBackground,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.surface,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
  },
  backPlaceholder: {
    width: 32,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: FASHION_THEME.surfaceMuted,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: FASHION_THEME.accent,
  },
  stepCount: {
    fontSize: 13,
    color: FASHION_THEME.softText,
    fontWeight: "600",
    width: 32,
    textAlign: "right",
  },
  content: {
    padding: 24,
    paddingTop: 28,
    paddingBottom: 24,
  },
  kicker: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.accent,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: FASHION_THEME.text,
    marginTop: 14,
    marginBottom: 22,
    lineHeight: 32,
    textAlign: "center",
  },
  top: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 18,
    backgroundColor: FASHION_THEME.pageBackground,
    borderBottomWidth: 1,
    borderBottomColor: FASHION_THEME.border,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 44,
  },
  logoSmall: {
    width: 40,
    height: 40,
  },
  greet: {
    marginTop: 16,
    fontSize: 22,
    fontWeight: "800",
    color: FASHION_THEME.primary,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  progressText: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.softText,
  },
  heroIcon: {
    alignSelf: "center",
    width: 96,
    height: 96,
    borderRadius: 48,
    marginTop: 22,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  limitHint: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.softText,
    marginBottom: 12,
  },
  cardActive: {
    backgroundColor: FASHION_THEME.primary,
    borderColor: FASHION_THEME.primary,
  },
  textActive: {
    color: FASHION_THEME.onPrimary,
  },

  genderRow: {
    flexDirection: "row",
    gap: 12,
  },
  genderCard: {
    flex: 1,
    aspectRatio: 0.85,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  genderLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },

  styleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  styleTile: {
    width: "48%",
    paddingBottom: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    alignItems: "center",
    overflow: "hidden",
  },
  styleImage: {
    width: "100%",
    height: 230,
    backgroundColor: FASHION_THEME.pageBackground,
  },
  stylePlaceholder: {
    width: "100%",
    height: 230,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: FASHION_THEME.accentSoft,
  },
  styleLabel: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: "700",
    color: FASHION_THEME.text,
  },
  checkBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: FASHION_THEME.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },

  languageList: {
    gap: 12,
  },
  languageCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
  },
  languageText: {
    gap: 2,
  },
  helloText: {
    fontSize: 22,
    fontWeight: "800",
    color: FASHION_THEME.text,
  },
  languageLabel: {
    fontSize: 13,
    color: FASHION_THEME.softText,
    fontWeight: "600",
  },

  error: {
    color: "#B42318",
    marginTop: 18,
    fontSize: 14,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 8,
  },
  button: {
    backgroundColor: FASHION_THEME.primary,
    borderRadius: 16,
    paddingVertical: 17,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});
