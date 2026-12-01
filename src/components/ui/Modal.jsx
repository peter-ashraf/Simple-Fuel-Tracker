import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Warning, Trash, WarningCircle } from '@phosphor-icons/react';
import { Sheet, Dialog } from 'glisse';
import { useTranslation } from 'react-i18next';
import { useUIStyle } from '../../hooks/useUIStyle';
import { cn } from './index';

const MotionDiv = motion.div;

export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnBackdrop = true,
  footer,
}) => {
  const { isLiquid, isGlisseActive } = useUIStyle();
  const { t } = useTranslation();

  useEffect(() => {
    if (isGlisseActive) return undefined;
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose?.();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isGlisseActive, isOpen, onClose]);

  if (isGlisseActive) {
    return (
      <Sheet
        open={Boolean(isOpen)}
        onOpenChange={(next) => {
          if (!next && closeOnBackdrop) {
            onClose?.();
          }
        }}
        dismissible={Boolean(closeOnBackdrop)}
        closeButton={false}
        title={title || undefined}
        action={
          showCloseButton ? (
            <button
              type="button"
              onClick={onClose}
              className="sft-sheet-done"
              aria-label="Close modal"
            >
              {t('done')}
            </button>
          ) : undefined
        }
        className={cn('sft-glass-sheet', `sft-glass-sheet-${size}`)}
      >
        <div className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            {children}
          </div>
          {footer && (
            <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-200/70 dark:border-white/10 flex-shrink-0">
              {footer}
            </div>
          )}
        </div>
      </Sheet>
    );
  }

  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] overflow-hidden flex items-center justify-center px-4">
          {/* Backdrop */}
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={closeOnBackdrop ? onClose : undefined}
          />

          {/* Modal Content */}
          <MotionDiv
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{
              type: 'spring',
              stiffness: 300,
              damping: 25,
              duration: 0.2,
            }}
            className={cn(
              'relative w-full shadow-2xl max-h-[90vh] flex flex-col',
              isLiquid
                ? 'lg-popover rounded-[28px]'
                : 'glass-card rounded-2xl border border-slate-200 dark:border-slate-800',
              sizeClasses[size],
            )}
          >
            {/* Fixed Header */}
            {(title || showCloseButton) && (
              <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 flex-shrink-0">
                {title && (
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {title}
                  </h3>
                )}
                {showCloseButton && (
                  <button
                    onClick={onClose}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Close modal"
                  >
                    <X weight="duotone" className="w-5 h-5" />
                  </button>
                )}
              </div>
            )}

            {/* Scrollable Content */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              {children}
            </div>

            {/* Fixed Footer */}
            {footer && (
              <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-200 dark:border-slate-800 flex-shrink-0">
                {footer}
              </div>
            )}
          </MotionDiv>
        </div>
      )}
    </AnimatePresence>
  );
};

export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  icon: Icon,
  stacked = false,
}) => {
  const { isGlisseActive } = useUIStyle();

  const variantClasses = {
    danger: 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/25',
    warning: 'bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/25',
    info: 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/25',
  };

  const classicVariantClasses = {
    danger: 'bg-red-500 hover:bg-red-600 text-white',
    warning: 'bg-amber-500 hover:bg-amber-600 text-white',
    info: 'bg-blue-500 hover:bg-blue-600 text-white',
  };

  const defaultIcons = {
    danger: Warning,
    warning: WarningCircle,
    info: WarningCircle,
  };

  const ModalIcon = Icon || defaultIcons[variant] || WarningCircle;

  if (isGlisseActive) {
    const hasUnderlyingDialogOpen =
      Boolean(stacked) ||
      (typeof document !== 'undefined' &&
        document.querySelectorAll(
          'dialog.lg-sheet[open]:not([data-sft-confirm]), dialog.lg-dialog[open]:not([data-sft-confirm])',
        ).length > 0);

    const iconBadge = (
      <div
        className={cn(
          'flex items-center justify-center shrink-0',
          hasUnderlyingDialogOpen ? 'w-11 h-11 rounded-full mx-auto mb-3' : 'w-10 h-10 rounded-2xl',
          variant === 'danger' && 'bg-red-100 dark:bg-red-500/20 text-red-500',
          variant === 'warning' && 'bg-amber-100 dark:bg-amber-500/20 text-amber-500',
          variant === 'info' && 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-500',
        )}
      >
        <ModalIcon weight="duotone" className="w-5 h-5" />
      </div>
    );

    const actionButtons = (
      <div className="grid grid-cols-2 gap-2.5 mt-4">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 bg-slate-900/[0.06] dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 rounded-2xl transition-colors"
        >
          {cancelText}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm?.();
            onClose?.();
          }}
          className={cn(
            'px-4 py-2.5 text-sm font-bold rounded-2xl transition-all flex items-center justify-center gap-2 active:scale-[0.98]',
            variantClasses[variant] || variantClasses.danger,
          )}
        >
          {variant === 'danger' && <Trash weight="duotone" className="w-4 h-4" />}
          {confirmText}
        </button>
      </div>
    );

    // 1 + 2 Smart Hybrid:
    // Option 2 (Centered Glass Alert) when stacked above an open Glisse sheet/dialog
    if (hasUnderlyingDialogOpen) {
      return (
        <Dialog
          open={Boolean(isOpen)}
          onOpenChange={(next) => {
            if (!next) onClose?.();
          }}
          dismissible
          data-sft-confirm="true"
          className="sft-confirm-dialog"
        >
          <div className="text-center">
            {iconBadge}
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
              {title}
            </h3>
            <p className="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
              {message}
            </p>
            {actionButtons}
          </div>
        </Dialog>
      );
    }

    // Option 1 (Floating Bottom Action Card) on normal pages for one-handed thumb UX
    return (
      <Sheet
        open={Boolean(isOpen)}
        onOpenChange={(next) => {
          if (!next) onClose?.();
        }}
        handle={false}
        dismissible
        closeButton={false}
        data-sft-confirm="true"
        className="sft-confirm-sheet"
      >
        <div>
          <div className="flex items-start gap-3 text-start">
            {iconBadge}
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {title}
              </h3>
              <p className="text-slate-600 dark:text-slate-300 mt-1 text-xs leading-relaxed">
                {message}
              </p>
            </div>
          </div>
          {actionButtons}
        </div>
      </Sheet>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm">
      <div className="text-center">
        <div
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4',
            variant === 'danger' && 'bg-red-100 dark:bg-red-500/20 text-red-500',
            variant === 'warning' && 'bg-amber-100 dark:bg-amber-500/20 text-amber-500',
            variant === 'info' && 'bg-blue-100 dark:bg-blue-500/20 text-blue-500',
          )}
        >
          <ModalIcon weight="duotone" className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
          {title}
        </h3>

        <p className="text-slate-600 dark:text-slate-400 mb-6 text-sm leading-relaxed">
          {message}
        </p>

        <div className="flex gap-3 justify-center">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={cn(
              'px-4 py-2.5 text-sm font-medium rounded-xl transition-colors flex items-center gap-2',
              classicVariantClasses[variant],
            )}
          >
            {variant === 'danger' && <Trash weight="duotone" className="w-4 h-4" />}
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
};
