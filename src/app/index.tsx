// File summary: index.tsx - Welcome screen shown first, with buttons to sign up or log in.
import { useRouter } from "expo-router";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FASHION_THEME } from "../constants/fashionTheme";

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.heroBackground} />

      <SafeAreaView
        style={styles.content}
        edges={["top", "bottom"]}
      >
        <View style={styles.heroContent}>
          <Image
            source={require("../../assets/images/logo.png")}
            style={styles.logoImage}
            resizeMode="contain"
          />

          <Text style={styles.tagline}>
            Your Perfect Outfit Starts Here
          </Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.signUpButton}
            activeOpacity={0.86}
            onPress={() => router.push("/signup")}
          >
            <Text style={styles.signUpText}>
              Sign Up
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/login")}
            style={styles.loginRow}
            activeOpacity={0.75}
          >
            <Text style={styles.loginText}>
              Already have an account?{" "}
              <Text style={styles.loginLink}>
                Login
              </Text>
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FASHION_THEME.surface,
  },

  heroBackground: {
    position: "absolute",
    top: -210,
    left: -110,
    right: -110,
    height: 760,
    borderRadius: 380,
    backgroundColor: FASHION_THEME.accentSoft,
  },

  content: {
    flex: 1,
    paddingHorizontal: 28,
  },

  heroContent: {
    alignItems: "center",
    paddingTop: 118,
  },

  logoImage: {
    width: 205,
    height: 205,
    tintColor: FASHION_THEME.primaryDark,
  },

  tagline: {
    marginTop: 14,
    paddingHorizontal: 12,
    textAlign: "center",
    fontSize: 20,
    lineHeight: 28,
    fontStyle: "italic",
    color: FASHION_THEME.primary,
  },

  actions: {
    marginTop: "auto",
    marginBottom: 42,
    alignItems: "center",
  },

  signUpButton: {
    width: "82%",
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: FASHION_THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  signUpText: {
    color: FASHION_THEME.onPrimary,
    fontSize: 17,
    fontWeight: "700",
  },

  loginRow: {
    marginTop: 18,
    alignItems: "center",
    paddingVertical: 6,
  },

  loginText: {
    fontSize: 14,
    color: FASHION_THEME.muted,
  },

  loginLink: {
    fontWeight: "700",
    color: FASHION_THEME.primaryDark,
  },
});
