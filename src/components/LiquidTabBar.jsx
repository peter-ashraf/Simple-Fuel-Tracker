import { useMemo } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";
import { ChartPieSlice, GearSix, House, ListBullets, Plus } from "@phosphor-icons/react";
import { SnellGlass } from "snell-glass/react";
import { GlassButton } from "./ui/glass";
import { useSnellFrost } from "./ui/glassIntensity";
import { useTranslation } from "react-i18next";
import { cn } from "./ui";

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
 * Liquid-mode bottom dock (spike: snell-glass + zakisheriff).
 *
 * The tab bar pill is a snell-glass `nav` preset: real WebGL2 Snell
 * refraction of the content scrolling behind the dock (the app's <main> is
 * tagged `data-glass-text` in liquid mode so snell can see its text; the
 * vehicle photo is an <img> and is seen automatically). What snell cannot
 * see — SVG icons, borders, shadows, the aurora gradient blobs — shows as
 * the page background through the glass; that is a known snell limit, not a
 * bug in this file.
 *
 * The central + is a zakisheriff GlassButton (filled, emerald): the old
 * GlassOrb has no zakisheriff equivalent, and an icon-only GlassButton
 * renders as a circle.
 *
 * No draggable tab lens in this spike: snell-glass ships material only, no
 * tab-bar component, so the active tab is a plain emerald pill behind the
 * active icon/label (same tabs, same routes, same active state).
 */
export default function LiquidTabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const frost = useSnellFrost();
  const items = useMemo(
    () => [
      { id: "/", label: t("dashboard"), icon: TAB_ICONS["/"] },
      { id: "/history", label: t("history"), icon: TAB_ICONS["/history"] },
      { id: "/analytics", label: t("stats"), icon: TAB_ICONS["/analytics"] },
      { id: "/settings", label: t("config"), icon: TAB_ICONS["/settings"] },
    ],
    [t],
  );

  const activeTab = resolveActiveTab(pathname);
  const fabTarget = pathname.startsWith("/maintenance")
    ? "/maintenance/add"
    : "/add";
  const fabLabel = pathname.startsWith("/maintenance")
    ? t("add_maintenance")
    : t("new_fillup");

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1 pointer-events-none overflow-visible">
      <div className="max-w-lg mx-auto h-[68px] flex items-center gap-2 overflow-visible">
        <SnellGlass
          preset="nav"
          tone="auto"
          interactive
          frost={frost}
          className="flex-1 min-w-0 h-full pointer-events-auto"
        >
          <div className="flex h-full w-full items-center">
            {items.map((item) => {
              const active = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  className={cn(
                    "relative flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 h-full rounded-full transition-colors",
                    active
                      ? "text-emerald-600 dark:text-emerald-300"
                      : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200",
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1 inset-y-1.5 rounded-full bg-emerald-500/20 dark:bg-emerald-400/20"
                    />
                  )}
                  <span className="relative z-10 flex flex-col items-center">
                    {item.icon(active)}
                    <span className="text-[10px] font-semibold leading-tight">
                      {item.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </SnellGlass>
        <GlassButton
          icon={<Plus className="w-6 h-6" weight="bold" />}
          variant="filled"
          tint="#10b981"
          size="lg"
          type="button"
          onClick={() => navigate(fabTarget)}
          aria-label={fabLabel || "+"}
          className="shrink-0 pointer-events-auto"
        />
      </div>
    </div>
  );
}
