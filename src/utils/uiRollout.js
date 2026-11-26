export const UI_STYLE_STORAGE_KEY = "fueltracker-ui-style-v1";
export const UI_INTRO_SEEN_KEY = "fueltracker-ui-v2-intro-seen-v1";
export const UI_TRIED_NEW_KEY = "fueltracker-ui-v2-tried-v1";
export const UI_NEXT_NUDGE_KEY = "fueltracker-ui-v2-next-nudge-at-v1";
export const WEEKLY_NUDGE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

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
