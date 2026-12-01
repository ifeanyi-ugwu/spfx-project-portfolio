import { SPFI } from '@pnp/sp';
import '@pnp/sp/webs';
import '@pnp/sp/lists';
import '@pnp/sp/items';
import '@pnp/sp/site-users/web';
import { IPerson, IProject, ProjectStatus } from '../models/IProject';
import { IProjectListItem, mapListItem, personFromField, statusFromChoice, statusToChoice, etagOf, requireEtag } from '../models/mappers';
import { ConflictError, IPortfolioService, ISaveResult, RequestError, ThrottledError } from './IPortfolioService';

const SELECT = [
  'Id', 'Title', 'ProjectCode', 'Summary', 'Status', 'Phase', 'Department',
  'StartDate', 'DueDate', 'PercentComplete', 'Modified',
  'Owner/Id', 'Owner/Title', 'Owner/EMail', 'Editor/Id', 'Editor/Title', 'Editor/EMail'
];

export interface IPortfolioServiceOptions {
  listTitle: string;
  followsListTitle: string;
  currentUser: IPerson;
}

interface IHttpLikeError {
  status?: number;
  message?: string;
  // eslint-disable-next-line @rushstack/no-new-null -- the Fetch API's Headers.get
  response?: { headers?: { get(name: string): string | null } };
  isHttpRequestError?: boolean;
}

/** Turns PnPjs's HttpRequestError into the typed errors the UI understands. */
export function toServiceError(err: unknown): Error {
  const e = err as IHttpLikeError;
  if (!e || typeof e !== 'object' || typeof e.status !== 'number') return err as Error;
  const headers = e.response && e.response.headers;
  if (e.status === 429 || (e.status === 503 && headers && headers.get('Retry-After'))) {
    const seconds = parseInt((headers && headers.get('Retry-After')) || '', 10);
    return new ThrottledError(isFinite(seconds) && seconds > 0 ? seconds : 5);
  }
  const correlationId = (headers && headers.get('sprequestguid')) || undefined;
  return new RequestError(e.status, e.message || `HTTP ${e.status}`, correlationId);
}

/**
 * Reads and writes the Projects and ProjectFollows lists with PnPjs.
 * The web part passes in an SPFI that uses BrowserFetch (no silent retries), so a 429 reaches the UI
 * and the person sees the Retry-After countdown instead of a frozen skeleton.
 */
export class PortfolioService implements IPortfolioService {
  public newItemUrl?: string;
  private _followedIds: Set<number> | undefined;
  private _followItemIds: Record<number, number> = {};
  private _listUrl: string | undefined;

  public constructor(private readonly _sp: SPFI, private readonly _opts: IPortfolioServiceOptions) {}

  private get _list(): ReturnType<SPFI['web']['lists']['getByTitle']> {
    return this._sp.web.lists.getByTitle(this._opts.listTitle);
  }

  private get _follows(): ReturnType<SPFI['web']['lists']['getByTitle']> {
    return this._sp.web.lists.getByTitle(this._opts.followsListTitle);
  }

  public async getItemCount(): Promise<number> {
    try {
      const info = await this._list.select('ItemCount', 'RootFolder/ServerRelativeUrl').expand('RootFolder')();
      const root = (info as unknown as { RootFolder?: { ServerRelativeUrl?: string } }).RootFolder;
      if (root && root.ServerRelativeUrl) {
        this._listUrl = root.ServerRelativeUrl;
        this.newItemUrl = `${root.ServerRelativeUrl}/NewForm.aspx`;
      }
      return (info as unknown as { ItemCount: number }).ItemCount;
    } catch (err) {
      throw toServiceError(err);
    }
  }

  public pages(pageSize: number, signal: AbortSignal): AsyncIterable<IProject[]> {
    const self = this;
    return {
      [Symbol.asyncIterator](): AsyncIterator<IProject[]> {
        let source: AsyncIterator<IProjectListItem[]> | undefined;
        return {
          async next(): Promise<IteratorResult<IProject[]>> {
            if (signal.aborted) return { done: true, value: undefined };
            try {
              const followed = await self._loadFollowed();
              if (!source) {
                source = self._list.items
                  .select(...SELECT)
                  .expand('Owner', 'Editor')
                  .orderBy('DueDate', true)
                  .top(pageSize)
                  [Symbol.asyncIterator]() as AsyncIterator<IProjectListItem[]>;
              }
              const r = await source.next();
              if (r.done) return { done: true, value: undefined };
              return { done: false, value: r.value.map((it) => mapListItem(it, followed, self._listUrl)) };
            } catch (err) {
              throw toServiceError(err);
            }
          }
        };
      }
    };
  }

  public async setStatus(id: number, status: ProjectStatus, etag: string): Promise<ISaveResult> {
    const ifMatch = requireEtag(etag);
    const item = this._list.items.getById(id);
    try {
      await item.update({ Status: statusToChoice(status) }, ifMatch);
    } catch (err) {
      if ((err as IHttpLikeError).status === 412) {
        const now = await item.select('Status', 'Modified', 'Editor/Id', 'Editor/Title', 'Editor/EMail').expand('Editor')<IProjectListItem>();
        throw new ConflictError(statusFromChoice(now.Status), etagOf(now), personFromField(now.Editor), new Date(now.Modified));
      }
      throw toServiceError(err);
    }
    const saved = await item.select('Modified', 'Editor/Id', 'Editor/Title', 'Editor/EMail').expand('Editor')<IProjectListItem>();
    return { etag: etagOf(saved), modified: new Date(saved.Modified), modifiedBy: personFromField(saved.Editor) };
  }

  public async setFollowing(id: number, following: boolean): Promise<void> {
    try {
      const followed = await this._loadFollowed();
      if (following && !followed.has(id)) {
        const added = await this._follows.items.add({ Title: String(id), ProjectId: id });
        const newId = (added as { Id?: number; data?: { Id?: number } }).Id || ((added as { data?: { Id?: number } }).data || {}).Id;
        if (newId) this._followItemIds[id] = newId;
        followed.add(id);
      } else if (!following && followed.has(id)) {
        const rowId = this._followItemIds[id];
        if (rowId) await this._follows.items.getById(rowId).delete();
        followed.delete(id);
        delete this._followItemIds[id];
      }
    } catch (err) {
      throw toServiceError(err);
    }
  }

  private async _loadFollowed(): Promise<Set<number>> {
    if (this._followedIds) return this._followedIds;
    const me = await this._sp.web.currentUser.select('Id')();
    const rows = await this._follows.items.select('Id', 'ProjectId').filter(`AuthorId eq ${me.Id}`).top(5000)<{ Id: number; ProjectId: number }[]>();
    this._followedIds = new Set<number>();
    rows.forEach((r) => {
      this._followedIds!.add(r.ProjectId);
      this._followItemIds[r.ProjectId] = r.Id;
    });
    return this._followedIds;
  }
}
