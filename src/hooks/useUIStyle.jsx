import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useLocalStorage } from "./useLocalStorage";
import {
  UI_INTRO_SEEN_KEY,
  UI_NEXT_NUDGE_KEY,
  UI_STYLE_STORAGE_KEY,
  UI_TRIED_NEW_KEY,
  WEEKLY_NUDGE_INTERVAL_MS,
  computeRolloutFlags,
} from "../utils/uiRollout";

const GLASS_ENABLED_KEY = "fueltracker-liquid-glass-enabled-v1";
const GLASS_INTENSITY_KEY = "fueltracker-liquid-glass-intensity-v1";
const DOCK_STYLE_KEY = "fueltracker-dock-style-v1";

const VALID_INTENSITIES = ["low", "medium", "high"];
const VALID_DOCK_STYLES = ["split", "fab", "pill"];

const getDefaultGlassEnabled = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return !window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
};

const getDefaultGlassIntensity = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "medium";
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "low" : "medium";
};

const UIStyleContext = createContext(null);

export function UIStyleProvider({ children }) {
  const [uiStyle, setUiStyleRaw] = useLocalStorage(UI_STYLE_STORAGE_KEY, "classic");
  const [introSeen, setIntroSeen] = useLocalStorage(UI_INTRO_SEEN_KEY, false);
  const [hasTriedNewUI, setHasTriedNewUI] = useLocalStorage(UI_TRIED_NEW_KEY, false);
  const [nextNudgeAt, setNextNudgeAt] = useLocalStorage(UI_NEXT_NUDGE_KEY, 0);
  const [glassEnabledRaw, setGlassEnabledRaw] = useLocalStorage(
    GLASS_ENABLED_KEY,
    getDefaultGlassEnabled(),
  );
  const [glassIntensityRaw, setGlassIntensityRaw] = useLocalStorage(
    GLASS_INTENSITY_KEY,
    getDefaultGlassIntensity(),
  );
  const [dockStyleRaw, setDockStyleRaw] = useLocalStorage(DOCK_STYLE_KEY, "split");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const glassEnabled = glassEnabledRaw !== false;
  const glassIntensity = VALID_INTENSITIES.includes(glassIntensityRaw)
    ? glassIntensityRaw
    : "medium";
  const dockStyle = VALID_DOCK_STYLES.includes(dockStyleRaw) ? dockStyleRaw : "split";

  const { isLiquid, shouldShowIntroModal, shouldShowWeeklyBanner } = computeRolloutFlags({
    uiStyle,
    introSeen,
    hasTriedNewUI,
    nextNudgeAt,
    nowMs,
  });

  const isGlisseActive = isLiquid && glassEnabled;

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Keep html[data-ui-style], glass attributes, and theme-color synced with the active UI prefs
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.uiStyle = isLiquid ? "liquid" : "classic";
    root.dataset.glass = glassEnabled ? "on" : "off";
    root.classList.toggle("no-glass", isLiquid && !glassEnabled);
    root.dataset.glassIntensity = glassIntensity;
    root.dataset.dockStyle = dockStyle;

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
  }, [isLiquid, glassEnabled, glassIntensity, dockStyle]);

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

  const setGlassEnabled = useCallback(
    (next) => {
      setGlassEnabledRaw(Boolean(next));
    },
    [setGlassEnabledRaw],
  );

  const setGlassIntensity = useCallback(
    (next) => {
      if (VALID_INTENSITIES.includes(next)) {
        setGlassIntensityRaw(next);
      }
    },
    [setGlassIntensityRaw],
  );

  const setDockStyle = useCallback(
    (next) => {
      if (VALID_DOCK_STYLES.includes(next)) {
        setDockStyleRaw(next);
      }
    },
    [setDockStyleRaw],
  );

  return (
    <UIStyleContext.Provider
      value={{
        uiStyle,
        isLiquid,
        isGlisseActive,
        glassEnabled,
        glassIntensity,
        dockStyle,
        introSeen,
        hasTriedNewUI,
        nextNudgeAt,
        shouldShowIntroModal,
        shouldShowWeeklyBanner,
        setUIStyle,
        setGlassEnabled,
        setGlassIntensity,
        setDockStyle,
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
      isGlisseActive: false,
      glassEnabled: true,
      glassIntensity: "medium",
      dockStyle: "split",
      introSeen: true,
      hasTriedNewUI: false,
      nextNudgeAt: 0,
      shouldShowIntroModal: false,
      shouldShowWeeklyBanner: false,
      setUIStyle: () => {},
      setGlassEnabled: () => {},
      setGlassIntensity: () => {},
      setDockStyle: () => {},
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
