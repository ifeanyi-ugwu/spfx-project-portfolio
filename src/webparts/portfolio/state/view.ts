import { IProject, ProjectStatus, SortKey, StatusFilterValue, STATUS_KEYS } from '../models/IProject';

export type StatusCounts = Record<StatusFilterValue, number>;

export function matchesQuery(p: IProject, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [p.title, p.code, p.owner.displayName, p.department, p.summary].join(' ').toLowerCase().indexOf(q) >= 0;
}

const openFirst = (a: IProject, b: IProject): number => Number(a.status === 'Complete') - Number(b.status === 'Complete');

export const SORTS: Record<SortKey, { label: string; compare: (a: IProject, b: IProject) => number }> = {
  due: { label: 'Due soonest (open first)', compare: (a, b) => openFirst(a, b) || a.dueDate.getTime() - b.dueDate.getTime() },
  updated: { label: 'Recently updated', compare: (a, b) => b.modified.getTime() - a.modified.getTime() || a.dueDate.getTime() - b.dueDate.getTime() },
  name: { label: 'Name A to Z', compare: (a, b) => a.title.localeCompare(b.title) }
};

export function visibleProjects(projects: IProject[], status: StatusFilterValue, query: string, sort: SortKey): IProject[] {
  return projects
    .filter((p) => matchesQuery(p, query) && (status === 'All' || p.status === status))
    .sort(SORTS[sort].compare);
}

/** Counts follow the search, so each tab says how many results it would show. */
export function countByStatus(projects: IProject[], query: string): StatusCounts {
  const counts = { All: 0, OnTrack: 0, AtRisk: 0, OffTrack: 0, Complete: 0 } as StatusCounts;
  projects.forEach((p) => {
    if (!matchesQuery(p, query)) return;
    counts.All++;
    counts[p.status as ProjectStatus]++;
  });
  return counts;
}

export { STATUS_KEYS };
