import { Switch } from "glisse";
import { useTranslation } from "react-i18next";
import { useUIStyle } from "../../hooks/useUIStyle";
import { cn } from "./index";

export default function AppSwitch({
  checked = false,
  onCheckedChange,
  disabled = false,
  size = "md",
  "aria-label": ariaLabel,
  className,
}) {
  const { isGlisseActive } = useUIStyle();
  const { i18n } = useTranslation();
  const isRtl = i18n.language?.startsWith("ar");

  if (isGlisseActive) {
    return (
      <span
        dir="ltr"
        className={cn(
          "sft-glass-switch inline-flex shrink-0 items-center",
          size === "sm" && "sft-glass-switch-sm",
          className,
        )}
      >
        <Switch
          checked={Boolean(checked)}
          disabled={disabled}
          aria-label={ariaLabel}
          onCheckedChange={(next) => {
            if (!disabled) onCheckedChange?.(next);
          }}
        />
      </span>
    );
  }

  const isSmall = size === "sm";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onCheckedChange?.(!checked);
      }}
      className={cn(
        "relative ms-1 inline-flex shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        isSmall ? "h-5 w-9" : "h-6 w-11",
        checked ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600",
        className,
      )}
    >
      <span
        className={cn(
          "inline-block transform rounded-full bg-white shadow transition-transform",
          isSmall ? "h-3 w-3" : "h-4 w-4",
          checked
            ? isRtl
              ? isSmall
                ? "-translate-x-5"
                : "-translate-x-6"
              : isSmall
                ? "translate-x-5"
                : "translate-x-6"
            : isRtl
              ? "-translate-x-1"
              : "translate-x-1",
        )}
      />
    </button>
  );
}
