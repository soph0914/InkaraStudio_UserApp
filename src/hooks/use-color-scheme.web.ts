// File summary: use-color-scheme.web.ts - Web version of the light or dark mode hook.
import { useColorScheme as useRNColorScheme } from "react-native";

export function useColorScheme() {
  return useRNColorScheme() ?? "light";
}