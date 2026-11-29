import { followReducer, initialFollowState } from './followMachine';
import { countByStatus, matchesQuery, visibleProjects } from './view';
import { buildMockProjects } from '../services/mockData';

const all = buildMockProjects(new Date(2026, 10, 28));

describe('followMachine', () => {
  it('tracks pending toggles and ignores a second tap while pending', () => {
    let s = followReducer(initialFollowState, { type: 'TOGGLE', id: 4 });
    expect(followReducer(s, { type: 'TOGGLE', id: 4 })).toBe(s);
    s = followReducer(s, { type: 'RESOLVE', id: 4 });
    expect(s.pending).toEqual([]);
  });

  it('counts rollbacks so the star can shake each time', () => {
    let s = followReducer(initialFollowState, { type: 'TOGGLE', id: 4 });
    s = followReducer(s, { type: 'REJECT', id: 4 });
    expect(s.rolledBack).toEqual({ id: 4, n: 1 });
    s = followReducer(followReducer(s, { type: 'TOGGLE', id: 4 }), { type: 'REJECT', id: 4 });
    expect(s.rolledBack).toEqual({ id: 4, n: 2 });
  });
});

describe('view', () => {
  it('searches title, code, owner, department and summary', () => {
    const p = all[0];
    expect(matchesQuery(p, 'onboarding')).toBe(true);
    expect(matchesQuery(p, 'dto-001')).toBe(true);
    expect(matchesQuery(p, 'okafor')).toBe(true);
    expect(matchesQuery(p, 'digital')).toBe(true);
    expect(matchesQuery(p, 'zzz')).toBe(false);
  });

  it('counts by status and follows the search', () => {
    expect(countByStatus(all, '')).toEqual({ All: 30, OnTrack: 17, AtRisk: 6, OffTrack: 3, Complete: 4 });
    expect(countByStatus(all, 'okafor').All).toBe(4);
  });

  it('sorts open projects first by due date, complete last', () => {
    const list = visibleProjects(all, 'All', '', 'due');
    expect(list[0].code).toBe('DTO-013');
    expect(list.slice(-4).every((p) => p.status === 'Complete')).toBe(true);
  });

  it('filters by status and sorts by name', () => {
    const list = visibleProjects(all, 'AtRisk', '', 'name');
    expect(list).toHaveLength(6);
    expect(list.map((p) => p.title)).toEqual(list.map((p) => p.title).slice().sort((a, b) => a.localeCompare(b)));
  });
});
