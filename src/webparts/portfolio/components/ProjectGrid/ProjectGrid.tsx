import * as React from 'react';
import { IProject } from '../../models/IProject';
import { useMotionPrefs } from '../../hooks/useMedia';
import { CURVE, DURATION, STAGGER_MAX, STAGGER_MS } from '../../motion/tokens';
import styles from './ProjectGrid.module.scss';

export interface IProjectGridProps {
  projects: IProject[];
  renderCard: (project: IProject) => React.ReactNode;
}

interface IRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ILeaving {
  project: IProject;
  rect: IRect;
}

/**
 * CSS Grid of cards with FLIP for layout changes: cards that stay slide from their old spot,
 * new cards fade and rise in with a short stagger, and filtered-out cards are taken out of flow
 * first and then fade, so the reflow and the exit happen together.
 */
export const ProjectGrid: React.FC<IProjectGridProps> = ({ projects, renderCard }) => {
  const { reduced } = useMotionPrefs();
  const gridRef = React.useRef<HTMLDivElement>(null);
  const nodes = React.useRef(new Map<number, HTMLDivElement>());
  const rects = React.useRef(new Map<number, IRect>());
  const lastProjects = React.useRef(new Map<number, IProject>());
  const prevIds = React.useRef<number[] | undefined>(undefined);
  const [leaving, setLeaving] = React.useState<ILeaving[]>([]);
  const ids = projects.map((p) => p.id);
  const key = ids.join(',');

  // Which cards are new this render. Computed in render so the entrance class is on the first paint.
  const prev = prevIds.current;
  const prevSet = new Set(prev || []);
  const someStayed = !!prev && ids.some((id) => prevSet.has(id));
  let enterIndex = 0;
  const enterDelay: Record<number, number> = {};
  ids.forEach((id) => {
    if (!prevSet.has(id)) enterDelay[id] = (someStayed ? DURATION.faster : 0) + Math.min(enterIndex++, STAGGER_MAX) * STAGGER_MS;
  });

  const measure = React.useCallback((): Map<number, IRect> => {
    const out = new Map<number, IRect>();
    const g = gridRef.current;
    if (!g) return out;
    const gr = g.getBoundingClientRect();
    nodes.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      // Relative to the grid, so page scroll between renders doesn't read as movement.
      out.set(id, { left: r.left - gr.left, top: r.top - gr.top, width: r.width, height: r.height });
    });
    return out;
  }, []);

  React.useLayoutEffect(() => {
    const next = measure();
    const before = rects.current;
    if (prev) {
      // FLIP the cards that stayed.
      next.forEach((r, id) => {
        const old = before.get(id);
        const el = nodes.current.get(id);
        if (!old || !el || !prevSet.has(id)) return;
        const dx = old.left - r.left;
        const dy = old.top - r.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        if (reduced) el.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: DURATION.fast });
        else el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: DURATION.slow, easing: CURVE.easyEase });
      });
      // Cards that left keep their last rect and fade out on top.
      const gone = prev.filter((id) => ids.indexOf(id) < 0 && before.has(id) && lastProjects.current.has(id));
      if (gone.length) {
        setLeaving((l) => l.concat(gone.map((id) => ({ project: lastProjects.current.get(id)!, rect: before.get(id)! }))));
      }
    }
    rects.current = next;
    prevIds.current = ids;
    lastProjects.current = new Map(projects.map((p) => [p.id, p] as [number, IProject]));
  }, [key]);

  // Keep rects current when the column count changes, so the next FLIP starts from the right spot.
  React.useEffect(() => {
    const g = gridRef.current;
    if (!g || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      rects.current = measure();
    });
    ro.observe(g);
    return () => ro.disconnect();
  }, [measure]);

  React.useEffect(() => {
    if (!leaving.length) return undefined;
    const t = window.setTimeout(() => setLeaving([]), DURATION.fast + 30);
    return () => window.clearTimeout(t);
  }, [leaving]);

  return (
    <div className={styles.grid} ref={gridRef} role="list">
      {projects.map((p) => (
        <div
          key={p.id}
          role="listitem"
          className={styles.cell}
          data-entering={enterDelay[p.id] !== undefined || undefined}
          style={enterDelay[p.id] !== undefined ? ({ '--delay': `${enterDelay[p.id]}ms` } as React.CSSProperties) : undefined}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.removeAttribute('data-entering');
          }}
          ref={(el) => {
            if (el) nodes.current.set(p.id, el);
            else nodes.current.delete(p.id);
          }}
        >
          {renderCard(p)}
        </div>
      ))}
      {leaving.filter((l) => ids.indexOf(l.project.id) < 0).map(({ project, rect }) => (
        <div
          key={`leaving-${project.id}`}
          className={styles.leaving}
          aria-hidden="true"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        >
          {renderCard(project)}
        </div>
      ))}
    </div>
  );
};
