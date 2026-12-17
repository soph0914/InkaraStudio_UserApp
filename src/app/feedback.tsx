// File summary: feedback.tsx - Lets the user write feedback about the app. Sending shows a thank-you message; a backend endpoint is not connected yet.
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { FASHION_THEME } from "../constants/fashionTheme";

export default function FeedbackScreen() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  const send = () => {
    if (!message.trim()) {
      Alert.alert("Feedback", "Please write something first.");
      return;
    }
    Alert.alert("Thank you", "Your feedback helps us make the app better.", [
      { text: "OK", onPress: () => router.back() },
    ]);
    setMessage("");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={FASHION_THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Feedback</Text>
        <View style={styles.iconButton} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>Tell us what you like, what feels off, or what you want to see next.</Text>

        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="Write your feedback here..."
          placeholderTextColor={FASHION_THEME.softText}
          style={styles.textArea}
          multiline
          textAlignVertical="top"
        />

        <TouchableOpacity style={styles.sendButton} onPress={send} activeOpacity={0.85}>
          <Text style={styles.sendText}>Send feedback</Text>
        </TouchableOpacity>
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
  intro: { fontSize: 14, color: FASHION_THEME.softText, lineHeight: 20 },
  textArea: {
    minHeight: 180,
    borderWidth: 1,
    borderColor: FASHION_THEME.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    color: FASHION_THEME.text,
    backgroundColor: FASHION_THEME.surface,
  },
  sendButton: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: FASHION_THEME.primary,
  },
  sendText: { fontSize: 15, fontWeight: "700", color: FASHION_THEME.onPrimary },
});
