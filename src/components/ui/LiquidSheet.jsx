import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { X } from "@phosphor-icons/react";
import { GlassButton, GlassSurface } from "@pavlonekrasov/liquid-glass-web";
import { getChromePortalTarget, useLiquidStage } from "../../hooks/useLiquidStage";
import { cn } from "./index";

const MotionDiv = motion.div;

// Tracks open sheets in mount order so nested modals/sheets stack cleanly
// and Escape only dismisses the topmost sheet.
const openSheetStack = [];
const stackListeners = new Set();
const notifyStack = () => stackListeners.forEach((fn) => fn());
const subscribeStack = (fn) => {
  stackListeners.add(fn);
  return () => stackListeners.delete(fn);
};

const SIZE_CLASSES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

const SHEET_SPRING = {
  type: "spring",
  stiffness: 340,
  damping: 32,
  mass: 1,
};

export function LiquidSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  headerIcon,
  headerRight,
  customHeader,
  footer,
  customFooter,
  children,
  size = "md",
  showCloseButton = true,
  closeOnBackdrop = true,
  dismissible = true,
  sheetEngine,
  className,
  bodyClassName = "p-4",
}) {
  const sheetId = useId();
  const titleId = `${sheetId}-title`;
  const dragControls = useDragControls();
  const { bumpLayoutVersion } = useLiquidStage();
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const stackIndex = useSyncExternalStore(
    subscribeStack,
    () => Math.max(0, openSheetStack.indexOf(sheetId)),
    () => 0,
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current =
      typeof document !== "undefined" ? document.activeElement : null;

    openSheetStack.push(sheetId);
    notifyStack();

    if (typeof document !== "undefined") {
      document.body.style.overflow = "hidden";
    }
    bumpLayoutVersion();

    const handleKeyDown = (event) => {
      if (
        event.key === "Escape" &&
        dismissible &&
        openSheetStack[openSheetStack.length - 1] === sheetId
      ) {
        event.stopPropagation();
        onCloseRef.current?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      const idx = openSheetStack.indexOf(sheetId);
      if (idx !== -1) openSheetStack.splice(idx, 1);
      notifyStack();

      if (openSheetStack.length === 0 && typeof document !== "undefined") {
        document.body.style.overflow = "";
      }
      bumpLayoutVersion();

      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === "function") {
        try {
          prevEl.focus({ preventScroll: true });
        } catch {
          // Ignore detached focus target
        }
      }
    };
  }, [isOpen, dismissible, sheetId, bumpLayoutVersion]);

  const portalTarget = getChromePortalTarget();
  if (!portalTarget) return null;

  const zIndex = 90 + stackIndex * 2;
  const startDrag = (event) => {
    if (!dismissible) return;
    dragControls.start(event);
  };

  return createPortal(
    <AnimatePresence onExitComplete={bumpLayoutVersion}>
      {isOpen && (
        <div
          className="fixed inset-0 flex items-end sm:items-center justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-4 pointer-events-auto"
          style={{ zIndex }}
        >
          {/* Scrim Backdrop */}
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-black/45"
            onClick={closeOnBackdrop && dismissible ? () => onClose?.() : undefined}
          />

          {/* Draggable Sheet Wrapper */}
          <MotionDiv
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            initial={{ opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "100%" }}
            transition={SHEET_SPRING}
            drag={dismissible ? "y" : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.45 }}
            onDrag={bumpLayoutVersion}
            onDragEnd={(_, info) => {
              bumpLayoutVersion();
              if (
                dismissible &&
                (info.offset.y > 110 || info.velocity.y > 500)
              ) {
                onClose?.();
              }
            }}
            className={cn(
              "relative z-10 w-full flex flex-col max-h-[90dvh]",
              SIZE_CLASSES[size] || SIZE_CLASSES.md,
            )}
          >
            <GlassSurface
              radius={30}
              applyScrim
              interactive={false}
              engine={sheetEngine}
              className={cn(
                "w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl",
                className,
              )}
            >
              {/* iOS Drag Pill Handle */}
              <div
                onPointerDown={startDrag}
                className={cn(
                  "flex justify-center pt-2.5 pb-1 flex-shrink-0 select-none touch-none",
                  dismissible && "cursor-grab active:cursor-grabbing",
                )}
              >
                <div className="h-1 w-10 rounded-full bg-slate-400/55 dark:bg-white/30" />
              </div>

              {/* Header */}
              {customHeader ? (
                <div
                  onPointerDown={startDrag}
                  className="flex-shrink-0 touch-none"
                >
                  {customHeader}
                </div>
              ) : (
                (title || showCloseButton || headerRight) && (
                  <div
                    onPointerDown={startDrag}
                    className="flex items-center justify-between gap-3 px-4 pb-3 pt-1 border-b border-slate-900/10 dark:border-white/10 flex-shrink-0 touch-none"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {headerIcon}
                      <div className="min-w-0">
                        {title && (
                          <h3
                            id={titleId}
                            className="truncate text-base sm:text-lg font-bold text-slate-900 dark:text-white"
                          >
                            {title}
                          </h3>
                        )}
                        {subtitle && (
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {subtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 flex-shrink-0"
                    >
                      {headerRight}
                      {showCloseButton && dismissible && onClose && (
                        <GlassButton
                          size="sm"
                          type="button"
                          onClick={onClose}
                          aria-label="Close dialog"
                          className="!min-w-[38px] !min-h-[38px] !px-2.5"
                        >
                          <X weight="bold" className="w-4 h-4" />
                        </GlassButton>
                      )}
                    </div>
                  </div>
                )
              )}

              {/* Scrollable Body */}
              <div
                className={cn(
                  "flex-1 min-h-0 overflow-y-auto overscroll-contain",
                  bodyClassName,
                )}
              >
                {children}
              </div>

              {/* Sticky Footer */}
              {customFooter ? (
                <div className="flex-shrink-0">{customFooter}</div>
              ) : (
                footer && (
                  <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-900/10 dark:border-white/10 flex-shrink-0">
                    {footer}
                  </div>
                )
              )}
            </GlassSurface>
          </MotionDiv>
        </div>
      )}
    </AnimatePresence>,
    portalTarget,
  );
}

export default LiquidSheet;
