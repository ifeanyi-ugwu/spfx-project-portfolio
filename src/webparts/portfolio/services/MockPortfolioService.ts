import { IProject, ProjectStatus } from '../models/IProject';
import { buildMockProjects, MOCK_CURRENT_USER, mockPerson } from './mockData';
import { ConflictError, IPortfolioService, ISaveResult, RequestError, ThrottledError } from './IPortfolioService';

export type MockScenario = 'normal' | 'slow' | 'empty' | 'error' | 'partial' | 'throttled';
export type MockSaves = 'succeed' | 'fail' | 'conflict';

export interface IMockOptions {
  scenario?: MockScenario;
  saves?: MockSaves;
  /** Multiplies every fake delay. 0 makes the service answer straight away (used by tests). */
  latencyScale?: number;
  now?: Date;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      reject(abortError());
      return;
    }
    let t: ReturnType<typeof setTimeout> | undefined = undefined;
    const onAbort = (): void => {
      clearTimeout(t);
      reject(abortError());
    };
    t = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort);
  });
}

function abortError(): Error {
  const e = new Error('Aborted');
  e.name = 'AbortError';
  return e;
}

/**
 * Stands in for the Projects list while there's no tenant. Every failure the real service can raise
 * (429, a page failing mid-stream, a 412 on save) can be switched on from the property pane.
 */
export class MockPortfolioService implements IPortfolioService {
  public readonly currentUser = MOCK_CURRENT_USER;
  private readonly _rows: IProject[];
  private readonly _scenario: MockScenario;
  private readonly _saves: MockSaves;
  private readonly _scale: number;
  /** Each scenario's fault fires once, so Try again works, like a real transient failure. */
  private _faultSpent = false;
  private _etags: Record<number, number> = {};
  /** In conflict mode each project conflicts once, so "Save mine" then goes through. */
  private _conflicted = new Set<number>();

  public constructor(options: IMockOptions = {}) {
    this._scenario = options.scenario || 'normal';
    this._saves = options.saves || 'succeed';
    this._scale = options.latencyScale === undefined ? 1 : options.latencyScale;
    this._rows = buildMockProjects(options.now);
    this._rows.forEach((p) => (this._etags[p.id] = 1));
  }

  public async getItemCount(signal?: AbortSignal): Promise<number> {
    await delay(120 * this._scale, signal);
    return this._scenario === 'empty' ? 0 : this._rows.length;
  }

  public pages(pageSize: number, signal: AbortSignal): AsyncIterable<IProject[]> {
    const self = this;
    const total = this._scenario === 'empty' ? 0 : this._rows.length;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    return {
      [Symbol.asyncIterator](): AsyncIterator<IProject[]> {
        let page = 0;
        return {
          async next(): Promise<IteratorResult<IProject[]>> {
            if (page >= pageCount) return { done: true, value: undefined };
            const slow = self._scenario === 'slow';
            await delay((page === 0 ? (slow ? 2600 : 650) : slow ? 1300 : 450) * self._scale, signal);
            if (!self._faultSpent) {
              if (self._scenario === 'error' && page === 0) {
                self._faultSpent = true;
                throw new RequestError(503, 'Service Unavailable', '8f2c41a0-5d3e-4b7a-9c11-2e6f0d4b7a35');
              }
              if (self._scenario === 'throttled' && page === 0) {
                self._faultSpent = true;
                throw new ThrottledError(3);
              }
              if (self._scenario === 'partial' && page === Math.min(2, pageCount - 1) && page > 0) {
                self._faultSpent = true;
                throw new RequestError(500, 'Internal Server Error', '3b9e07c2-71aa-4f0e-8d5c-a41f6e2c9d10');
              }
            }
            const items = self._rows.slice(page * pageSize, page * pageSize + pageSize).map((p) => ({
              ...p,
              etag: `"${self._etags[p.id]}"`
            }));
            page++;
            return { done: false, value: items };
          }
        };
      }
    };
  }

  public async setStatus(id: number, status: ProjectStatus, etag: string): Promise<ISaveResult> {
    const row = this._find(id);
    await delay((this._saves === 'fail' ? 1000 : 750) * this._scale);
    if (this._saves === 'fail') throw new RequestError(503, 'Service Unavailable');
    const current = `"${this._etags[id]}"`;
    if (this._saves === 'conflict' && etag === current && !this._conflicted.has(id)) {
      this._conflicted.add(id);
      // Pretend Mei Lin saved a different status a moment before us.
      const theirs: ProjectStatus = status === 'OffTrack' ? 'AtRisk' : 'OffTrack';
      this._etags[id]++;
      row.status = theirs;
      row.modifiedBy = mockPerson('ml');
      row.modified = new Date(Date.now() - 2 * 60e3);
      throw new ConflictError(theirs, `"${this._etags[id]}"`, row.modifiedBy, row.modified);
    }
    if (etag !== current && etag !== '*') {
      throw new ConflictError(row.status, current, row.modifiedBy, row.modified);
    }
    this._etags[id]++;
    row.status = status;
    row.modified = new Date();
    row.modifiedBy = this.currentUser;
    return { etag: `"${this._etags[id]}"`, modified: row.modified, modifiedBy: row.modifiedBy };
  }

  public async setFollowing(id: number, following: boolean): Promise<void> {
    const row = this._find(id);
    await delay((this._saves === 'fail' ? 900 : 500) * this._scale);
    if (this._saves === 'fail') throw new RequestError(503, 'Service Unavailable');
    row.isFollowing = following;
  }

  private _find(id: number): IProject {
    const row = this._rows.filter((p) => p.id === id)[0];
    if (!row) throw new RequestError(404, `Item ${id} not found`);
    return row;
  }
}
