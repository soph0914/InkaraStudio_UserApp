// File summary: login.tsx - Login screen where the user enters email and password and receives a token.
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useState } from "react";
import {
  ActivityIndicator,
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

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError("Please fill in both fields.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
      setError("Please enter a valid email address.");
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

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.error ||
          data.message ||
          "Login failed. Please try again."
        );
        return;
      }

      if (!data.token) {
        setError(
          "Login succeeded but no token was returned."
        );
        return;
      }

      await SecureStore.setItemAsync(
        "authToken",
        data.token
      );

      if (data.user) {
        await SecureStore.setItemAsync(
          "user",
          JSON.stringify(data.user)
        );
      }

      const profileRes = await fetch(
        `${API_URL}/api/profile`,
        {
          headers: {
            Authorization: `Bearer ${data.token}`,
          },
        }
      );

      if (profileRes.ok) {
        const profile = await profileRes.json();
        router.replace(
          profile.setup_completed ? "/home" : "/setup"
        );
      } else {
        router.replace("/home");
      }
    } catch (err) {
      console.error("Login error:", err);

      setError(
        "Cannot connect to the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={["bottom"]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >
        <ScrollView
          contentContainerStyle={
            styles.scrollContent
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* PINK CURVED HEADER */}
          <View style={styles.pinkCircle} />

          {/* WELCOME */}
          <View style={styles.welcomeSection}>
            <Text style={styles.title}>
              Welcome Back
            </Text>

            <Text style={styles.subtitle}>
              Login to continue
            </Text>
          </View>

          {/* FORM */}
          <View style={styles.formContainer}>
            <TextInput
              style={styles.input}
              placeholder="Email Address"
              placeholderTextColor={FASHION_THEME.softText}
              value={email}
              onChangeText={(text) => {
                setEmail(text);

                if (error) {
                  setError("");
                }
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              editable={!loading}
              returnKeyType="next"
            />

            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={FASHION_THEME.softText}
              secureTextEntry
              value={password}
              onChangeText={(text) => {
                setPassword(text);

                if (error) {
                  setError("");
                }
              }}
              editable={!loading}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />

            {error ? (
              <Text style={styles.errorText}>
                {error}
              </Text>
            ) : null}

            <TouchableOpacity
              style={[
                styles.loginButton,
                loading &&
                styles.loginButtonDisabled,
              ]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator
                  color={FASHION_THEME.onPrimary}
                  size="small"
                />
              ) : (
                <Text
                  style={styles.loginButtonText}
                >
                  Login
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.bottomRow}>
              <Text style={styles.accountText}>
                Don&apos;t have an account?{" "}
              </Text>

              <TouchableOpacity
                disabled={loading}
                onPress={() =>
                  router.push("/signup")
                }
              >
                <Text style={styles.signupText}>
                  Sign Up
                </Text>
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
    overflow: "hidden",
  },

  keyboardView: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    minHeight: "100%",
    alignItems: "center",
  },

  pinkCircle: {
    position: "absolute",

    width: 520,
    height: 520,

    borderRadius: 260,

    backgroundColor: FASHION_THEME.accentSoft,

    top: -285,
    alignSelf: "center",
  },

  welcomeSection: {
    alignItems: "center",
    marginTop: 255,
  },

  title: {
    fontSize: 34,
    fontWeight: "700",
    color: FASHION_THEME.primaryDark,
    textAlign: "center",
  },

  subtitle: {
    marginTop: 10,

    fontSize: 16,
    fontWeight: "400",

    color: FASHION_THEME.muted,
    textAlign: "center",
  },

  formContainer: {
    width: "100%",
    alignItems: "center",

    marginTop: 190,
  },

  input: {
    width: "82%",
    height: 58,

    backgroundColor: FASHION_THEME.surfaceMuted,

    borderRadius: 15,

    paddingHorizontal: 20,

    marginBottom: 18,

    fontSize: 16,
    color: FASHION_THEME.text,
  },

  errorText: {
    width: "82%",

    color: FASHION_THEME.danger,
    fontSize: 13,

    marginTop: -4,
    marginBottom: 10,
  },

  loginButton: {
    width: 200,
    height: 54,

    marginTop: 20,

    borderRadius: 28,

    backgroundColor: FASHION_THEME.primaryDark,

    justifyContent: "center",
    alignItems: "center",
  },

  loginButtonDisabled: {
    opacity: 0.7,
  },

  loginButtonText: {
    color: FASHION_THEME.onPrimary,

    fontSize: 17,
    fontWeight: "700",
  },

  bottomRow: {
    flexDirection: "row",
    alignItems: "center",

    marginTop: 28,
  },

  accountText: {
    fontSize: 14,
    color: FASHION_THEME.text,
  },

  signupText: {
    fontSize: 14,
    fontWeight: "700",

    color: FASHION_THEME.primaryDark,
  },
});