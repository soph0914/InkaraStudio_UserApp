// File summary: StampIcon.tsx - Rose rectangle stamp with a heart, used on the Daily Style Slot reels and in the stamp collection.
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

const ROSE = "#F4A6C1";
const ROSE_DEEP = "#D9668F";
const MUTED_FILL = "#F6E4EC";
const MUTED_EDGE = "#E7CBD7";

export default function StampIcon({
  width = 34,
  height = 24,
  muted = false,
}: {
  width?: number;
  height?: number;
  muted?: boolean;
}) {
  const heartSize = Math.round(Math.min(width, height) * 0.42);
  return (
    <View
      style={[
        styles.outer,
        {
          width,
          height,
          backgroundColor: muted ? MUTED_FILL : ROSE,
          borderColor: muted ? MUTED_EDGE : ROSE_DEEP,
        },
      ]}
    >
      <View style={styles.inner}>
        <Ionicons name="heart" size={heartSize} color={muted ? MUTED_EDGE : "#FFFFFF"} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: 4,
    borderWidth: 2,
    padding: 2,
  },
  inner: {
    flex: 1,
    borderRadius: 2,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
});
