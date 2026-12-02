import { lazy, Suspense, useState, useRef, useEffect, useMemo } from "react";
import {
  Routes,
  Route,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  House,
  ListBullets,
  ChartPieSlice,
  Plus,
  GearSix,
  GasPump,
  CaretDown,
  Check,
  Circle,
  Wrench,
  Path,
  Tire,
} from "@phosphor-icons/react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { useFuel } from "./hooks/useFuelContext";
import { useNotifications } from "./hooks/useNotifications";
import { useTranslation } from "react-i18next";
import { authService } from "./services/authService";
import { calculateAverageDailyDistance } from "./utils/calculations";
import { buildMaintenanceForecast } from "./utils/maintenanceForecast";
import { useUIStyle } from "./hooks/useUIStyle";
import { LGW_CHROME_PORTAL_ID, useIsDark, useLiquidStage } from "./hooks/useLiquidStage";
import LiquidTabBar, { LiquidGlassStage } from "./components/LiquidTabBar";
import { GlassButton, GlassScrollEdge, GlassStage, GlassSurface } from "@pavlonekrasov/liquid-glass-web";
import { UIRolloutIntroModal } from "./components/UIRolloutPrompts";
import { IS_LOCAL_SANDBOX } from "./config/sandboxConfig";

// Pages
import Dashboard from "./components/Dashboard";
import History from "./components/History";
import FillUpForm from "./components/FillUpForm";
import LoginScreen from "./components/LoginScreen";
import AppUpdatePrompt from "./components/AppUpdatePrompt";

const Analytics = lazy(() => import("./components/Analytics"));
const SettingsScreen = lazy(() => import("./components/Settings"));
const TripCostEstimator = lazy(() =>
  import("./components/trips/TripCostEstimator"),
);
const TyreCalculator = lazy(() => import("./components/TyreCalculator"));
const Maintenance = lazy(() => import("./components/Maintenance"));
const MaintenanceForm = lazy(() => import("./components/MaintenanceForm"));
const MaintenanceLogEdit = lazy(() =>
  import("./components/MaintenanceLogEdit"),
);
const DataMigrationModal = lazy(() => import("./components/DataMigrationModal"));

const STARTUP_LOCAL_FALLBACK_MS = 800;

const getCloudSyncService = () =>
  import("./services/cloudSyncService").then(
    ({ cloudSyncService }) => cloudSyncService,
  );

const hasLocalFuelData = () => {
  try {
    const readActiveRecords = (key) =>
      JSON.parse(localStorage.getItem(key) || "[]").filter(
        (record) => !record.deletedAt && !record.deleted_at,
      );

    return (
      readActiveRecords("fueltracker-vehicles-v2").length > 0 ||
      readActiveRecords("fueltracker-fillups-v2").length > 0 ||
      readActiveRecords("fueltracker-maintenance-entries-v3").length > 0 ||
      readActiveRecords("fueltracker-trip-estimates-v2").length > 0
    );
  } catch {
    return false;
  }
};

function PageLoading() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function Header({ alertLabel, alertUrgent }) {
  const { vehicles, selectedVehicleId, setSelectedVehicleId } = useFuel();
  const { t, i18n } = useTranslation();
  const { isLiquid } = useUIStyle();
  const isDark = useIsDark();
  const { bumpLayoutVersion } = useLiquidStage();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const dropdownRef = useRef(null);
  const featuresDropdownRef = useRef(null);

  const isSettings = location.pathname === "/settings";
  const activeVehicle = vehicles.find((v) => v.id === selectedVehicleId);
  const isRtl = i18n.language === "ar";

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
      if (
        featuresDropdownRef.current &&
        !featuresDropdownRef.current.contains(event.target)
      ) {
        setFeaturesOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setFeaturesOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (isLiquid) {
      bumpLayoutVersion();
    }
  }, [isLiquid, isOpen, featuresOpen, bumpLayoutVersion]);

  if (isLiquid) {
    return (
      <>
        <GlassScrollEdge
          position="top"
          height={84}
          tintColor={isDark ? "#05090f" : "#f4f7f9"}
          className="!z-30 pointer-events-none"
        />
        <header className="fixed top-0 left-0 right-0 z-40 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2 flex items-center justify-center pointer-events-none">
          <div className="w-full max-w-lg flex items-center justify-between gap-1.5 pointer-events-auto">
            <div className="relative shrink-0" ref={dropdownRef}>
              <GlassButton
                size="sm"
                type="button"
                onClick={() => !isSettings && setIsOpen(!isOpen)}
                disabled={isSettings}
                className={`!px-3 text-xs font-extrabold ${isSettings ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <GasPump weight="duotone" className="w-4 h-4 shrink-0 text-emerald-500" />
                <span className="truncate max-w-[88px]">
                  {activeVehicle ? activeVehicle.name : t("select_vehicle")}
                </span>
                {!isSettings && (
                  <CaretDown
                    weight="bold"
                    className={`w-3.5 h-3.5 shrink-0 opacity-65 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                )}
              </GlassButton>

              <AnimatePresence>
                {isOpen && !isSettings && (
                  <Motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.14 } }}
                    className={`absolute top-12 ${isRtl ? "right-0" : "left-0"} w-48 z-[110]`}
                  >
                    <GlassSurface
                      radius={22}
                      applyScrim
                      interactive={false}
                      className="w-full p-1.5 shadow-2xl overflow-hidden"
                    >
                      {vehicles.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setSelectedVehicleId(v.id);
                            setIsOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold rounded-xl transition-colors ${selectedVehicleId === v.id ? "bg-emerald-500 text-white" : "text-slate-800 dark:text-slate-100 hover:bg-black/10 dark:hover:bg-white/15"}`}
                        >
                          <span className="truncate">{v.name}</span>
                          {selectedVehicleId === v.id && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </GlassSurface>
                  </Motion.div>
                )}
              </AnimatePresence>
            </div>

            {alertLabel && (
              <GlassButton
                size="sm"
                type="button"
                onClick={() => navigate("/maintenance")}
                optics={{
                  tintColor: alertUrgent ? "#ef4444" : "#f59e0b",
                  bodyOpacity: 0.24,
                }}
                className="!px-2.5 text-[10px] font-bold min-w-0 shrink"
              >
                <span
                  className={`w-1.5 h-1.5 shrink-0 rounded-full ${alertUrgent ? "bg-red-500 animate-ping" : "bg-amber-500 animate-pulse"}`}
                />
                <span className="truncate max-w-[96px]">{alertLabel}</span>
              </GlassButton>
            )}

            <div className="relative shrink-0" ref={featuresDropdownRef}>
              <GlassButton
                size="sm"
                type="button"
                onClick={() => setFeaturesOpen(!featuresOpen)}
                className="!px-3 text-xs font-bold"
              >
                <Wrench weight="duotone" className="w-4 h-4 shrink-0 text-cyan-500" />
                <span>{t("tools")}</span>
                <CaretDown
                  weight="bold"
                  className={`w-3.5 h-3.5 shrink-0 opacity-65 transition-transform ${featuresOpen ? "rotate-180" : ""}`}
                />
              </GlassButton>

              <AnimatePresence>
                {featuresOpen && (
                  <Motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.14 } }}
                    className={`absolute top-12 ${isRtl ? "left-0" : "right-0"} w-52 z-[110]`}
                  >
                    <GlassSurface
                      radius={22}
                      applyScrim
                      interactive={false}
                      className="w-full p-1.5 space-y-0.5 shadow-2xl overflow-hidden"
                    >
                      <NavLink
                        to="/trip-estimator"
                        onClick={() => setFeaturesOpen(false)}
                        className={({ isActive }) =>
                          `w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors ${isActive ? "bg-emerald-500 text-white" : "text-slate-800 dark:text-slate-100 hover:bg-black/10 dark:hover:bg-white/15"}`
                        }
                      >
                        <Path weight="duotone" className="w-4 h-4" />
                        {t("trip_estimator")}
                      </NavLink>
                      <NavLink
                        to="/tyre-calculator"
                        onClick={() => setFeaturesOpen(false)}
                        className={({ isActive }) =>
                          `w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors ${isActive ? "bg-emerald-500 text-white" : "text-slate-800 dark:text-slate-100 hover:bg-black/10 dark:hover:bg-white/15"}`
                        }
                      >
                        <Tire weight="duotone" className="w-4 h-4" />
                        {t("tyre_size")}
                      </NavLink>
                      <NavLink
                        to="/maintenance"
                        onClick={() => setFeaturesOpen(false)}
                        className={({ isActive }) =>
                          `w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl transition-colors ${isActive ? "bg-emerald-500 text-white" : "text-slate-800 dark:text-slate-100 hover:bg-black/10 dark:hover:bg-white/15"}`
                        }
                      >
                        <Wrench weight="duotone" className="w-4 h-4" />
                        {t("maintenance")}
                      </NavLink>
                    </GlassSurface>
                  </Motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>
      </>
    );
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-slate-200 dark:border-white/[0.06] px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-4 flex items-center justify-center">
      <div className="w-full max-w-lg flex items-center justify-between">
        <div className="flex items-center gap-3 relative" ref={dropdownRef}>
          <div className="bg-emerald-500/10 dark:bg-emerald-500/20 p-2 rounded-xl border-0">
            <GasPump
              weight="duotone"
              className="text-emerald-500 dark:text-emerald-400 w-5 h-5 neon-glow"
            />
          </div>

          <button
            onClick={() => !isSettings && setIsOpen(!isOpen)}
            disabled={isSettings}
            className={`flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white tracking-tight focus:outline-none transition-opacity ${isSettings ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:opacity-80"}`}
          >
            <span>
              {activeVehicle ? activeVehicle.name : t("select_vehicle")}
            </span>
            {!isSettings && (
              <Motion.div
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                <CaretDown
                  weight="duotone"
                  className="w-5 h-5 text-slate-400"
                />
              </Motion.div>
            )}
          </button>

          <AnimatePresence>
            {isOpen && !isSettings && (
              <Motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: -10,
                  scale: 0.95,
                  transition: { duration: 0.15 },
                }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className={`absolute top-12 ${isRtl ? "right-0" : "left-12"} w-48 bg-white/95 dark:bg-black/90 backdrop-blur-2xl border border-slate-200 dark:border-white/[0.08] rounded-2xl shadow-xl overflow-hidden z-50 origin-top-left`}
              >
                <div className="p-1">
                  {vehicles.map((v) => (
                    <NavLink
                      key={v.id}
                      to="#"
                      onClick={() => {
                        setSelectedVehicleId(v.id);
                        setIsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-semibold rounded-xl transition-colors ${selectedVehicleId === v.id ? "bg-emerald-500 text-white" : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]"}`}
                    >
                      <span className="truncate">{v.name}</span>
                      {selectedVehicleId === v.id && (
                        <Check className="w-4 h-4" />
                      )}
                    </NavLink>
                  ))}
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Additional Features Dropdown */}
        <div className="relative" ref={featuresDropdownRef}>
          <button
            onClick={() => setFeaturesOpen(!featuresOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.08] rounded-xl transition-colors border-0"
          >
            <Wrench weight="duotone" className="w-4 h-4" />
            <span className="hidden sm:inline">{t("tools")}</span>
            <Motion.div
              animate={{ rotate: featuresOpen ? 180 : 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              <CaretDown weight="duotone" className="w-4 h-4" />
            </Motion.div>
          </button>

          <AnimatePresence>
            {featuresOpen && (
              <Motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: -10,
                  scale: 0.95,
                  transition: { duration: 0.15 },
                }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className={`absolute top-10 ${isRtl ? "left-0" : "right-0"} w-52 bg-white/95 dark:bg-black/90 backdrop-blur-2xl border border-slate-200/50 dark:border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden z-50 origin-top-right`}
              >
                <div className="p-1 space-y-0.5">
                  <NavLink
                    to="/trip-estimator"
                    onClick={() => setFeaturesOpen(false)}
                    className={({ isActive }) =>
                      `w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold rounded-xl transition-colors ${isActive ? "bg-emerald-500 text-white" : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]"}`
                    }
                  >
                    <Path weight="duotone" className="w-4 h-4" />
                    {t("trip_estimator")}
                  </NavLink>
                  <NavLink
                    to="/tyre-calculator"
                    onClick={() => setFeaturesOpen(false)}
                    className={({ isActive }) =>
                      `w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold rounded-xl transition-colors ${isActive ? "bg-emerald-500 text-white" : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]"}`
                    }
                  >
                    <Tire weight="duotone" className="w-4 h-4" />
                    {t("tyre_size")}
                  </NavLink>
                  <NavLink
                    to="/maintenance"
                    onClick={() => setFeaturesOpen(false)}
                    className={({ isActive }) =>
                      `w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold rounded-xl transition-colors ${isActive ? "bg-emerald-500 text-white" : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]"}`
                    }
                  >
                    <Wrench weight="duotone" className="w-4 h-4" />
                    {t("maintenance")}
                  </NavLink>
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { isLiquid, setUIStyle, previewIntroModal, previewWeeklyBanner } =
    useUIStyle();
  const cn = (...classes) => classes.filter(Boolean).join(" ");

  // Auth state
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [localMode, setLocalMode] = useState(false);
  const [userId, setUserId] = useState(null);

  // Migration modal state
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);
  const [migrationLoading, setMigrationLoading] = useState(false);
  const [migrationLoadingAction, setMigrationLoadingAction] = useState(null);
  const [migrationResult, setMigrationResult] = useState(null);

  // Check for due maintenance reminders on app open
  const {
    maintenanceEntries,
    activeVehicleFillUps,
    categories,
    maintenanceSettings,
  } = useFuel();
  const { checkMaintenanceReminders } = useNotifications();
  const currentOdometer =
    activeVehicleFillUps.length > 0
      ? activeVehicleFillUps[activeVehicleFillUps.length - 1].odometer
      : 0;
  const avgDailyDistance = useMemo(
    () => calculateAverageDailyDistance(activeVehicleFillUps),
    [activeVehicleFillUps],
  );
  const maintenanceForecast = useMemo(
    () =>
      buildMaintenanceForecast({
        categories,
        entries: maintenanceEntries,
        maintenanceSettings,
        currentOdometer,
        avgDailyDistance,
      }).filter((item) => item.isTracked),
    [
      avgDailyDistance,
      categories,
      currentOdometer,
      maintenanceEntries,
      maintenanceSettings,
    ],
  );

  useEffect(() => {
    // Single-flight initialization guard:
    // checkSession handles the initial sync on app load.
    // The onAuthStateChange listener is only allowed to run sync
    // for explicit SIGNED_IN events that happen AFTER the initial load.
    let startupInitDone = false;
    let cancelled = false;
    let startupResolved = false;

    const fallbackTimer = setTimeout(() => {
      if (!startupResolved && hasLocalFuelData()) {
        setLocalMode(true);
        setLoading(false);
      }
    }, STARTUP_LOCAL_FALLBACK_MS);

    const runSync = async (session) => {
      if (!session) return;

      try {
        const cloudSyncService = await getCloudSyncService();
        const status = await cloudSyncService.initialize();

        if (status) {
          const migrationComplete =
            localStorage.getItem("fueltracker-migration-complete") === "true";
          const migrationDecision = localStorage.getItem(
            "fueltracker-migration-decision",
          );

          const countsMatch =
            status.localCounts?.vehicles === status.cloudCounts?.vehicles &&
            status.localCounts?.fillups === status.cloudCounts?.fillups &&
            status.localCounts?.maintenance === status.cloudCounts?.maintenance;

          const hasConflicts = status.detailedDiff?.conflicts?.length > 0;

          const shouldShowModal =
            !migrationComplete &&
            !migrationDecision &&
            (!countsMatch || hasConflicts);

          setSyncStatus(status);
          setShowMigrationModal(shouldShowModal);
        } else {
          setSyncStatus(null);
          setShowMigrationModal(false);
        }
      } catch (error) {
        console.error("[App][sync] Sync initialization error:", error);
        setSyncStatus(null);
        setShowMigrationModal(false);
      }
    };

    const checkSession = async () => {
      if (!navigator.onLine && hasLocalFuelData()) {
        startupResolved = true;
        clearTimeout(fallbackTimer);
        setLocalMode(true);
        setLoading(false);
        startupInitDone = true;
        return;
      }

      const currentSession = await authService.getSession();
      if (cancelled) return;

      startupResolved = true;
      clearTimeout(fallbackTimer);
      setSession(currentSession);
      setLocalMode(!currentSession && !navigator.onLine && hasLocalFuelData());
      setLoading(false);

      if (currentSession) {
        getCloudSyncService().then((cloudSyncService) =>
          cloudSyncService.getUserId().then((fetchedUserId) => {
            if (!cancelled) setUserId(fetchedUserId);
          }),
        );

        runSync(currentSession).finally(() => {
          startupInitDone = true;
        });
      } else {
        startupInitDone = true;
      }
    };

    checkSession();

    const subscription = authService.onAuthStateChange(
      async (event, currentSession) => {
        setSession(currentSession);

        // INITIAL_SESSION fires immediately on subscribe and overlaps with
        // checkSession. We skip it here because checkSession handles it.
        if (event === "INITIAL_SESSION") return;

        if (event === "SIGNED_IN" && currentSession) {
          setLocalMode(false);
          navigate("/", { replace: true });

          // Only run if startup is already complete; otherwise checkSession
          // handles it. This guards against near-simultaneous events.
          if (!startupInitDone) {
            return;
          }

          // Fetch userId on sign-in
          const cloudSyncService = await getCloudSyncService();
          const fetchedUserId = await cloudSyncService.getUserId();
          setUserId(fetchedUserId);

          await runSync(currentSession);
        }

        if (event === "SIGNED_OUT") {
          startupInitDone = false;
          setUserId(null);
          setLocalMode(!navigator.onLine && hasLocalFuelData());
        }
      },
    );

    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
      subscription.unsubscribe();
    };
  }, [navigate]);

  const handleMigrationDecision = async (decision) => {
    if (migrationLoading) return null;

    setMigrationLoading(true);
    setMigrationLoadingAction(decision);
    setMigrationResult(null);

    try {
      const cloudSyncService = await getCloudSyncService();
      const userId = await cloudSyncService.getUserId();
      const result = await cloudSyncService.continueSyncAfterDecision(
        userId,
        decision,
      );

      if (result?.needsResolution) {
        setSyncStatus(result);
        return result;
      }

      setMigrationResult(result);
      return result;
    } catch (error) {
      console.error("[Sync][handleMigrationDecision] decision failed:", error);

      const failureResult = {
        success: false,
        action: decision,
        message: "Migration failed: " + error.message,
      };

      setMigrationResult(failureResult);
      return failureResult;
    } finally {
      setMigrationLoading(false);
    }
  };

  const handleMigrationResultClose = () => {
  if (migrationResult?.success) {
    const vehicles = JSON.parse(localStorage.getItem("vehicles") || "[]");
    const currentSelectedVehicleId =
      localStorage.getItem("selectedVehicleId");

    if (
      vehicles.length > 0 &&
      !vehicles.some((v) => v.id === currentSelectedVehicleId)
    ) {
      localStorage.setItem("selectedVehicleId", vehicles[0].id);
    }

    setShowMigrationModal(false);
    setMigrationResult(null);
    navigate("/");
    window.location.reload();
    return;
  }

  setMigrationResult(null);
};

  const handleMigrationRetry = () => {
    if (migrationResult?.action) {
      handleMigrationDecision(migrationResult.action);
    }
  };

  const handleMigrationCancel = () => {
    setShowMigrationModal(false);
    setSyncStatus(null);
  };

  useEffect(() => {
    // Check for due reminders (with a small delay to ensure everything is loaded)
    const timer = setTimeout(() => {
      checkMaintenanceReminders(maintenanceForecast, currentOdometer);
    }, 2000);

    return () => clearTimeout(timer);
  }, [checkMaintenanceReminders, currentOdometer, maintenanceForecast]);

  const urgentAlert = useMemo(() => {
    const overdue = maintenanceForecast.find((item) => item.status === "overdue");
    if (overdue) {
      return {
        label: `${t(overdue.categoryId)} · ${t("overdue")}`,
        urgent: true,
      };
    }
    const dueSoon = maintenanceForecast.find((item) => item.status === "due-soon");
    if (dueSoon) {
      return {
        label: `${t(dueSoon.categoryId)} · ${Math.max(0, Number(dueSoon.remainingKm || 0)).toLocaleString()} km`,
        urgent: false,
      };
    }
    return { label: null, urgent: false };
  }, [maintenanceForecast, t]);

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-black">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Show login screen if not authenticated
  if (!session && !localMode) {
    return <LoginScreen />;
  }

  const showBottomNav =
    isLiquid ||
    (!location.pathname.startsWith("/trip-estimator") &&
      !location.pathname.startsWith("/tyre-calculator"));

  const shell = (
    <div
      className={cn(
        "app-shell max-w-lg mx-auto relative overflow-hidden flex flex-col transition-colors duration-300",
        isLiquid ? "bg-[#f4f7f9] dark:bg-[#05090f]" : "bg-slate-50 dark:bg-black",
      )}
    >
      {isLiquid && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="aurora-a absolute -top-16 -left-12 h-64 w-64 rounded-full bg-emerald-400/25 blur-3xl dark:bg-emerald-500/20" />
          <div className="aurora-b absolute top-44 -right-14 h-64 w-64 rounded-full bg-cyan-400/22 blur-3xl dark:bg-cyan-500/18" />
        </div>
      )}

      {!isLiquid && (
        <Header alertLabel={urgentAlert.label} alertUrgent={urgentAlert.urgent} />
      )}

      <main
        data-lgw-scroll-container={isLiquid ? "true" : undefined}
        className={cn(
          "flex-1 min-h-0 overflow-y-auto overscroll-contain relative z-10 px-5",
          isLiquid
            ? "pt-[calc(4.4rem+env(safe-area-inset-top))]"
            : "pt-[calc(5rem+env(safe-area-inset-top))]",
          showBottomNav
            ? "pb-[calc(7rem+env(safe-area-inset-bottom))]"
            : "pb-[calc(2rem+env(safe-area-inset-bottom))]",
        )}
      >
        {IS_LOCAL_SANDBOX && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
            <span className="truncate font-extrabold">SANDBOX · NO SIGN-IN</span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setUIStyle(isLiquid ? "classic" : "liquid")}
                className="rounded-lg bg-emerald-500 px-2 py-0.5 font-extrabold text-white transition active:scale-95"
              >
                UI: {isLiquid ? "Liquid" : "Classic"}
              </button>
              <button
                type="button"
                onClick={previewIntroModal}
                className="rounded-lg bg-amber-500/20 px-2 py-0.5 font-extrabold hover:bg-amber-500/30"
              >
                Intro Popup
              </button>
              <button
                type="button"
                onClick={() => {
                  previewWeeklyBanner();
                  navigate("/");
                }}
                className="rounded-lg bg-amber-500/20 px-2 py-0.5 font-extrabold hover:bg-amber-500/30"
              >
                +7d Banner
              </button>
              <button
                type="button"
                onClick={() => {
                  window.localStorage.clear();
                  try {
                    window.indexedDB?.deleteDatabase?.(
                      "simple-fuel-tracker-vehicle-images-sandbox",
                    );
                  } catch {
                    // Ignore IDB cleanup errors
                  }
                  window.location.reload();
                }}
                className="rounded-lg bg-amber-500/20 px-2 py-0.5 font-extrabold hover:bg-amber-500/30"
              >
                Reset Demo
              </button>
            </div>
          </div>
        )}
        <Suspense fallback={<PageLoading />}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/history" element={<History />} />
            <Route path="/add" element={<FillUpForm />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/trip-estimator" element={<TripCostEstimator />} />
            <Route path="/tyre-calculator" element={<TyreCalculator />} />
            <Route path="/maintenance" element={<Maintenance />} />
            <Route path="/maintenance/add" element={<MaintenanceForm />} />
            <Route
              path="/maintenance/edit/:id"
              element={<MaintenanceLogEdit />}
            />
            <Route path="/settings" element={<SettingsScreen />} />
          </Routes>
        </Suspense>
      </main>

      {/* Bottom Tab Bar */}
      {showBottomNav && !isLiquid && (
        <nav
          className={cn(
            "fixed bottom-0 left-0 right-0 z-50 transition-colors duration-300",
            "bg-white/90 dark:bg-black/95 backdrop-blur-xl border-t border-slate-200 dark:border-white/[0.06] px-1 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]",
          )}
        >
            <div
              className={cn(
                "flex items-center justify-between max-w-lg mx-auto relative",
                "h-[72px] px-4",
              )}
            >
              <NavLink
                to="/"
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors relative",
                    isActive
                      ? "text-emerald-500"
                      : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300",
                  )
                }
              >
                {({ isActive }) => (
                  <div className="flex flex-col items-center relative w-full h-full justify-center">
                    <Motion.div
                      whileTap={{ scale: 0.8 }}
                      className="relative z-10 flex flex-col items-center"
                    >
                      <House weight="duotone" className="w-[20px] h-[20px]" />
                      <span className="text-[10px] font-semibold mt-0.5 leading-tight">
                        {t("dashboard")}
                      </span>
                    </Motion.div>
                    {isActive && (
                      <Motion.div
                        layoutId="nav-pill"
                        className="absolute -bottom-1 w-8 h-1 bg-emerald-500 rounded-t-full"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 30,
                        }}
                      />
                    )}
                  </div>
                )}
              </NavLink>

              <NavLink
                to="/history"
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors relative",
                    isActive
                      ? "text-emerald-500"
                      : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300",
                  )
                }
              >
                {({ isActive }) => (
                  <div className="flex flex-col items-center relative w-full h-full justify-center">
                    <Motion.div
                      whileTap={{ scale: 0.8 }}
                      className="relative z-10 flex flex-col items-center"
                    >
                      <ListBullets
                        weight="duotone"
                        className="w-[20px] h-[20px]"
                      />
                      <span className="text-[10px] font-semibold mt-0.5 leading-tight">
                        {t("history")}
                      </span>
                    </Motion.div>
                    {isActive && (
                      <Motion.div
                        layoutId="nav-pill"
                        className="absolute -bottom-1 w-8 h-1 bg-emerald-500 rounded-t-full"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 30,
                        }}
                      />
                    )}
                  </div>
                )}
              </NavLink>

              {/* Center Floating FAB */}
              <div className="relative -top-5 flex justify-center w-20">
                {(() => {
                  const path = location.pathname;
                  return (
                    <NavLink
                      to={
                        path.startsWith("/maintenance")
                          ? "/maintenance/add"
                          : "/add"
                      }
                      className={({ isActive }) =>
                        cn(
                          "flex items-center justify-center w-[60px] h-[60px] transition-all border-0",
                          isActive
                            ? "rounded-[1.5rem] shadow-2xl bg-emerald-600 text-white shadow-emerald-500/40 dark:shadow-[0_0_25px_rgba(16,185,129,0.5)]"
                            : "rounded-[1.5rem] shadow-2xl bg-emerald-500 text-white shadow-emerald-500/30 dark:shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:bg-emerald-400",
                        )
                      }
                    >
                      <Motion.div
                        whileTap={{ scale: 0.9, rotate: 90 }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 10,
                        }}
                      >
                        <Plus className="w-8 h-8" strokeWidth={2.5} />
                      </Motion.div>
                    </NavLink>
                  );
                })()}
              </div>

              <NavLink
                to="/analytics"
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors relative",
                    isActive
                      ? "text-emerald-500"
                      : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300",
                  )
                }
              >
                {({ isActive }) => (
                  <div className="flex flex-col items-center relative w-full h-full justify-center">
                    <Motion.div
                      whileTap={{ scale: 0.8 }}
                      className="relative z-10 flex flex-col items-center"
                    >
                      <ChartPieSlice
                        weight="duotone"
                        className="w-[20px] h-[20px]"
                      />
                      <span className="text-[10px] font-semibold mt-0.5 leading-tight">
                        {t("stats")}
                      </span>
                    </Motion.div>
                    {isActive && (
                      <Motion.div
                        layoutId="nav-pill"
                        className="absolute -bottom-1 w-8 h-1 bg-emerald-500 rounded-t-full"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 30,
                        }}
                      />
                    )}
                  </div>
                )}
              </NavLink>

              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors relative",
                    isActive
                      ? "text-emerald-500"
                      : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300",
                  )
                }
              >
                {({ isActive }) => (
                  <div className="flex flex-col items-center relative w-full h-full justify-center">
                    <Motion.div
                      whileTap={{ scale: 0.8 }}
                      className="relative z-10 flex flex-col items-center"
                    >
                      <GearSix weight="duotone" className="w-[20px] h-[20px]" />
                      <span className="text-[10px] font-semibold mt-0.5 leading-tight">
                        {t("config")}
                      </span>
                    </Motion.div>
                    {isActive && (
                      <Motion.div
                        layoutId="nav-pill"
                        className="absolute -bottom-1 w-8 h-1 bg-emerald-500 rounded-t-full"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 30,
                        }}
                      />
                    )}
                  </div>
                )}
              </NavLink>
            </div>
          </nav>
        )}

      {/* Data Migration Modal */}
      <AnimatePresence>
        {(showMigrationModal || migrationResult) && (
          <Suspense fallback={null}>
            <DataMigrationModal
              syncStatus={syncStatus}
              onDecision={handleMigrationDecision}
              onCancel={handleMigrationCancel}
              loading={migrationLoading}
              loadingAction={migrationLoadingAction}
              result={migrationResult}
              onCloseResult={handleMigrationResultClose}
              onRetry={handleMigrationRetry}
              disableClose={migrationLoading}
              userId={userId}
            />
          </Suspense>
        )}
      </AnimatePresence>

      <UIRolloutIntroModal blocked={showMigrationModal || Boolean(migrationResult)} />
      <AppUpdatePrompt />
    </div>
  );

  if (!isLiquid) return shell;

  // Liquid mode: the whole app shell is the glass "scene" (refracted behind the
  // bar by the svg-content engine); the dock lives in the Chrome slot.
  // fullscreen={false}: the shell already owns the 100dvh layout.
  return (
    <LiquidGlassStage>
      {shell}
      <GlassStage.Chrome>
        <Header alertLabel={urgentAlert.label} alertUrgent={urgentAlert.urgent} />
        {showBottomNav && <LiquidTabBar />}
        <div id={LGW_CHROME_PORTAL_ID} className="pointer-events-none" />
      </GlassStage.Chrome>
    </LiquidGlassStage>
  );
}
