import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { GlassSurface } from '@pavlonekrasov/liquid-glass-web';
import { Input } from './ui';
import { Calendar } from './Calendar';
import { AnimatePresence } from 'framer-motion';
import { useUIStyle } from '../hooks/useUIStyle';
import { getChromePortalTarget } from '../hooks/useLiquidStage';

export function DateInput({ value, onChange, ...props }) {
  const { isLiquid } = useUIStyle();
  const [isOpen, setIsOpen] = useState(false);
  const [inputPosition, setInputPosition] = useState({ top: 0, left: 0, width: 0, fixedTop: 0, fixedLeft: 0 });
  const inputRef = useRef(null);

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleInputClick = () => {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
      const clampedWidth = Math.min(Math.max(rect.width, 280), vw - 24);
      const fixedLeft = Math.max(12, Math.min(rect.left, vw - clampedWidth - 12));
      setInputPosition({
        top: rect.bottom + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        fixedTop: Math.min(rect.bottom + 8, (typeof window !== 'undefined' ? window.innerHeight : 844) - 340),
        fixedLeft,
        clampedWidth,
      });
    }
    setIsOpen(!isOpen);
  };

  const handleCalendarClose = () => {
    setIsOpen(false);
  };

  const portalTarget = isLiquid ? getChromePortalTarget() : document.body;

  return (
    <>
      <div className="relative">
        <div className="calendar-icon-wrapper">
          <Input
            ref={inputRef}
            value={formatDate(value)}
            onClick={handleInputClick}
            readOnly
            placeholder="Select date"
            className="calendar-input cursor-pointer"
            {...props}
          />
        </div>
      </div>
      
      {portalTarget && createPortal(
        <AnimatePresence>
          {isOpen && (
            isLiquid ? (
              <div
                className="pointer-events-auto"
                style={{
                  position: 'fixed',
                  top: `${Math.max(12, inputPosition.fixedTop)}px`,
                  left: `${inputPosition.fixedLeft}px`,
                  width: `${inputPosition.clampedWidth || 300}px`,
                  zIndex: 120,
                }}
              >
                <GlassSurface radius={22} applyScrim interactive={false} className="p-2 shadow-2xl overflow-hidden">
                  <Calendar
                    value={value}
                    onChange={onChange}
                    onClose={handleCalendarClose}
                  />
                </GlassSurface>
              </div>
            ) : (
              <div
                style={{
                  position: 'absolute',
                  top: `${inputPosition.top + 8}px`,
                  left: `${inputPosition.left}px`,
                  width: `${inputPosition.width}px`,
                  zIndex: 1000
                }}
              >
                <Calendar
                  value={value}
                  onChange={onChange}
                  onClose={handleCalendarClose}
                />
              </div>
            )
          )}
        </AnimatePresence>,
        portalTarget
      )}
    </>
  );
}
