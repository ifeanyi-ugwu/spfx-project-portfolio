import * as React from 'react';

/**
 * Press feedback through pointer events and a data-pressed attribute, not :active,
 * because iOS WebViews (the SharePoint app) skip :active without a touch listener.
 * On touch it waits 60 ms and cancels after 8 px of movement, so scrolling never flashes a card.
 */
export function usePress<T extends HTMLElement>(exclude?: string): { onPointerDown: (e: React.PointerEvent<T>) => void } {
  const onPointerDown = React.useCallback(
    (e: React.PointerEvent<T>) => {
      const el = e.currentTarget;
      if (exclude && (e.target as HTMLElement).closest(exclude)) return;
      const x0 = e.clientX;
      const y0 = e.clientY;
      let timer = 0;
      const on = (): void => el.setAttribute('data-pressed', '');
      const listeners: { off?: () => void } = {};
      const move = (ev: PointerEvent): void => {
        if ((Math.abs(ev.clientX - x0) > 8 || Math.abs(ev.clientY - y0) > 8) && listeners.off) listeners.off();
      };
      const off = (): void => {
        window.clearTimeout(timer);
        el.removeAttribute('data-pressed');
        window.removeEventListener('pointerup', off);
        window.removeEventListener('pointercancel', off);
        window.removeEventListener('pointermove', move);
      };
      listeners.off = off;
      if (e.pointerType === 'touch') timer = window.setTimeout(on, 60);
      else on();
      window.addEventListener('pointerup', off);
      window.addEventListener('pointercancel', off);
      window.addEventListener('pointermove', move);
    },
    [exclude]
  );
  return { onPointerDown };
}
