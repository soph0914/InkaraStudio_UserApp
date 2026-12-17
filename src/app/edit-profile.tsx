// File summary: edit-profile.tsx - Lets the user change name, email, phone, address (phone and address optional) and password.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

export default function EditProfileScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync("authToken");
        const response = await fetch(`${API_URL}/api/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Could not load your profile.");
        }
        setFullName(data.full_name ?? "");
        setEmail(data.email ?? "");
        setPhone(data.phone ?? "");
        setAddress(data.address ?? "");
      } catch (error) {
        Alert.alert("Profile", error instanceof Error ? error.message : "Could not load your profile.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const save = async () => {
    if (!fullName.trim()) {
      Alert.alert("Name", "Please enter your name.");
      return;
    }
    if (!email.trim()) {
      Alert.alert("Email", "Please enter your email.");
      return;
    }
    setSaving(true);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const response = await fetch(`${API_URL}/api/profile/contact`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "Could not save your details.");
      }
      setFullName(data.full_name);
      setEmail(data.email);
      setPhone(data.phone ?? "");
      setAddress(data.address ?? "");
      Alert.alert("Saved", "Your details are updated.");
    } catch (error) {
      Alert.alert("Profile", error instanceof Error ? error.message : "Could not save your details.");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Password", "Please fill in all three password fields.");
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert("Password", "The new password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Password", "The new passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      const token = await SecureStore.getItemAsync("authToken");
      const response = await fetch(`${API_URL}/api/auth/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "Could not change your password.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      Alert.alert("Password", "Your password is changed.");
    } catch (error) {
      Alert.alert("Password", error instanceof Error ? error.message : "Could not change your password.");
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit profile</Text>
        <View style={styles.iconButton} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={FASHION_THEME.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>Personal details</Text>

          <Text style={styles.label}>Name</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your name"
            placeholderTextColor={FASHION_THEME.softText}
            style={styles.input}
          />

          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor={FASHION_THEME.softText}
            style={styles.input}
          />

          <Text style={styles.label}>
            Phone number <Text style={styles.optional}>(optional)</Text>
          </Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="e.g. 09 123 456 789"
            placeholderTextColor={FASHION_THEME.softText}
            style={styles.input}
          />

          <Text style={styles.label}>
            Address <Text style={styles.optional}>(optional)</Text>
          </Text>
          <TextInput
            value={address}
            onChangeText={setAddress}
            multiline
            textAlignVertical="top"
            placeholder="Street, city, postcode"
            placeholderTextColor={FASHION_THEME.softText}
            style={[styles.input, styles.addressInput]}
          />

          <TouchableOpacity
            style={[styles.primaryButton, saving && styles.buttonDisabled]}
            onPress={() => void save()}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>{saving ? "Saving..." : "Save"}</Text>
          </TouchableOpacity>

          <Text style={[styles.sectionTitle, styles.sectionSpacing]}>Change password</Text>

          <Text style={styles.label}>Current password</Text>
          <TextInput
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            autoCapitalize="none"
            placeholder="Current password"
            placeholderTextColor={FASHION_THEME.softText}
            style={styles.input}
          />

          <Text style={styles.label}>New password</Text>
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
            placeholder="At least 6 characters"
            placeholderTextColor={FASHION_THEME.softText}
            style={styles.input}
          />

          <Text style={styles.label}>Confirm new password</Text>
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoCapitalize="none"
            placeholder="Type the new password again"
            placeholderTextColor={FASHION_THEME.softText}
            style={styles.input}
          />

          <TouchableOpacity
            style={[styles.primaryButton, changingPassword && styles.buttonDisabled]}
            onPress={() => void changePassword()}
            disabled={changingPassword}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>{changingPassword ? "Updating..." : "Update password"}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scrollContent: { padding: 20, gap: 8 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: FASHION_THEME.softText,
    marginBottom: 4,
    textTransform: "uppercase",
  },
  sectionSpacing: { marginTop: 28 },
  label: { fontSize: 13, fontWeight: "600", color: FASHION_THEME.text, marginTop: 10 },
  optional: { fontWeight: "400", color: FASHION_THEME.softText },
  input: {
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: FASHION_THEME.text,
    backgroundColor: FASHION_THEME.surface,
  },
  addressInput: { minHeight: 90 },
  primaryButton: {
    marginTop: 14,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: FASHION_THEME.primary,
  },
  buttonDisabled: { opacity: 0.6 },
  primaryButtonText: { fontSize: 15, fontWeight: "700", color: FASHION_THEME.onPrimary },
});
