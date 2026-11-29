import { MockPortfolioService } from './MockPortfolioService';
import { ConflictError, RequestError, ThrottledError } from './IPortfolioService';
import { IProject } from '../models/IProject';

async function collect(svc: MockPortfolioService, pageSize: number): Promise<IProject[][]> {
  const pages: IProject[][] = [];
  for await (const page of svc.pages(pageSize, new AbortController().signal)) pages.push(page);
  return pages;
}

describe('MockPortfolioService', () => {
  it('streams 30 projects in pages', async () => {
    const svc = new MockPortfolioService({ latencyScale: 0 });
    const pages = await collect(svc, 12);
    expect(pages.map((p) => p.length)).toEqual([12, 12, 6]);
    expect(await svc.getItemCount()).toBe(30);
  });

  it('throttles once with Retry-After, then answers', async () => {
    const svc = new MockPortfolioService({ scenario: 'throttled', latencyScale: 0 });
    await expect(collect(svc, 12)).rejects.toBeInstanceOf(ThrottledError);
    expect((await collect(svc, 12)).length).toBe(3);
  });

  it('fails a later page in partial mode', async () => {
    const svc = new MockPortfolioService({ scenario: 'partial', latencyScale: 0 });
    const seen: number[] = [];
    try {
      for await (const page of svc.pages(12, new AbortController().signal)) seen.push(page.length);
    } catch (e) {
      expect(e).toBeInstanceOf(RequestError);
    }
    expect(seen).toEqual([12, 12]);
  });

  it('guards saves with the ETag', async () => {
    const svc = new MockPortfolioService({ latencyScale: 0 });
    const res = await svc.setStatus(1, 'AtRisk', '"1"');
    expect(res.etag).toBe('"2"');
    await expect(svc.setStatus(1, 'OffTrack', '"1"')).rejects.toBeInstanceOf(ConflictError);
  });

  it('conflicts once in conflict mode, then accepts the overwrite with their ETag', async () => {
    const svc = new MockPortfolioService({ saves: 'conflict', latencyScale: 0 });
    let conflict: ConflictError | undefined;
    try {
      await svc.setStatus(9, 'OffTrack', '"1"');
    } catch (e) {
      conflict = e as ConflictError;
    }
    expect(conflict).toBeInstanceOf(ConflictError);
    expect(conflict!.by.displayName).toBe('Mei Lin');
    const res = await svc.setStatus(9, 'OffTrack', conflict!.theirEtag);
    expect(res.modifiedBy.displayName).toBe('Daniel Okafor');
  });

  it('stops when aborted', async () => {
    const svc = new MockPortfolioService({ latencyScale: 0 });
    const ac = new AbortController();
    ac.abort();
    await expect(svc.pages(12, ac.signal)[Symbol.asyncIterator]().next()).rejects.toMatchObject({ name: 'AbortError' });
  });
});
