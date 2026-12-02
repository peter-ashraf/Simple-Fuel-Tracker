import { useRef } from "react";
import {
  Camera,
  ArrowsLeftRight,
  ArrowsDownUp,
  ArrowCounterClockwise,
  Trash,
  SpinnerGap,
} from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { GlassButton } from "@pavlonekrasov/liquid-glass-web";
import { LiquidSlider, LiquidSwitch, Modal, cn } from "./ui";
import { useUIStyle } from "../hooks/useUIStyle";

export default function VehiclePhotoStudioModal({
  isOpen,
  onClose,
  vehicleName = "Vehicle",
  studio,
}) {
  const { t, i18n } = useTranslation();
  const { isLiquid } = useUIStyle();
  const isRtl = i18n.language.startsWith("ar");
  const fileInputRef = useRef(null);

  if (!studio) return null;

  const {
    imageSrc,
    hasCustomImage,
    settings,
    updateSettings,
    library,
    activeEntryId,
    removeBgOnUpload,
    setRemoveBgOnUpload,
    status,
    uploadFile,
    selectFromLibrary,
    resetToDefaultStudio,
    deleteLibraryItem,
  } = studio;

  const transformStyle = {
    transform: `translate(${settings.offsetX}px, ${settings.offsetY}px) rotate(${settings.rotate}deg) scale(${settings.zoom * (settings.flipX ? -1 : 1)}, ${settings.zoom * (settings.flipY ? -1 : 1)})`,
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    await uploadFile(file);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t("photo_studio")} · ${vehicleName}`}
      size="md"
    >
      <div className="space-y-4">
        {/* Live Showroom Preview */}
        <div className="showroom-stage relative flex h-40 items-center justify-center overflow-hidden rounded-2xl border border-emerald-500/20 p-3">
          <svg
            viewBox="0 0 300 44"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-11 w-full opacity-50"
          >
            <line
              x1="0"
              y1="30"
              x2="300"
              y2="30"
              stroke="#06b6d4"
              strokeWidth="0.9"
              strokeOpacity="0.6"
            />
            <line
              x1="20"
              y1="42"
              x2="110"
              y2="12"
              stroke="#10b981"
              strokeWidth="0.8"
              strokeOpacity="0.5"
            />
            <line
              x1="280"
              y1="42"
              x2="190"
              y2="12"
              stroke="#06b6d4"
              strokeWidth="0.8"
              strokeOpacity="0.5"
            />
            <ellipse cx="150" cy="34" rx="112" ry="7" fill="rgba(0,0,0,0.45)" />
          </svg>
          <img
            src={imageSrc}
            alt={vehicleName}
            style={transformStyle}
            className="relative z-10 max-h-32 w-full object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.65)] transition-transform duration-150"
          />
        </div>

        {/* Remove Background Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-100 p-3 dark:bg-white/[0.05]">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              {t("remove_background")}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t("remove_background_hint")}
            </p>
          </div>
          <LiquidSwitch
            checked={removeBgOnUpload}
            onCheckedChange={setRemoveBgOnUpload}
            ariaLabel={t("remove_background")}
            classicFallback={
              <button
                type="button"
                role="switch"
                aria-checked={removeBgOnUpload}
                onClick={() => setRemoveBgOnUpload((prev) => !prev)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
                  removeBgOnUpload ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-4 w-4 rounded-full bg-white shadow transition-transform",
                    removeBgOnUpload
                      ? isRtl
                        ? "-translate-x-6"
                        : "translate-x-6"
                      : isRtl
                        ? "-translate-x-1"
                        : "translate-x-1",
                  )}
                />
              </button>
            }
          />
        </div>

        {/* Upload Button + Status */}
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={status?.type === "loading"}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 py-2.5 text-xs font-extrabold text-emerald-600 transition-colors hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-400"
          >
            {status?.type === "loading" ? (
              <SpinnerGap weight="bold" className="h-4 w-4 animate-spin" />
            ) : (
              <Camera weight="duotone" className="h-4 w-4" />
            )}
            <span>{t("upload_car_photo")}</span>
          </button>

          {status?.message && (
            <p
              className={cn(
                "rounded-xl px-3 py-1.5 text-center text-[11px] font-bold",
                status.type === "error"
                  ? "bg-red-500/15 text-red-500"
                  : status.type === "warning"
                    ? "bg-amber-500/15 text-amber-500"
                    : "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
              )}
            >
              {status.message}
            </p>
          )}
        </div>

        {/* Saved Vehicle Photos Library */}
        {library.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t("saved_photos")} ({library.length})
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {library.map((entry) => {
                const isSelected = activeEntryId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-xl border p-1.5 transition-all",
                      isSelected
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.04]",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => selectFromLibrary(entry)}
                      className="flex items-center gap-2 text-start"
                    >
                      <img
                        src={entry.dataUrl}
                        alt={entry.originalName}
                        className="h-8 w-12 rounded-lg bg-slate-900/10 object-contain dark:bg-black/30"
                      />
                      <div className="max-w-[96px]">
                        <p className="truncate text-[10px] font-bold text-slate-800 dark:text-white">
                          {entry.originalName}
                        </p>
                        <p className="text-[9px] text-emerald-500">
                          {entry.backgroundRemoved
                            ? t("bg_removed_badge")
                            : t("original_photo_badge")}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteLibraryItem(entry.id)}
                      aria-label={t("delete")}
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash weight="duotone" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 6-Axis Framing Sliders */}
        <div className="grid grid-cols-2 gap-3 text-[11px]">
          <div className="space-y-1">
            <div className="flex justify-between font-bold">
              <span className="text-slate-500">Zoom</span>
              <span className="text-emerald-500">{settings.zoom.toFixed(2)}x</span>
            </div>
            {isLiquid ? (
              <LiquidSlider
                min={0.6}
                max={1.8}
                step={0.02}
                value={settings.zoom}
                onValueChange={(v) => updateSettings({ zoom: Number(v.toFixed(2)) })}
                ariaLabel="Zoom"
              />
            ) : (
              <input
                type="range"
                min="0.6"
                max="1.8"
                step="0.02"
                value={settings.zoom}
                onChange={(e) => updateSettings({ zoom: parseFloat(e.target.value) })}
                className="hud-range w-full cursor-pointer bg-slate-200 dark:bg-white/15"
              />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-bold">
              <span className="text-slate-500">Offset X</span>
              <span className="text-cyan-500">{settings.offsetX}px</span>
            </div>
            {isLiquid ? (
              <LiquidSlider
                min={-120}
                max={120}
                step={2}
                value={settings.offsetX}
                onValueChange={(v) => updateSettings({ offsetX: Math.round(v) })}
                ariaLabel="Offset X"
              />
            ) : (
              <input
                type="range"
                min="-120"
                max="120"
                step="2"
                value={settings.offsetX}
                onChange={(e) => updateSettings({ offsetX: parseInt(e.target.value, 10) })}
                className="hud-range w-full cursor-pointer bg-slate-200 dark:bg-white/15"
              />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-bold">
              <span className="text-slate-500">Offset Y</span>
              <span className="text-cyan-500">{settings.offsetY}px</span>
            </div>
            {isLiquid ? (
              <LiquidSlider
                min={-80}
                max={80}
                step={2}
                value={settings.offsetY}
                onValueChange={(v) => updateSettings({ offsetY: Math.round(v) })}
                ariaLabel="Offset Y"
              />
            ) : (
              <input
                type="range"
                min="-80"
                max="80"
                step="2"
                value={settings.offsetY}
                onChange={(e) => updateSettings({ offsetY: parseInt(e.target.value, 10) })}
                className="hud-range w-full cursor-pointer bg-slate-200 dark:bg-white/15"
              />
            )}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-bold">
              <span className="text-slate-500">Rotate</span>
              <span className="text-emerald-500">{settings.rotate}°</span>
            </div>
            {isLiquid ? (
              <LiquidSlider
                min={-45}
                max={45}
                step={1}
                value={settings.rotate}
                onValueChange={(v) => updateSettings({ rotate: Math.round(v) })}
                ariaLabel="Rotate"
              />
            ) : (
              <input
                type="range"
                min="-45"
                max="45"
                step="1"
                value={settings.rotate}
                onChange={(e) => updateSettings({ rotate: parseInt(e.target.value, 10) })}
                className="hud-range w-full cursor-pointer bg-slate-200 dark:bg-white/15"
              />
            )}
          </div>
        </div>

        {/* Flip / Reset Actions */}
        <div className="grid grid-cols-3 gap-2">
          {isLiquid ? (
            <>
              <GlassButton
                size="sm"
                type="button"
                onClick={() => updateSettings({ flipX: !settings.flipX })}
                optics={settings.flipX ? { tintColor: "#10b981", bodyOpacity: 0.34 } : undefined}
                className={cn("w-full !px-2 text-[11px] font-bold", settings.flipX && "text-emerald-700 dark:text-emerald-300")}
              >
                <ArrowsLeftRight weight="duotone" className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t("flip_horizontal")}</span>
              </GlassButton>
              <GlassButton
                size="sm"
                type="button"
                onClick={() => updateSettings({ flipY: !settings.flipY })}
                optics={settings.flipY ? { tintColor: "#10b981", bodyOpacity: 0.34 } : undefined}
                className={cn("w-full !px-2 text-[11px] font-bold", settings.flipY && "text-emerald-700 dark:text-emerald-300")}
              >
                <ArrowsDownUp weight="duotone" className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t("flip_vertical")}</span>
              </GlassButton>
              <GlassButton
                size="sm"
                type="button"
                onClick={resetToDefaultStudio}
                optics={{ tintColor: "#06b6d4", bodyOpacity: 0.24 }}
                className="w-full !px-2 text-[11px] font-bold text-cyan-700 dark:text-cyan-300"
              >
                <ArrowCounterClockwise weight="duotone" className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{hasCustomImage ? t("remove_photo") : t("reset_studio")}</span>
              </GlassButton>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => updateSettings({ flipX: !settings.flipX })}
                className={cn(
                  "flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-colors",
                  settings.flipX
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200",
                )}
              >
                <ArrowsLeftRight weight="duotone" className="h-3.5 w-3.5" />
                <span>{t("flip_horizontal")}</span>
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ flipY: !settings.flipY })}
                className={cn(
                  "flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-colors",
                  settings.flipY
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200",
                )}
              >
                <ArrowsDownUp weight="duotone" className="h-3.5 w-3.5" />
                <span>{t("flip_vertical")}</span>
              </button>

              <button
                type="button"
                onClick={resetToDefaultStudio}
                className="flex items-center justify-center gap-1 rounded-xl bg-cyan-500/15 py-2 text-[11px] font-bold text-cyan-600 dark:text-cyan-400"
              >
                <ArrowCounterClockwise weight="duotone" className="h-3.5 w-3.5" />
                <span>{hasCustomImage ? t("remove_photo") : t("reset_studio")}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
