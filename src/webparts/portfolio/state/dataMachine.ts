import { IProject } from '../models/IProject';

export type DataPhase =
  | 'idle'
  | 'loading'
  | 'throttled'
  | 'streaming'
  | 'ready'
  | 'partial'
  | 'empty'
  | 'error'
  | 'refreshing';

export interface ILoadError {
  status: number;
  message: string;
  correlationId?: string;
}

export interface IDataState {
  phase: DataPhase;
  projects: IProject[];
  /** Item count from the list. 0 until known. */
  total: number;
  /** Seconds left before a throttled request is sent again. */
  retryIn: number;
  error?: ILoadError;
  loadedAt?: Date;
  /** Ids whose status or progress changed in the last refresh, so the cards can flash. */
  changedIds: number[];
}

export type DataEvent =
  | { type: 'LOAD' }
  | { type: 'TOTAL'; total: number }
  | { type: 'PAGE'; items: IProject[] }
  | { type: 'THROTTLED'; retryAfter: number }
  | { type: 'TICK' }
  | { type: 'RETRY' }
  | { type: 'RETRY_REST' }
  | { type: 'PAGE_FAIL'; error: ILoadError }
  | { type: 'DONE'; at: Date }
  | { type: 'REFRESH' }
  | { type: 'REVALIDATED'; projects: IProject[]; at: Date }
  | { type: 'REFRESH_FAIL'; error: ILoadError }
  | { type: 'PATCH'; id: number; patch: Partial<IProject> };

export const initialDataState: IDataState = { phase: 'idle', projects: [], total: 0, retryIn: 0, changedIds: [] };

function mergeNew(existing: IProject[], items: IProject[]): IProject[] {
  const seen = new Set(existing.map((p) => p.id));
  return existing.concat(items.filter((p) => !seen.has(p.id)));
}

function changed(prev: IProject[], next: IProject[]): number[] {
  const byId = new Map(prev.map((p) => [p.id, p] as [number, IProject]));
  return next
    .filter((n) => {
      const o = byId.get(n.id);
      return !o || o.status !== n.status || o.percentComplete !== n.percentComplete || o.title !== n.title;
    })
    .map((p) => p.id);
}

/**
 * Data load machine. loading → streaming → ready is the happy path. A 429 parks it in throttled
 * with a countdown. A failed first page is error; a failed later page is partial and keeps the cards.
 * Refresh keeps the content on screen (stale while revalidate).
 */
export function dataReducer(state: IDataState, event: DataEvent): IDataState {
  switch (event.type) {
    case 'LOAD':
      return { ...initialDataState, phase: 'loading', total: state.total };
    case 'TOTAL':
      return { ...state, total: event.total };
    case 'PAGE': {
      if (state.phase === 'loading' || state.phase === 'throttled') {
        return { ...state, phase: 'streaming', projects: mergeNew([], event.items), retryIn: 0, error: undefined };
      }
      if (state.phase === 'streaming') {
        return { ...state, projects: mergeNew(state.projects, event.items) };
      }
      return state;
    }
    case 'THROTTLED':
      if (state.phase === 'loading' || state.phase === 'throttled' || state.phase === 'streaming') {
        return { ...state, phase: state.projects.length ? state.phase : 'throttled', retryIn: Math.max(1, Math.round(event.retryAfter)) };
      }
      return state;
    case 'TICK':
      return state.retryIn > 0 ? { ...state, retryIn: state.retryIn - 1 } : state;
    case 'RETRY':
      if (state.phase === 'throttled' || state.phase === 'error') return { ...state, phase: 'loading', retryIn: 0, error: undefined };
      return state;
    case 'RETRY_REST':
      // The error stays until the rest arrives, so the warning bar can show "Loading" in place.
      return state.phase === 'partial' ? { ...state, phase: 'streaming' } : state;
    case 'PAGE_FAIL':
      if (state.phase === 'loading' || state.phase === 'throttled') return { ...state, phase: 'error', error: event.error, retryIn: 0 };
      if (state.phase === 'streaming') return { ...state, phase: 'partial', error: event.error };
      return state;
    case 'DONE':
      if (state.phase !== 'streaming' && state.phase !== 'loading') return state;
      return { ...state, phase: state.projects.length ? 'ready' : 'empty', loadedAt: event.at, error: undefined, total: Math.max(state.total, state.projects.length) };
    case 'REFRESH':
      return state.phase === 'ready' || state.phase === 'partial' ? { ...state, phase: 'refreshing', changedIds: [] } : state;
    case 'REVALIDATED':
      if (state.phase !== 'refreshing') return state;
      return {
        ...state,
        phase: event.projects.length ? 'ready' : 'empty',
        changedIds: changed(state.projects, event.projects),
        projects: event.projects,
        total: event.projects.length,
        loadedAt: event.at,
        error: undefined
      };
    case 'REFRESH_FAIL':
      return state.phase === 'refreshing' ? { ...state, phase: state.projects.length < state.total ? 'partial' : 'ready', error: event.error } : state;
    case 'PATCH':
      return { ...state, projects: state.projects.map((p) => (p.id === event.id ? { ...p, ...event.patch } : p)) };
    default:
      return state;
  }
}

export const isBusy = (phase: DataPhase): boolean => phase === 'loading' || phase === 'throttled' || phase === 'streaming' || phase === 'refreshing';
