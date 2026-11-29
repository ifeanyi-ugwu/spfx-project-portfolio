import { idleSave, saveReducer, SaveState } from './saveMachine';
import { IPerson } from '../models/IProject';

const mei: IPerson = { id: 2, displayName: 'Mei Lin', email: 'mei.lin@contoso.com' };
const at = new Date(2026, 10, 28, 9);

describe('saveMachine', () => {
  it('starts saving on a new choice, remembering what SharePoint holds', () => {
    const s = saveReducer(idleSave, { type: 'SELECT', id: 1, to: 'AtRisk', from: 'OnTrack' });
    expect(s).toEqual({ kind: 'saving', id: 1, to: 'AtRisk', from: 'OnTrack' });
  });

  it('ignores picking the status it already has', () => {
    expect(saveReducer(idleSave, { type: 'SELECT', id: 1, to: 'OnTrack', from: 'OnTrack' })).toBe(idleSave);
  });

  it('queues the newest choice while a save is in flight (latest wins)', () => {
    let s: SaveState = saveReducer(idleSave, { type: 'SELECT', id: 1, to: 'AtRisk', from: 'OnTrack' });
    s = saveReducer(s, { type: 'SELECT', id: 1, to: 'OffTrack', from: 'AtRisk' });
    s = saveReducer(s, { type: 'SELECT', id: 1, to: 'Complete', from: 'OffTrack' });
    expect(s).toMatchObject({ kind: 'saving', to: 'AtRisk', queued: 'Complete' });
    // Picking the in-flight value again cancels the queue.
    s = saveReducer(s, { type: 'SELECT', id: 1, to: 'AtRisk', from: 'Complete' });
    expect(s).toMatchObject({ kind: 'saving', to: 'AtRisk', queued: undefined });
  });

  it('sends the queued choice next, then lands on saved', () => {
    let s: SaveState = { kind: 'saving', id: 1, to: 'AtRisk', from: 'OnTrack', queued: 'Complete' };
    s = saveReducer(s, { type: 'RESOLVE', id: 1 });
    expect(s).toEqual({ kind: 'saving', id: 1, to: 'Complete', from: 'AtRisk' });
    s = saveReducer(s, { type: 'RESOLVE', id: 1 });
    expect(s).toEqual({ kind: 'saved', id: 1 });
    expect(saveReducer(s, { type: 'TIMEOUT' })).toBe(idleSave);
  });

  it('fails back to the server value and can retry the latest choice', () => {
    let s: SaveState = { kind: 'saving', id: 1, to: 'AtRisk', from: 'OnTrack', queued: 'OffTrack' };
    s = saveReducer(s, { type: 'REJECT', id: 1 });
    expect(s).toEqual({ kind: 'failed', id: 1, tried: 'OffTrack', from: 'OnTrack' });
    s = saveReducer(s, { type: 'RETRY' });
    expect(s).toEqual({ kind: 'saving', id: 1, to: 'OffTrack', from: 'OnTrack' });
  });

  it('turns a 412 into a conflict that names who changed it', () => {
    let s: SaveState = { kind: 'saving', id: 9, to: 'OffTrack', from: 'OnTrack' };
    s = saveReducer(s, { type: 'CONFLICT', id: 9, theirs: 'AtRisk', by: mei, at, theirEtag: '"3"' });
    expect(s).toEqual({ kind: 'conflict', id: 9, mine: 'OffTrack', theirs: 'AtRisk', by: mei, at, theirEtag: '"3"' });
  });

  it('keeps theirs, or overwrites with their ETag', () => {
    const c: SaveState = { kind: 'conflict', id: 9, mine: 'OffTrack', theirs: 'AtRisk', by: mei, at, theirEtag: '"3"' };
    expect(saveReducer(c, { type: 'KEEP_THEIRS' })).toBe(idleSave);
    expect(saveReducer(c, { type: 'OVERWRITE' })).toEqual({ kind: 'saving', id: 9, to: 'OffTrack', from: 'AtRisk', etag: '"3"' });
  });

  it('ignores results for a different project', () => {
    const s: SaveState = { kind: 'saving', id: 1, to: 'AtRisk', from: 'OnTrack' };
    expect(saveReducer(s, { type: 'RESOLVE', id: 2 })).toBe(s);
    expect(saveReducer(s, { type: 'REJECT', id: 2 })).toBe(s);
  });
});
