import * as React from 'react';
import { IProject } from '../models/IProject';
import { dataReducer, DataEvent, IDataState, ILoadError, initialDataState } from '../state/dataMachine';
import { IPortfolioService, isAbort, RequestError, ThrottledError } from '../services/IPortfolioService';

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      resolve();
    });
  });
}

export function toLoadError(err: unknown): ILoadError {
  if (err instanceof RequestError) return { status: err.status, message: err.message, correlationId: err.correlationId };
  const e = err as { status?: number; message?: string };
  return { status: typeof e?.status === 'number' ? e.status : 0, message: e?.message || 'The request failed.' };
}

type RunMode = 'load' | 'rest' | 'refresh';

export interface IPortfolioData {
  state: IDataState;
  dispatch: React.Dispatch<DataEvent>;
  reload: () => void;
  retryRest: () => void;
  refresh: () => void;
}

/** Drives the data machine: streams pages, waits out 429s with a countdown, refreshes in the background. */
export function usePortfolioData(service: IPortfolioService, pageSize: number): IPortfolioData {
  const [state, dispatch] = React.useReducer(dataReducer, initialDataState);
  const ctrl = React.useRef<AbortController | undefined>(undefined);

  const run = React.useCallback(
    async (mode: RunMode): Promise<void> => {
      if (ctrl.current) ctrl.current.abort();
      const ac = new AbortController();
      ctrl.current = ac;
      if (mode === 'load') {
        service.getItemCount(ac.signal).then(
          (total) => !ac.signal.aborted && dispatch({ type: 'TOTAL', total }),
          () => undefined
        );
      }
      // A throttled request is retried after Retry-After, as many times as SharePoint asks.
      for (;;) {
        const collected: IProject[] = [];
        try {
          for await (const page of service.pages(pageSize, ac.signal)) {
            if (ac.signal.aborted) return;
            if (mode === 'refresh') collected.push(...page);
            else dispatch({ type: 'PAGE', items: page });
          }
          if (ac.signal.aborted) return;
          dispatch(mode === 'refresh' ? { type: 'REVALIDATED', projects: collected, at: new Date() } : { type: 'DONE', at: new Date() });
          return;
        } catch (err) {
          if (ac.signal.aborted || isAbort(err)) return;
          if (err instanceof ThrottledError) {
            if (mode !== 'refresh') dispatch({ type: 'THROTTLED', retryAfter: err.retryAfterSeconds });
            for (let s = err.retryAfterSeconds; s > 0; s--) {
              await sleep(1000, ac.signal);
              if (ac.signal.aborted) return;
              if (mode !== 'refresh') dispatch({ type: 'TICK' });
            }
            if (mode !== 'refresh') {
              dispatch({ type: 'RETRY' });
              mode = 'rest';
            }
            continue;
          }
          dispatch(mode === 'refresh' ? { type: 'REFRESH_FAIL', error: toLoadError(err) } : { type: 'PAGE_FAIL', error: toLoadError(err) });
          return;
        }
      }
    },
    [service, pageSize]
  );

  const reload = React.useCallback(() => {
    dispatch({ type: 'LOAD' });
    run('load').catch(() => undefined);
  }, [run]);

  const retryRest = React.useCallback(() => {
    dispatch({ type: 'RETRY_REST' });
    run('rest').catch(() => undefined);
  }, [run]);

  const refresh = React.useCallback(() => {
    dispatch({ type: 'REFRESH' });
    run('refresh').catch(() => undefined);
  }, [run]);

  React.useEffect(() => {
    reload();
    return () => {
      if (ctrl.current) ctrl.current.abort();
    };
  }, [reload]);

  return { state, dispatch, reload, retryRest, refresh };
}
