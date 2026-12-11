import { useUIStyle } from "../../hooks/useUIStyle";

/**
 * Glass Intensity setting (low / medium / high) mapped onto the two new
 * glass engines. Kept in its own module so `glass.jsx` only exports
 * components (eslint react-refresh rule).
 */
export const ZAK_INTENSITY_BY_SETTING = { low: 3, medium: 5, high: 8 };
export const SNELL_FROST_BY_SETTING = { low: 0.7, medium: 0.35, high: 0.15 };

export function useGlassIntensity() {
  const { glassIntensity } = useUIStyle();
  return ZAK_INTENSITY_BY_SETTING[glassIntensity] ?? 5;
}

export function useSnellFrost() {
  const { glassIntensity } = useUIStyle();
  return SNELL_FROST_BY_SETTING[glassIntensity] ?? 0.35;
}
