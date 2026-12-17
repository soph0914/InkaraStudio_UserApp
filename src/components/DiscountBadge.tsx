// File summary: DiscountBadge.tsx - Starburst sticker with a discount number (for example 15%), shown on the Daily Style Slot reels. Higher discounts are a stronger colour.
import { StyleSheet, Text, View } from "react-native";

const POINTS = 12;

// Pink family: 5% pale pink, 10% pink, 15% magenta-pink, 25% red
const BADGE_COLORS: Record<string, { fill: string; text: string }> = {
  "5": { fill: "#FBD3DC", text: "#1B4965" },
  "10": { fill: "#F59AAE", text: "#1B4965" },
  "15": { fill: "#D65C9B", text: "#FFFFFF" },
  "25": { fill: "#E8475F", text: "#FFFFFF" },
};
const FALLBACK_COLORS = BADGE_COLORS["25"];

export default function DiscountBadge({ value, size = 38 }: { value: string; size?: number }) {
  const colors = BADGE_COLORS[value] ?? FALLBACK_COLORS;
  const outer = size / 2;
  const inner = size * 0.4; // radius of the round middle
  const depth = outer - inner; // how far each point sticks out
  const baseWidth = size * 0.34;
  const body = inner * 2;

  return (
    <View style={{ width: size, height: size }}>
      {/* Points: triangles around the middle, each one rotated into place */}
      {Array.from({ length: POINTS }, (_, index) => (
        <View
          key={index}
          style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${(index * 360) / POINTS}deg` }] }]}
        >
          <View
            style={{
              position: "absolute",
              left: outer - baseWidth / 2,
              top: 0,
              width: 0,
              height: 0,
              borderLeftWidth: baseWidth / 2,
              borderRightWidth: baseWidth / 2,
              borderBottomWidth: depth,
              borderLeftColor: "transparent",
              borderRightColor: "transparent",
              borderBottomColor: colors.fill,
            }}
          />
        </View>
      ))}

      {/* Round middle with the number */}
      <View
        style={{
          position: "absolute",
          left: outer - inner,
          top: outer - inner,
          width: body,
          height: body,
          borderRadius: inner,
          backgroundColor: colors.fill,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={[styles.number, { color: colors.text, fontSize: Math.round(size * 0.34) }]}>
          {value}
          <Text style={[styles.percent, { fontSize: Math.round(size * 0.2) }]}>%</Text>
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  number: {
    fontWeight: "900",
  },
  percent: {
    fontWeight: "800",
  },
});
