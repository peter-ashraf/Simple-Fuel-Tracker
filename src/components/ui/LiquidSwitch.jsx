import { GlassSwitch } from "@pavlonekrasov/liquid-glass-web";
import { useUIStyle } from "../../hooks/useUIStyle";

export function LiquidSwitch({
  checked,
  onCheckedChange,
  ariaLabel,
  disabled = false,
  className,
  classicFallback,
}) {
  const { isLiquid } = useUIStyle();

  if (!isLiquid) {
    return classicFallback ?? null;
  }

  return (
    <GlassSwitch
      checked={Boolean(checked)}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      optics={{ tintColor: "#10b981" }}
      className={className}
    />
  );
}

export default LiquidSwitch;
