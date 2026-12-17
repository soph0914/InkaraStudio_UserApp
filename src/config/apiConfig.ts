// File summary: apiConfig.ts - Sets the backend address that the app uses for all API requests.
import { Platform } from "react-native";
import Constants from "expo-constants";

const normalizeUrl = (url: string): string => {
  return url.trim().replace(/\/+$/, "");
};

const getExpoHost = (): string | null => {
  try {
    const hostUri = Constants.expoConfig?.hostUri;

    if (!hostUri) {
      return null;
    }

    const host = hostUri.split(":")[0];

    if (!host || host === "localhost" || host === "127.0.0.1") {
      return null;
    }

    return host;
  } catch {
    return null;
  }
};

export const getApiUrl = (): string => {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL;

  // Preferred configuration for every environment
  if (configuredUrl) {
    return normalizeUrl(configuredUrl);
  }

  // Web running on the same computer as Node
  if (Platform.OS === "web") {
    return "http://127.0.0.1:3000";
  }

  // Expo Go/dev server normally exposes the computer's LAN address.
  // This works for physical iOS/Android devices on the same network.
  const expoHost = getExpoHost();

  if (expoHost) {
    return `http://${expoHost}:3000`;
  }

  // Android Emulator fallback
  if (Platform.OS === "android") {
    return "http://10.0.2.2:3000";
  }

  // iOS Simulator fallback
  if (Platform.OS === "ios") {
    return "http://127.0.0.1:3000";
  }

  throw new Error(
    "Unable to determine backend API URL. Set EXPO_PUBLIC_API_URL."
  );
};

export const API_URL = getApiUrl();

export default API_URL;