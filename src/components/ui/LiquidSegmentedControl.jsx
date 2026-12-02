import { GlassContainer, GlassSurface } from "@pavlonekrasov/liquid-glass-web";
import { cn } from "./index";

/**
 * Segmented control for Liquid mode using GlassContainer (mergeRadius={0} so it
 * does not consume stage morph groups) with the selected option rendered as a
 * GlassSurface pill matching the tab bar's active tint pill.
 */
export function LiquidSegmentedControl({
  options,
  value,
  onChange,
  className,
  buttonClassName,
  ariaLabel,
}) {
  return (
    <GlassContainer
      mergeRadius={0}
      className={cn("lg-surface !flex w-full rounded-2xl p-1", className)}
    >
      <div
        role="group"
        aria-label={ariaLabel}
        className="grid w-full gap-1"
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, options.length)}, minmax(0, 1fr))`,
        }}
      >
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              className={cn(
                "relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition-colors",
                active
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200",
                buttonClassName,
              )}
            >
              {active && (
                <GlassSurface
                  radius={999}
                  applyScrim
                  interactive={false}
                  optics={{ tintColor: "#10b981", bodyOpacity: 0.3 }}
                  className="pointer-events-none absolute inset-0"
                />
              )}
              <span className="relative z-10 flex items-center justify-center gap-1.5 truncate">
                {opt.icon}
                {opt.label && <span className="truncate">{opt.label}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </GlassContainer>
  );
}

export default LiquidSegmentedControl;
