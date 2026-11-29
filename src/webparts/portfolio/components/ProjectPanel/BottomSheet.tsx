import * as React from 'react';
import { useMotionPrefs } from '../../hooks/useMedia';
import { runSpring } from '../../motion/spring';
import { CURVE, DURATION, SPRING } from '../../motion/tokens';
import { haptic } from '../../utils/format';
import { releaseVelocity, rubberBand, shouldDismiss } from '../../motion/gesture';
import styles from './ProjectPanel.module.scss';

export type SheetPhase = 'opening' | 'open' | 'dragging' | 'settling' | 'closing' | 'closed';

export interface IBottomSheetProps {
  open: boolean;
  titleId: string;
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
  initialFocus?: React.RefObject<HTMLElement>;
  onDismiss: () => void;
  onClosed: () => void;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Bottom sheet for phones. A spring brings it up; the handle and header follow the finger,
 * and on release it either dismisses or springs back carrying the finger's velocity.
 * Only the handle and header drag, so the body scrolls normally.
 */
export const BottomSheet: React.FC<IBottomSheetProps> = ({ open, titleId, header, footer, children, initialFocus, onDismiss, onClosed }) => {
  const { reduced } = useMotionPrefs();
  const panelRef = React.useRef<HTMLElement>(null);
  const scrimRef = React.useRef<HTMLDivElement>(null);
  const phase = React.useRef<SheetPhase>('closed');
  const cancel = React.useRef<() => void>(() => undefined);
  const height = React.useRef(0);
  const y = React.useRef(0);
  const drag = React.useRef<{ startY: number; samples: Array<[number, number]> } | undefined>(undefined);
  const lastVelocity = React.useRef(0);

  const setY = React.useCallback((v: number) => {
    y.current = v;
    const el = panelRef.current;
    const scrim = scrimRef.current;
    if (el) el.style.transform = `translateY(${v}px)`;
    if (scrim) scrim.style.opacity = String(Math.max(0, Math.min(1, 1 - v / (height.current || 1))));
  }, []);

  // Open and close.
  React.useLayoutEffect(() => {
    const el = panelRef.current;
    const scrim = scrimRef.current;
    if (!el || !scrim) return;
    cancel.current();
    height.current = el.offsetHeight;
    if (open) {
      phase.current = 'opening';
      if (reduced) {
        setY(0);
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION.faster });
        scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION.faster });
        phase.current = 'open';
        return;
      }
      setY(height.current);
      cancel.current = runSpring({ from: height.current, to: 0, ...SPRING.sheet, onUpdate: setY, onDone: () => (phase.current = 'open') });
    } else {
      phase.current = 'closing';
      if (reduced) {
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION.faster, fill: 'forwards' });
        scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION.faster, fill: 'forwards', easing: CURVE.accelerateMid }).onfinish = () => {
          phase.current = 'closed';
          onClosed();
        };
        return;
      }
      cancel.current = runSpring({
        from: y.current,
        to: height.current + 20,
        velocity: Math.max(lastVelocity.current, 400),
        ...SPRING.sheet,
        onUpdate: setY,
        onDone: () => {
          phase.current = 'closed';
          onClosed();
        }
      });
    }
  }, [open]);

  React.useEffect(() => () => cancel.current(), []);

  // Lock page scroll and move focus in while open.
  React.useEffect(() => {
    if (!open) return undefined;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    body.style.overflow = 'hidden';
    const target = (initialFocus && initialFocus.current) || panelRef.current;
    if (target) target.focus({ preventScroll: true });
    return () => {
      body.style.overflow = prevOverflow;
    };
  }, [open, initialFocus]);

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onDismiss();
      return;
    }
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = Array.prototype.slice.call(panelRef.current.querySelectorAll(FOCUSABLE)).filter((x: HTMLElement) => x.offsetParent !== null) as HTMLElement[];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const onPointerDown = (e: React.PointerEvent): void => {
    if (!open || (phase.current !== 'open' && phase.current !== 'settling' && phase.current !== 'opening')) return;
    if ((e.target as HTMLElement).closest('button')) return;
    cancel.current();
    height.current = panelRef.current ? panelRef.current.offsetHeight : height.current;
    drag.current = { startY: e.clientY - y.current, samples: [[performance.now(), y.current]] };
    phase.current = 'dragging';
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent): void => {
    const d = drag.current;
    if (!d) return;
    const next = rubberBand(e.clientY - d.startY);
    setY(next);
    const now = performance.now();
    d.samples.push([now, next]);
    while (d.samples.length > 2 && now - d.samples[0][0] > 100) d.samples.shift();
  };

  const onPointerUp = (): void => {
    const d = drag.current;
    if (!d) return;
    drag.current = undefined;
    const v = releaseVelocity(d.samples);
    if (shouldDismiss(y.current, height.current, v)) {
      haptic(8);
      lastVelocity.current = v;
      phase.current = 'open';
      onDismiss();
      return;
    }
    phase.current = 'settling';
    cancel.current = runSpring({ from: y.current, to: 0, velocity: v, ...SPRING.sheet, onUpdate: setY, onDone: () => (phase.current = 'open') });
  };

  const dragHandlers = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp };

  return (
    <div className={styles.overlay} onKeyDown={onKeyDown}>
      <div className={styles.scrim} ref={scrimRef} onClick={onDismiss} aria-hidden="true" />
      <section
        ref={panelRef}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className={styles.grab} aria-hidden="true" {...dragHandlers}>
          <span className={styles.handle} />
        </div>
        <header className={styles.sheetHead} {...dragHandlers}>
          {header}
        </header>
        <div className={styles.sheetBody}>{children}</div>
        <footer className={styles.sheetFoot}>{footer}</footer>
      </section>
    </div>
  );
};
