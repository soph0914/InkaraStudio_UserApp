// File summary: CachedRemoteImage.tsx - Image component that caches pictures in memory and on disk so screens load faster.
import React from "react";
import { Image as ExpoImage, type ImageProps } from "expo-image";
import type { ImageSourcePropType } from "react-native";

// The app historically uses React Native's resizeMode for remote images.
// Keep the call sites compatible while using Expo Image's persistent cache.
type LegacyResizeMode = "contain" | "cover" | "stretch" | "center" | "repeat";

type CachedRemoteImageProps = Omit<
  ImageProps,
  "resizeMode" | "contentFit" | "cachePolicy" | "transition" | "source"
> & {
  source?: ImageSourcePropType | ImageProps["source"];
  resizeMode?: LegacyResizeMode;
  contentFit?: ImageProps["contentFit"];
  cachePolicy?: ImageProps["cachePolicy"];
  transition?: ImageProps["transition"];
};

export default function CachedRemoteImage({
  resizeMode = "contain",
  contentFit,
  cachePolicy = "memory-disk",
  transition = 100,
  source,
  ...props
}: CachedRemoteImageProps) {
  const fit =
    contentFit ||
    (resizeMode === "stretch"
      ? "fill"
      : resizeMode === "center"
        ? "none"
        : resizeMode === "repeat"
          ? "cover"
          : resizeMode);

  return (
    <ExpoImage
      {...props}
      source={source as ImageProps["source"]}
      contentFit={fit}
      cachePolicy={cachePolicy}
      transition={transition}
    />
  );
}
