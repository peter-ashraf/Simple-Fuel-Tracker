import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const cn = (...classes) => classes.filter(Boolean).join(" ");

const getOrbColors = (pct) => {
  if (pct <= 20) return { main: "#ef4444", sub: "#f97316" };
  if (pct <= 45) return { main: "#f59e0b", sub: "#eab308" };
  return { main: "#10b981", sub: "#06b6d4" };
};

export function LiquidOrbVisual({
  value = 100,
  size = "md",
  isPouring = false,
  sloshDir = 0,
  label,
  className,
}) {
  const { t } = useTranslation();
  const clipId = useId();
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const col = getOrbColors(pct);
  const levelY = (102 - (pct / 100) * 106).toFixed(1);
  const displayLabel = label ?? t("tank_short");
  const isSmall = size === "sm";

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-full border-2 bg-slate-200/80 shadow-inner dark:bg-slate-950/85",
        isSmall ? "h-16 w-16" : "h-24 w-24",
        className,
      )}
      style={{ borderColor: `${col.main}99` }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <clipPath id={clipId}>
            <circle cx="50" cy="50" r="47" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {/* Animated vertical pour stream while level changes */}
          <line
            x1="50"
            y1="0"
            x2="50"
            y2="96"
            stroke={col.sub}
            strokeWidth="3.4"
            strokeLinecap="round"
            className="pour-flow transition-opacity duration-200"
            style={{ opacity: isPouring && pct > 1 ? 0.9 : 0 }}
          />
          {/* Outer vertical level container (ONLY translateY so CSS wave loop never gets overwritten) */}
          <g
            style={{
              transform: `translateY(${levelY}px)`,
              transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {/* Inner slosh inertia group */}
            <g
              style={{
                transformOrigin: "50px 0px",
                transform:
                  sloshDir !== 0
                    ? `scaleY(1.16) rotate(${sloshDir * -2.6}deg)`
                    : "scaleY(1) rotate(0deg)",
                transition: "transform 0.24s ease",
              }}
            >
              <path
                className="wave-anim-1"
                d="M0 0 Q 12.5 -6 25 0 T 50 0 T 75 0 T 100 0 T 125 0 T 150 0 T 175 0 T 200 0 V 130 H 0 Z"
                fill={col.main}
                fillOpacity="0.76"
              />
              <path
                className="wave-anim-2"
                d="M0 2 Q 12.5 8 25 2 T 50 2 T 75 2 T 100 2 T 125 2 T 150 2 T 175 2 T 200 2 V 130 H 0 Z"
                fill={col.sub}
                fillOpacity="0.52"
              />
              <circle className="bubble-1" cx="28" cy="24" r="2.2" fill="#ffffff" fillOpacity="0.55" />
              <circle className="bubble-2" cx="56" cy="30" r="1.7" fill="#ffffff" fillOpacity="0.5" />
              <circle className="bubble-3" cx="72" cy="22" r="2.5" fill="#ffffff" fillOpacity="0.45" />
            </g>
          </g>
          {/* Specular glass rim highlight */}
          <path
            d="M 22 24 A 38 38 0 0 1 76 18"
            fill="none"
            stroke="rgba(255,255,255,0.48)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn(
            "font-black tabular-nums leading-none text-slate-900 drop-shadow-[0_1px_2px_rgba(255,255,255,0.65)] dark:text-white dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]",
            isSmall ? "text-xs" : "text-base",
          )}
        >
          {pct}%
        </span>
        {displayLabel && (
          <span
            className={cn(
              "mt-0.5 font-extrabold uppercase tracking-wider text-slate-700 dark:text-white/80",
              isSmall ? "text-[7px]" : "text-[8.5px]",
            )}
          >
            {displayLabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function LiquidTankOrb({
  value = 100,
  onChange,
  tankCapacity = null,
  avgKmPerLiter = 0,
  disabled = false,
  onRequireCapacity,
}) {
  const { t } = useTranslation();
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const col = getOrbColors(pct);
  const [isPouring, setIsPouring] = useState(false);
  const [sloshDir, setSloshDir] = useState(0);
  const prevPctRef = useRef(pct);
  const pourTimerRef = useRef(null);
  const sloshTimerRef = useRef(null);

  useEffect(() => {
    const prev = prevPctRef.current;
    if (prev === pct) return;
    const dir = pct >= prev ? 1 : -1;
    prevPctRef.current = pct;

    clearTimeout(pourTimerRef.current);
    clearTimeout(sloshTimerRef.current);

    const startTimer = setTimeout(() => {
      setIsPouring(true);
      setSloshDir(dir);
    }, 0);

    pourTimerRef.current = setTimeout(() => setIsPouring(false), 420);
    sloshTimerRef.current = setTimeout(() => setSloshDir(0), 280);

    return () => {
      clearTimeout(startTimer);
    };
  }, [pct]);

  useEffect(() => {
    return () => {
      clearTimeout(pourTimerRef.current);
      clearTimeout(sloshTimerRef.current);
    };
  }, []);

  const hasCapacity = Number(tankCapacity) > 0;
  const cap = Number(tankCapacity || 45);
  const litersInTank = ((cap * pct) / 100).toFixed(1);
  const estAddKm =
    hasCapacity && Number(avgKmPerLiter) > 0
      ? Math.round(((cap * pct) / 100) * Number(avgKmPerLiter))
      : null;

  return (
    <div className="relative rounded-2xl border border-slate-200/80 bg-slate-100/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
      {disabled && onRequireCapacity && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-slate-900/65 p-4 text-center backdrop-blur-sm">
          <div>
            <p className="mb-2 text-xs font-bold text-white">
              {t("tank_capacity_required")}
            </p>
            <button
              type="button"
              onClick={onRequireCapacity}
              className="rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white"
            >
              {t("settings")}
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3">
        <LiquidOrbVisual
          value={pct}
          size="md"
          isPouring={isPouring}
          sloshDir={sloshDir}
        />

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
              {t("liquid_tank_level")}
            </span>
            <span
              className="shrink-0 text-xs font-black tabular-nums"
              style={{ color: col.main }}
            >
              {hasCapacity ? `${litersInTank} / ${cap} L` : `${pct}%`}
            </span>
          </div>

          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={pct}
            disabled={disabled}
            onChange={(e) => onChange?.(Number(e.target.value))}
            className="hud-range w-full cursor-pointer bg-slate-300 disabled:cursor-not-allowed dark:bg-white/15"
            style={{
              background: `linear-gradient(to right, ${col.main} 0%, ${col.main} ${pct}%, rgba(148,163,184,0.28) ${pct}%, rgba(148,163,184,0.28) 100%)`,
            }}
          />

          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span>
              {pct < 100 ? t("partial_fill_label") : t("full_tank_label")}
            </span>
            {estAddKm != null && (
              <span className="font-bold text-cyan-600 dark:text-cyan-400">
                +{estAddKm} km
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1 pt-0.5">
            {[25, 50, 75, 100].map((p) => (
              <button
                key={p}
                type="button"
                disabled={disabled}
                onClick={() => onChange?.(p)}
                className={cn(
                  "rounded-lg py-1 text-[10px] font-bold transition-colors active:scale-95",
                  pct === p
                    ? "bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-sm"
                    : "bg-white/80 text-slate-600 hover:text-emerald-600 dark:bg-white/5 dark:text-slate-400 dark:hover:text-emerald-400",
                )}
              >
                {p === 100 ? "Full" : `${p}%`}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
