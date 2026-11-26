import { useMemo, useRef, useState } from "react";
import { motion as Motion } from "framer-motion";
import {
  ArrowLeft,
  Backspace,
  CalendarBlank,
  Camera,
  Check,
  MapPin,
  Microphone,
  Sparkle,
  WarningCircle,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Tesseract from "tesseract.js";
import { useFuel } from "../hooks/useFuelContext";
import { useLocationDetection } from "../hooks/useLocationDetection";
import { useNotifications } from "../hooks/useNotifications";
import { gasStationService } from "../services/gasStationService";
import { calculateTripMetrics } from "../utils/calculations";
import { StationSuggestion } from "./StationSuggestion";
import { ConfirmModal, PageWrapper, cn } from "./ui";

const safeEvalMath = (rawExpr) => {
  const normalized = String(rawExpr || "0")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/\s+/g, "");
  const tokens = normalized.match(/\d+(?:\.\d+)?|\.\d+|[+\-*/]/g);
  if (!tokens || !tokens.length) return 0;

  const vals = [];
  const ops = [];
  let expectNum = true;

  for (const tok of tokens) {
    if (expectNum) {
      if (tok === "+" || tok === "-") continue;
      const n = parseFloat(tok);
      if (!Number.isFinite(n)) break;
      vals.push(n);
      expectNum = false;
    } else if (["+", "-", "*", "/"].includes(tok)) {
      ops.push(tok);
      expectNum = true;
    }
  }

  if (!vals.length) return 0;

  const reducedVals = [vals[0]];
  const reducedOps = [];
  for (let i = 0; i < ops.length && i + 1 < vals.length; i += 1) {
    const op = ops[i];
    const rhs = vals[i + 1];
    if (op === "*") {
      reducedVals[reducedVals.length - 1] *= rhs;
    } else if (op === "/") {
      reducedVals[reducedVals.length - 1] =
        rhs === 0 ? reducedVals[reducedVals.length - 1] : reducedVals[reducedVals.length - 1] / rhs;
    } else {
      reducedOps.push(op);
      reducedVals.push(rhs);
    }
  }

  let res = reducedVals[0];
  for (let i = 0; i < reducedOps.length; i += 1) {
    res = reducedOps[i] === "+" ? res + reducedVals[i + 1] : res - reducedVals[i + 1];
  }

  return Number.isFinite(res) && res > 0 ? +res.toFixed(2) : 0;
};

const parseQuickFillText = (text, { fuelPrices, defaultOdo }) => {
  const clean = String(text || "").trim();
  if (!clean) return null;

  let fuelType = "92";
  if (/\b95\b/i.test(clean)) fuelType = "95";
  else if (/diesel|سولار/i.test(clean)) fuelType = "diesel";

  const price = Number(fuelPrices[fuelType] || fuelPrices["92"] || 15.25);

  const egpMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:egp|le|جنيه|ج\.م)/i);
  const literMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:l|liters?|لتر)\b/i);
  const odoMatch = clean.match(/(?:odo|odometer|km|العداد)\s*[:#]?\s*(\d{4,7})/i);

  let liters = literMatch ? parseFloat(literMatch[1]) : 0;
  let amount = egpMatch ? parseFloat(egpMatch[1]) : 0;

  if (!amount && !liters) {
    const nums = [...clean.matchAll(/\b(\d+(?:\.\d+)?)\b/g)]
      .map((m) => parseFloat(m[1]))
      .filter((n) => n > 0 && n < 50000);
    if (nums.length > 0) {
      if (nums[0] > 90) amount = nums[0];
      else liters = nums[0];
    }
  }

  if (amount > 0 && !liters && price > 0) liters = +(amount / price).toFixed(2);
  if (liters > 0 && !amount && price > 0) amount = +(liters * price).toFixed(2);

  const stationMatch = clean.match(/(?:at|@|في|station)\s+([a-zA-Z0-9\u0600-\u06FF\s]{2,26})/i);

  return {
    fuelType,
    liters,
    amount,
    odometer: odoMatch ? Number(odoMatch[1]) : Number(defaultOdo || 0),
    station: stationMatch ? stationMatch[1].trim() : "",
  };
};

const shiftIsoDate = (baseIso, deltaDays) => {
  const dt = new Date(`${baseIso}T12:00:00`);
  dt.setDate(dt.getDate() + deltaDays);
  return dt.toISOString().substring(0, 10);
};

export default function LiquidFillUpSheet() {
  const {
    fuelPrices,
    addFillUp,
    activeVehicleFillUps,
    addMaintenanceEntry,
    maintenanceEntries,
    activeVehicle,
    getCategoryById,
  } = useFuel();
  const navigate = useNavigate();
  useNotifications();
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language.startsWith("ar");
  const { location, permissionState, getCurrentLocation, requestPermission } =
    useLocationDetection();

  const today = useMemo(() => new Date().toISOString().substring(0, 10), []);
  const yesterday = useMemo(() => shiftIsoDate(today, -1), [today]);

  const initialOdo =
    activeVehicleFillUps.length > 0
      ? String(activeVehicleFillUps[activeVehicleFillUps.length - 1].odometer)
      : "";

  const [mode, setMode] = useState("keypad"); // "keypad" | "details" | "calendar" | "quick"
  const [entryTarget, setEntryTarget] = useState("egp"); // "egp" | "liters" | "odo"
  const [selectedFuelType, setSelectedFuelType] = useState("92");
  const [expr, setExpr] = useState("0");
  const [liters, setLiters] = useState("");
  const [moneySpent, setMoneySpent] = useState("");
  const [odometer, setOdometer] = useState(initialOdo);
  const [date, setDate] = useState(today);
  const [calMonth, setCalMonth] = useState(() => today.slice(0, 7));
  const [tankLevelAfter, setTankLevelAfter] = useState(100);
  const [station, setStation] = useState("");
  const [notes, setNotes] = useState("");
  const [placeText, setPlaceText] = useState("");

  const [stations, setStations] = useState([]);
  const [showStationModal, setShowStationModal] = useState(false);
  const [stationLoading, setStationLoading] = useState(false);
  const [stationError, setStationError] = useState(null);
  const [convertModal, setConvertModal] = useState({ isOpen: false, noteData: null });
  const [validationError, setValidationError] = useState("");
  const [warningModal, setWarningModal] = useState({
    isOpen: false,
    message: "",
    entry: null,
  });

  const [quickText, setQuickText] = useState("");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const ocrInputRef = useRef(null);
  const recRef = useRef(null);

  const price = Number(fuelPrices[selectedFuelType] || 0);
  const tankCap = Number(activeVehicle?.tankCapacity || 45);
  const hasOperator = /[+\-×÷*/]/.test(expr.slice(1));
  const evaluatedValue = useMemo(() => safeEvalMath(expr), [expr]);

  const recentSuggestedNotes = useMemo(() => {
    const defaults = ["Highway + AC", "City traffic", "Full tank"];
    const unique = new Set();
    for (let i = activeVehicleFillUps.length - 1; i >= 0 && unique.size < 3; i -= 1) {
      const n = activeVehicleFillUps[i]?.notes?.trim();
      if (n && n.length <= 28) unique.add(n);
    }
    defaults.forEach((d) => {
      if (unique.size < 3) unique.add(d);
    });
    return Array.from(unique);
  }, [activeVehicleFillUps]);

  const parsedQuick = useMemo(
    () =>
      parseQuickFillText(quickText, {
        fuelPrices,
        defaultOdo: odometer || initialOdo,
      }),
    [fuelPrices, initialOdo, odometer, quickText],
  );

  // Sync target expression into fill-up values
  const applyValueForTarget = (target, rawValue, grade = selectedFuelType) => {
    const p = Number(fuelPrices[grade] || 0);
    if (target === "egp") {
      setMoneySpent(rawValue > 0 ? rawValue.toFixed(2) : "");
      if (p > 0) {
        const nextL = rawValue > 0 ? rawValue / p : 0;
        setLiters(nextL > 0 ? nextL.toFixed(2) : "");
        if (nextL > 0 && activeVehicle?.tankCapacity) {
          setTankLevelAfter(
            Math.min(100, Math.max(5, Math.round((nextL / tankCap) * 100 / 5) * 5)),
          );
        }
      }
    } else if (target === "liters") {
      setLiters(rawValue > 0 ? rawValue.toFixed(2) : "");
      if (p > 0) {
        setMoneySpent(rawValue > 0 ? (rawValue * p).toFixed(2) : "");
      }
      if (rawValue > 0 && activeVehicle?.tankCapacity) {
        setTankLevelAfter(
          Math.min(100, Math.max(5, Math.round((rawValue / tankCap) * 100 / 5) * 5)),
        );
      }
    } else {
      setOdometer(rawValue > 0 ? String(Math.round(rawValue)) : "");
    }
  };

  const handleSwitchTarget = (nextTarget) => {
    setEntryTarget(nextTarget);
    if (nextTarget === "egp") setExpr(moneySpent ? String(Number(moneySpent)) : "0");
    else if (nextTarget === "liters") setExpr(liters ? String(Number(liters)) : "0");
    else setExpr(odometer ? String(odometer) : "0");
  };

  const handleGradeChange = (nextGrade) => {
    setSelectedFuelType(nextGrade);
    const nextPrice = Number(fuelPrices[nextGrade] || 0);
    if (nextPrice > 0) {
      if (entryTarget === "egp" && Number(moneySpent) > 0) {
        setLiters((Number(moneySpent) / nextPrice).toFixed(2));
      } else if (Number(liters) > 0) {
        const nextMoney = (Number(liters) * nextPrice).toFixed(2);
        setMoneySpent(nextMoney);
        if (entryTarget === "egp") setExpr(nextMoney);
      }
    }
  };

  const handleKeyPress = (key) => {
    const ops = ["+", "-", "×", "÷"];
    let nextExpr = expr || "0";

    if (key === "⌫") {
      nextExpr = nextExpr.length <= 1 ? "0" : nextExpr.slice(0, -1);
    } else if (ops.includes(key)) {
      nextExpr = ops.includes(nextExpr.slice(-1))
        ? nextExpr.slice(0, -1) + key
        : nextExpr + key;
    } else if (key === ".") {
      const parts = nextExpr.split(/[+\-×÷]/);
      if (parts[parts.length - 1].includes(".")) return;
      nextExpr = `${nextExpr}.`;
    } else {
      nextExpr = nextExpr === "0" ? key : `${nextExpr}${key}`;
    }

    setExpr(nextExpr);
    applyValueForTarget(entryTarget, safeEvalMath(nextExpr));
  };

  const handlePresetEgp = (amt) => {
    setEntryTarget("egp");
    setExpr(String(amt));
    applyValueForTarget("egp", amt);
  };

  const handlePresetFull = () => {
    if (!activeVehicle?.tankCapacity) return;
    setEntryTarget("liters");
    setExpr(String(activeVehicle.tankCapacity));
    applyValueForTarget("liters", Number(activeVehicle.tankCapacity));
    setTankLevelAfter(100);
  };

  const handleDetectStation = async () => {
    try {
      if (permissionState === "denied") {
        const granted = await requestPermission();
        if (!granted) return;
      }
      const locationData = await getCurrentLocation();
      if (!locationData) return;
      setStationLoading(true);
      const nearbyStations = await gasStationService.findNearbyGasStations(
        locationData.latitude,
        locationData.longitude,
      );
      setStations(nearbyStations);
    } catch (error) {
      setStationError(error.message);
    } finally {
      setStationLoading(false);
    }
  };

  const handleStationSelect = (picked) => {
    setStation(picked.name);
    setPlaceText(picked.name);
    setShowStationModal(false);
  };

  const handleAddUserStation = async (stationName) => {
    if (!location) return;
    try {
      gasStationService.saveUserStation(
        stationName,
        location.latitude,
        location.longitude,
      );
      setStation(stationName);
      setPlaceText(stationName);
      setShowStationModal(false);
      gasStationService.clearCache();
    } catch (err) {
      console.error(err);
    }
  };

  const confirmConvertToMaintenanceLog = () => {
    if (convertModal.noteData) {
      addMaintenanceEntry({
        type: "general_inspection",
        performedAtODO: odometer ? Number(odometer) : 0,
        intervalKm: 0,
        notes: convertModal.noteData,
      });
      setNotes("");
      setConvertModal({ isOpen: false, noteData: null });
    }
  };

  const findOdometerNeighbors = (entryDate) => {
    const entryTime = entryDate.getTime();
    const sorted = [...activeVehicleFillUps].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );
    let previous = null;
    let next = null;
    sorted.forEach((fill) => {
      const fillTime = new Date(fill.timestamp).getTime();
      if (fillTime <= entryTime) previous = fill;
      if (!next && fillTime > entryTime) next = fill;
    });
    return { previous, next };
  };

  const buildFillUpEntry = (override) => {
    const targetDate = override?.date || date;
    const newOdometer = Number(override?.odometer ?? odometer);
    const newDate = new Date(targetDate);
    const now = new Date();
    newDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds());
    const grade = override?.fuelType || selectedFuelType;

    return {
      date: targetDate,
      timestamp: newDate.toISOString(),
      fuelType: grade,
      liters: Number(override?.liters ?? liters) || 0,
      odometer: newOdometer,
      pricePerLiter: Number(fuelPrices[grade] || 0),
      station: (override?.station ?? station).trim(),
      notes: (override?.notes ?? notes).trim(),
      tankLevelAfter,
      tankCapacityLiters: activeVehicle?.tankCapacity || null,
      isPartialFill: tankLevelAfter < 100,
    };
  };

  const validateEntry = (entry) => {
    if (!activeVehicle) return t("no_vehicle_selected");
    if (!entry.date || Number.isNaN(new Date(entry.timestamp).getTime())) {
      return t("invalid_date");
    }
    if (new Date(entry.timestamp).getTime() > Date.now() + 60 * 1000) {
      return t("future_date_error");
    }
    if (!Number.isFinite(entry.odometer) || entry.odometer <= 0) {
      return t("invalid_odometer");
    }
    if (!Number.isFinite(entry.liters) || entry.liters <= 0) {
      return t("invalid_liters");
    }
    if (!Number.isFinite(entry.pricePerLiter) || entry.pricePerLiter <= 0) {
      return t("invalid_fuel_price");
    }

    const { previous, next } = findOdometerNeighbors(new Date(entry.timestamp));
    if (previous && entry.odometer <= Number(previous.odometer)) {
      return t("odometer_must_increase", {
        value: Number(previous.odometer).toLocaleString(),
      });
    }
    if (next && entry.odometer >= Number(next.odometer)) {
      return t("odometer_must_be_below_next", {
        value: Number(next.odometer).toLocaleString(),
      });
    }
    return "";
  };

  const getEntryWarning = (entry) => {
    const { previous } = findOdometerNeighbors(new Date(entry.timestamp));
    if (!previous) return "";
    const metrics = calculateTripMetrics([previous, entry], 1);
    if (metrics.distance <= 0 || metrics.kmPerLiter <= 0) return "";
    if (metrics.kmPerLiter < 4 || metrics.kmPerLiter > 30) {
      return t("suspicious_efficiency_warning", {
        value: metrics.kmPerLiter.toFixed(2),
      });
    }
    return "";
  };

  const saveEntry = async (entry) => {
    await addFillUp(entry);
    navigate("/");
  };

  const submitEntry = (override) => {
    const entry = buildFillUpEntry(override);
    const error = validateEntry(entry);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError("");
    const warning = getEntryWarning(entry);
    if (warning) {
      setWarningModal({ isOpen: true, message: warning, entry });
      return;
    }
    saveEntry(entry);
  };

  // Active maintenance alerts matching Classic FillUpForm
  const activeAlerts = useMemo(() => {
    const latestByCategory = new Map();
    maintenanceEntries.forEach((entry) => {
      const catId = entry.type;
      const entryOdo = Number(entry.performedAtODO ?? entry.odometer ?? 0);
      const current = latestByCategory.get(catId);
      const currentOdo = Number(current?.performedAtODO ?? current?.odometer ?? 0);
      if (!current || entryOdo > currentOdo) latestByCategory.set(catId, entry);
    });

    const currentOdo =
      activeVehicleFillUps.length > 0
        ? activeVehicleFillUps[activeVehicleFillUps.length - 1].odometer
        : 0;

    return Array.from(latestByCategory.values()).filter((entry) => {
      const performed = Number(entry.performedAtODO ?? entry.odometer ?? 0);
      const interval = Number(entry.intervalKm ?? entry.distance ?? 0);
      const nextDue = performed > 0 && interval > 0 ? performed + interval : 0;
      const margin = Number(entry.safetyMarginKm ?? entry.safety ?? 2000);
      const alertOdo = nextDue > 0 ? Math.max(0, nextDue - margin) : 0;
      return nextDue > 0 && currentOdo >= alertOdo && performed < currentOdo;
    });
  }, [activeVehicleFillUps, maintenanceEntries]);

  // Cockpit HUD tank gauge geometry
  const tankPct = Math.max(0, Math.min(100, Math.round(tankLevelAfter)));
  const tankColor =
    tankPct <= 20 ? "#ef4444" : tankPct <= 45 ? "#f59e0b" : "#10b981";
  const tankArcMax = 131.95;
  const tankDashOffset = (tankArcMax * (1 - tankPct / 100)).toFixed(2);
  const tankNeedleDeg = ((tankPct / 100) * 180 - 90).toFixed(1);

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const [y, m] = calMonth.split("-").map(Number);
    const firstWeekday = new Date(y, m - 1, 1).getDay();
    const totalDays = new Date(y, m, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push(`${calMonth}-${String(d).padStart(2, "0")}`);
    }
    return {
      label: new Date(y, m - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
      cells,
    };
  }, [calMonth]);

  const shiftCal = (delta) => {
    const [y, m] = calMonth.split("-").map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    setCalMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
  };

  const handleOcrUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setOcrLoading(true);
    try {
      const { data } = await Tesseract.recognize(file, "eng");
      if (data?.text) {
        setQuickText((prev) =>
          prev.trim() ? `${prev.trim()}\n${data.text.trim()}` : data.text.trim(),
        );
      }
    } catch (err) {
      console.warn("[QuickOCR] Failed:", err);
    } finally {
      setOcrLoading(false);
    }
  };

  const handleVoiceQuick = () => {
    const SpeechRec =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (!SpeechRec) return;

    if (listening && recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = isRtl ? "ar-EG" : "en-US";
      rec.interimResults = true;
      rec.continuous = false;
      const base = quickText.trim() ? `${quickText.trim()} ` : "";
      rec.onresult = (ev) => {
        let spoken = "";
        for (let i = 0; i < ev.results.length; i += 1) {
          spoken += (i ? " " : "") + ev.results[i][0].transcript.trim();
        }
        setQuickText(base + spoken);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const heroUnit =
    entryTarget === "egp" ? t("currency") : entryTarget === "liters" ? "L" : "km";

  let heroSub = "";
  if (entryTarget === "egp") {
    heroSub = hasOperator
      ? expr
      : `≈ ${liters || "0.00"} L @ ${price.toFixed(2)} ${t("currency")}/L`;
  } else if (entryTarget === "liters") {
    heroSub = hasOperator
      ? expr
      : `≈ ${moneySpent || "0.00"} ${t("currency")} @ ${price.toFixed(2)} ${t("currency")}/L`;
  } else {
    heroSub = hasOperator
      ? expr
      : initialOdo
        ? `Prev: ${Number(initialOdo).toLocaleString()} km`
        : t("odometer");
  }

  const modeTitle =
    mode === "calendar"
      ? t("select_date")
      : mode === "quick"
        ? t("quick_add")
        : mode === "details"
          ? t("fillup_details")
          : t("new_fillup");

  return (
    <PageWrapper className="pb-6">
      <div className="lg-surface overflow-hidden rounded-[30px]">
        {/* Expense-Log Drag Handle + 3-Col Sheet Header */}
        <div className="border-b border-slate-900/10 px-4 pb-2.5 pt-2.5 dark:border-white/10">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300 dark:bg-white/25" />
          <div className="grid grid-cols-[74px_1fr_74px] items-center gap-1">
            <div>
              {mode !== "keypad" && (
                <button
                  type="button"
                  onClick={() => setMode(mode === "calendar" ? "details" : "keypad")}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-1 text-xs font-bold text-slate-800 dark:bg-white/10 dark:text-white"
                >
                  <ArrowLeft weight="bold" className={cn("h-3.5 w-3.5", isRtl && "rotate-180")} />
                  <span>{t("back")}</span>
                </button>
              )}
            </div>
            <h2 className="truncate text-center text-sm font-extrabold text-slate-900 dark:text-white">
              {modeTitle}
            </h2>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => navigate("/")}
                aria-label={t("cancel")}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-slate-300"
              >
                <X weight="bold" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-4">
          {validationError && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl border border-red-300 bg-red-500/10 p-3 text-xs font-bold text-red-600 dark:border-red-500/30 dark:text-red-300">
              <WarningCircle weight="duotone" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* MODE 1: KEYPAD */}
          {mode === "keypad" && (
            <div className="space-y-3">
              {/* Target Switcher */}
              <div className="grid grid-cols-3 rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-white/10 dark:bg-white/[0.05]">
                {[
                  { id: "egp", label: `${t("total_spent")}` },
                  { id: "liters", label: t("liters") },
                  { id: "odo", label: t("odometer") },
                ].map((tab) => {
                  const active = entryTarget === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSwitchTarget(tab.id)}
                      className={cn(
                        "relative rounded-xl py-1.5 text-xs font-bold transition-colors",
                        active
                          ? "text-white"
                          : "text-slate-500 dark:text-slate-400",
                      )}
                    >
                      {active && (
                        <Motion.div
                          layoutId="liquidFillTargetPill"
                          className="absolute inset-0 rounded-xl bg-emerald-500 shadow-sm"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Fuel Grade Chips */}
              <div className="grid grid-cols-3 gap-1.5">
                {["92", "95", "diesel"].map((grade) => {
                  const active = selectedFuelType === grade;
                  return (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => handleGradeChange(grade)}
                      className={cn(
                        "rounded-xl border py-1.5 text-[11px] font-bold transition-all active:scale-95",
                        active
                          ? "border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                          : "border-slate-200 bg-white/70 text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400",
                      )}
                    >
                      {grade === "diesel" ? t("petrol_diesel") : `P${grade}`} ·{" "}
                      {Number(fuelPrices[grade] || 0).toFixed(2)}
                    </button>
                  );
                })}
              </div>

              {/* Expense-Log Hero Display */}
              <div className="py-1.5 text-center">
                <p className="truncate text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                  {heroSub}
                </p>
                <div className="mt-1 inline-flex items-baseline gap-1.5">
                  <span className="text-[40px] font-black leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {evaluatedValue}
                  </span>
                  <span className="text-sm font-extrabold text-emerald-500">
                    {heroUnit}
                  </span>
                </div>

                {/* Quick Pump Presets */}
                <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePresetEgp(500)}
                    className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-600 active:scale-95 dark:text-emerald-400"
                  >
                    +500 {t("currency")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePresetEgp(1000)}
                    className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-600 active:scale-95 dark:text-emerald-400"
                  >
                    +1000 {t("currency")}
                  </button>
                  {activeVehicle?.tankCapacity && (
                    <button
                      type="button"
                      onClick={handlePresetFull}
                      className="rounded-full bg-cyan-500/15 px-3 py-1 text-[11px] font-bold text-cyan-700 active:scale-95 dark:text-cyan-400"
                    >
                      Full {activeVehicle.tankCapacity}L
                    </button>
                  )}
                </div>
              </div>

              {/* 4x4 Calculator Keypad (Expense-Log Key Order) */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                {[
                  "7", "8", "9", "÷",
                  "4", "5", "6", "×",
                  "1", "2", "3", "-",
                  ".", "0", "⌫", "+",
                ].map((k) => {
                  const isOp = ["÷", "×", "-", "+"].includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleKeyPress(k)}
                      className={cn(
                        "flex h-12 items-center justify-center rounded-2xl text-base font-extrabold tabular-nums transition-transform active:scale-95",
                        isOp
                          ? "border border-cyan-500/30 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"
                          : "tactile-key text-slate-900 dark:text-white",
                      )}
                    >
                      {k === "⌫" ? <Backspace weight="duotone" className="h-5 w-5" /> : k}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE 2: DETAILS */}
          {mode === "details" && (
            <div className="space-y-3.5">
              {/* Top Tappable Amount Pill + Odo Badge */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchTarget("egp") || setMode("keypad")}
                  className="inline-flex items-baseline gap-1.5 rounded-2xl border border-slate-300 bg-white/80 px-3.5 py-2 active:scale-95 dark:border-white/15 dark:bg-white/[0.06]"
                >
                  <span className="text-xl font-black tabular-nums text-slate-900 dark:text-white">
                    {moneySpent || "0"}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-500">
                    {t("currency")} · {liters || "0"} L · {t("tap_to_edit")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSwitchTarget("odo");
                    setMode("keypad");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold active:scale-95",
                    activeAlerts.length > 0
                      ? "border-amber-400/50 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      : "border-slate-200 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-200",
                  )}
                >
                  <span>{odometer ? `${Number(odometer).toLocaleString()} km` : t("odometer")}</span>
                  {activeAlerts.length > 0 && (
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                  )}
                </button>
              </div>

              {activeAlerts.length > 0 && (
                <div className="space-y-1">
                  {activeAlerts.slice(0, 2).map((alert) => {
                    const cat = getCategoryById(alert.type);
                    const performed = Number(alert.performedAtODO ?? alert.odometer ?? 0);
                    const interval = Number(alert.intervalKm ?? alert.distance ?? 0);
                    const nextDue = performed + interval;
                    const overdue = Number(odometer || 0) >= nextDue;
                    return (
                      <div
                        key={alert.id}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-3 py-1.5 text-[11px] font-bold",
                          overdue
                            ? "border-red-400/40 bg-red-500/10 text-red-500"
                            : "border-amber-400/40 bg-amber-500/10 text-amber-500",
                        )}
                      >
                        <span>
                          {t(cat?.id)} {overdue ? t("overdue") : t("due_soon")}
                        </span>
                        <span>Due: {nextDue.toLocaleString()} km</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Date Pills + Calendar Trigger */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {t("date")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: t("today"), val: today },
                    { label: t("yesterday"), val: yesterday },
                  ].map((d) => (
                    <button
                      key={d.val}
                      type="button"
                      onClick={() => setDate(d.val)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                        date === d.val
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-slate-200 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200",
                      )}
                    >
                      {d.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setMode("calendar")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold",
                      date !== today && date !== yesterday
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-slate-200 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200",
                    )}
                  >
                    <CalendarBlank weight="duotone" className="h-3.5 w-3.5" />
                    <span>{date}</span>
                  </button>
                </div>
              </div>

              {/* [02] Cockpit HUD 180-deg Tank Gauge */}
              <div className="relative rounded-2xl border border-slate-200/80 bg-slate-100/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                {!activeVehicle?.tankCapacity && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-900/60 p-4 text-center backdrop-blur-sm">
                    <div>
                      <p className="mb-2 text-xs font-bold text-white">
                        {t("tank_capacity_required")}
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate("/settings")}
                        className="rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        {t("settings")}
                      </button>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <svg viewBox="0 0 120 72" className="h-14 w-24 shrink-0 overflow-visible">
                    <path
                      d="M 18 60 A 42 42 0 0 1 102 60"
                      fill="none"
                      stroke="currentColor"
                      className="text-slate-300 dark:text-white/15"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 18 60 A 42 42 0 0 1 102 60"
                      fill="none"
                      stroke={tankColor}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={tankArcMax}
                      strokeDashoffset={tankDashOffset}
                      style={{ transition: "stroke-dashoffset 0.18s ease, stroke 0.18s ease" }}
                    />
                    <g
                      style={{
                        transform: `rotate(${tankNeedleDeg}deg)`,
                        transformOrigin: "60px 60px",
                        transition: "transform 0.2s cubic-bezier(0.22,1,0.36,1)",
                      }}
                    >
                      <polygon points="58,60 60,22 62,60" fill="#06b6d4" />
                      <circle
                        cx="60"
                        cy="60"
                        r="4.5"
                        fill="#fff"
                        stroke={tankColor}
                        strokeWidth="2"
                      />
                    </g>
                    <text x="14" y="70" fontSize="8" fontWeight="700" fill="#94a3b8">
                      E
                    </text>
                    <text x="100" y="70" fontSize="8" fontWeight="700" fill="#94a3b8">
                      F
                    </text>
                  </svg>

                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between">
                      <span
                        className="text-lg font-black tabular-nums"
                        style={{ color: tankColor }}
                      >
                        {tankPct}%
                      </span>
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {((tankCap * tankPct) / 100).toFixed(1)} / {tankCap} L
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={tankPct}
                      onChange={(e) => setTankLevelAfter(Number(e.target.value))}
                      className="hud-range w-full cursor-pointer bg-slate-300 dark:bg-white/15"
                      style={{
                        background: `linear-gradient(to right, ${tankColor} 0%, ${tankColor} ${tankPct}%, rgba(148,163,184,0.28) ${tankPct}%, rgba(148,163,184,0.28) 100%)`,
                      }}
                    />
                    <div className="grid grid-cols-4 gap-1">
                      {[25, 50, 75, 100].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setTankLevelAfter(p)}
                          className={cn(
                            "rounded-lg py-1 text-[10px] font-bold",
                            tankPct === p
                              ? "bg-emerald-500 text-white"
                              : "bg-white/80 text-slate-500 dark:bg-white/5 dark:text-slate-400",
                          )}
                        >
                          {p === 100 ? "Full" : `${p}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Station Beside Note (2-col) + Suggested Notes */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      {t("station")}
                    </label>
                    <input
                      type="text"
                      value={station}
                      onChange={(e) => setStation(e.target.value)}
                      placeholder="Mobil, Total..."
                      className="w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      {t("notes")}
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t("optional")}
                      className="w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-emerald-500">
                    {t("suggested_notes")}:
                  </span>
                  {recentSuggestedNotes.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setNotes(sug)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold",
                        notes === sug
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-500"
                          : "border-slate-200 bg-white/70 text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400",
                      )}
                    >
                      {sug}
                    </button>
                  ))}
                </div>

                {notes.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      setConvertModal({ isOpen: true, noteData: notes.trim() })
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-500/15 py-2 text-xs font-bold text-cyan-600 dark:text-cyan-400"
                  >
                    <Wrench weight="duotone" className="h-4 w-4" />
                    <span>{t("add_maintenance")}</span>
                  </button>
                )}
              </div>

              {/* Location on Own Dedicated Row */}
              <div>
                <div className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <MapPin weight="duotone" className="h-3.5 w-3.5" />
                  <span>{t("location")}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={placeText}
                    onChange={(e) => setPlaceText(e.target.value)}
                    placeholder={`${t("station")} / ${t("location")} (${t("optional")})`}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStationModal(true)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold",
                      station
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "border-slate-200 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-200",
                    )}
                  >
                    <MapPin weight="duotone" className="h-3.5 w-3.5" />
                    <span>{station ? t("pinned") : t("use_gps")}</span>
                  </button>
                  {(placeText || station) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlaceText("");
                        setStation("");
                      }}
                      aria-label={t("cancel")}
                      className="shrink-0 rounded-xl border border-slate-200 bg-white/70 p-2 text-slate-500 dark:border-white/10 dark:bg-white/[0.06]"
                    >
                      <X weight="bold" className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MODE 3: CALENDAR PICKER */}
          {mode === "calendar" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => shiftCal(-1)}
                  className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold dark:bg-white/10"
                >
                  ‹ Prev
                </button>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {calendarDays.label}
                </span>
                <button
                  type="button"
                  onClick={() => shiftCal(1)}
                  className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold dark:bg-white/10"
                >
                  Next ›
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarDays.cells.map((iso, idx) =>
                  !iso ? (
                    <div key={`e-${idx}`} />
                  ) : (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => {
                        setDate(iso);
                        setMode("details");
                      }}
                      className={cn(
                        "h-10 rounded-xl text-xs font-bold transition-colors",
                        date === iso
                          ? "bg-emerald-500 text-white"
                          : "bg-slate-100 text-slate-800 dark:bg-white/[0.06] dark:text-white",
                      )}
                    >
                      {Number(iso.slice(8, 10))}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}

          {/* MODE 4: QUICK ADD (Voice / Text / Receipt OCR) */}
          {mode === "quick" && (
            <div className="space-y-3">
              <textarea
                rows={3}
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="e.g. 580 EGP P92 at Chillout odo 180210"
                className="w-full resize-none rounded-2xl border border-slate-200 bg-white/80 p-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
              />
              <input
                ref={ocrInputRef}
                type="file"
                accept="image/*"
                onChange={handleOcrUpload}
                className="hidden"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleVoiceQuick}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold",
                    listening
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-slate-200 bg-white/70 text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-white",
                  )}
                >
                  <Microphone weight="duotone" className="h-3.5 w-3.5" />
                  <span>{listening ? "Listening..." : "Speak"}</span>
                </button>
                <button
                  type="button"
                  disabled={ocrLoading}
                  onClick={() => ocrInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-600 dark:text-cyan-400"
                >
                  <Camera weight="duotone" className="h-3.5 w-3.5" />
                  <span>{ocrLoading ? "Scanning..." : t("pump_receipt_ocr")}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {t("parsed_preview")}
                </p>
                {!parsedQuick ? (
                  <div className="rounded-2xl border border-slate-200/70 p-4 text-center text-xs text-slate-400 dark:border-white/10">
                    Type, dictate, or scan a pump receipt above.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFuelType(parsedQuick.fuelType);
                      if (parsedQuick.liters > 0) setLiters(String(parsedQuick.liters));
                      if (parsedQuick.amount > 0) setMoneySpent(String(parsedQuick.amount));
                      if (parsedQuick.odometer > 0) setOdometer(String(parsedQuick.odometer));
                      if (parsedQuick.station) setStation(parsedQuick.station);
                      setMode("details");
                    }}
                    className="flex w-full items-center justify-between rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-start"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {parsedQuick.station || t("station")} · P{parsedQuick.fuelType}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {parsedQuick.liters} L ·{" "}
                        {parsedQuick.odometer
                          ? `${parsedQuick.odometer.toLocaleString()} km`
                          : "Add odo"}
                      </p>
                    </div>
                    <span className="text-sm font-black text-emerald-500">
                      {parsedQuick.amount} {t("currency")}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky 4-Col Sheet Footer */}
        {mode !== "calendar" && (
          <div className="grid grid-cols-4 gap-2 border-t border-slate-900/10 px-4 pb-4 pt-3 dark:border-white/10">
            {mode === "keypad" && (
              <>
                <button
                  type="button"
                  onClick={() => setMode("details")}
                  className="cta-shimmer col-span-3 flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25"
                >
                  <Check weight="bold" className="h-4 w-4" />
                  <span>{t("continue_to_details")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("quick")}
                  className="col-span-1 flex items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white/80 text-xs font-bold text-slate-800 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                >
                  <Sparkle weight="duotone" className="h-4 w-4 text-cyan-400" />
                  <span>{t("quick_add")}</span>
                </button>
              </>
            )}

            {mode === "details" && (
              <>
                <button
                  type="button"
                  disabled={(!liters && !moneySpent) || !odometer}
                  onClick={() => submitEntry()}
                  className="cta-shimmer col-span-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 disabled:opacity-45"
                >
                  {t("save")}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("quick")}
                  className="col-span-1 flex items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white/80 text-xs font-bold text-slate-800 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                >
                  <Sparkle weight="duotone" className="h-4 w-4 text-cyan-400" />
                  <span>{t("quick_add")}</span>
                </button>
              </>
            )}

            {mode === "quick" && (
              <>
                <button
                  type="button"
                  disabled={!parsedQuick || parsedQuick.liters <= 0}
                  onClick={() => {
                    if (!parsedQuick) return;
                    submitEntry({
                      fuelType: parsedQuick.fuelType,
                      liters: parsedQuick.liters,
                      odometer: parsedQuick.odometer,
                      station: parsedQuick.station,
                    });
                  }}
                  className="cta-shimmer col-span-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 disabled:opacity-45"
                >
                  {t("save_parsed_fillup")}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("keypad")}
                  className="col-span-1 rounded-2xl border border-slate-200 bg-white/80 text-xs font-bold text-slate-800 dark:border-white/15 dark:bg-white/[0.06] dark:text-white"
                >
                  Keypad
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <StationSuggestion
        show={showStationModal}
        stations={stations}
        loading={stationLoading}
        error={stationError}
        permissionState={permissionState}
        onStationSelect={handleStationSelect}
        onDetectLocation={handleDetectStation}
        onAddUserStation={handleAddUserStation}
        onClose={() => setShowStationModal(false)}
      />

      <ConfirmModal
        isOpen={convertModal.isOpen}
        onClose={() => setConvertModal({ isOpen: false, noteData: null })}
        onConfirm={confirmConvertToMaintenanceLog}
        title={t("add_maintenance")}
        message={t("add_maint_confirm")}
        confirmText={t("save")}
        cancelText={t("cancel")}
        variant="info"
      />

      <ConfirmModal
        isOpen={warningModal.isOpen}
        onClose={() => setWarningModal({ isOpen: false, message: "", entry: null })}
        onConfirm={() => {
          if (warningModal.entry) saveEntry(warningModal.entry);
        }}
        title={t("unusual_fillup")}
        message={warningModal.message}
        confirmText={t("save_anyway")}
        cancelText={t("cancel")}
        variant="warning"
      />
    </PageWrapper>
  );
}
