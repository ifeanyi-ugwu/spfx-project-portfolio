import { dataReducer, IDataState, initialDataState } from './dataMachine';
import { buildMockProjects } from '../services/mockData';

const all = buildMockProjects(new Date(2026, 10, 28));
const at = new Date(2026, 10, 28, 9);
const loading = dataReducer(initialDataState, { type: 'LOAD' });

describe('dataMachine', () => {
  it('streams: loading → streaming on the first page, appends later pages, ready on done', () => {
    let s = dataReducer(loading, { type: 'TOTAL', total: 30 });
    s = dataReducer(s, { type: 'PAGE', items: all.slice(0, 12) });
    expect(s.phase).toBe('streaming');
    s = dataReducer(s, { type: 'PAGE', items: all.slice(12, 24) });
    expect(s.projects).toHaveLength(24);
    s = dataReducer(s, { type: 'PAGE', items: all.slice(24) });
    s = dataReducer(s, { type: 'DONE', at });
    expect(s).toMatchObject({ phase: 'ready', total: 30, loadedAt: at });
    expect(s.projects).toHaveLength(30);
  });

  it('is empty when the list has no items', () => {
    expect(dataReducer(loading, { type: 'DONE', at }).phase).toBe('empty');
  });

  it('waits out a 429 with a countdown, then retries', () => {
    let s = dataReducer(loading, { type: 'THROTTLED', retryAfter: 3 });
    expect(s).toMatchObject({ phase: 'throttled', retryIn: 3 });
    s = dataReducer(s, { type: 'TICK' });
    s = dataReducer(s, { type: 'TICK' });
    expect(s.retryIn).toBe(1);
    s = dataReducer(s, { type: 'RETRY' });
    expect(s.phase).toBe('loading');
    s = dataReducer(s, { type: 'PAGE', items: all.slice(0, 12) });
    expect(s.phase).toBe('streaming');
  });

  it('a failed first page is an error; a failed later page is partial and keeps the cards', () => {
    const err = { status: 503, message: 'Service Unavailable' };
    expect(dataReducer(loading, { type: 'PAGE_FAIL', error: err })).toMatchObject({ phase: 'error', error: err });
    let s = dataReducer(loading, { type: 'PAGE', items: all.slice(0, 24) });
    s = dataReducer(s, { type: 'PAGE_FAIL', error: { status: 500, message: 'x' } });
    expect(s.phase).toBe('partial');
    expect(s.projects).toHaveLength(24);
  });

  it('retrying the rest merges without duplicates', () => {
    let s: IDataState = { ...initialDataState, phase: 'partial', projects: all.slice(0, 24), total: 30, error: { status: 500, message: 'x' } };
    s = dataReducer(s, { type: 'RETRY_REST' });
    expect(s.phase).toBe('streaming');
    s = dataReducer(s, { type: 'PAGE', items: all.slice(0, 12) });
    s = dataReducer(s, { type: 'PAGE', items: all.slice(12) });
    s = dataReducer(s, { type: 'DONE', at });
    expect(s.projects).toHaveLength(30);
    expect(s.phase).toBe('ready');
    expect(s.error).toBeUndefined();
  });

  it('refresh keeps content and reports which projects changed', () => {
    const ready: IDataState = { ...initialDataState, phase: 'ready', projects: all, total: 30 };
    let s = dataReducer(ready, { type: 'REFRESH' });
    expect(s.phase).toBe('refreshing');
    expect(s.projects).toBe(all);
    const next = all.map((p) => (p.id === 11 ? { ...p, status: 'OnTrack' as const, percentComplete: 28 } : p));
    s = dataReducer(s, { type: 'REVALIDATED', projects: next, at });
    expect(s.phase).toBe('ready');
    expect(s.changedIds).toEqual([11]);
  });

  it('refresh is ignored while loading', () => {
    expect(dataReducer(loading, { type: 'REFRESH' })).toBe(loading);
  });

  it('patches one project in place', () => {
    const ready: IDataState = { ...initialDataState, phase: 'ready', projects: all, total: 30 };
    const s = dataReducer(ready, { type: 'PATCH', id: 1, patch: { status: 'OffTrack' } });
    expect(s.projects[0].status).toBe('OffTrack');
    expect(s.projects[1]).toBe(all[1]);
  });
});
