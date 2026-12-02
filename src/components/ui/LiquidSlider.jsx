import { GlassSlider } from "@pavlonekrasov/liquid-glass-web";
import { cn } from "./index";

/**
 * Wrapper around liquid-glass-web's GlassSlider.
 * GlassSlider uses a fixed 156px internal track width for thumb/loupe math,
 * so we center it cleanly inside its container without overriding track width.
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
        onValueChange={onValueChange}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-label={ariaLabel}
        optics={{ tintColor: "#10b981" }}
      />
    </div>
  );
}

export default LiquidSlider;
