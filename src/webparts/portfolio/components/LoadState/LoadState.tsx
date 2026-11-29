import * as React from 'react';
import {
  Button,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  Skeleton,
  SkeletonItem,
  Spinner
} from '@fluentui/react-components';
import { ILoadError } from '../../state/dataMachine';
import { useMotionPrefs } from '../../hooks/useMedia';
import { enter } from '../../motion/animate';
import styles from './LoadState.module.scss';

export type LoadStateKind = 'skeleton' | 'empty' | 'noMatch' | 'error' | 'throttled' | 'partial';

function useEnter<T extends HTMLElement>(): React.RefObject<T> {
  const ref = React.useRef<T>(null);
  const { reduced } = useMotionPrefs();
  React.useEffect(() => enter(ref.current, reduced), [reduced]);
  return ref;
}

export const SkeletonGrid: React.FC<{ count: number }> = ({ count }) => {
  const ref = useEnter<HTMLDivElement>();
  return (
    <div className={styles.skeletonGrid} ref={ref} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={styles.skeletonCard} animation="wave">
          <div className={styles.row}>
            <SkeletonItem size={12} className={styles.w40} />
            <SkeletonItem size={20} className={styles.chip} />
          </div>
          <SkeletonItem size={16} className={styles.w80} />
          <SkeletonItem size={12} />
          <SkeletonItem size={12} className={styles.w60} />
          <SkeletonItem size={8} />
          <div className={styles.row}>
            <SkeletonItem shape="circle" size={24} />
            <SkeletonItem size={12} className={styles.w40} />
            <SkeletonItem shape="square" size={24} />
          </div>
        </Skeleton>
      ))}
    </div>
  );
};

const Illustration: React.FC<{ kind: 'empty' | 'noMatch' | 'error' }> = ({ kind }) => (
  <svg className={styles.illo} viewBox="0 0 96 72" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    {kind !== 'noMatch' && (
      <>
        <rect x={10} y={14} width={56} height={44} rx={6} />
        <path d="M10 26h56" />
      </>
    )}
    {kind === 'empty' && (
      <g className={styles.accent}>
        <path d="M24 38h20M24 46h12" strokeLinecap="round" />
        <circle cx={70} cy={48} r={10} />
        <path d="M77 55l8 8" strokeLinecap="round" />
      </g>
    )}
    {kind === 'noMatch' && (
      <>
        <g className={styles.accent}>
          <circle cx={42} cy={32} r={16} />
          <path d="M54 44l12 12" strokeLinecap="round" />
        </g>
        <path d="M34 32h16" strokeLinecap="round" />
      </>
    )}
    {kind === 'error' && (
      <g className={styles.bad}>
        <circle cx={70} cy={48} r={11} />
        <path d="M70 42v7M70 54v.5" strokeLinecap="round" />
      </g>
    )}
  </svg>
);

export const EmptyState: React.FC<{ onAdd?: () => void; listTitle: string }> = ({ onAdd, listTitle }) => {
  const ref = useEnter<HTMLDivElement>();
  return (
    <div className={styles.state} ref={ref}>
      <Illustration kind="empty" />
      <h3>No projects yet</h3>
      <p>
        Projects appear here when someone adds them to the <b>{listTitle}</b> list on this site.
      </p>
      {onAdd && (
        <div className={styles.actions}>
          <Button appearance="primary" onClick={onAdd}>
            Add a project
          </Button>
        </div>
      )}
    </div>
  );
};

export interface INoMatchProps {
  query: string;
  statusLabel?: string;
  onClearSearch: () => void;
  onShowAll: () => void;
}

/** Different from empty: the list has projects, the filters hide them all. */
export const NoMatchState: React.FC<INoMatchProps> = ({ query, statusLabel, onClearSearch, onShowAll }) => {
  const ref = useEnter<HTMLDivElement>();
  return (
    <div className={styles.state} ref={ref} role="status">
      <Illustration kind="noMatch" />
      <h3>
        No projects match{query ? ` “${query}”` : ''}
        {statusLabel ? (
          <>
            {' '}
            in <b>{statusLabel}</b>
          </>
        ) : null}
      </h3>
      <p>Try another word, or look across every status.</p>
      <div className={styles.actions}>
        {query && <Button onClick={onClearSearch}>Clear search</Button>}
        {statusLabel && <Button onClick={onShowAll}>Show all statuses</Button>}
      </div>
    </div>
  );
};

export const ErrorState: React.FC<{ error: ILoadError; onRetry: () => void }> = ({ error, onRetry }) => {
  const ref = useEnter<HTMLDivElement>();
  const [copied, setCopied] = React.useState<'idle' | 'ok' | 'fail'>('idle');
  const details = `Projects list · HTTP ${error.status} ${error.message}${error.correlationId ? ` · Correlation ID ${error.correlationId}` : ''}`;
  React.useEffect(() => {
    if (copied === 'idle') return undefined;
    const t = window.setTimeout(() => setCopied('idle'), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);
  const copy = (): void => {
    const clip = navigator.clipboard;
    (clip ? clip.writeText(details) : Promise.reject(new Error('no clipboard'))).then(
      () => setCopied('ok'),
      () => setCopied('fail')
    );
  };
  return (
    <div className={styles.state} ref={ref} role="alert">
      <Illustration kind="error" />
      <h3>Couldn’t load projects</h3>
      <p>
        The Projects list didn’t respond{error.status ? ` (HTTP ${error.status})` : ''}. Nothing on this page changed. Try again in a moment.
      </p>
      <div className={styles.actions}>
        <Button appearance="primary" onClick={onRetry}>
          Try again
        </Button>
        <Button onClick={copy}>{copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Select the ID below' : 'Copy error details'}</Button>
      </div>
      {error.correlationId && <span className={styles.cid}>Correlation ID {error.correlationId}</span>}
    </div>
  );
};

export const ThrottleBar: React.FC<{ seconds: number }> = ({ seconds }) => {
  const ref = useEnter<HTMLDivElement>();
  return (
    <div ref={ref} className={styles.bar}>
      <MessageBar intent="info" politeness="polite">
        <MessageBarBody>
          SharePoint is busy, so the web part is waiting before it asks again. Retrying in <b className={styles.num}>{seconds} s</b>.
        </MessageBarBody>
      </MessageBar>
    </div>
  );
};

export interface IPartialBarProps {
  shown: number;
  total: number;
  status: number;
  retrying: boolean;
  onRetry: () => void;
}

export const PartialBar: React.FC<IPartialBarProps> = ({ shown, total, status, retrying, onRetry }) => {
  const ref = useEnter<HTMLDivElement>();
  return (
    <div ref={ref} className={styles.foot}>
      <MessageBar intent="warning" layout="multiline">
        <MessageBarBody>
          <MessageBarTitle>
            Showing {shown} of {total} projects.
          </MessageBarTitle>
          The rest didn’t load{status ? ` (HTTP ${status})` : ''}, so the counts above may be low.
        </MessageBarBody>
        <MessageBarActions>
          <Button onClick={onRetry} disabled={retrying} icon={retrying ? <Spinner size="extra-tiny" /> : undefined}>
            {retrying ? 'Loading' : 'Try again'}
          </Button>
        </MessageBarActions>
      </MessageBar>
    </div>
  );
};
