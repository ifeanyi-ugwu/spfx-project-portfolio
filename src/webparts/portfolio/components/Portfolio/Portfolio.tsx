import * as React from 'react';
import { ProgressBar, Spinner, Toaster, useId } from '@fluentui/react-components';
import { IPerson, IProject, ProjectStatus, samePerson, SortKey, STATUS_META, StatusFilterValue } from '../../models/IProject';
import { IPortfolioService, ConflictError } from '../../services/IPortfolioService';
import { usePortfolioData } from '../../hooks/usePortfolioData';
import { useDelayedVisibility } from '../../hooks/useTiming';
import { useMotionPrefs } from '../../hooks/useMedia';
import { useToasts } from '../../hooks/useToasts';
import { saveReducer, idleSave } from '../../state/saveMachine';
import { followReducer, initialFollowState } from '../../state/followMachine';
import { countByStatus, visibleProjects } from '../../state/view';
import { isBusy } from '../../state/dataMachine';
import { SPRING_VARS } from '../../motion/animate';
import { haptic, timeAgo } from '../../utils/format';
import { PortfolioToolbar } from '../PortfolioToolbar/PortfolioToolbar';
import { StatusHealthBar } from '../StatusHealthBar/StatusHealthBar';
import { StatusFilter } from '../StatusFilter/StatusFilter';
import { ProjectGrid } from '../ProjectGrid/ProjectGrid';
import { ProjectCard } from '../ProjectCard/ProjectCard';
import { ProjectPanel } from '../ProjectPanel/ProjectPanel';
import { EmptyState, ErrorState, NoMatchState, PartialBar, SkeletonGrid, ThrottleBar } from '../LoadState/LoadState';
import styles from './Portfolio.module.scss';

export interface IPortfolioProps {
  service: IPortfolioService;
  currentUser: IPerson;
  title: string;
  pageSize: number;
  listTitle: string;
  /** Opens a URL (the list item, the new item form). Defaults to window.open. */
  navigate?: (url: string) => void;
}

interface IPanelState {
  id?: number;
  open: boolean;
}

function useWidthBucket(ref: React.RefObject<HTMLElement>): 's' | 'm' | 'l' {
  const [size, setSize] = React.useState<'s' | 'm' | 'l'>('l');
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      setSize(w <= 420 ? 's' : w <= 560 ? 'm' : 'l');
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export const Portfolio: React.FC<IPortfolioProps> = ({ service, currentUser, title, pageSize, listTitle, navigate }) => {
  const prefs = useMotionPrefs();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const size = useWidthBucket(rootRef);
  const toasterId = useId('portfolio-toaster');
  const panelId = useId('portfolio-results');
  const notify = useToasts(toasterId);
  const go = React.useCallback((url: string) => (navigate ? navigate(url) : window.open(url, '_blank', 'noopener')), [navigate]);

  // ---------- data ----------
  const { state: data, dispatch: dataDispatch, reload, retryRest, refresh } = usePortfolioData(service, pageSize);
  const projectsRef = React.useRef<IProject[]>(data.projects);
  projectsRef.current = data.projects;
  const findProject = (id: number | undefined): IProject | undefined => (id === undefined ? undefined : projectsRef.current.filter((p) => p.id === id)[0]);
  const patch = React.useCallback((id: number, change: Partial<IProject>) => dataDispatch({ type: 'PATCH', id, patch: change }), [dataDispatch]);

  // ---------- filter, search, sort ----------
  const [status, setStatus] = React.useState<StatusFilterValue>('All');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState<SortKey>('due');
  const counts = React.useMemo(() => countByStatus(data.projects, query), [data.projects, query]);

  // ---------- panel ----------
  const [panel, setPanel] = React.useState<IPanelState>({ open: false });
  const panelRef = React.useRef(panel);
  panelRef.current = panel;
  const returnFocus = React.useRef<HTMLElement | null>(null);
  /** While the panel is open the grid keeps its order, so a card never vanishes behind it. */
  const [frozenIds, setFrozenIds] = React.useState<number[] | undefined>(undefined);

  const live = React.useMemo(() => visibleProjects(data.projects, status, query, sort), [data.projects, status, query, sort]);
  const shown = React.useMemo(() => {
    if (!frozenIds) return live;
    const byId = new Map(data.projects.map((p) => [p.id, p] as [number, IProject]));
    return frozenIds.map((id) => byId.get(id)).filter((p): p is IProject => !!p);
  }, [frozenIds, live, data.projects]);

  const openPanel = React.useCallback(
    (id: number, from: HTMLElement) => {
      if (panelRef.current.id !== undefined) return;
      returnFocus.current = from;
      setFrozenIds(live.map((p) => p.id));
      setPanel({ id, open: true });
    },
    [live]
  );
  const dismissPanel = React.useCallback(() => setPanel((p) => ({ ...p, open: false })), []);
  const onPanelClosed = React.useCallback(() => {
    setPanel({ open: false });
    setFrozenIds(undefined);
    const el = returnFocus.current;
    if (el && el.isConnected) el.focus({ preventScroll: true });
  }, []);
  const panelShows = (id: number): boolean => panelRef.current.open && panelRef.current.id === id;

  // ---------- status save ----------
  const [save, saveDispatch] = React.useReducer(saveReducer, idleSave);
  const inFlight = React.useRef(false);
  const selectStatusRef = React.useRef<(id: number, to: ProjectStatus) => void>(() => undefined);
  const [statusShake, setStatusShake] = React.useState<Record<number, number>>({});
  const bumpShake = (id: number): void => setStatusShake((s) => ({ ...s, [id]: (s[id] || 0) + 1 }));

  React.useEffect(() => {
    if (save.kind !== 'saving' || inFlight.current) return;
    const p = findProject(save.id);
    if (!p) return;
    const { id, to, from } = save;
    inFlight.current = true;
    service.setStatus(id, to, save.etag || p.etag).then(
      (res) => {
        inFlight.current = false;
        patch(id, { etag: res.etag, modified: res.modified, modifiedBy: res.modifiedBy });
        saveDispatch({ type: 'RESOLVE', id });
        if (!panelShows(id)) notify({ intent: 'success', title: 'Status saved', body: `${p.title} is now ${STATUS_META[to].label}.` });
      },
      (err) => {
        inFlight.current = false;
        haptic([8, 40, 8]);
        if (err instanceof ConflictError) {
          if (panelShows(id)) {
            saveDispatch({ type: 'CONFLICT', id, theirs: err.theirStatus, by: err.by, at: err.at, theirEtag: err.theirEtag });
          } else {
            patch(id, { status: err.theirStatus, etag: err.theirEtag, modifiedBy: err.by, modified: err.at });
            saveDispatch({ type: 'RESET' });
            notify({ intent: 'error', title: `${err.by.displayName} changed ${p.title} first`, body: `It’s now ${STATUS_META[err.theirStatus].label}. Open the project to set it again.` });
          }
          return;
        }
        patch(id, { status: from });
        bumpShake(id);
        saveDispatch({ type: 'REJECT', id });
        if (!panelShows(id)) {
          notify({
            intent: 'error',
            title: `Status for ${p.title} didn’t save`,
            body: `It’s back to ${STATUS_META[from].label}.`,
            action: { label: 'Try again', run: () => selectStatusRef.current(id, to) }
          });
        }
      }
    );
  }, [save]);

  React.useEffect(() => {
    if (save.kind !== 'saved') return undefined;
    const t = window.setTimeout(() => saveDispatch({ type: 'TIMEOUT' }), 2400);
    return () => window.clearTimeout(t);
  }, [save]);

  const onStatusChangeFor = (id: number, to: ProjectStatus): void => {
    const p = findProject(id);
    if (!p) return;
    haptic(8);
    // Optimistic: the badge changes now, before SharePoint answers.
    if (p.status !== to) patch(id, { status: to });
    saveDispatch({ type: 'SELECT', id, to, from: p.status });
  };
  selectStatusRef.current = onStatusChangeFor;

  const onResolveConflict = (keep: 'theirs' | 'mine'): void => {
    if (save.kind !== 'conflict') return;
    if (keep === 'theirs') {
      patch(save.id, { status: save.theirs, etag: save.theirEtag, modifiedBy: save.by, modified: save.at });
      saveDispatch({ type: 'KEEP_THEIRS' });
    } else {
      patch(save.id, { status: save.mine, etag: save.theirEtag });
      saveDispatch({ type: 'OVERWRITE' });
    }
  };

  const onRetrySave = (): void => {
    if (save.kind !== 'failed') return;
    patch(save.id, { status: save.tried });
    saveDispatch({ type: 'RETRY' });
  };

  // ---------- follow ----------
  const [follow, followDispatch] = React.useReducer(followReducer, initialFollowState);
  const followRef = React.useRef(follow);
  followRef.current = follow;
  const toggleFollow = React.useCallback(
    (id: number) => {
      const p = findProject(id);
      if (!p || followRef.current.pending.indexOf(id) >= 0) return;
      const next = !p.isFollowing;
      haptic(8);
      patch(id, { isFollowing: next });
      followDispatch({ type: 'TOGGLE', id });
      service.setFollowing(id, next).then(
        () => followDispatch({ type: 'RESOLVE', id }),
        () => {
          patch(id, { isFollowing: !next });
          followDispatch({ type: 'REJECT', id });
          haptic([8, 40, 8]);
          notify({
            intent: 'error',
            title: `Couldn’t ${next ? 'follow' : 'unfollow'} ${p.title}`,
            body: 'The change didn’t reach SharePoint. Check your connection, then try again.',
            action: { label: 'Try again', run: () => toggleFollow(id) }
          });
        }
      );
    },
    [service, patch, notify]
  );

  // ---------- refresh highlight ----------
  const [flashIds, setFlashIds] = React.useState<number[]>([]);
  React.useEffect(() => {
    if (!data.changedIds.length) return undefined;
    setFlashIds(data.changedIds);
    const t = window.setTimeout(() => setFlashIds([]), 1400);
    return () => window.clearTimeout(t);
  }, [data.changedIds]);

  // ---------- render ----------
  const phase = data.phase;
  const waiting = phase === 'loading' || phase === 'throttled';
  const skeleton = useDelayedVisibility(waiting, 150, 400) || (phase === 'throttled');
  const total = Math.max(data.total, data.projects.length);
  const lastChange = data.projects.reduce((m, p) => (p.modified.getTime() > m ? p.modified.getTime() : m), 0);

  let subtitle: React.ReactNode;
  if (waiting) subtitle = (<><Spinner size="extra-tiny" /> Loading projects…</>);
  else if (phase === 'streaming') subtitle = (<><Spinner size="extra-tiny" /> {data.projects.length} of {total || '…'} projects · loading the rest</>);
  else if (phase === 'error') subtitle = 'Couldn’t load projects';
  else if (phase === 'partial') subtitle = `${data.projects.length} of ${total} projects`;
  else if (phase === 'empty') subtitle = '0 projects';
  else subtitle = `${data.projects.length} ${data.projects.length === 1 ? 'project' : 'projects'}${lastChange ? ` · list updated ${timeAgo(new Date(lastChange))}` : ''}`;

  const panelProject = findProject(panel.id);
  const showGrid = data.projects.length > 0 && !(waiting && skeleton);
  const noMatch = showGrid && shown.length === 0;

  const renderCard = (p: IProject): React.ReactNode => (
    <ProjectCard
      project={p}
      isOwner={samePerson(p.owner, currentUser)}
      onOpen={openPanel}
      onToggleFollow={toggleFollow}
      followPending={follow.pending.indexOf(p.id) >= 0}
      followShakeKey={follow.rolledBack && follow.rolledBack.id === p.id ? follow.rolledBack.n : undefined}
      statusShakeKey={statusShake[p.id]}
      flash={flashIds.indexOf(p.id) >= 0}
    />
  );

  return (
    <div
      ref={rootRef}
      className={styles.portfolio}
      data-pointer={prefs.coarse ? 'coarse' : 'fine'}
      data-motion={prefs.reduced ? 'reduced' : 'full'}
      data-size={size}
      data-phase={phase}
      style={SPRING_VARS as React.CSSProperties}
    >
      {phase === 'refreshing' && <ProgressBar className={styles.progress} thickness="medium" aria-label="Refreshing projects" />}
      <header className={styles.head}>
        <div className={styles.titles}>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.sub} aria-live="polite">
            {subtitle}
          </p>
        </div>
        <PortfolioToolbar
          query={query}
          sort={sort}
          onQueryChange={setQuery}
          onSortChange={setSort}
          onRefresh={() => (phase === 'ready' || phase === 'partial' ? refresh() : !isBusy(phase) && reload())}
          isRefreshing={phase === 'refreshing'}
        />
      </header>
      <StatusHealthBar counts={counts} />
      <StatusFilter value={status} counts={counts} onChange={setStatus} panelId={panelId} />

      <div className={styles.body} id={panelId} role="tabpanel" aria-busy={isBusy(phase)}>
        {phase === 'throttled' && <ThrottleBar seconds={data.retryIn} />}
        {skeleton && waiting && <SkeletonGrid count={size === 'l' ? 6 : 3} />}
        {phase === 'error' && data.error && <ErrorState error={data.error} onRetry={reload} />}
        {phase === 'empty' && <EmptyState listTitle={listTitle} onAdd={service.newItemUrl ? () => go(service.newItemUrl!) : () => notify({ intent: 'info', title: 'Opens the Projects list', body: 'On a real site this goes to the list’s new item form.' })} />}
        {showGrid && !noMatch && <ProjectGrid projects={shown} renderCard={renderCard} />}
        {noMatch && (
          <NoMatchState
            query={query}
            statusLabel={status === 'All' ? undefined : STATUS_META[status].label}
            onClearSearch={() => setQuery('')}
            onShowAll={() => setStatus('All')}
          />
        )}
      </div>

      {(phase === 'partial' || (phase === 'streaming' && !!data.error)) && (
        <PartialBar shown={data.projects.length} total={total} status={data.error ? data.error.status : 0} retrying={phase === 'streaming'} onRetry={retryRest} />
      )}

      <ProjectPanel
        project={panelProject}
        open={panel.open && !!panelProject}
        layout={prefs.sheet ? 'sheet' : 'drawer'}
        canEditStatus={!!panelProject && samePerson(panelProject.owner, currentUser)}
        save={save}
        followPending={!!panelProject && follow.pending.indexOf(panelProject.id) >= 0}
        statusShakeKey={panelProject ? statusShake[panelProject.id] : undefined}
        onStatusChange={(to) => panelProject && onStatusChangeFor(panelProject.id, to)}
        onResolveConflict={onResolveConflict}
        onRetrySave={onRetrySave}
        onToggleFollow={() => panelProject && toggleFollow(panelProject.id)}
        onOpenInList={
          panelProject && panelProject.url
            ? () => go(panelProject.url!)
            : () => notify({ intent: 'info', title: 'Opens the list item', body: 'On a real site this opens the item in the Projects list.' })
        }
        onDismiss={dismissPanel}
        onClosed={onPanelClosed}
      />
      <Toaster toasterId={toasterId} limit={3} position={prefs.sheet ? 'bottom' : 'bottom-end'} pauseOnHover pauseOnWindowBlur />
    </div>
  );
};
