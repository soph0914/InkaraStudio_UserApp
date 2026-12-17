// File summary: _layout.tsx - Root layout that wraps every screen with the shared app data and navigation setup.
import '@/global.css';
import { Stack } from "expo-router";
import { AppDataProvider } from "../context/AppDataContext";
import * as Notifications from "expo-notifications";

// Show event reminders as banners even while the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export default function RootLayout() {
  return (
    <AppDataProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="setup" />
        <Stack.Screen name="home" />
        {/* keep any other Stack.Screen entries you already have here,
            e.g. stylist, wardrobe, profile, upload, tryon, wishlist */}
      </Stack>
    </AppDataProvider>
  );
}
