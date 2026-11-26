import { useCallback, useEffect, useState } from "react";
import { processVehicleImage } from "../utils/vehicleImageProcessing";
import {
  getVehicleImageRecord,
  getVehicleImageRecords,
  removeVehicleImageRecord,
  saveVehicleImageRecord,
  updateVehicleImageRecord,
} from "../utils/vehicleImageStore";

export const DEFAULT_VEHICLE_PHOTO_SETTINGS = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  rotate: 0,
  flipX: false,
  flipY: false,
};

const MAX_SAVED_VEHICLE_IMAGES = 8;

const clampNumber = (val, min, max, fallback) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(num, min), max);
};

export const normalizeVehiclePhotoSettings = (raw = {}) => ({
  offsetX: clampNumber(raw.offsetX, -120, 120, 0),
  offsetY: clampNumber(raw.offsetY, -80, 80, 0),
  zoom: clampNumber(raw.zoom, 0.6, 1.8, 1),
  rotate: clampNumber(raw.rotate, -45, 45, 0),
  flipX: Boolean(raw.flipX),
  flipY: Boolean(raw.flipY),
});

const getSettingsKey = (vehicleId) =>
  `fueltracker-vehicle-image-settings-v1:${vehicleId}`;
const getActiveEntryKey = (vehicleId) =>
  `fueltracker-vehicle-image-active-v1:${vehicleId}`;

const readStoredSettings = (vehicleId) => {
  if (!vehicleId || typeof window === "undefined") {
    return DEFAULT_VEHICLE_PHOTO_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(getSettingsKey(vehicleId));
    return raw
      ? normalizeVehiclePhotoSettings(JSON.parse(raw))
      : DEFAULT_VEHICLE_PHOTO_SETTINGS;
  } catch {
    return DEFAULT_VEHICLE_PHOTO_SETTINGS;
  }
};

const readStoredActiveId = (vehicleId) => {
  if (!vehicleId || typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(getActiveEntryKey(vehicleId)) || null;
  } catch {
    return null;
  }
};

export function useVehiclePhotoStudio(vehicleId) {
  const defaultHeroUrl = `${import.meta.env.BASE_URL || "/"}vehicle-images/vehicle-hero-default.png`;
  const [library, setLibrary] = useState([]);
  const [activeEntryId, setActiveEntryId] = useState(() =>
    readStoredActiveId(vehicleId),
  );
  const [customSrc, setCustomSrc] = useState(null);
  const [settings, setSettings] = useState(() => readStoredSettings(vehicleId));
  const [removeBgOnUpload, setRemoveBgOnUpload] = useState(true);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!vehicleId) return undefined;

    const load = async () => {
      const nextActiveId = readStoredActiveId(vehicleId);
      const nextSettings = readStoredSettings(vehicleId);
      try {
        const records = await getVehicleImageRecords(vehicleId);
        if (cancelled) return;
        const trimmed = records.slice(0, MAX_SAVED_VEHICLE_IMAGES);
        setLibrary(trimmed);
        setActiveEntryId(nextActiveId);
        if (nextActiveId) {
          const activeRec =
            trimmed.find((r) => r.id === nextActiveId) ||
            (await getVehicleImageRecord(nextActiveId));
          if (!cancelled && activeRec?.dataUrl) {
            setCustomSrc(activeRec.dataUrl);
            setSettings(
              normalizeVehiclePhotoSettings(activeRec.settings || nextSettings),
            );
            return;
          }
        }
        setCustomSrc(null);
        setSettings(nextSettings);
      } catch {
        if (!cancelled) {
          setLibrary([]);
          setCustomSrc(null);
          setSettings(nextSettings);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [vehicleId]);

  const persistActiveState = useCallback(
    (entryId, nextSettings) => {
      if (!vehicleId || typeof window === "undefined") return;
      try {
        if (entryId) {
          window.localStorage.setItem(getActiveEntryKey(vehicleId), entryId);
        } else {
          window.localStorage.removeItem(getActiveEntryKey(vehicleId));
        }
        window.localStorage.setItem(
          getSettingsKey(vehicleId),
          JSON.stringify(nextSettings),
        );
      } catch (err) {
        console.warn("[PhotoStudio] Failed saving image preferences:", err);
      }
    },
    [vehicleId],
  );

  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => {
        const next = normalizeVehiclePhotoSettings({ ...prev, ...patch });
        persistActiveState(activeEntryId, next);
        if (activeEntryId) {
          updateVehicleImageRecord(activeEntryId, { settings: next }).catch(
            () => {},
          );
        }
        return next;
      });
    },
    [activeEntryId, persistActiveState],
  );

  const uploadFile = useCallback(
    async (file) => {
      if (!file || !vehicleId) return;
      setStatus({
        type: "loading",
        message: removeBgOnUpload
          ? "Removing background on-device..."
          : "Saving original photo...",
      });

      try {
        const result = await processVehicleImage(file, {
          removeBackground: removeBgOnUpload,
        });
        const entry = {
          id: `vimg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          vehicleId: String(vehicleId),
          dataUrl: result.dataUrl,
          settings: DEFAULT_VEHICLE_PHOTO_SETTINGS,
          backgroundRemoved: result.backgroundRemoved,
          createdAt: new Date().toISOString(),
          originalName: file.name || "Vehicle photo",
        };

        await saveVehicleImageRecord(entry);
        const existing = await getVehicleImageRecords(vehicleId);
        const keep = existing.slice(0, MAX_SAVED_VEHICLE_IMAGES);
        const overflow = existing.slice(MAX_SAVED_VEHICLE_IMAGES);
        await Promise.all(
          overflow.map((old) => removeVehicleImageRecord(old.id).catch(() => {})),
        );

        setLibrary(keep);
        setActiveEntryId(entry.id);
        setCustomSrc(entry.dataUrl);
        setSettings(DEFAULT_VEHICLE_PHOTO_SETTINGS);
        persistActiveState(entry.id, DEFAULT_VEHICLE_PHOTO_SETTINGS);

        setStatus(
          result.backgroundRemoved || !removeBgOnUpload
            ? {
                type: "success",
                message: result.backgroundRemoved
                  ? "Background removed & saved"
                  : "Original photo saved",
              }
            : {
                type: "warning",
                message:
                  result.warning ||
                  "Background removal unavailable offline; saved original instead.",
              },
        );
      } catch (err) {
        console.error("[PhotoStudio] Upload failed:", err);
        setStatus({
          type: "error",
          message: err?.message || "Could not process photo.",
        });
      }
    },
    [persistActiveState, removeBgOnUpload, vehicleId],
  );

  const selectFromLibrary = useCallback(
    (entry) => {
      if (!entry) return;
      const nextSettings = normalizeVehiclePhotoSettings(entry.settings);
      setActiveEntryId(entry.id);
      setCustomSrc(entry.dataUrl);
      setSettings(nextSettings);
      persistActiveState(entry.id, nextSettings);
      setStatus({ type: "success", message: "Saved vehicle photo applied" });
    },
    [persistActiveState],
  );

  const resetToDefaultStudio = useCallback(() => {
    setActiveEntryId(null);
    setCustomSrc(null);
    setSettings(DEFAULT_VEHICLE_PHOTO_SETTINGS);
    persistActiveState(null, DEFAULT_VEHICLE_PHOTO_SETTINGS);
    setStatus({ type: "success", message: "Default studio cutout restored" });
  }, [persistActiveState]);

  const deleteLibraryItem = useCallback(
    async (id) => {
      await removeVehicleImageRecord(id).catch(() => {});
      setLibrary((prev) => prev.filter((item) => item.id !== id));
      if (activeEntryId === id) {
        resetToDefaultStudio();
      }
    },
    [activeEntryId, resetToDefaultStudio],
  );

  return {
    imageSrc: customSrc || defaultHeroUrl,
    defaultHeroUrl,
    hasCustomImage: Boolean(customSrc),
    settings,
    updateSettings,
    library,
    activeEntryId,
    removeBgOnUpload,
    setRemoveBgOnUpload,
    status,
    setStatus,
    uploadFile,
    selectFromLibrary,
    resetToDefaultStudio,
    deleteLibraryItem,
  };
}
