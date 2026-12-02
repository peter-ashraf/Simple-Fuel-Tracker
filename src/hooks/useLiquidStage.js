import { createContext, useContext, useSyncExternalStore } from "react";

export const LGW_CHROME_PORTAL_ID = "lgw-chrome-portal";

export const LiquidStageContext = createContext({
  tier: null,
  layoutVersion: 0,
  bumpLayoutVersion: () => {},
  bumpSceneKey: () => {},
  getChromePortalTarget: () =>
    typeof document !== "undefined" ? document.body : null,
});

export function useLiquidStage() {
  return useContext(LiquidStageContext);
}

export function getChromePortalTarget() {
  if (typeof document === "undefined") return null;
  return document.getElementById(LGW_CHROME_PORTAL_ID) || document.body;
}

const subscribeDark = (onChange) => {
  if (typeof document === "undefined") return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
};

const readDark = () =>
  typeof document !== "undefined" &&
  document.documentElement.classList.contains("dark");

export function useIsDark() {
  return useSyncExternalStore(subscribeDark, readDark, () => false);
}
