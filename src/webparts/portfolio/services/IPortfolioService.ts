import { IPerson, IProject, ProjectStatus } from '../models/IProject';

export interface ISaveResult {
  etag: string;
  modified: Date;
  modifiedBy: IPerson;
}

export interface IPortfolioService {
  getItemCount(signal?: AbortSignal): Promise<number>;
  /** Yields the list one page at a time, so the first cards render before the rest arrive. */
  pages(pageSize: number, signal: AbortSignal): AsyncIterable<IProject[]>;
  setStatus(id: number, status: ProjectStatus, etag: string): Promise<ISaveResult>;
  setFollowing(id: number, following: boolean): Promise<void>;
  /** Where "Add a project" goes. Undefined when there's no real list. */
  newItemUrl?: string;
}

/** HTTP 429. SharePoint says how long to wait in Retry-After. */
export class ThrottledError extends Error {
  public readonly status: number = 429;
  public constructor(public readonly retryAfterSeconds: number) {
    super(`Throttled. Retry after ${retryAfterSeconds}s.`);
    this.name = 'ThrottledError';
    Object.setPrototypeOf(this, ThrottledError.prototype);
  }
}

/** HTTP 412. Someone saved the item after we read it. Carries what's there now. */
export class ConflictError extends Error {
  public readonly status: number = 412;
  public constructor(
    public readonly theirStatus: ProjectStatus,
    public readonly theirEtag: string,
    public readonly by: IPerson,
    public readonly at: Date
  ) {
    super('Precondition failed: the item changed since it was read.');
    this.name = 'ConflictError';
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}

/** Any other HTTP failure. */
export class RequestError extends Error {
  public constructor(
    public readonly status: number,
    message: string,
    public readonly correlationId?: string
  ) {
    super(message);
    this.name = 'RequestError';
    Object.setPrototypeOf(this, RequestError.prototype);
  }
}

export function isAbort(err: unknown): boolean {
  return !!err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError';
}
