import { useMemo, useState } from "react";
import {
  Camera,
  Bell,
  Path,
  CaretRight,
  Drop,
} from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { Glass } from "glisse";
import { PageWrapper, Modal, cn } from "./ui";
import AIInsightsModal from "./AIInsightsModal";
import ProactiveAlerts from "./ProactiveAlerts";
import VehiclePhotoStudioModal from "./VehiclePhotoStudioModal";
import { useFuel } from "../hooks/useFuelContext";
import { useUIStyle } from "../hooks/useUIStyle";
import { useVehiclePhotoStudio } from "../hooks/useVehiclePhotoStudio";
import {
  calculateTripMetrics,
  calculateAverageDailyDistance,
} from "../utils/calculations";
import { buildMaintenanceForecast } from "../utils/maintenanceForecast";
import {
  calculateEfficiencyThresholds,
  getEfficiencyTextClass,
} from "../utils/efficiencyThresholds";
import {
  formatTo2Decimals,
  formatCurrency2Dec,
  formatEfficiency2Dec,
} from "../utils/formatting";

export default function LiquidDashboard() {
  const {
    stats,
    activeVehicle,
    activeVehicleFillUps,
    activeVehicleFillUpsByOdometer,
    maintenanceEntries,
    maintenanceSettings,
    categories,
  } = useFuel();
  const { t, i18n } = useTranslation();
  const { isGlisseActive } = useUIStyle();
  const isRtl = i18n.language.startsWith("ar");

  const [photoStudioOpen, setPhotoStudioOpen] = useState(false);
  const [predictedModalOpen, setPredictedModalOpen] = useState(false);
  const [selectedMaintenanceDetail, setSelectedMaintenanceDetail] = useState(null);
  const [effMode, setEffMode] = useState("km_l"); // "km_l" | "km_20l" | "l_100km"

  const studio = useVehiclePhotoStudio(activeVehicle?.id);

  const currentOdometer =
    activeVehicleFillUps.length > 0
      ? activeVehicleFillUps[activeVehicleFillUps.length - 1].odometer
      : 0;

  const avgDailyDistance = calculateAverageDailyDistance(activeVehicleFillUps);

  const maintenanceForecast = useMemo(
    () =>
      buildMaintenanceForecast({
        categories,
        entries: maintenanceEntries,
        maintenanceSettings,
        currentOdometer,
        avgDailyDistance,
      }),
    [
      avgDailyDistance,
      categories,
      currentOdometer,
      maintenanceEntries,
      maintenanceSettings,
    ],
  );

  const maintenanceAlerts = maintenanceForecast
    .filter((item) => item.status === "overdue")
    .sort((a, b) => Math.abs(a.remainingKm) - Math.abs(b.remainingKm))
    .slice(0, 3);

  const upcomingMaintenance = maintenanceForecast
    .filter((item) => item.status === "due-soon" && item.projectedDate)
    .sort((a, b) => (a.daysRemaining ?? 999999) - (b.daysRemaining ?? 999999))
    .slice(0, 3);

  const efficiencyThresholds = useMemo(
    () => calculateEfficiencyThresholds(activeVehicleFillUpsByOdometer),
    [activeVehicleFillUpsByOdometer],
  );

  const cycleEffMode = () => {
    setEffMode((prev) =>
      prev === "km_l" ? "km_20l" : prev === "km_20l" ? "l_100km" : "km_l",
    );
  };

  const effDisplay = useMemo(() => {
    if (effMode === "km_20l") {
      return {
        val:
          stats.avgKmPerLiter > 0
            ? formatTo2Decimals(stats.avgKmPerLiter * 20).toFixed(1)
            : "-",
        unit: "km/20L",
      };
    }
    if (effMode === "l_100km") {
      return {
        val:
          stats.avgL100km > 0 ? formatTo2Decimals(stats.avgL100km).toFixed(2) : "-",
        unit: "L/100km",
      };
    }
    return {
      val:
        stats.avgKmPerLiter > 0
          ? formatTo2Decimals(stats.avgKmPerLiter).toFixed(2)
          : "-",
      unit: "km/L",
    };
  }, [effMode, stats.avgKmPerLiter, stats.avgL100km]);

  const costPerKm = useMemo(() => {
    if (stats.totalDistance > 0 && stats.totalCost > 0) {
      return formatTo2Decimals(stats.totalCost / stats.totalDistance);
    }
    return 0;
  }, [stats]);

  const estRangeKm = useMemo(() => {
    const cap = Number(activeVehicle?.tankCapacity || 45);
    const avgEff = Number(stats.avgKmPerLiter || 0);
    if (!avgEff) return null;
    const latestFill = activeVehicleFillUps[activeVehicleFillUps.length - 1];
    const tankPct =
      latestFill?.tankLevelAfter != null ? Number(latestFill.tankLevelAfter) : 100;
    return Math.round(((cap * tankPct) / 100) * avgEff);
  }, [activeVehicle?.tankCapacity, activeVehicleFillUps, stats.avgKmPerLiter]);

  const tyreLabel = activeVehicle?.tyreSize
    ? `${activeVehicle.tyreSize.width}/${activeVehicle.tyreSize.aspectRatio} R${activeVehicle.tyreSize.rimSize}`
    : null;

  const photoTransform = {
    transform: `translate(${studio.settings.offsetX}px, ${studio.settings.offsetY}px) rotate(${studio.settings.rotate}deg) scale(${studio.settings.zoom * (studio.settings.flipX ? -1 : 1)}, ${studio.settings.zoom * (studio.settings.flipY ? -1 : 1)})`,
  };

  const getMaintenanceDetailRows = (item) => {
    if (!item) return [];
    const log = item.latestLog || {};
    const serviceSource = item.date || item.timestamp || log.date || log.timestamp;
    const serviceDate = serviceSource
      ? format(new Date(serviceSource), "MMM d, yyyy")
      : "-";
    const projectedDate = item.projectedDate
      ? format(item.projectedDate, "MMM d, yyyy")
      : "-";
    const performedOdo = Number(
      item.performedAtODO ?? log.performedAtODO ?? item.odometer ?? log.odometer ?? 0,
    );
    const interval = Number(
      item.intervalKm ?? log.intervalKm ?? item.distance ?? log.distance ?? 0,
    );
    const safety = Number(
      item.safetyMarginKm ?? log.safetyMarginKm ?? item.safety ?? log.safety ?? 0,
    );
    const nextDue = Number(
      item.nextDueODO ?? log.nextDueODO ?? item.next_due_odometer ?? log.next_due_odometer ?? 0,
    );
    const remainingKm = Math.max(
      0,
      Number(item.kmUntilDue ?? item.remainingKm ?? item.kmRemaining ?? 0),
    );

    return [
      [t("date"), serviceDate],
      [t("odometer"), performedOdo ? `${performedOdo.toLocaleString()} km` : "-"],
      [t("current_mileage"), `${currentOdometer.toLocaleString()} km`],
      [t("distance"), interval ? `${interval.toLocaleString()} km` : "-"],
      [t("safety_margin"), safety ? `${safety.toLocaleString()} km` : "-"],
      [t("next_due"), nextDue ? `${nextDue.toLocaleString()} km` : "-"],
      [t("remaining"), `${remainingKm.toLocaleString()} ${t("km_left")}`],
      [t("due_soon"), projectedDate],
      [
        t("price"),
        item.cost != null
          ? `${Number(item.cost).toFixed(2)} ${t("currency")}`
          : log.cost != null
            ? `${Number(log.cost).toFixed(2)} ${t("currency")}`
            : "-",
      ],
      [t("notes"), item.notes || log.notes || "-"],
    ];
  };

  const recentFills = useMemo(
    () =>
      activeVehicleFillUps
        .slice(-3)
        .reverse()
        .map((fill) => {
          const originalIndex = activeVehicleFillUps.findIndex((f) => f.id === fill.id);
          return {
            fill,
            metrics: calculateTripMetrics(activeVehicleFillUps, originalIndex),
          };
        }),
    [activeVehicleFillUps],
  );

  const hudArcMax = 56.55;
  const effRatio = stats.avgKmPerLiter
    ? Math.min(1, Math.max(0.12, stats.avgKmPerLiter / 18))
    : 0.4;
  const hudDashOffset = (hudArcMax * (1 - effRatio)).toFixed(2);

  const heroBody = (
    <>
      <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {activeVehicle?.name || t("select_vehicle")}
            </span>
            <p className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {[
                tyreLabel,
                activeVehicle?.tankCapacity ? `${activeVehicle.tankCapacity}L` : null,
                currentOdometer ? `${currentOdometer.toLocaleString()} km` : null,
              ]
                .filter(Boolean)
                .join(" · ") || t("overview")}
            </p>
          </div>

          <div className="text-end">
            <p className="text-xl font-black leading-none text-slate-900 dark:text-white">
              {estRangeKm != null ? `${estRangeKm} km` : "--"}
            </p>
            <p className="mt-1 text-[10px] font-bold text-cyan-600 dark:text-cyan-400">
              {t("est_range")}
            </p>
          </div>
        </div>

        {/* Showroom Vehicle Pedestal */}
        <div className="showroom-stage relative my-2 overflow-hidden rounded-2xl px-2 py-3">
          <svg
            viewBox="0 0 300 44"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full opacity-50"
          >
            <line
              x1="0"
              y1="30"
              x2="300"
              y2="30"
              stroke="#06b6d4"
              strokeWidth="0.9"
              strokeOpacity="0.6"
            />
            <line
              x1="20"
              y1="42"
              x2="110"
              y2="12"
              stroke="#10b981"
              strokeWidth="0.8"
              strokeOpacity="0.5"
            />
            <line
              x1="280"
              y1="42"
              x2="190"
              y2="12"
              stroke="#06b6d4"
              strokeWidth="0.8"
              strokeOpacity="0.5"
            />
            <ellipse cx="150" cy="34" rx="112" ry="7" fill="rgba(0,0,0,0.45)" />
          </svg>

          <img
            src={studio.imageSrc}
            alt={activeVehicle?.name || "Vehicle"}
            style={photoTransform}
            className="relative z-10 mx-auto max-h-32 w-full select-none object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.65)] transition-transform duration-200"
          />

          {isGlisseActive ? (
            <Glass
              variant="clear"
              interactive
              className="sft-glass-card absolute bottom-2 end-2 z-20 rounded-xl"
            >
              <button
                type="button"
                onClick={() => setPhotoStudioOpen(true)}
                className="flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold text-slate-800 transition-transform active:scale-95 dark:text-white"
              >
                <Camera weight="duotone" className="h-3.5 w-3.5 text-emerald-500" />
                <span>{t("photo_studio").split(" ")[0]}</span>
              </button>
            </Glass>
          ) : (
            <button
              type="button"
              onClick={() => setPhotoStudioOpen(true)}
              className="lg-dock absolute bottom-2 end-2 z-20 flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold text-slate-800 transition-transform active:scale-95 dark:text-white"
            >
              <Camera weight="duotone" className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t("photo_studio").split(" ")[0]}</span>
            </button>
          )}
        </div>

        {/* [02] Cockpit HUD Telemetry Strip */}
        <div className="grid grid-cols-3 gap-2 border-t border-slate-900/10 pt-3 dark:border-white/10">
          <button
            type="button"
            onClick={cycleEffMode}
            className="rounded-xl py-1 text-center transition-colors hover:bg-black/5 active:scale-95 dark:hover:bg-white/5"
            aria-label={t("toggle_efficiency_metric")}
          >
            <div className="flex items-center justify-center gap-1">
              <svg viewBox="0 0 44 26" className="h-4 w-7 overflow-visible">
                <path
                  d="M4 22 A18 18 0 0 1 40 22"
                  fill="none"
                  stroke="currentColor"
                  className="text-slate-300 dark:text-white/15"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M4 22 A18 18 0 0 1 40 22"
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={hudArcMax}
                  strokeDashoffset={hudDashOffset}
                />
              </svg>
              <span
                className={cn(
                  "text-base font-extrabold tabular-nums",
                  getEfficiencyTextClass(stats.avgKmPerLiter, efficiencyThresholds),
                )}
              >
                {effDisplay.val}
              </span>
            </div>
            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {effDisplay.unit}
            </p>
          </button>

          <div className="border-x border-slate-900/10 py-1 text-center dark:border-white/10">
            <p className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
              {costPerKm.toFixed(2)}
            </p>
            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {t("currency")}/km
            </p>
          </div>

          <div className="py-1 text-center">
            <p className="text-base font-extrabold tabular-nums text-cyan-600 dark:text-cyan-400">
              {formatCurrency2Dec(stats.totalCost, "").replace("L.E ", "")}
            </p>
            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {t("currency")} {t("total_spent")}
            </p>
          </div>
        </div>
    </>
  );

  const overdueCardContent = (
    <>
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-500/15 text-red-500">
          <Bell weight="duotone" className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs font-extrabold text-red-600 dark:text-red-400">
            {maintenanceAlerts.length} {t("overdue_excl")}
          </p>
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            {maintenanceAlerts[0] ? t(maintenanceAlerts[0].categoryId) : ""}
          </p>
        </div>
      </div>
      <CaretRight
        weight="bold"
        className={cn("h-4 w-4 text-red-400", isRtl && "rotate-180")}
      />
    </>
  );

  const upcomingCardContent = (
    <>
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
          <Path weight="duotone" className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
            {t("due_soon")}: {upcomingMaintenance[0] ? t(upcomingMaintenance[0].categoryId) : ""}
          </p>
          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            {Math.max(
              0,
              Number(upcomingMaintenance[0]?.remainingKm || 0),
            ).toLocaleString()}{" "}
            {t("km_left")} · {avgDailyDistance.toFixed(1)} {t("km_day")}
          </p>
        </div>
      </div>
      <CaretRight
        weight="bold"
        className={cn("h-4 w-4 text-slate-400", isRtl && "rotate-180")}
      />
    </>
  );

  const recentFillsBody = (
    <>
      <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {t("history")}
          </h2>
          <Link
            to="/history"
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400"
          >
            {isRtl ? "عرض التفاصيل" : "See Details"}
          </Link>
        </div>

        {recentFills.length === 0 ? (
          <p className="py-4 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
            {t("untracked")}
          </p>
        ) : (
          <ul className="space-y-2">
            {recentFills.map(({ fill, metrics }) => (
              <li
                key={fill.id}
                className="flex items-center justify-between rounded-2xl bg-slate-900/[0.03] px-3.5 py-2.5 dark:bg-white/[0.04]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                    <Drop weight="duotone" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {fill.station ? `${fill.station} · ` : ""}
                      {format(new Date(fill.timestamp), "MMM d")} · P{fill.fuelType || "92"}
                    </p>
                    <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {fill.odometer.toLocaleString()} km · {fill.liters} {t("liters_abbr")}
                    </p>
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <p className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency2Dec(metrics.tripCost, "").replace("L.E ", "")}{" "}
                    <span className="text-[10px] font-medium text-slate-500">
                      {t("currency")}
                    </span>
                  </p>
                  <p
                    className={cn(
                      "text-[10px] font-bold tabular-nums",
                      getEfficiencyTextClass(metrics.kmPerLiter, efficiencyThresholds),
                    )}
                  >
                    {formatEfficiency2Dec(metrics.kmPerLiter)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
    </>
  );

  return (
    <PageWrapper className="space-y-4 pb-6">
      {/* [01] iOS 26 Liquid Glass Showroom Hero */}
      {isGlisseActive ? (
        <Glass className="sft-glass-card relative overflow-hidden rounded-[28px] p-4">
          {heroBody}
        </Glass>
      ) : (
        <section className="lg-surface relative overflow-hidden rounded-[28px] p-4">
          {heroBody}
        </section>
      )}

      {/* [05] Aurora AI Brief */}
      <ProactiveAlerts />

      {/* Overdue / Due-Soon Maintenance Strips */}
      {(maintenanceAlerts.length > 0 || upcomingMaintenance.length > 0) && (
        <div className="space-y-2">
          {maintenanceAlerts.length > 0 && (
            isGlisseActive ? (
              <Glass className="sft-glass-card rounded-2xl border-s-4 border-s-red-500">
                <Link
                  to="/maintenance"
                  className="flex w-full items-center justify-between p-3.5"
                >
                  {overdueCardContent}
                </Link>
              </Glass>
            ) : (
              <Link
                to="/maintenance"
                className="lg-surface flex w-full items-center justify-between rounded-2xl border-s-4 border-s-red-500 p-3.5"
              >
                {overdueCardContent}
              </Link>
            )
          )}

          {upcomingMaintenance.length > 0 && (
            isGlisseActive ? (
              <Glass interactive className="sft-glass-card rounded-2xl border-s-4 border-s-amber-400">
                <button
                  type="button"
                  onClick={() => setPredictedModalOpen(true)}
                  className="flex w-full items-center justify-between p-3.5 text-start transition-transform active:scale-[0.98]"
                >
                  {upcomingCardContent}
                </button>
              </Glass>
            ) : (
              <button
                type="button"
                onClick={() => setPredictedModalOpen(true)}
                className="lg-surface flex w-full items-center justify-between rounded-2xl border-s-4 border-s-amber-400 p-3.5 text-start transition-transform active:scale-[0.98]"
              >
                {upcomingCardContent}
              </button>
            )
          )}
        </div>
      )}

      {/* Recent Fill-Ups Peek (No Nested Scroll Trap) */}
      {isGlisseActive ? (
        <Glass className="sft-glass-card rounded-3xl p-4 space-y-3">
          {recentFillsBody}
        </Glass>
      ) : (
        <section className="lg-surface rounded-3xl p-4 space-y-3">
          {recentFillsBody}
        </section>
      )}

      {/* Predicted Maintenance Detail Modal */}
      <Modal
        isOpen={predictedModalOpen}
        onClose={() => {
          setPredictedModalOpen(false);
          setSelectedMaintenanceDetail(null);
        }}
        title={
          selectedMaintenanceDetail
            ? t(selectedMaintenanceDetail.categoryId)
            : t("due_soon")
        }
      >
        <div className="space-y-2 p-1">
          {selectedMaintenanceDetail ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedMaintenanceDetail(null)}
                className="mb-2 text-xs font-bold uppercase text-cyan-600 dark:text-cyan-400"
              >
                {t("back")}
              </button>
              <div className="space-y-2">
                {getMaintenanceDetailRows(selectedMaintenanceDetail).map(
                  ([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-white/[0.04]"
                    >
                      <span className="text-xs font-bold text-slate-500">
                        {label}
                      </span>
                      <span className="max-w-[60%] text-end text-sm font-bold text-slate-900 dark:text-white">
                        {value}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </>
          ) : (
            upcomingMaintenance.map((item) => {
              const remainingKm = Math.max(
                0,
                Number(item.kmUntilDue ?? item.remainingKm ?? item.kmRemaining ?? 0),
              );
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelectedMaintenanceDetail(item)}
                  className="w-full rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-start transition-transform active:scale-[0.98]"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="h-10 w-1.5 rounded-full"
                      style={{ backgroundColor: item.categoryColor }}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {t(item.categoryId)}
                      </p>
                      <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-400">
                        {remainingKm.toLocaleString()} {t("km_left")}
                      </p>
                    </div>
                    <div className="text-end text-xs font-bold text-cyan-600 dark:text-cyan-400">
                      {item.projectedDate ? format(item.projectedDate, "MMM d") : "-"}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </Modal>

      <VehiclePhotoStudioModal
        isOpen={photoStudioOpen}
        onClose={() => setPhotoStudioOpen(false)}
        vehicleName={activeVehicle?.name}
        studio={studio}
      />

      <AIInsightsModal />
    </PageWrapper>
  );
}
