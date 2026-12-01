/* eslint-disable @rushstack/no-new-null -- SharePoint REST returns null for empty fields */
import { IPerson, IProject, PHASES, ProjectPhase, ProjectStatus, STATUS_KEYS, STATUS_META, UNASSIGNED } from './IProject';

/** The shape of a Projects list item as SharePoint REST returns it (Owner and Editor expanded). */
export interface IProjectListItem {
  Id: number;
  Title: string;
  ProjectCode?: string | null;
  Summary?: string | null;
  Status?: string | null;
  Phase?: string | null;
  Department?: string | null;
  Owner?: { Id?: number; Title?: string; EMail?: string } | null;
  StartDate?: string | null;
  DueDate?: string | null;
  PercentComplete?: number | null;
  Modified: string;
  Editor?: { Id?: number; Title?: string; EMail?: string } | null;
  'odata.etag'?: string;
  '@odata.etag'?: string;
  __metadata?: { etag?: string };
}

/** List choice text ("On track") to the typed key ("OnTrack"). Unknown text falls back to On track. */
export function statusFromChoice(choice: string | null | undefined): ProjectStatus {
  const text = (choice || '').trim().toLowerCase();
  for (const key of STATUS_KEYS) {
    if (STATUS_META[key].label.toLowerCase() === text || key.toLowerCase() === text) return key;
  }
  return 'OnTrack';
}

export function statusToChoice(status: ProjectStatus): string {
  return STATUS_META[status].label;
}

export function phaseFromChoice(choice: string | null | undefined): ProjectPhase {
  const text = (choice || '').trim().toLowerCase();
  return PHASES.filter((p) => p.toLowerCase() === text)[0] || 'Discovery';
}

export function personFromField(field: IProjectListItem['Owner']): IPerson {
  if (!field || !field.Title) return UNASSIGNED;
  return { id: field.Id || 0, displayName: field.Title, email: field.EMail || '' };
}

/** SharePoint date-only fields arrive as UTC midnight ISO strings. Keep the calendar day, not the instant. */
export function dateOnly(iso: string | null | undefined): Date {
  if (!iso) return new Date(NaN);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return new Date(iso);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function clampPercent(n: number | null | undefined): number {
  const v = Number(n);
  if (!isFinite(v)) return 0;
  // SharePoint "percentage" number columns store 0.62 for 62 %. Accept both.
  const pct = v > 0 && v <= 1 && !Number.isInteger(v) ? v * 100 : v;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

/** The item's version tag, or '' when the response carried none. Never '*': that would save over anyone's change. */
export function etagOf(item: IProjectListItem): string {
  return item['odata.etag'] || item['@odata.etag'] || (item.__metadata && item.__metadata.etag) || '';
}

/**
 * Guards a save. Without an ETag the If-Match check can't catch a colleague's edit, so the save
 * stops instead of quietly overwriting. A refresh loads the item again with its tag.
 */
export function requireEtag(etag: string | undefined): string {
  if (!etag || etag === '*') {
    throw new Error('This project loaded without a version tag, so the save was stopped rather than risk overwriting a colleague\'s change. Refresh and try again.');
  }
  return etag;
}

export function mapListItem(item: IProjectListItem, followedIds: Set<number>, listUrl?: string): IProject {
  return {
    id: item.Id,
    code: item.ProjectCode || `#${item.Id}`,
    title: item.Title || '(Untitled project)',
    summary: item.Summary || '',
    status: statusFromChoice(item.Status),
    phase: phaseFromChoice(item.Phase),
    department: item.Department || '',
    owner: personFromField(item.Owner),
    startDate: dateOnly(item.StartDate),
    dueDate: dateOnly(item.DueDate),
    percentComplete: clampPercent(item.PercentComplete),
    modified: new Date(item.Modified),
    modifiedBy: personFromField(item.Editor),
    etag: etagOf(item),
    isFollowing: followedIds.has(item.Id),
    url: listUrl ? `${listUrl}/DispForm.aspx?ID=${item.Id}` : undefined
  };
}
