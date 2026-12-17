// File summary: register.tsx - Create account screen. Collects name, email and password, then sends the new user to the setup questions.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import type { ComponentProps } from "react";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

type FieldKey = "name" | "email" | "password";

const ERROR_RED = "#B42318";

type IconName = ComponentProps<typeof Ionicons>["name"];


function passwordStrength(password: string): { level: number; label: string } {
  if (!password) return { level: 0, label: "" };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { level: 1, label: "Weak" };
  if (score <= 2) return { level: 2, label: "Okay" };
  return { level: 3, label: "Strong" };
}

export default function RegisterScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const strength = passwordStrength(password);
  const hasMinLength = password.length >= 6;

  const handleSignup = async () => {
    if (
      !name.trim() ||
      !email.trim() ||
      !password.trim()
    ) {
      setError("Please fill in all fields.");
      return;
    }

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
      setError(
        "Please enter a valid email address."
      );
      return;
    }

    if (password.length < 6) {
      setError(
        "Password must be at least 6 characters."
      );
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/api/auth/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: name.trim(),
            email: email.trim().toLowerCase(),
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.error ||
            data.message ||
            "Unable to create account."
        );
        return;
      }

      let token: string | undefined = data.token;
      let user = data.user;

      // If the server did not send a token with the new account,
      // sign in with the same details so the user never sees the login page.
      if (!token) {
        const loginResponse = await fetch(
          `${API_URL}/api/auth/login`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: email.trim().toLowerCase(),
              password,
            }),
          }
        );

        const loginData = await loginResponse.json();

        if (!loginResponse.ok || !loginData.token) {
          setError("Your account was created, but we could not sign you in. Please try logging in.");
          return;
        }

        token = loginData.token;
        user = loginData.user;
      }

      await SecureStore.setItemAsync("authToken", token as string);

      if (user) {
        await SecureStore.setItemAsync("user", JSON.stringify(user));
      }

      router.replace("/setup");
    } catch (error) {
      console.error(
        "Register error:",
        error
      );

      setError(
        "Cannot connect to the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const fieldStyle = (key: FieldKey) => [
    styles.inputWrap,
    focusedField === key && styles.inputWrapFocused,
  ];

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.top}>
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            disabled={loading}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={FASHION_THEME.primary} />
          </TouchableOpacity>

          <Image
            source={require("../../assets/images/logo.png")}
            style={styles.logoSmall}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.greet}>Let's get you dressed</Text>

        <View style={styles.progressRow}>
          <View style={styles.progressTrack}>
            <View style={styles.progressFill} />
          </View>
          <Text style={styles.progressText}>Step 1 of 4</Text>
        </View>

        <View style={styles.heroIcon}>
          <Ionicons name="shirt-outline" size={44} color={FASHION_THEME.primary} />
        </View>

        <Text style={styles.heroTitle}>Create your account</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Full name</Text>
              <View style={fieldStyle("name")}>
                <Ionicons name="person-outline" size={19} color={FASHION_THEME.softText} />
                <TextInput
                  style={styles.input}
                  placeholder="Your name"
                  placeholderTextColor={FASHION_THEME.softText}
                  value={name}
                  onChangeText={(value) => {
                    setName(value);
                    setError("");
                  }}
                  onFocus={() => setFocusedField("name")}
                  onBlur={() => setFocusedField(null)}
                  editable={!loading}
                  autoCapitalize="words"
                  returnKeyType="next"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={fieldStyle("email")}>
                <Ionicons name="mail-outline" size={19} color={FASHION_THEME.softText} />
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com"
                  placeholderTextColor={FASHION_THEME.softText}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value);
                    setError("");
                  }}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  editable={!loading}
                  returnKeyType="next"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={fieldStyle("password")}>
                <Ionicons name="lock-closed-outline" size={19} color={FASHION_THEME.softText} />
                <TextInput
                  style={styles.input}
                  placeholder="At least 6 characters"
                  placeholderTextColor={FASHION_THEME.softText}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    setError("");
                  }}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  editable={!loading}
                  returnKeyType="done"
                  onSubmitEditing={handleSignup}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((current) => !current)}
                  hitSlop={10}
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={19}
                    color={FASHION_THEME.softText}
                  />
                </TouchableOpacity>
              </View>

              {!!password && (
                <View style={styles.strengthRow}>
                  {[1, 2, 3].map((bar) => (
                    <View
                      key={bar}
                      style={[
                        styles.strengthBar,
                        bar <= strength.level && styles.strengthBarFilled,
                      ]}
                    />
                  ))}
                  <Text style={styles.strengthLabel}>{strength.label}</Text>
                  <View style={styles.ruleChip}>
                    <Ionicons
                      name={hasMinLength ? "checkmark-circle" : "ellipse-outline"}
                      size={14}
                      color={hasMinLength ? FASHION_THEME.accent : FASHION_THEME.softText}
                    />
                    <Text style={styles.ruleText}>6+ characters</Text>
                  </View>
                </View>
              )}
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={17} color={ERROR_RED} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.createButton, loading && styles.disabledButton]}
              activeOpacity={0.86}
              onPress={handleSignup}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={FASHION_THEME.onPrimary} />
              ) : (
                <>
                  <Text style={styles.createButtonText}>Create account</Text>
                  <Ionicons name="arrow-forward" size={18} color={FASHION_THEME.onPrimary} />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.loginRow}>
              <Text style={styles.accountText}>Already have an account? </Text>
              <TouchableOpacity disabled={loading} onPress={() => router.replace("/login")}>
                <Text style={styles.loginText}>Log in</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surface,
  },

  top: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 22,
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

  logoSmall: {
    width: 40,
    height: 40,
  },

  heroTitle: {
    marginTop: 14,
    fontSize: 26,
    fontWeight: "800",
    color: FASHION_THEME.text,
    textAlign: "center",
  },

  heroSubtitle: {
    marginTop: 6,
    fontSize: 15,
    color: FASHION_THEME.softText,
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

  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: FASHION_THEME.surfaceMuted,
    overflow: "hidden",
  },

  progressFill: {
    width: "25%",
    height: 6,
    borderRadius: 3,
    backgroundColor: FASHION_THEME.accent,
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

  keyboardView: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
  },

  form: {
    paddingHorizontal: 26,
    paddingTop: 24,
  },

  stepHint: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.accent,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 18,
  },

  fieldGroup: {
    marginBottom: 18,
  },

  label: {
    marginBottom: 8,
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.primary,
  },

  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: FASHION_THEME.border,
    backgroundColor: FASHION_THEME.surface,
    paddingHorizontal: 16,
  },

  inputWrapFocused: {
    borderColor: FASHION_THEME.accent,
    backgroundColor: FASHION_THEME.pageBackground,
  },

  input: {
    flex: 1,
    fontSize: 16,
    color: FASHION_THEME.text,
    paddingVertical: 14,
  },

  strengthRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },

  strengthBar: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: FASHION_THEME.surfaceMuted,
  },

  strengthBarFilled: {
    backgroundColor: FASHION_THEME.accent,
  },

  strengthLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: FASHION_THEME.primary,
    marginLeft: 4,
  },

  ruleChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginLeft: "auto",
  },

  ruleText: {
    fontSize: 12,
    color: FASHION_THEME.softText,
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    marginBottom: 14,
    borderRadius: 14,
    backgroundColor: "#FDECEA",
    borderWidth: 1,
    borderColor: "#F5C2BD",
  },

  errorText: {
    flex: 1,
    color: ERROR_RED,
    fontSize: 13,
    lineHeight: 18,
  },

  createButton: {
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: FASHION_THEME.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
    shadowColor: FASHION_THEME.primaryDark,
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },

  disabledButton: {
    opacity: 0.65,
  },

  createButtonText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 17,
    fontWeight: "800",
  },

  loginRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    paddingBottom: 6,
  },

  accountText: {
    fontSize: 14,
    color: FASHION_THEME.softText,
  },

  loginText: {
    fontSize: 14,
    color: FASHION_THEME.primary,
    fontWeight: "800",
  },
});
