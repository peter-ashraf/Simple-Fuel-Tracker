export const UI_STYLE_STORAGE_KEY = "fueltracker-ui-style-v1";
export const UI_INTRO_SEEN_KEY = "fueltracker-ui-v2-intro-seen-v1";
export const UI_TRIED_NEW_KEY = "fueltracker-ui-v2-tried-v1";
export const UI_NEXT_NUDGE_KEY = "fueltracker-ui-v2-next-nudge-at-v1";
export const WEEKLY_NUDGE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export const GLASS_INTENSITY_STORAGE_KEY = "fueltracker-liquid-glass-intensity-v1";
export const GLASS_INTENSITIES = ["low", "medium", "high"];
export const DEFAULT_GLASS_INTENSITY = "medium";

export function normalizeGlassIntensity(value) {
  return GLASS_INTENSITIES.includes(value) ? value : DEFAULT_GLASS_INTENSITY;
}

/**
 * Returns explicit material props for GlassStage so stage/children never loop
 * via syncStageConfig.
 */
export function resolveGlassStageProps(intensity, isDark) {
  const normalized = normalizeGlassIntensity(intensity);
  const optics = {
    tintColor: "#10b981",
    foreground: isDark ? "light" : "dark",
  };

  if (normalized === "low") {
    return {
      variant: "tinted",
      refraction: 0.45,
      dispersion: 0.2,
      frost: 6,
      engine: "frost",
      optics,
    };
  }

  if (normalized === "high") {
    return {
      variant: "clear",
      refraction: 1.25,
      dispersion: 0.9,
      frost: 0.8,
      engine: "auto",
      optics,
    };
  }

  return {
    variant: "regular",
    refraction: 1.0,
    dispersion: 0.62,
    frost: 1.8,
    engine: "auto",
    optics,
  };
}

export function computeRolloutFlags({
  uiStyle,
  introSeen,
  hasTriedNewUI,
  nextNudgeAt,
  nowMs,
}) {
  const isLiquid = uiStyle === "liquid";
  const shouldShowIntroModal =
    uiStyle === "classic" && !introSeen && !hasTriedNewUI;
  const shouldShowWeeklyBanner =
    uiStyle === "classic" &&
    introSeen &&
    !hasTriedNewUI &&
    nowMs >= Number(nextNudgeAt || 0);

  return { isLiquid, shouldShowIntroModal, shouldShowWeeklyBanner };
}
