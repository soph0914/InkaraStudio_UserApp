// File summary: fashionTheme.ts - Colours, spacing and style values shared by all screens.
export const FASHION_THEME = {
  // Unified Ocean palette from the approved application color reference.
  // App chrome and interaction states should use these tokens instead of page-local colors.
  primary: "#1B4965",
  primaryDark: "#0D1B2A",
  primarySoft: "#A8DADC",

  accent: "#29ADB2",
  accentDark: "#1B4965",
  accentSoft: "#E6F4F1",

  background: "#E6F4F1",
  // White page background used by Digital Fitting, Closet and Settings
  pageBackground: "#FFFFFF",
  surface: "#F8FCFC",
  surfaceMuted: "#D9EEEC",
  border: "#A8DADC",
  borderStrong: "#29ADB2",

  text: "#0D1B2A",
  muted: "#1B4965",
  softText: "#4F7E91",

  // Semantic states stay within the same Ocean family.
  danger: "#0D1B2A",
  dangerSoft: "#D9EEEC",

  success: "#29ADB2",
  successSoft: "#E6F4F1",

  warning: "#1B4965",
  warningSoft: "#A8DADC",

  onPrimary: "#E6F4F1",
  onAccent: "#0D1B2A",

  // Shared overlays derived from the same Ocean palette.
  overlay: "rgba(13,27,42,0.42)",
  overlayStrong: "rgba(13,27,42,0.84)",
  primaryOverlay: "rgba(27,73,101,0.94)",
  accentOverlay: "rgba(41,173,178,0.94)",
  accentTranslucent: "rgba(41,173,178,0.72)",
  surfaceOverlay: "rgba(230,244,241,0.94)",
  onPrimarySubtle: "rgba(230,244,241,0.20)",
} as const;
