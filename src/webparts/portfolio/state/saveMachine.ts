import { IPerson, ProjectStatus } from '../models/IProject';

export type SaveState =
  | { kind: 'idle' }
  /** `from` is what SharePoint holds, so a failure can roll back to it. */
  | { kind: 'saving'; id: number; to: ProjectStatus; from: ProjectStatus; queued?: ProjectStatus; etag?: string }
  | { kind: 'saved'; id: number }
  | { kind: 'failed'; id: number; tried: ProjectStatus; from: ProjectStatus }
  | { kind: 'conflict'; id: number; mine: ProjectStatus; theirs: ProjectStatus; by: IPerson; at: Date; theirEtag: string };

export type SaveEvent =
  | { type: 'SELECT'; id: number; to: ProjectStatus; from: ProjectStatus }
  | { type: 'RESOLVE'; id: number }
  | { type: 'REJECT'; id: number }
  | { type: 'CONFLICT'; id: number; theirs: ProjectStatus; by: IPerson; at: Date; theirEtag: string }
  | { type: 'RETRY' }
  | { type: 'KEEP_THEIRS' }
  | { type: 'OVERWRITE' }
  | { type: 'TIMEOUT' }
  | { type: 'RESET' };

export const idleSave: SaveState = { kind: 'idle' };

/**
 * Status save machine: idle, saving, saved, failed, conflict.
 * Picking again while a save is in flight queues the newest choice; only that one is sent next.
 */
export function saveReducer(state: SaveState, event: SaveEvent): SaveState {
  switch (event.type) {
    case 'SELECT':
      if (state.kind === 'saving' && state.id === event.id) {
        return event.to === state.to ? { ...state, queued: undefined } : { ...state, queued: event.to };
      }
      if (state.kind === 'conflict' && state.id === event.id) {
        // A new pick while the conflict bar is up means "save this over theirs".
        return { kind: 'saving', id: event.id, to: event.to, from: state.theirs, etag: state.theirEtag };
      }
      if (event.to === event.from && state.kind !== 'failed') return state;
      return { kind: 'saving', id: event.id, to: event.to, from: event.from };
    case 'RESOLVE':
      if (state.kind !== 'saving' || state.id !== event.id) return state;
      if (state.queued && state.queued !== state.to) {
        return { kind: 'saving', id: state.id, to: state.queued, from: state.to };
      }
      return { kind: 'saved', id: state.id };
    case 'REJECT':
      if (state.kind !== 'saving' || state.id !== event.id) return state;
      return { kind: 'failed', id: state.id, tried: state.queued || state.to, from: state.from };
    case 'CONFLICT':
      if (state.kind !== 'saving' || state.id !== event.id) return state;
      return { kind: 'conflict', id: state.id, mine: state.queued || state.to, theirs: event.theirs, by: event.by, at: event.at, theirEtag: event.theirEtag };
    case 'RETRY':
      return state.kind === 'failed' ? { kind: 'saving', id: state.id, to: state.tried, from: state.from } : state;
    case 'KEEP_THEIRS':
      return state.kind === 'conflict' ? idleSave : state;
    case 'OVERWRITE':
      return state.kind === 'conflict'
        ? { kind: 'saving', id: state.id, to: state.mine, from: state.theirs, etag: state.theirEtag }
        : state;
    case 'TIMEOUT':
      return state.kind === 'saved' ? idleSave : state;
    case 'RESET':
      return idleSave;
    default:
      return state;
  }
}
