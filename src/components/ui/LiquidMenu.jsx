import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "@phosphor-icons/react";
import {
  GlassSurface,
  notifyBackdropMirrorsDirty,
} from "@pavlonekrasov/liquid-glass-web";
import {
  getChromePortalTarget,
  useIsDark,
  useLiquidStage,
} from "../../hooks/useLiquidStage";
import { cn } from "./index";

// Ref-counted scroll lock across all open LiquidMenus so underlying content
// never scrolls while a menu is open.
const openMenuSet = new Set();
let savedBodyOverflow = null;
let savedScrollHostOverflowY = null;

function acquireMenuScrollLock(menuId) {
  if (typeof document === "undefined") return;
  const wasEmpty = openMenuSet.size === 0;
  openMenuSet.add(menuId);
  if (wasEmpty) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const scrollHost = document.querySelector(
      '[data-lgw-scroll-container="true"]',
    );
    if (scrollHost) {
      savedScrollHostOverflowY = scrollHost.style.overflowY;
      scrollHost.style.overflowY = "hidden";
    }
  }
}

function releaseMenuScrollLock(menuId) {
  if (typeof document === "undefined") return;
  openMenuSet.delete(menuId);
  if (openMenuSet.size === 0) {
    if (savedBodyOverflow !== null) {
      document.body.style.overflow = savedBodyOverflow;
      savedBodyOverflow = null;
    }
    const scrollHost = document.querySelector(
      '[data-lgw-scroll-container="true"]',
    );
    if (scrollHost && savedScrollHostOverflowY !== null) {
      scrollHost.style.overflowY = savedScrollHostOverflowY;
      savedScrollHostOverflowY = null;
    }
  }
}

export function LiquidMenu({
  open,
  onOpenChange,
  disabled = false,
  align = "start",
  widthClass = "w-52",
  matchTriggerWidth = false,
  maxHeightClass = "",
  ariaLabel,
  items = [],
  renderTrigger,
  className,
}) {
  const menuId = useId();
  const isDark = useIsDark();
  const { tier, bumpLayoutVersion } = useLiquidStage();
  const triggerWrapRef = useRef(null);
  const panelRef = useRef(null);
  const listRef = useRef(null);
  const pillRef = useRef(null);
  const backdropRef = useRef(null);
  const itemRefs = useRef([]);
  const suppressNextClickRef = useRef(false);
  const activeIdxRef = useRef(null);
  const scrubCleanupRef = useRef(null);
  const autoScrollRafRef = useRef(0);
  const autoScrollDirRef = useRef(0);
  const itemsRef = useRef(items);
  const onOpenChangeRef = useRef(onOpenChange);

  const [anchorPos, setAnchorPos] = useState({
    top: 0,
    left: 0,
    width: null,
  });
  const [highlightedIdx, setHighlightedIdx] = useState(null);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const effectiveOpen = Boolean(open) && !disabled && items.length > 0;

  const paintPill = useCallback((idx, instant = false) => {
    const pill = pillRef.current;
    const list = listRef.current;
    if (!pill || !list) return;

    if (idx === null || idx === undefined || !itemRefs.current[idx]) {
      pill.style.opacity = "0";
      return;
    }

    const itemEl = itemRefs.current[idx];
    const top = itemEl.offsetTop;
    const height = itemEl.offsetHeight;

    pill.style.transition = instant
      ? "opacity 110ms ease"
      : "transform 130ms cubic-bezier(0.22, 1, 0.36, 1), height 130ms cubic-bezier(0.22, 1, 0.36, 1), opacity 110ms ease";
    pill.style.transform = `translate3d(0, ${top}px, 0)`;
    pill.style.height = `${height}px`;
    pill.style.opacity = "1";
  }, []);

  const setActiveHighlight = useCallback(
    (idx, instant = false) => {
      activeIdxRef.current = idx;
      setHighlightedIdx(idx);
      paintPill(idx, instant);
    },
    [paintPill],
  );

  const measureAnchor = useCallback(() => {
    const triggerEl = triggerWrapRef.current;
    if (!triggerEl || typeof window === "undefined") return;

    const rect = triggerEl.getBoundingClientRect();
    const panelEl = panelRef.current;
    const measuredWidth = matchTriggerWidth
      ? rect.width
      : panelEl?.offsetWidth || 208;
    const measuredHeight = panelEl?.offsetHeight || Math.min(itemsRef.current.length * 40 + 16, 280);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;

    let top = rect.bottom + 8;
    if (top + measuredHeight > vh - margin && rect.top - measuredHeight - 8 >= margin) {
      top = rect.top - measuredHeight - 8;
    } else if (top + measuredHeight > vh - margin) {
      top = Math.max(margin, vh - measuredHeight - margin);
    }

    const isRtl =
      typeof document !== "undefined" &&
      document.documentElement.dir === "rtl";

    let resolvedAlign = align;
    if (align === "start") resolvedAlign = isRtl ? "right" : "left";
    if (align === "end") resolvedAlign = isRtl ? "left" : "right";

    let left =
      resolvedAlign === "right" ? rect.right - measuredWidth : rect.left;
    left = Math.max(margin, Math.min(vw - measuredWidth - margin, left));

    setAnchorPos({
      top: Math.round(top),
      left: Math.round(left),
      width: matchTriggerWidth ? Math.round(rect.width) : null,
    });
  }, [align, matchTriggerWidth]);

  const stopAutoScroll = useCallback(() => {
    autoScrollDirRef.current = 0;
    if (autoScrollRafRef.current) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = 0;
    }
  }, []);

  const hitTestItem = useCallback((clientX, clientY, allowHorizontalSlop = 28) => {
    const listEl = listRef.current;
    const panelEl = panelRef.current;
    if (!listEl || !panelEl) return { inside: false, idx: null };

    const panelRect = panelEl.getBoundingClientRect();
    const withinX =
      clientX >= panelRect.left - allowHorizontalSlop &&
      clientX <= panelRect.right + allowHorizontalSlop;
    const withinY =
      clientY >= panelRect.top - 12 && clientY <= panelRect.bottom + 12;

    if (!withinX || !withinY) {
      return { inside: false, idx: null };
    }

    // Edge auto-scroll for scrollable menus during hold-and-drag
    const listRect = listEl.getBoundingClientRect();
    const isScrollable = listEl.scrollHeight > listEl.clientHeight + 2;
    if (isScrollable) {
      const edgeZone = 24;
      if (clientY < listRect.top + edgeZone) {
        autoScrollDirRef.current = -1;
      } else if (clientY > listRect.bottom - edgeZone) {
        autoScrollDirRef.current = 1;
      } else {
        autoScrollDirRef.current = 0;
      }
      if (autoScrollDirRef.current !== 0 && !autoScrollRafRef.current) {
        const tick = () => {
          if (!autoScrollDirRef.current || !listRef.current) {
            autoScrollRafRef.current = 0;
            return;
          }
          listRef.current.scrollTop += autoScrollDirRef.current * 6;
          autoScrollRafRef.current = requestAnimationFrame(tick);
        };
        autoScrollRafRef.current = requestAnimationFrame(tick);
      }
    }

    for (let i = 0; i < itemsRef.current.length; i += 1) {
      const el = itemRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientY >= r.top && clientY <= r.bottom) {
        return { inside: true, idx: i };
      }
    }

    return { inside: true, idx: null };
  }, []);

  // Scroll lock + backdrop wheel/touchmove prevention + Escape & resize while open
  useEffect(() => {
    if (!effectiveOpen) return undefined;

    acquireMenuScrollLock(menuId);
    notifyBackdropMirrorsDirty();
    bumpLayoutVersion();
    const raf = requestAnimationFrame(() => {
      notifyBackdropMirrorsDirty();
      const selectedIdx = itemsRef.current.findIndex((it) => it.selected);
      if (activeIdxRef.current === null && selectedIdx >= 0) {
        paintPill(selectedIdx, true);
      } else if (activeIdxRef.current !== null) {
        paintPill(activeIdxRef.current, true);
      }
    });

    const backdrop = backdropRef.current;
    const preventScroll = (ev) => {
      ev.preventDefault();
    };
    if (backdrop) {
      backdrop.addEventListener("wheel", preventScroll, { passive: false });
      backdrop.addEventListener("touchmove", preventScroll, { passive: false });
    }

    const handleResize = () => measureAnchor();
    const handleKeyDown = (ev) => {
      const list = itemsRef.current;
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        onOpenChangeRef.current?.(false);
        const focusable = triggerWrapRef.current?.querySelector("button, [tabindex]");
        focusable?.focus?.({ preventScroll: true });
        return;
      }
      if (list.length === 0) return;
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        const next =
          activeIdxRef.current === null
            ? 0
            : (activeIdxRef.current + 1) % list.length;
        setActiveHighlight(next);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        const next =
          activeIdxRef.current === null
            ? list.length - 1
            : (activeIdxRef.current - 1 + list.length) % list.length;
        setActiveHighlight(next);
      } else if (ev.key === "Home") {
        ev.preventDefault();
        setActiveHighlight(0);
      } else if (ev.key === "End") {
        ev.preventDefault();
        setActiveHighlight(list.length - 1);
      } else if (ev.key === "Enter" || ev.key === " ") {
        if (activeIdxRef.current !== null && list[activeIdxRef.current]) {
          ev.preventDefault();
          list[activeIdxRef.current].onSelect?.();
          onOpenChangeRef.current?.(false);
        }
      }
    };

    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      stopAutoScroll();
      if (backdrop) {
        backdrop.removeEventListener("wheel", preventScroll);
        backdrop.removeEventListener("touchmove", preventScroll);
      }
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("keydown", handleKeyDown);
      releaseMenuScrollLock(menuId);
      bumpLayoutVersion();
    };
  }, [
    effectiveOpen,
    menuId,
    bumpLayoutVersion,
    measureAnchor,
    paintPill,
    setActiveHighlight,
    stopAutoScroll,
  ]);

  // Cleanup any active window scrub listeners on unmount
  useEffect(
    () => () => {
      scrubCleanupRef.current?.();
      scrubCleanupRef.current = null;
      stopAutoScroll();
    },
    [stopAutoScroll],
  );

  // Flow A: Press trigger -> hold & drag straight into menu -> release to select
  const handleTriggerPointerDown = (e) => {
    if (disabled || items.length === 0) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const wasOpen = Boolean(open);
    const downTime = e.timeStamp;
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    let enteredMenu = false;

    measureAnchor();
    if (!wasOpen) {
      const selectedIdx = items.findIndex((it) => it.selected);
      activeIdxRef.current = selectedIdx >= 0 ? selectedIdx : null;
      setHighlightedIdx(activeIdxRef.current);
      onOpenChange?.(true);
    }

    scrubCleanupRef.current?.();

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      const hit = hitTestItem(ev.clientX, ev.clientY, 28);
      if (hit.inside && hit.idx !== null) {
        enteredMenu = true;
        if (activeIdxRef.current !== hit.idx) {
          setActiveHighlight(hit.idx);
        }
      } else if (enteredMenu) {
        stopAutoScroll();
        if (activeIdxRef.current !== null) {
          setActiveHighlight(null);
        }
      }
    };

    const finish = (ev, cancelled = false) => {
      if (ev.pointerId !== pointerId) return;
      scrubCleanupRef.current?.();
      scrubCleanupRef.current = null;
      stopAutoScroll();

      // Suppress the synthetic click that follows pointerup on the trigger
      suppressNextClickRef.current = true;
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);

      if (cancelled) {
        if (!wasOpen) onOpenChangeRef.current?.(false);
        return;
      }

      if (enteredMenu) {
        const chosen = activeIdxRef.current;
        if (chosen !== null && itemsRef.current[chosen]) {
          itemsRef.current[chosen].onSelect?.();
        }
        setActiveHighlight(null, true);
        onOpenChangeRef.current?.(false);
        return;
      }

      const elapsed = ev.timeStamp - downTime;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (wasOpen) {
        onOpenChangeRef.current?.(false);
      } else if (elapsed > 450 && dist > 12) {
        onOpenChangeRef.current?.(false);
      }
    };

    const onUp = (ev) => finish(ev, false);
    const onCancel = (ev) => finish(ev, true);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);

    scrubCleanupRef.current = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  };

  const handleTriggerClick = (e) => {
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (disabled || items.length === 0) return;
    if (!open) {
      measureAnchor();
      const selectedIdx = items.findIndex((it) => it.selected);
      activeIdxRef.current = selectedIdx >= 0 ? selectedIdx : null;
      setHighlightedIdx(activeIdxRef.current);
      onOpenChange?.(true);
    } else {
      onOpenChange?.(false);
    }
  };

  const handleTriggerKeyDown = (e) => {
    if (disabled || items.length === 0) return;
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      if (!open) {
        e.preventDefault();
        measureAnchor();
        const selectedIdx = items.findIndex((it) => it.selected);
        setActiveHighlight(selectedIdx >= 0 ? selectedIdx : 0, true);
        onOpenChange?.(true);
      }
    }
  };

  // Flow B: Hold & drag (or tap) inside an already-open menu
  const listScrubRef = useRef({ active: false, pointerId: -1 });

  const handleListPointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    listScrubRef.current = { active: true, pointerId: e.pointerId };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    const hit = hitTestItem(e.clientX, e.clientY, 32);
    setActiveHighlight(hit.idx, true);
  };

  const handleListPointerMove = (e) => {
    const s = listScrubRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;
    const hit = hitTestItem(e.clientX, e.clientY, 32);
    if (hit.inside && hit.idx !== null) {
      if (activeIdxRef.current !== hit.idx) {
        setActiveHighlight(hit.idx);
      }
    } else {
      stopAutoScroll();
      if (activeIdxRef.current !== null) {
        setActiveHighlight(null);
      }
    }
  };

  const handleListPointerUp = (e) => {
    const s = listScrubRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;
    s.active = false;
    stopAutoScroll();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const chosen = activeIdxRef.current;
    if (chosen !== null && itemsRef.current[chosen]) {
      itemsRef.current[chosen].onSelect?.();
    }
    setActiveHighlight(null, true);
    onOpenChangeRef.current?.(false);
  };

  const handleListPointerCancel = (e) => {
    const s = listScrubRef.current;
    if (!s.active || s.pointerId !== e.pointerId) return;
    s.active = false;
    stopAutoScroll();
    setActiveHighlight(null, true);
  };

  const surfaceOptics = useMemo(
    () =>
      isDark
        ? { tintColor: "#0b1320", bodyOpacity: 0.62 }
        : { tintColor: "#f8fafc", bodyOpacity: 0.68 },
    [isDark],
  );

  const portalTarget = getChromePortalTarget();
  const isTier0 = tier === "html-in-canvas";
  // Pre-mount on Tier 1/2/frost so PNG light/body/displacement masks are baked
  // before the user ever taps. On Tier 0 (WebGL HIC), only mount when open so
  // closed menus never consume MAX_HIC_SURFACES slots.
  const shouldMountPanel =
    Boolean(portalTarget) &&
    !disabled &&
    items.length > 0 &&
    (isTier0 ? effectiveOpen : true);

  const triggerProps = {
    "aria-haspopup": "menu",
    "aria-expanded": effectiveOpen,
    disabled,
  };

  return (
    <>
      <div
        ref={triggerWrapRef}
        onPointerDown={handleTriggerPointerDown}
        onClick={handleTriggerClick}
        onKeyDown={handleTriggerKeyDown}
        className={cn("relative inline-flex shrink-0", className)}
      >
        {renderTrigger({ open: effectiveOpen, triggerProps })}
      </div>

      {shouldMountPanel &&
        createPortal(
          <>
            {effectiveOpen && (
              <div
                ref={backdropRef}
                className="fixed inset-0 z-[114] pointer-events-auto touch-none select-none"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onOpenChange?.(false);
                }}
                aria-hidden="true"
              />
            )}

            <div
              ref={panelRef}
              role="menu"
              aria-label={ariaLabel}
              aria-hidden={effectiveOpen ? undefined : true}
              style={{
                position: "fixed",
                top: effectiveOpen ? `${anchorPos.top}px` : "0px",
                left: effectiveOpen ? `${anchorPos.left}px` : "0px",
                width:
                  effectiveOpen && anchorPos.width
                    ? `${anchorPos.width}px`
                    : undefined,
                zIndex: effectiveOpen ? 115 : -1,
                visibility: effectiveOpen ? "visible" : "hidden",
                opacity: effectiveOpen ? 1 : 0,
                pointerEvents: effectiveOpen ? "auto" : "none",
              }}
              className={cn(!anchorPos.width && widthClass)}
            >
              <GlassSurface
                radius={22}
                frost={12}
                refraction={0.78}
                applyScrim
                interactive={false}
                optics={surfaceOptics}
                className="w-full p-1.5 shadow-2xl overflow-hidden"
              >
                <div
                  ref={listRef}
                  onPointerDown={handleListPointerDown}
                  onPointerMove={handleListPointerMove}
                  onPointerUp={handleListPointerUp}
                  onPointerCancel={handleListPointerCancel}
                  className={cn(
                    "relative select-none touch-none space-y-0.5",
                    maxHeightClass && `${maxHeightClass} overflow-y-auto no-scrollbar`,
                  )}
                >
                  {/* Gliding Liquid Glass highlight pill */}
                  <div
                    ref={pillRef}
                    aria-hidden="true"
                    style={{ opacity: 0 }}
                    className="pointer-events-none absolute left-0 right-0 top-0 rounded-[14px] z-0 bg-emerald-500/22 dark:bg-emerald-400/26 border border-emerald-500/35 dark:border-emerald-300/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(16,185,129,0.2)]"
                  />

                  {items.map((item, idx) => {
                    const isHighlighted = highlightedIdx === idx;
                    const isSelected = Boolean(item.selected);
                    const showCheck =
                      item.showCheck !== undefined ? item.showCheck : isSelected;

                    return (
                      <button
                        key={item.id ?? idx}
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        type="button"
                        role="menuitem"
                        data-liquid-menu-idx={idx}
                        onPointerEnter={() => {
                          if (!listScrubRef.current.active) {
                            setActiveHighlight(idx);
                          }
                        }}
                        className={cn(
                          "relative z-10 w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-[14px] transition-colors cursor-pointer",
                          item.alignCenter ? "justify-center" : "justify-between",
                          isHighlighted
                            ? "text-emerald-700 dark:text-emerald-200"
                            : isSelected
                              ? "text-emerald-600 dark:text-emerald-300"
                              : "text-slate-900 dark:text-slate-100",
                        )}
                      >
                        <span
                          className={cn(
                            "flex items-center gap-2.5 min-w-0",
                            item.alignCenter && "justify-center",
                          )}
                        >
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {!item.alignCenter && showCheck && (
                          <Check
                            weight="bold"
                            className="w-3.5 h-3.5 shrink-0 text-emerald-500 dark:text-emerald-300"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </GlassSurface>
            </div>
          </>,
          portalTarget,
        )}
    </>
  );
}

export default LiquidMenu;
