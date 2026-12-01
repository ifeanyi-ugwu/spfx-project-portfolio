import { clampPercent, dateOnly, etagOf, mapListItem, requireEtag, statusFromChoice, statusToChoice } from './mappers';
import { dueInfo } from '../utils/format';
import { rubberBand, shouldDismiss, releaseVelocity } from '../motion/gesture';
import { springCurve } from '../motion/spring';
import { SPRING } from '../motion/tokens';

describe('mappers', () => {
  it('maps list choice text to typed status and back', () => {
    expect(statusFromChoice('At risk')).toBe('AtRisk');
    expect(statusFromChoice('off track')).toBe('OffTrack');
    expect(statusFromChoice(undefined)).toBe('OnTrack');
    expect(statusToChoice('Complete')).toBe('Complete');
  });

  it('keeps the calendar day of a date-only field', () => {
    const d = dateOnly('2027-02-15T00:00:00Z');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 1, 15]);
  });

  it('accepts 0 to 1 and 0 to 100 percentages', () => {
    expect(clampPercent(0.62)).toBe(62);
    expect(clampPercent(62)).toBe(62);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(undefined)).toBe(0);
  });

  it('maps a REST item to IProject', () => {
    const p = mapListItem(
      {
        Id: 7,
        Title: 'Policy acknowledgement tracker',
        ProjectCode: 'DTO-007',
        Summary: 'Staff confirm…',
        Status: 'At risk',
        Phase: 'Build',
        Department: 'People',
        Owner: { Id: 3, Title: 'Priya Raman', EMail: 'priya.raman@contoso.com' },
        StartDate: '2026-08-01T00:00:00Z',
        DueDate: '2026-12-12T00:00:00Z',
        PercentComplete: 0.7,
        Modified: '2026-11-27T10:00:00Z',
        Editor: { Id: 3, Title: 'Priya Raman', EMail: 'priya.raman@contoso.com' },
        'odata.etag': '"5"'
      },
      new Set([7]),
      '/sites/dto/Lists/Projects'
    );
    expect(p).toMatchObject({ id: 7, status: 'AtRisk', phase: 'Build', percentComplete: 70, etag: '"5"', isFollowing: true });
    expect(p.owner.displayName).toBe('Priya Raman');
    expect(p.url).toBe('/sites/dto/Lists/Projects/DispForm.aspx?ID=7');
  });

  it('never falls back to the overwrite-anything ETag', () => {
    expect(etagOf({ Id: 1, Title: 'x', Modified: '2026-11-27T10:00:00Z' })).toBe('');
    expect(() => requireEtag('')).toThrow(/version tag/);
    expect(() => requireEtag('*')).toThrow(/version tag/);
    expect(requireEtag('"5"')).toBe('"5"');
  });

  it('shows an unassigned owner rather than crashing', () => {
    const p = mapListItem({ Id: 1, Title: 'x', Modified: '2026-11-27T10:00:00Z', Owner: null }, new Set());
    expect(p.owner.displayName).toBe('Unassigned');
  });
});

describe('dueInfo', () => {
  const now = new Date(2026, 10, 28, 9);
  it('warns two weeks out and flags overdue', () => {
    expect(dueInfo({ status: 'OnTrack', dueDate: new Date(2026, 11, 1) }, now)).toEqual({ tone: 'warning', text: 'Due in 3 days' });
    expect(dueInfo({ status: 'OnTrack', dueDate: new Date(2026, 10, 27) }, now)).toEqual({ tone: 'danger', text: '1 day overdue' });
    expect(dueInfo({ status: 'OnTrack', dueDate: new Date(2026, 10, 28) }, now).text).toBe('Due today');
    expect(dueInfo({ status: 'Complete', dueDate: new Date(2026, 9, 30) }, now).tone).toBeUndefined();
  });
});

describe('motion', () => {
  it('the sheet dismisses past 30% or faster than 900 px/s', () => {
    expect(shouldDismiss(200, 600, 0)).toBe(true);
    expect(shouldDismiss(100, 600, 950)).toBe(true);
    expect(shouldDismiss(100, 600, 300)).toBe(false);
  });

  it('rubber-bands above the top and stops at 40 px', () => {
    expect(rubberBand(50)).toBe(50);
    expect(rubberBand(-10)).toBeLessThan(0);
    expect(rubberBand(-10)).toBeGreaterThan(-10);
    expect(rubberBand(-10000)).toBe(-40);
  });

  it('reads release velocity from samples', () => {
    expect(releaseVelocity([[0, 0], [100, 100]])).toBe(1000);
    expect(releaseVelocity([[0, 0]])).toBe(0);
  });

  it('the snappy spring overshoots slightly and settles near 350 ms', () => {
    const c = springCurve(SPRING.snappy);
    const peak = Math.max(...c.points.map((p) => p[1]));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.1);
    expect(c.ms).toBeGreaterThan(200);
    expect(c.ms).toBeLessThan(500);
    expect(c.easing.indexOf('linear(')).toBe(0);
  });

  it('the sheet spring does not bounce', () => {
    const peak = Math.max(...springCurve(SPRING.sheet).points.map((p) => p[1]));
    expect(peak).toBeLessThan(1.01);
  });
});
