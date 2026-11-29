import type { ThemeId } from "./themeIds";

export type ParticleEffectType = "auto" | "snow" | "sakura" | "sparkles" | "rain" | "letters" | "both" | "none";
export type ResolvedParticleEffect = "snow" | "sakura" | "sparkles" | "rain" | "letters" | "none";
export type PetalStyle = "sakura" | "maple";

export interface ThemeParticlePalette {
  id: ThemeId;
  snow: readonly string[];
  snowGlow: string;
  petalStyle: PetalStyle;
  petals: readonly string[];
  sparkles: readonly string[];
  rainPrimary: string;
  rainSecondary: string;
  rainHighlight: string;
  runes: readonly string[];
}

export const THEME_PARTICLE_PALETTES: Record<ThemeId, ThemeParticlePalette> = {
  light: {
    id: "light",
    snow: ["#FAF7F2", "#F0ECE3", "#EFE6D8", "#FFFFFF"],
    snowGlow: "rgba(250, 247, 242, 0.45)",
    petalStyle: "sakura",
    petals: ["#FFE4E1", "#F7CFC8", "#FBE9E2", "#F2BEB4", "#FAF0E6"],
    sparkles: ["#FFF6DE", "#E8B98A", "#FAF7F2", "#F6D9AE", "#FFFDF8"],
    rainPrimary: "rgba(221, 213, 200, 0.34)",
    rainSecondary: "rgba(200, 191, 180, 0.18)",
    rainHighlight: "rgba(232, 185, 138, 0.24)",
    runes: ["#E8B98A", "#F5F0E8", "#F0967A", "#C8BFB4", "#DDD5C8"],
  },
  dark: {
    id: "dark",
    snow: ["#EEF2FF", "#D8DCF0", "#C9B8FF", "#FFFFFF"],
    snowGlow: "rgba(201, 184, 255, 0.38)",
    petalStyle: "sakura",
    petals: ["#E2DBFF", "#F2CBE4", "#D3C8FA", "#FCE7F3", "#C9B8FF"],
    sparkles: ["#F4F2FF", "#C9B8FF", "#A7B4E8", "#FFF7D6", "#E2E8F0"],
    rainPrimary: "rgba(180, 194, 238, 0.34)",
    rainSecondary: "rgba(148, 163, 184, 0.18)",
    rainHighlight: "rgba(201, 184, 255, 0.26)",
    runes: ["#C9B8FF", "#A788FF", "#E2E8F0", "#94A3B8", "#DF9BFF"],
  },
  "dark-cosmic": {
    id: "dark-cosmic",
    snow: ["#F3EEFF", "#DFD4FF", "#EBD6FF", "#FFFFFF"],
    snowGlow: "rgba(167, 136, 255, 0.48)",
    petalStyle: "sakura",
    petals: ["#E6D6FF", "#F6B8D8", "#D4BAFF", "#FFD4E8", "#C9B8FF"],
    sparkles: ["#F5EEFF", "#C9B8FF", "#DF9BFF", "#FF8FAB", "#FFF3CC"],
    rainPrimary: "rgba(185, 166, 255, 0.36)",
    rainSecondary: "rgba(143, 114, 232, 0.20)",
    rainHighlight: "rgba(255, 117, 151, 0.26)",
    runes: ["#A788FF", "#C9B8FF", "#DF9BFF", "#FF7597", "#EAE6FF"],
  },
  "dark-emerald": {
    id: "dark-emerald",
    snow: ["#E6FDF4", "#C2F5DF", "#D8F9EC", "#FFFFFF"],
    snowGlow: "rgba(133, 221, 180, 0.42)",
    petalStyle: "sakura",
    petals: ["#C6F6DE", "#E8FAF0", "#A6ECCB", "#FDE68A", "#FFE4EC"],
    sparkles: ["#FCD34D", "#FDE68A", "#85DDB4", "#E6FDF4", "#34D399"],
    rainPrimary: "rgba(133, 221, 180, 0.34)",
    rainSecondary: "rgba(43, 174, 130, 0.18)",
    rainHighlight: "rgba(252, 211, 77, 0.22)",
    runes: ["#34D399", "#85DDB4", "#FCD34D", "#E6FDF4", "#2BAE82"],
  },
  "dark-maple": {
    id: "dark-maple",
    snow: ["#FFEFEA", "#F8D8C8", "#FBE4C6", "#FFF8F3"],
    snowGlow: "rgba(240, 150, 122, 0.42)",
    petalStyle: "maple",
    petals: ["#E26D5A", "#E5A038", "#F0967A", "#CD6155", "#F4B886"],
    sparkles: ["#F6C36B", "#E5A038", "#FFEFEA", "#F0967A", "#FCD34D"],
    rainPrimary: "rgba(224, 160, 144, 0.34)",
    rainSecondary: "rgba(200, 117, 96, 0.18)",
    rainHighlight: "rgba(229, 160, 56, 0.26)",
    runes: ["#F0967A", "#E5A038", "#FFC0AD", "#CD6155", "#FFEFEA"],
  },
  "dark-cyber": {
    id: "dark-cyber",
    snow: ["#E0F7FA", "#A5F3FC", "#BAE6FD", "#FFFFFF"],
    snowGlow: "rgba(103, 232, 249, 0.45)",
    petalStyle: "sakura",
    petals: ["#F9A8D4", "#F472B6", "#A5F3FC", "#FBCFE8", "#67E8F9"],
    sparkles: ["#67E8F9", "#E0F2FE", "#F472B6", "#EC4899", "#FFFFFF"],
    rainPrimary: "rgba(103, 232, 249, 0.38)",
    rainSecondary: "rgba(6, 182, 212, 0.20)",
    rainHighlight: "rgba(236, 72, 153, 0.30)",
    runes: ["#67E8F9", "#06B6D4", "#EC4899", "#F43F5E", "#E0F7FA"],
  },
};

export function getThemeParticlePalette(theme: string): ThemeParticlePalette {
  if (Object.prototype.hasOwnProperty.call(THEME_PARTICLE_PALETTES, theme)) {
    return THEME_PARTICLE_PALETTES[theme as ThemeId];
  }
  return THEME_PARTICLE_PALETTES["dark-cosmic"];
}

export function resolveEffectiveParticles(
  animationType: ParticleEffectType,
  activeBgScene: number
): {
  runLetters: boolean;
  runRain: boolean;
  runSnow: boolean;
  runSakura: boolean;
  runSparkles: boolean;
  primaryEffect: ResolvedParticleEffect;
} {
  let runLetters = false;
  let runRain = false;
  let runSnow = false;
  let runSakura = false;
  let runSparkles = false;

  const sceneIndex = ((activeBgScene % 4) + 4) % 4;
  const sceneEffects: ResolvedParticleEffect[] = ["snow", "sakura", "sparkles", "rain"];
  let effectiveType: ResolvedParticleEffect = sceneEffects[sceneIndex];

  if (animationType === "none") {
    effectiveType = "none";
  } else if (animationType === "auto") {
    effectiveType = sceneEffects[sceneIndex];
  } else if (animationType === "both") {
    runLetters = true;
    effectiveType = sceneEffects[sceneIndex];
  } else {
    effectiveType = animationType;
  }

  if (effectiveType === "letters") runLetters = true;
  else if (effectiveType === "rain") runRain = true;
  else if (effectiveType === "snow") runSnow = true;
  else if (effectiveType === "sakura") runSakura = true;
  else if (effectiveType === "sparkles") runSparkles = true;

  return {
    runLetters,
    runRain,
    runSnow,
    runSakura,
    runSparkles,
    primaryEffect: effectiveType,
  };
}

/** Smoothly fades alpha near top and bottom viewport edges to prevent abrupt popping. */
export function edgeFadeAlpha(y: number, height: number, margin = 72): number {
  if (height <= 0 || margin <= 0) return 1;
  const effectiveMargin = Math.min(margin, height * 0.45);
  if (y <= 0 || y >= height) return 0;
  if (y < effectiveMargin) return y / effectiveMargin;
  if (y > height - effectiveMargin) return (height - y) / effectiveMargin;
  return 1;
}

/** Normalize frame delta to 60fps units (1.0 ~= 16.67ms), clamped against tab-switch spikes. */
export function normalizeDeltaFrames(deltaMs: number, reducedMotion = false): number {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return 1;
  const clampedMs = Math.min(deltaMs, 50);
  const frames = clampedMs / (1000 / 60);
  return reducedMotion ? frames * 0.25 : frames;
}

/** Maps depth [0.35..1.0] to visual scale so background motes feel distant and calm. */
export function computeDepthScale(depth: number): number {
  const clamped = Math.max(0.25, Math.min(1, depth));
  return 0.55 + clamped * 0.6;
}
