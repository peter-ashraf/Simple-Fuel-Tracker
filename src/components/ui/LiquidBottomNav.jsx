import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TabBar } from "glisse";
import {
  House,
  ListBullets,
  ChartPieSlice,
  Plus,
  GearSix,
} from "@phosphor-icons/react";
import { useUIStyle } from "../../hooks/useUIStyle";
import { cn } from "./index";

export default function LiquidBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { dockStyle } = useUIStyle();

  const isRtl = i18n.language?.startsWith("ar");
  const path = location.pathname;
  const addPath = path.startsWith("/maintenance") ? "/maintenance/add" : "/add";

  const mainTabValues = ["/", "/history", "/analytics", "/settings"];
  const isAddRoute = path === "/add" || path === "/maintenance/add";

  const baseFourTabs = [
    {
      value: "/",
      icon: <House weight="duotone" className="w-[22px] h-[22px]" />,
      label: <span className="sft-sr-only">{t("dashboard")}</span>,
    },
    {
      value: "/history",
      icon: <ListBullets weight="duotone" className="w-[22px] h-[22px]" />,
      label: <span className="sft-sr-only">{t("history")}</span>,
    },
    {
      value: "/analytics",
      icon: <ChartPieSlice weight="duotone" className="w-[22px] h-[22px]" />,
      label: <span className="sft-sr-only">{t("stats")}</span>,
    },
    {
      value: "/settings",
      icon: <GearSix weight="duotone" className="w-[22px] h-[22px]" />,
      label: <span className="sft-sr-only">{t("config")}</span>,
    },
  ];

  const handleValueChange = (nextPath) => {
    if (nextPath && nextPath !== path) {
      navigate(nextPath);
    }
  };

  if (dockStyle === "fab" || dockStyle === "pill") {
    const isFab = dockStyle === "fab";
    const addSlotItem = {
      value: addPath,
      icon: (
        <span
          className={cn(
            "cta-shimmer",
            isFab ? "sft-fab-orb-inline" : "sft-pill-orb-inline",
          )}
        >
          <Plus weight="bold" className={isFab ? "w-6 h-6" : "w-5 h-5"} />
        </span>
      ),
      label: <span className="sft-sr-only">{t("add_fillup")}</span>,
    };

    const fiveItemsLtr = [
      baseFourTabs[0],
      baseFourTabs[1],
      addSlotItem,
      baseFourTabs[2],
      baseFourTabs[3],
    ];
    const fiveItems = isRtl ? [...fiveItemsLtr].reverse() : fiveItemsLtr;
    const activeFiveValue = isAddRoute
      ? addPath
      : mainTabValues.includes(path)
        ? path
        : null;

    return (
      <nav
        aria-label="Main navigation"
        className="sft-bottom-nav-shell fixed bottom-0 left-0 right-0 z-50 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1"
      >
        <div
          dir="ltr"
          className="sft-bottom-nav-row max-w-lg mx-auto flex items-center"
        >
          <TabBar
            aria-label="Main navigation"
            className={cn(
              "sft-tab-bar sft-tab-bar-5",
              isFab && "sft-tab-bar-fab",
            )}
            items={fiveItems}
            value={activeFiveValue}
            onValueChange={handleValueChange}
          />
        </div>
      </nav>
    );
  }

  // Default: Option A — iOS 26 Split Dock (4-tab Glisse TabBar + separate + orb)
  const orderedFourTabs = isRtl ? [...baseFourTabs].reverse() : baseFourTabs;
  const activeFourValue = mainTabValues.includes(path) ? path : null;

  return (
    <nav
      aria-label="Main navigation"
      className="sft-bottom-nav-shell fixed bottom-0 left-0 right-0 z-50 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-1"
    >
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="sft-bottom-nav-row max-w-lg mx-auto flex items-center gap-2.5"
      >
        <div dir="ltr" className="flex-1 min-w-0">
          <TabBar
            aria-label="Main navigation"
            className="sft-tab-bar sft-tab-bar-4"
            items={orderedFourTabs}
            value={activeFourValue}
            onValueChange={handleValueChange}
          />
        </div>

        <button
          type="button"
          onClick={() => navigate(addPath)}
          aria-label={t("add_fillup")}
          className={cn(
            "cta-shimmer shrink-0 w-[60px] h-[60px] rounded-full flex items-center justify-center bg-gradient-to-tr from-emerald-500 to-cyan-500 text-white border border-white/35 shadow-xl shadow-emerald-500/35 transition-transform active:scale-95",
            isAddRoute && "ring-2 ring-emerald-400/70 ring-offset-2 ring-offset-transparent",
          )}
        >
          <Plus weight="bold" className="w-7 h-7" />
        </button>
      </div>
    </nav>
  );
}
