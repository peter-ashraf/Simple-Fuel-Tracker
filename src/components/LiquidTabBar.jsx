import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";
import { ChartPieSlice, GearSix, House, ListBullets, Plus } from "@phosphor-icons/react";
import { GlassContainer, GlassOrb, GlassStage, GlassTabBar } from "@pavlonekrasov/liquid-glass-web";
import "@pavlonekrasov/liquid-glass-web/styles.css";
import { useTranslation } from "react-i18next";
import { useUIStyle } from "../hooks/useUIStyle";
import { resolveGlassStageProps } from "../utils/uiRollout";
import {
  LiquidStageContext,
  getChromePortalTarget,
  useIsDark,
} from "../hooks/useLiquidStage";

const TAB_ROUTES = ["/", "/history", "/analytics", "/settings"];

// Mirrors NavLink matching: "/" is exact-only, other tabs also match nested paths.
function resolveActiveTab(pathname) {
  return (
    TAB_ROUTES.find((to) =>
      to === "/"
        ? pathname === "/"
        : Boolean(matchPath({ path: to, end: false }, pathname)),
    ) ?? ""
  );
}

const iconClass = "w-[20px] h-[20px]";
const weightOf = (active) => (active ? "fill" : "duotone");

const TAB_ICONS = {
  "/": (active) => <House weight={weightOf(active)} className={iconClass} />,
  "/history": (active) => (
    <ListBullets weight={weightOf(active)} className={iconClass} />
  ),
  "/analytics": (active) => (
    <ChartPieSlice weight={weightOf(active)} className={iconClass} />
  ),
  "/settings": (active) => (
    <GearSix weight={weightOf(active)} className={iconClass} />
  ),
};

/**
 * Stage wrapper for Liquid mode. Material props are set explicitly on the stage:
 * without them GlassStage and GlassTabBar feed each other's resolved config
 * (syncStageConfig) and React hits "Maximum update depth exceeded".
 * <GlassStage.Chrome> must be passed as a direct child of <LiquidGlassStage>.
 */
export function LiquidGlassStage({ children }) {
  const isDark = useIsDark();
  const { glassIntensity } = useUIStyle();
  const { pathname } = useLocation();
  const [tier, setTier] = useState(null);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [manualSceneTick, setManualSceneTick] = useState(0);
  const layoutRafRef = useRef(0);

  useEffect(
    () => () => {
      if (layoutRafRef.current) cancelAnimationFrame(layoutRafRef.current);
    },
    [],
  );

  const bumpLayoutVersion = useCallback(() => {
    if (typeof requestAnimationFrame !== "function") {
      setLayoutVersion((v) => v + 1);
      return;
    }
    if (layoutRafRef.current) return;
    layoutRafRef.current = requestAnimationFrame(() => {
      layoutRafRef.current = 0;
      setLayoutVersion((v) => v + 1);
    });
  }, []);

  const bumpSceneKey = useCallback(() => {
    setManualSceneTick((v) => v + 1);
  }, []);

  const stageProps = useMemo(
    () => resolveGlassStageProps(glassIntensity, isDark),
    [glassIntensity, isDark],
  );

  const sceneKey = `${pathname}:${glassIntensity}:${isDark ? "dark" : "light"}:${manualSceneTick}`;

  const contextValue = useMemo(
    () => ({
      tier,
      layoutVersion,
      bumpLayoutVersion,
      bumpSceneKey,
      getChromePortalTarget,
    }),
    [tier, layoutVersion, bumpLayoutVersion, bumpSceneKey],
  );

  return (
    <LiquidStageContext.Provider value={contextValue}>
      <GlassStage
        fullscreen={false}
        {...stageProps}
        sceneKey={sceneKey}
        layoutVersion={layoutVersion}
        onTierChange={setTier}
      >
        {children}
      </GlassStage>
    </LiquidStageContext.Provider>
  );
}

/**
 * Liquid-mode bottom dock. Must be rendered inside <GlassStage.Chrome>.
 */
export default function LiquidTabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const items = useMemo(
    () => [
      { id: "/", label: t("dashboard"), icon: TAB_ICONS["/"] },
      { id: "/history", label: t("history"), icon: TAB_ICONS["/history"] },
      { id: "/analytics", label: t("stats"), icon: TAB_ICONS["/analytics"] },
      { id: "/settings", label: t("config"), icon: TAB_ICONS["/settings"] },
    ],
    [t],
  );

  const fabTarget = pathname.startsWith("/maintenance")
    ? "/maintenance/add"
    : "/add";
  const fabLabel = pathname.startsWith("/maintenance")
    ? t("add_maintenance")
    : t("new_fillup");

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1 pointer-events-none overflow-visible"
    >
      <div className="max-w-lg mx-auto h-[68px] flex items-center overflow-visible">
        <GlassContainer
          id="nav"
          mergeRadius={22}
          className="w-full justify-between pointer-events-auto overflow-visible"
        >
          <div className="lg-glass-tabbar flex-1 min-w-0 flex overflow-visible">
            <GlassTabBar
              items={items}
              value={resolveActiveTab(pathname)}
              onChange={(id) => navigate(id)}
              size="compact"
              activePill="refracting-loupe"
              aria-label={t("main_navigation")}
              className="w-full"
            />
          </div>
          <GlassOrb
            size="md"
            onClick={() => navigate(fabTarget)}
            aria-label={fabLabel || "+"}
            optics={{ tintColor: "#10b981", bodyOpacity: 0.34 }}
            className="shrink-0 text-emerald-600 dark:text-emerald-300"
          >
            <Plus className="w-6 h-6" weight="bold" />
          </GlassOrb>
        </GlassContainer>
      </div>
    </div>
  );
}
