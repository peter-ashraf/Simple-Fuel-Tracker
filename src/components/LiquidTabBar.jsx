import { useMemo, useSyncExternalStore } from "react";
import { NavLink, matchPath, useLocation, useNavigate } from "react-router-dom";
import { ChartPieSlice, GearSix, House, ListBullets, Plus } from "@phosphor-icons/react";
import { GlassStage, GlassTabBar } from "@pavlonekrasov/liquid-glass-web";
import "@pavlonekrasov/liquid-glass-web/styles.css";
import { useTranslation } from "react-i18next";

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

// Follows the <html class="dark"> toggle set by ThemeProvider (covers system changes).
const subscribeDark = (onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
};
const readDark = () => document.documentElement.classList.contains("dark");
const useIsDark = () => useSyncExternalStore(subscribeDark, readDark, () => false);

/**
 * Stage wrapper for Liquid mode. Material props are set explicitly on the stage:
 * without them GlassStage and GlassTabBar feed each other's resolved config
 * (syncStageConfig) and React hits "Maximum update depth exceeded".
 */
export function LiquidGlassStage({ children }) {
  const isDark = useIsDark();
  const optics = useMemo(
    () => ({
      tintColor: "#10b981",
      foreground: isDark ? "light" : "dark",
    }),
    [isDark],
  );
  return (
    <GlassStage fullscreen={false} variant="regular" optics={optics}>
      {children}
    </GlassStage>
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

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1 pointer-events-none"
    >
      <div className="max-w-lg mx-auto h-[68px] flex items-center justify-between gap-2">
        <div className="lg-glass-tabbar pointer-events-auto flex-1 min-w-0 flex">
          <GlassTabBar
            items={items}
            value={resolveActiveTab(pathname)}
            onChange={(id) => navigate(id)}
            size="compact"
            activePill="tint"
            aria-label={t("main_navigation")}
            className="w-full"
          />
        </div>
        <NavLink
          to={fabTarget}
          aria-label="+"
          className="cta-shimmer pointer-events-auto flex shrink-0 items-center justify-center w-[56px] h-[56px] rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 text-white shadow-xl shadow-emerald-500/35"
        >
          <Plus className="w-8 h-8" strokeWidth={2.5} />
        </NavLink>
      </div>
    </div>
  );
}
