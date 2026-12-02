import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useLocalStorage } from "./useLocalStorage";
import {
  DEFAULT_GLASS_INTENSITY,
  GLASS_INTENSITY_STORAGE_KEY,
  UI_INTRO_SEEN_KEY,
  UI_NEXT_NUDGE_KEY,
  UI_STYLE_STORAGE_KEY,
  UI_TRIED_NEW_KEY,
  WEEKLY_NUDGE_INTERVAL_MS,
  computeRolloutFlags,
  normalizeGlassIntensity,
} from "../utils/uiRollout";

const UIStyleContext = createContext(null);

export function UIStyleProvider({ children }) {
  const [uiStyle, setUiStyleRaw] = useLocalStorage(UI_STYLE_STORAGE_KEY, "classic");
  const [glassIntensityRaw, setGlassIntensityRaw] = useLocalStorage(
    GLASS_INTENSITY_STORAGE_KEY,
    DEFAULT_GLASS_INTENSITY,
  );
  const glassIntensity = normalizeGlassIntensity(glassIntensityRaw);
  const [introSeen, setIntroSeen] = useLocalStorage(UI_INTRO_SEEN_KEY, false);
  const [hasTriedNewUI, setHasTriedNewUI] = useLocalStorage(UI_TRIED_NEW_KEY, false);
  const [nextNudgeAt, setNextNudgeAt] = useLocalStorage(UI_NEXT_NUDGE_KEY, 0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { isLiquid, shouldShowIntroModal, shouldShowWeeklyBanner } = computeRolloutFlags({
    uiStyle,
    introSeen,
    hasTriedNewUI,
    nextNudgeAt,
    nowMs,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Keep html[data-ui-style], html[data-glass-intensity], and theme-color synced
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.uiStyle = isLiquid ? "liquid" : "classic";
    if (isLiquid) {
      root.dataset.glassIntensity = glassIntensity;
    } else {
      delete root.dataset.glassIntensity;
    }

    const isDark = root.classList.contains("dark");
    const bgColor = isLiquid
      ? isDark
        ? "#05090f"
        : "#f4f7f9"
      : isDark
        ? "#000000"
        : "#f8fafc";

    const metaThemeColor = document.getElementById("theme-color-meta");
    if (metaThemeColor) {
      metaThemeColor.setAttribute("content", bgColor);
    }
    root.style.backgroundColor = bgColor;
  }, [isLiquid, glassIntensity]);

  // Continuous wall-clock conic angle for Aurora AI borders so animations never restart on click
  useEffect(() => {
    if (!isLiquid || typeof requestAnimationFrame !== "function") return undefined;

    let rafId = 0;
    const tick = (now) => {
      document.documentElement.style.setProperty(
        "--aurora-angle",
        `${((now / 15) % 360).toFixed(2)}deg`,
      );
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [isLiquid]);

  const setUIStyle = useCallback(
    (nextStyle) => {
      const normalized = nextStyle === "liquid" ? "liquid" : "classic";
      setUiStyleRaw(normalized);
      setIntroSeen(true);
      if (normalized === "liquid") {
        setHasTriedNewUI(true);
      }
    },
    [setHasTriedNewUI, setIntroSeen, setUiStyleRaw],
  );

  const setGlassIntensity = useCallback(
    (nextIntensity) => {
      setGlassIntensityRaw(normalizeGlassIntensity(nextIntensity));
    },
    [setGlassIntensityRaw],
  );

  const dismissIntroKeepClassic = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setUiStyleRaw("classic");
    setIntroSeen(true);
    setNextNudgeAt(now + WEEKLY_NUDGE_INTERVAL_MS);
  }, [setIntroSeen, setNextNudgeAt, setUiStyleRaw]);

  const acceptIntroTryLiquid = useCallback(() => {
    setIntroSeen(true);
    setHasTriedNewUI(true);
    setUiStyleRaw("liquid");
  }, [setHasTriedNewUI, setIntroSeen, setUiStyleRaw]);

  const snoozeWeeklyBanner = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setNextNudgeAt(now + WEEKLY_NUDGE_INTERVAL_MS);
  }, [setNextNudgeAt]);

  const tryLiquidFromBanner = useCallback(() => {
    setIntroSeen(true);
    setHasTriedNewUI(true);
    setUiStyleRaw("liquid");
  }, [setHasTriedNewUI, setIntroSeen, setUiStyleRaw]);

  const previewIntroModal = useCallback(() => {
    setIntroSeen(false);
  }, [setIntroSeen]);

  const previewWeeklyBanner = useCallback(() => {
    const now = Date.now();
    setUiStyleRaw("classic");
    setIntroSeen(true);
    setHasTriedNewUI(false);
    setNextNudgeAt(now - 1000);
    setNowMs(now);
  }, [setHasTriedNewUI, setIntroSeen, setNextNudgeAt, setUiStyleRaw]);

  return (
    <UIStyleContext.Provider
      value={{
        uiStyle,
        isLiquid,
        glassIntensity,
        introSeen,
        hasTriedNewUI,
        nextNudgeAt,
        shouldShowIntroModal,
        shouldShowWeeklyBanner,
        setUIStyle,
        setGlassIntensity,
        dismissIntroKeepClassic,
        acceptIntroTryLiquid,
        snoozeWeeklyBanner,
        tryLiquidFromBanner,
        previewIntroModal,
        previewWeeklyBanner,
      }}
    >
      {children}
    </UIStyleContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUIStyle() {
  const ctx = useContext(UIStyleContext);
  if (!ctx) {
    return {
      uiStyle: "classic",
      isLiquid: false,
      glassIntensity: DEFAULT_GLASS_INTENSITY,
      introSeen: true,
      hasTriedNewUI: false,
      nextNudgeAt: 0,
      shouldShowIntroModal: false,
      shouldShowWeeklyBanner: false,
      setUIStyle: () => {},
      setGlassIntensity: () => {},
      dismissIntroKeepClassic: () => {},
      acceptIntroTryLiquid: () => {},
      snoozeWeeklyBanner: () => {},
      tryLiquidFromBanner: () => {},
      previewIntroModal: () => {},
      previewWeeklyBanner: () => {},
    };
  }
  return ctx;
}
