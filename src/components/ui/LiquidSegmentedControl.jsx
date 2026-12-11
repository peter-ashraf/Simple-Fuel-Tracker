import { GlassSegmented } from "@zakisheriff/liquid-glass";
import { useGlassIntensity } from "./glassIntensity";

/**
 * Segmented control for Liquid mode using @zakisheriff/liquid-glass's
 * GlassSegmented: the selection becomes a draggable lens. Options keep the
 * app's `{ id, label, icon }` shape; the selected id maps to an index.
 *
 * Note: callers may still pass `buttonClassName`; it is ignored —
 * zakisheriff owns the segment button styling.
 */
export function LiquidSegmentedControl({
  options,
  value,
  onChange,
  className,
  ariaLabel,
}) {
  const intensity = useGlassIntensity();
  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.id === value),
  );

  return (
    <GlassSegmented
      options={options.map((opt) => ({ label: opt.label, icon: opt.icon }))}
      value={selectedIndex}
      onChange={(idx) => {
        const opt = options[idx];
        if (opt) onChange(opt.id);
      }}
      size="md"
      intensity={intensity}
      aria-label={ariaLabel}
      className={className}
    />
  );
}

export default LiquidSegmentedControl;
