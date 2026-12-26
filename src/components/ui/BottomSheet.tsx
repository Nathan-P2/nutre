import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  m,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  EASE,
  SHEET_DISMISS_RATIO,
  SHEET_DISMISS_VELOCITY,
  SPRINGS,
  rubberBand,
} from './motionTokens';
import { useOptionalNutreUI } from './NutreUIContext';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  /** Optional full-bleed top hero (e.g. RecipeArtwork); grabber floats over it */
  hero?: ReactNode;
  /** Sticky header rendered above the scrollable body (always drags sheet) */
  header?: ReactNode;
  /** Sticky footer rendered below the scrollable body with safe-area padding */
  footer?: ReactNode;
  /** Main scrollable content */
  children: ReactNode;
  /** Max height utility class (default: 'max-h-[92dvh]') */
  maxHeightClassName?: string;
  /** Additional classes on the sheet card */
  className?: string;
  /** Additional classes on the scrollable body wrapper */
  bodyClassName?: string;
  /** Hide default grabber pill (default: false) */
  hideGrabber?: boolean;
  /** Close when tapping the dimmed backdrop (default: true) */
  closeOnBackdropClick?: boolean;
  /** z-index utility class (default: 'z-50') */
  zIndexClassName?: string;
}

// Tracks stacked open sheets so Escape closes only the topmost one
const openSheetStack: symbol[] = [];

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [data-no-sheet-drag]';

export function BottomSheet({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  hero,
  header,
  footer,
  children,
  maxHeightClassName = 'max-h-[92dvh]',
  className = '',
  bodyClassName = '',
  hideGrabber = false,
  closeOnBackdropClick = true,
  zIndexClassName = 'z-50',
}: BottomSheetProps) {
  const ui = useOptionalNutreUI();
  const prefersReducedMotion = useReducedMotion();

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const sheetHeightRef = useRef<number>(480);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const dragY = useMotionValue(0);
  const dragBackdropOpacity = useTransform(dragY, (latest) => {
    if (latest <= 0) return 1;
    const h = Math.max(240, sheetHeightRef.current);
    return Math.max(0, 1 - latest / h);
  });

  // Keep live height measured for accurate 25% threshold & backdrop scrub
  useEffect(() => {
    if (!open) return;
    dragY.set(0);

    const measure = () => {
      if (sheetRef.current) {
        sheetHeightRef.current = Math.max(200, sheetRef.current.offsetHeight);
      }
    };
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [open, dragY]);

  // Register sheet open with NutreUIProvider (drives #app-shell inert + iOS scroll-lock)
  useEffect(() => {
    if (!open) return;
    if (ui) {
      return ui.registerSheetOpen();
    }

    // Standalone fallback if rendered outside NutreUIProvider
    const scrollY = window.scrollY;
    const body = document.body;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      overscroll: body.style.overscrollBehavior,
    };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';

    return () => {
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.left = prev.left;
      body.style.right = prev.right;
      body.style.width = prev.width;
      body.style.overflow = prev.overflow;
      body.style.overscrollBehavior = prev.overscroll;
      window.scrollTo(0, scrollY);
    };
  }, [open, ui]);

  // Escape closes topmost open sheet; gentle initial focus without scroll jump
  useEffect(() => {
    if (!open) return;
    const token = Symbol('bottom-sheet');
    openSheetStack.push(token);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (openSheetStack[openSheetStack.length - 1] === token) {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const focusTimer = window.setTimeout(() => {
      if (sheetRef.current && !sheetRef.current.contains(document.activeElement)) {
        sheetRef.current.focus({ preventScroll: true });
      }
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      const idx = openSheetStack.lastIndexOf(token);
      if (idx >= 0) openSheetStack.splice(idx, 1);
    };
  }, [open]);

  const finishDrag = useCallback(
    (velocityPxPerSec: number) => {
      const currentY = dragY.get();
      const sheetHeight = sheetRef.current?.offsetHeight || sheetHeightRef.current || 440;
      const shouldDismiss =
        currentY > sheetHeight * SHEET_DISMISS_RATIO ||
        (currentY > 18 && velocityPxPerSec > SHEET_DISMISS_VELOCITY);

      if (shouldDismiss) {
        onCloseRef.current();
      } else {
        animate(dragY, 0, {
          ...SPRINGS.sheet,
          velocity: velocityPxPerSec,
        });
      }
    },
    [dragY]
  );

  // Pointer drag on grabber / header / hero (always drags sheet, supports touch + mouse)
  const handleDragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startY: number;
    lastY: number;
    lastTime: number;
    velocity: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocity: 0,
    moved: false,
  });

  const handleZonePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_SELECTOR)) return;

      if (sheetRef.current) {
        sheetHeightRef.current = Math.max(200, sheetRef.current.offsetHeight);
      }

      handleDragStateRef.current = {
        active: true,
        pointerId: e.pointerId,
        startY: e.clientY,
        lastY: e.clientY,
        lastTime: performance.now(),
        velocity: 0,
        moved: false,
      };
    },
    []
  );

  const handleZonePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const state = handleDragStateRef.current;
      if (!state.active || state.pointerId !== e.pointerId) return;

      const delta = e.clientY - state.startY;
      if (!state.moved && Math.abs(delta) > 4) {
        state.moved = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if pointer already released
        }
      }

      if (!state.moved) return;

      const now = performance.now();
      const dt = Math.max(1, now - state.lastTime);
      const instantVelocity = ((e.clientY - state.lastY) / dt) * 1000;
      state.velocity = state.velocity * 0.4 + instantVelocity * 0.6;
      state.lastY = e.clientY;
      state.lastTime = now;

      if (delta >= 0) {
        dragY.set(delta);
      } else {
        const resistanceSpan = Math.max(120, sheetHeightRef.current * 0.35);
        dragY.set(rubberBand(delta, resistanceSpan, 0.35));
      }
    },
    [dragY]
  );

  const handleZonePointerEnd = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const state = handleDragStateRef.current;
      if (!state.active || state.pointerId !== e.pointerId) return;

      const wasMoved = state.moved;
      const releaseVelocity = state.velocity;
      state.active = false;
      state.pointerId = null;
      state.moved = false;

      if (wasMoved) {
        finishDrag(releaseVelocity);
      }
    },
    [finishDrag]
  );

  // Smart scroll/drag handoff inside scrollable body:
  // Only drags sheet when body.scrollTop <= 0 and user pulls downward.
  useEffect(() => {
    if (!open) return;
    const bodyEl = bodyRef.current;
    if (!bodyEl) return;

    let mode: 'idle' | 'pending' | 'scroll' | 'drag' = 'idle';
    let startX = 0;
    let startY = 0;
    let dragStartY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocity = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        mode = 'idle';
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-sheet-drag], input[type="range"]')) {
        mode = 'scroll';
        return;
      }

      const touch = e.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      lastY = touch.clientY;
      lastTime = performance.now();
      velocity = 0;
      mode = bodyEl.scrollTop <= 0 ? 'pending' : 'scroll';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1 || mode === 'idle' || mode === 'scroll') return;
      const touch = e.touches[0];

      if (mode === 'pending') {
        const dx = touch.clientX - startX;
        const dy = touch.clientY - startY;
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;

        if (Math.abs(dx) > Math.abs(dy)) {
          mode = 'scroll';
          return;
        }

        if (dy > 0 && bodyEl.scrollTop <= 0) {
          mode = 'drag';
          dragStartY = touch.clientY;
          lastY = touch.clientY;
          lastTime = performance.now();
          velocity = 0;
          if (sheetRef.current) {
            sheetHeightRef.current = Math.max(200, sheetRef.current.offsetHeight);
          }
        } else {
          mode = 'scroll';
          return;
        }
      }

      if (mode === 'drag') {
        if (e.cancelable) e.preventDefault();
        const now = performance.now();
        const dt = Math.max(1, now - lastTime);
        const instantVelocity = ((touch.clientY - lastY) / dt) * 1000;
        velocity = velocity * 0.4 + instantVelocity * 0.6;
        lastY = touch.clientY;
        lastTime = now;

        const delta = touch.clientY - dragStartY;
        if (delta >= 0) {
          dragY.set(delta);
        } else {
          const resistanceSpan = Math.max(120, sheetHeightRef.current * 0.35);
          dragY.set(rubberBand(delta, resistanceSpan, 0.35));
        }
      }
    };

    const onTouchEnd = () => {
      if (mode === 'drag') {
        finishDrag(velocity);
      }
      mode = 'idle';
    };

    bodyEl.addEventListener('touchstart', onTouchStart, { passive: true });
    bodyEl.addEventListener('touchmove', onTouchMove, { passive: false });
    bodyEl.addEventListener('touchend', onTouchEnd, { passive: true });
    bodyEl.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      bodyEl.removeEventListener('touchstart', onTouchStart);
      bodyEl.removeEventListener('touchmove', onTouchMove);
      bodyEl.removeEventListener('touchend', onTouchEnd);
      bodyEl.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [open, dragY, finishDrag]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className={`fixed inset-0 ${zIndexClassName} flex items-end justify-center`}
          style={{ touchAction: 'none' }}
        >
          {/* Dimmed Backdrop — scrubs opacity smoothly with drag progress */}
          <m.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.22,
              ease: EASE.outQuint,
            }}
            onClick={() => {
              if (closeOnBackdropClick) onClose();
            }}
            className="fixed inset-0"
            style={{ touchAction: 'none' }}
          >
            <m.div
              className="h-full w-full bg-black/62"
              style={{ opacity: dragBackdropOpacity }}
            />
          </m.div>

          {/* Outer Motion Wrapper handles enter/exit slide cleanly without mixing % and px */}
          <m.div
            initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            animate={
              prefersReducedMotion
                ? { opacity: 1, transition: { duration: 0.14 } }
                : { y: 0, transition: SPRINGS.sheet }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.12 } }
                : {
                    y: '100%',
                    transition: { duration: 0.25, ease: EASE.iosSheet },
                  }
            }
            className="relative z-10 w-full max-w-[430px] pointer-events-none flex flex-col justify-end"
          >
            {/* Inner Motion Sheet handles 1:1 live drag & upward rubber-band */}
            <m.div
              ref={sheetRef}
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              aria-labelledby={ariaLabelledBy}
              tabIndex={-1}
              style={{ y: dragY }}
              onClick={(e) => e.stopPropagation()}
              className={`pointer-events-auto nutre-sheet w-full ${maxHeightClassName} flex flex-col overflow-hidden outline-none ${className}`}
            >
              {/* Drag Zone: Hero or Grabber + Optional Sticky Header */}
              {hero ? (
                <div
                  className="relative shrink-0 select-none"
                  style={{ touchAction: 'none' }}
                  onPointerDown={handleZonePointerDown}
                  onPointerMove={handleZonePointerMove}
                  onPointerUp={handleZonePointerEnd}
                  onPointerCancel={handleZonePointerEnd}
                >
                  {!hideGrabber && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 h-1 w-10 rounded-full bg-white/50"
                    />
                  )}
                  {hero}
                  {header}
                </div>
              ) : (
                <div
                  className="shrink-0 select-none"
                  style={{ touchAction: 'none' }}
                  onPointerDown={handleZonePointerDown}
                  onPointerMove={handleZonePointerMove}
                  onPointerUp={handleZonePointerEnd}
                  onPointerCancel={handleZonePointerEnd}
                >
                  {!hideGrabber && (
                    <div className="flex justify-center pt-2.5 pb-1.5 cursor-grab active:cursor-grabbing">
                      <div
                        aria-hidden="true"
                        className="h-1 w-10 rounded-full bg-[var(--border-strong)]"
                      />
                    </div>
                  )}
                  {header}
                </div>
              )}

              {/* Scrollable Body with iOS overscroll containment & smart drag handoff */}
              <div
                ref={bodyRef}
                className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${
                  footer ? '' : 'pb-safe'
                } ${bodyClassName}`}
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                {children}
              </div>

              {/* Optional Sticky Footer with Safe-Area Bottom Clearance */}
              {footer && (
                <div className="shrink-0 border-t border-[var(--hairline)] bg-[var(--surface)] pb-safe">
                  {footer}
                </div>
              )}
            </m.div>
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
