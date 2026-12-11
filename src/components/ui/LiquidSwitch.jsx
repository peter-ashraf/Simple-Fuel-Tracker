import { GlassSwitch } from "@zakisheriff/liquid-glass";
import { useUIStyle } from "../../hooks/useUIStyle";
import { useGlassIntensity } from "./glassIntensity";

export function LiquidSwitch({
  checked,
  onCheckedChange,
  ariaLabel,
  disabled = false,
  className,
  classicFallback,
}) {
  const { isLiquid } = useUIStyle();
  const intensity = useGlassIntensity();

  if (!isLiquid) {
    return classicFallback ?? null;
  }

  return (
    <GlassSwitch
      checked={Boolean(checked)}
      onChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      tint="#10b981"
      intensity={intensity}
      className={className}
    />
  );
}

export default LiquidSwitch;
