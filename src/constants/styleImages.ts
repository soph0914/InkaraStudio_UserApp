// File summary: styleImages.ts - Picture for each style vibe on the setup page, by gender.
// Images live in frontend/assets/style/. Only Female and Male are offered on the setup page.
import type { ImageSourcePropType } from "react-native";

export const STYLE_IMAGES: Record<string, Partial<Record<string, ImageSourcePropType>>> = {
  Female: {
    Streetwear: require("../../assets/style/female-streetwear.png"),
    Sporty: require("../../assets/style/female-sporty.png"),
    Casual: require("../../assets/style/female-casual.png"),
    Formal: require("../../assets/style/female-formal.png"),
    "Y2K": require("../../assets/style/female-y2k.png"),
    Vintage: require("../../assets/style/female-vintage.png"),
    "Old Money": require("../../assets/style/female-old-money.png"),
    Elegance: require("../../assets/style/female-elegance.png"),
  },
  Male: {
    Streetwear: require("../../assets/style/male-streetwear.png"),
    Sporty: require("../../assets/style/male-sporty.png"),
    Casual: require("../../assets/style/male-casual.png"),
    Formal: require("../../assets/style/male-formal.png"),
    "Y2K": require("../../assets/style/male-y2k.png"),
    Vintage: require("../../assets/style/male-vintage.png"),
    "Old Money": require("../../assets/style/male-old-money.png"),
    Elegance: require("../../assets/style/male-elegance.png"),
  },
};
