import { Sparkle, X, ArrowRight, GearSix } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { Modal } from "./ui";
import { useUIStyle } from "../hooks/useUIStyle";

export function UIRolloutIntroModal({ blocked = false }) {
  const { t } = useTranslation();
  const {
    shouldShowIntroModal,
    dismissIntroKeepClassic,
    acceptIntroTryLiquid,
  } = useUIStyle();

  return (
    <Modal
      isOpen={shouldShowIntroModal && !blocked}
      onClose={dismissIntroKeepClassic}
      closeOnBackdrop={false}
      title={t("ui_update_title")}
      size="sm"
    >
      <div className="space-y-4 p-1">
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 p-4 dark:border-emerald-500/30">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <Sparkle weight="duotone" className="h-4 w-4 text-cyan-500" />
            <span>{t("liquid_telemetry")}</span>
          </div>
          <p className="text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-200">
            {t("ui_update_description")}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-100 p-3 dark:bg-white/[0.05]">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <GearSix weight="duotone" className="h-4 w-4" />
            <span>{t("ui_update_where_to_switch")}</span>
          </div>
          <p className="mt-1 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
            {t("ui_update_settings_path")}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={dismissIntroKeepClassic}
            className="rounded-xl bg-slate-100 py-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          >
            {t("keep_classic")}
          </button>
          <button
            type="button"
            onClick={acceptIntroTryLiquid}
            className="rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3 text-xs font-extrabold text-white shadow-lg shadow-emerald-500/25 transition-transform active:scale-[0.98]"
          >
            {t("try_new_ui")}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function WeeklyUINudgeBanner() {
  const { t } = useTranslation();
  const {
    shouldShowWeeklyBanner,
    snoozeWeeklyBanner,
    tryLiquidFromBanner,
  } = useUIStyle();

  if (!shouldShowWeeklyBanner) return null;

  return (
    <div className="mb-4 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-cyan-50 p-4 shadow-sm dark:border-emerald-500/25 dark:from-emerald-500/10 dark:to-cyan-500/10">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
          <Sparkle weight="duotone" className="h-4 w-4 text-cyan-500" />
          <span>{t("weekly_ui_badge")}</span>
        </div>
        <button
          type="button"
          onClick={snoozeWeeklyBanner}
          aria-label={t("maybe_next_week")}
          className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/60 hover:text-slate-600 dark:hover:bg-white/10"
        >
          <X weight="bold" className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
        {t("weekly_ui_message")}
      </p>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={tryLiquidFromBanner}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-2.5 text-xs font-extrabold text-white shadow-md shadow-emerald-500/20 active:scale-[0.98]"
        >
          <span>{t("give_it_a_go")}</span>
          <ArrowRight weight="bold" className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={snoozeWeeklyBanner}
          className="rounded-xl bg-white/80 px-3 py-2.5 text-xs font-bold text-slate-600 transition-colors hover:bg-white dark:bg-white/10 dark:text-slate-300"
        >
          {t("maybe_next_week")}
        </button>
      </div>
    </div>
  );
}
