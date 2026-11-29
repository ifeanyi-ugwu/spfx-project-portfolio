export type ProjectStatus = 'OnTrack' | 'AtRisk' | 'OffTrack' | 'Complete';
export type ProjectPhase = 'Discovery' | 'Build' | 'Pilot' | 'Live';
export type StatusFilterValue = ProjectStatus | 'All';
export type SortKey = 'due' | 'updated' | 'name';

export interface IPerson {
  id: number;
  displayName: string;
  email: string;
}

export interface IProject {
  id: number;
  code: string;
  title: string;
  summary: string;
  status: ProjectStatus;
  phase: ProjectPhase;
  department: string;
  owner: IPerson;
  startDate: Date;
  dueDate: Date;
  /** 0 to 100 */
  percentComplete: number;
  modified: Date;
  modifiedBy: IPerson;
  /** odata.etag, sent as If-Match on save */
  etag: string;
  isFollowing: boolean;
  /** Link to the item's display form, when the source has one */
  url?: string;
}

export const STATUS_KEYS: ProjectStatus[] = ['OnTrack', 'AtRisk', 'OffTrack', 'Complete'];
export const PHASES: ProjectPhase[] = ['Discovery', 'Build', 'Pilot', 'Live'];

export type StatusTone = 'success' | 'warning' | 'danger' | 'brand';

export const STATUS_META: Record<ProjectStatus, { label: string; tone: StatusTone }> = {
  OnTrack: { label: 'On track', tone: 'success' },
  AtRisk: { label: 'At risk', tone: 'warning' },
  OffTrack: { label: 'Off track', tone: 'danger' },
  Complete: { label: 'Complete', tone: 'brand' }
};

export const UNASSIGNED: IPerson = { id: 0, displayName: 'Unassigned', email: '' };

export function samePerson(a: IPerson | undefined, b: IPerson | undefined): boolean {
  if (!a || !b || !a.email || !b.email) return false;
  return a.email.toLowerCase() === b.email.toLowerCase();
}
