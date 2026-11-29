export interface IFollowState {
  /** Projects whose follow change is on its way to SharePoint. */
  pending: number[];
  /** Bumped on each rollback, so the star can shake again for the same project. */
  rolledBack?: { id: number; n: number };
}

export type FollowEvent =
  | { type: 'TOGGLE'; id: number }
  | { type: 'RESOLVE'; id: number }
  | { type: 'REJECT'; id: number };

export const initialFollowState: IFollowState = { pending: [] };

/** Follow: idle → pending → following or not following; a failure rolls back. */
export function followReducer(state: IFollowState, event: FollowEvent): IFollowState {
  const without = state.pending.filter((id) => id !== event.id);
  switch (event.type) {
    case 'TOGGLE':
      return state.pending.indexOf(event.id) >= 0 ? state : { ...state, pending: state.pending.concat(event.id) };
    case 'RESOLVE':
      return { ...state, pending: without };
    case 'REJECT':
      return { pending: without, rolledBack: { id: event.id, n: (state.rolledBack ? state.rolledBack.n : 0) + 1 } };
    default:
      return state;
  }
}
