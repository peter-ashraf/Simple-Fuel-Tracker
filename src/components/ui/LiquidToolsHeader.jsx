import { NavLink } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { Path, Tire, Wrench } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { useUIStyle } from "../../hooks/useUIStyle";

const cx = (...classes) => classes.filter(Boolean).join(" ");

export function LiquidToolsHeader() {
  const { isLiquid } = useUIStyle();
  const { t } = useTranslation();

  if (!isLiquid) return null;

  const items = [
    { to: "/maintenance", label: t("maintenance"), icon: Wrench },
    { to: "/trip-estimator", label: t("trip_estimator"), icon: Path },
    { to: "/tyre-calculator", label: t("tyre_size"), icon: Tire },
  ];

  return (
    <div className="lg-surface grid grid-cols-3 gap-1 rounded-2xl p-1">
      {items.map((item) => {
        const IconComponent = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cx(
                "relative flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-bold transition-colors",
                isActive
                  ? "text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <Motion.div
                    layoutId="liquidToolsSwitcher"
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 shadow-sm"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <IconComponent weight="duotone" className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10 truncate">{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </div>
  );
}
