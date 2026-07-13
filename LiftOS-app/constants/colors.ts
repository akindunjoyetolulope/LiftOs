export interface ColorScheme {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderSubtle: string;

  accent: string;
  accentDim: string;
  accentMuted: string;

  pr: string;
  prMuted: string;

  danger: string;
  dangerMuted: string;

  textPrimary: string;
  textSecondary: string;
  textTertiary: string;

  white: string;
  black: string;
}

export const darkColors: ColorScheme = {
  background: "#0A0A0B",
  surface: "#161618",
  surfaceElevated: "#1C1C1E",
  border: "#2C2C2E",
  borderSubtle: "#1C1C1E",

  // accent: '#C1FF72',
  // accentDim: '#9FD45A',
  // accentMuted: 'rgba(193, 255, 114, 0.12)',

  //   accent: '#3B82F6',        // blue-500
  // accentDim: '#1D4ED8',
  // accentMuted: 'rgba(59, 130, 246, 0.12)',

  accent: "#14B8A6", // teal-500
  accentDim: "#0F766E",
  accentMuted: "rgba(20, 184, 166, 0.12)",

  // accent: "#84CC16", // lime-500
  // accentDim: "#65A30D",
  // accentMuted: "rgba(132, 204, 22, 0.12)",

  pr: "#FFD60A",
  prMuted: "rgba(255, 214, 10, 0.12)",

  danger: "#FF453A",
  dangerMuted: "rgba(255, 69, 58, 0.12)",

  textPrimary: "#FFFFFF",
  textSecondary: "#8E8E93",
  textTertiary: "#48484A",

  white: "#FFFFFF",
  black: "#000000",
};

export const lightColors: ColorScheme = {
  background: "#F2F2F7",
  surface: "#FFFFFF",
  surfaceElevated: "#F9F9F9",
  border: "#E5E5E7",
  borderSubtle: "#F0F0F2",

  accent: "#14B8A6", // teal-500
  accentDim: "#0F766E",
  accentMuted: "rgba(20, 184, 166, 0.12)",

  pr: "#D97706",
  prMuted: "rgba(217, 119, 6, 0.10)",

  danger: "#DC2626",
  dangerMuted: "rgba(220, 38, 38, 0.10)",

  textPrimary: "#1C1C1E",
  textSecondary: "#6C6C70",
  textTertiary: "#AEAEB2",

  white: "#FFFFFF",
  black: "#000000",
};
