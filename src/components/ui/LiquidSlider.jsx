import { GlassSlider } from "@zakisheriff/liquid-glass";
import { cn } from "./index";
import { useGlassIntensity } from "./glassIntensity";

/**
 * Wrapper around @zakisheriff/liquid-glass's GlassSlider.
 * The zakisheriff slider sizes to its container; the wrapper keeps it
 * centred without overriding its track width.
 */
export function LiquidSlider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  ariaLabel = "Slider",
  disabled = false,
  className,
}) {
  const intensity = useGlassIntensity();

  return (
    <div
      className={cn(
        "flex w-full max-w-full items-center justify-center",
        disabled && "opacity-45 pointer-events-none",
        className,
      )}
    >
      <GlassSlider
        value={Number(value)}
        onChange={onValueChange}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-label={ariaLabel}
        tint="#10b981"
        intensity={intensity}
      />
    </div>
  );
}

export default LiquidSlider;
