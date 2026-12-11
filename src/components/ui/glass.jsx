import {
  GlassButton as ZakGlassButton,
  GlassCard as ZakGlassCard,
} from "@zakisheriff/liquid-glass";
import { useGlassIntensity } from "./glassIntensity";

/**
 * Spike: liquid-glass swap (zakisheriff controls + snell-glass dock).
 *
 * This module is the single mapping layer between the app's existing
 * pavlonekrasov-style call sites and @zakisheriff/liquid-glass:
 *
 * - `GlassButton` — zakisheriff GlassButton. The old `optics={{ tintColor }}`
 *   prop maps to `tint` + `variant="tinted"`; `size` ("sm" | "md" | "lg"),
 *   `variant="clear"`, `type`, `onClick`, `disabled`, `aria-*` and
 *   `className` pass through unchanged.
 * - `GlassSurface` — zakisheriff GlassCard with `padding="0"` (call sites
 *   already supply their own padding via className). The old `radius`
 *   (number, px), `optics.tintColor`, `applyScrim`, `interactive`, `frost`,
 *   `refraction` and `engine` props are translated or dropped — zakisheriff
 *   has no per-surface engine/frost props.
 * - `GlassOrb` — no zakisheriff equivalent; mapped to an icon-only
 *   zakisheriff GlassButton, which renders as a circle.
 *
 * The stored Glass Intensity setting (low / medium / high) maps to
 * zakisheriff `intensity` 3 / 5 / 8 and to snell-glass `frost`
 * 0.7 / 0.35 / 0.15 (low intensity = subtler refraction = more frost) —
 * see `./glassIntensity`. Nothing else in the app needs to know about
 * the swap.
 */

export function GlassButton({
  optics,
  variant,
  tint,
  intensity,
  ...rest
}) {
  const zakIntensity = useGlassIntensity();
  const resolvedTint = tint ?? optics?.tintColor;
  const resolvedVariant =
    variant ?? (resolvedTint ? "tinted" : undefined);
  return (
    <ZakGlassButton
      variant={resolvedVariant}
      tint={resolvedTint}
      intensity={intensity ?? zakIntensity}
      {...rest}
    />
  );
}

export function GlassSurface({
  radius,
  optics,
  tint,
  intensity,
  ...rest
}) {
  const zakIntensity = useGlassIntensity();
  // pavlonekrasov-only props with no zakisheriff equivalent; strip them so
  // they never leak onto the DOM element.
  const surfaceProps = { ...rest };
  delete surfaceProps.frost;
  delete surfaceProps.refraction;
  delete surfaceProps.applyScrim;
  delete surfaceProps.interactive;
  delete surfaceProps.engine;
  return (
    <ZakGlassCard
      padding="0"
      radius={
        typeof radius === "number" ? `${radius}px` : (radius ?? "28px")
      }
      tint={tint ?? optics?.tintColor}
      intensity={intensity ?? zakIntensity}
      {...surfaceProps}
    />
  );
}

export function GlassOrb({
  optics,
  tint,
  size,
  intensity,
  children,
  ...rest
}) {
  const zakIntensity = useGlassIntensity();
  return (
    <ZakGlassButton
      icon={children}
      variant="tinted"
      tint={tint ?? optics?.tintColor ?? "#10b981"}
      size={size ?? "md"}
      intensity={intensity ?? zakIntensity}
      {...rest}
    />
  );
}

export default GlassButton;
