import { IProject, StatusTone } from '../models/IProject';

const DAY = 864e5;
const fmtDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const fmtFull = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDay = (d: Date): string => (isNaN(d.getTime()) ? 'No date' : fmtDay.format(d));
export const formatFull = (d: Date): string => (isNaN(d.getTime()) ? 'No date' : fmtFull.format(d));

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export interface IDueInfo {
  tone?: Extract<StatusTone, 'warning' | 'danger'>;
  text: string;
}

/** "3 days overdue" in red, "Due in 5 days" in amber up to two weeks out, then a plain date. */
export function dueInfo(p: Pick<IProject, 'status' | 'dueDate'>, now: Date = new Date()): IDueInfo {
  if (isNaN(p.dueDate.getTime())) return { text: 'No due date' };
  if (p.status === 'Complete') return { text: `Delivered ${formatDay(p.dueDate)}` };
  const days = Math.round((startOfDay(p.dueDate) - startOfDay(now)) / DAY);
  if (days < 0) return { tone: 'danger', text: `${plural(-days, 'day')} overdue` };
  if (days === 0) return { tone: 'warning', text: 'Due today' };
  if (days <= 14) return { tone: 'warning', text: `Due in ${plural(days, 'day')}` };
  return { text: `Due ${formatDay(p.dueDate)}` };
}

export function timeAgo(d: Date, now: Date = new Date()): string {
  const mins = Math.round((now.getTime() - d.getTime()) / 60e3);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${plural(mins, 'minute')} ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${plural(hrs, 'hour')} ago`;
  return `${plural(Math.round(hrs / 24), 'day')} ago`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function haptic(pattern: number | number[] = 8): void {
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* iOS WebViews have no vibration API; the visual spring carries the feel there. */
  }
}
