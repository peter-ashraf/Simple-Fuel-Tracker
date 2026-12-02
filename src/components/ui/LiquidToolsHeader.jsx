import { useLocation, useNavigate } from "react-router-dom";
import { Path, Tire, Wrench } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { useUIStyle } from "../../hooks/useUIStyle";
import { LiquidSegmentedControl } from "./LiquidSegmentedControl";

export function LiquidToolsHeader() {
  const { isLiquid } = useUIStyle();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  if (!isLiquid) return null;

  const activeRoute = pathname.startsWith("/trip-estimator")
    ? "/trip-estimator"
    : pathname.startsWith("/tyre-calculator")
      ? "/tyre-calculator"
      : "/maintenance";

  return (
    <LiquidSegmentedControl
      value={activeRoute}
      onChange={(to) => navigate(to)}
      ariaLabel={t("tools")}
      buttonClassName="text-[11px] !min-h-[36px]"
      options={[
        {
          id: "/maintenance",
          label: t("maintenance"),
          icon: <Wrench weight="duotone" className="h-3.5 w-3.5 shrink-0" />,
        },
        {
          id: "/trip-estimator",
          label: t("trip_estimator"),
          icon: <Path weight="duotone" className="h-3.5 w-3.5 shrink-0" />,
        },
        {
          id: "/tyre-calculator",
          label: t("tyre_size"),
          icon: <Tire weight="duotone" className="h-3.5 w-3.5 shrink-0" />,
        },
      ]}
    />
  );
}
