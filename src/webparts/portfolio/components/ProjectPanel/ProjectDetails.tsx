import * as React from 'react';
import { Avatar, Button, MessageBar, MessageBarActions, MessageBarBody, MessageBarTitle, Spinner } from '@fluentui/react-components';
import { CheckmarkRegular } from '@fluentui/react-icons';
import { IProject, PHASES, ProjectStatus, STATUS_META } from '../../models/IProject';
import { SaveState } from '../../state/saveMachine';
import { dueInfo, formatFull, timeAgo } from '../../utils/format';
import { useMotionPrefs } from '../../hooks/useMedia';
import { enter, popStar } from '../../motion/animate';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import { StatusPicker } from '../StatusPicker/StatusPicker';
import styles from './ProjectPanel.module.scss';

export interface IProjectDetailsProps {
  project: IProject;
  canEditStatus: boolean;
  save: SaveState;
  onStatusChange: (status: ProjectStatus) => void;
  onResolveConflict: (keep: 'theirs' | 'mine') => void;
  onRetrySave: () => void;
  statusShakeKey?: number;
  titleId: string;
}

const PhaseSteps: React.FC<{ phase: IProject['phase'] }> = ({ phase }) => {
  const i = PHASES.indexOf(phase);
  return (
    <div className={styles.steps} role="img" aria-label={`Phase ${i + 1} of ${PHASES.length}: ${phase}`}>
      {PHASES.map((ph, j) => (
        <span key={ph} className={styles.step} data-state={j < i ? 'done' : j === i ? 'now' : undefined}>
          <i />
          {ph}
        </span>
      ))}
    </div>
  );
};

const SavedTick: React.FC = () => {
  const ref = React.useRef<HTMLSpanElement>(null);
  const { reduced } = useMotionPrefs();
  React.useEffect(() => popStar(ref.current, null, reduced), [reduced]);
  return (
    <span ref={ref} className={styles.ok}>
      <CheckmarkRegular />
    </span>
  );
};

const Entering: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const { reduced } = useMotionPrefs();
  React.useEffect(() => enter(ref.current, reduced), [reduced]);
  return <div ref={ref}>{children}</div>;
};

export const ProjectDetails: React.FC<IProjectDetailsProps> = ({
  project: p,
  canEditStatus,
  save,
  onStatusChange,
  onResolveConflict,
  onRetrySave,
  statusShakeKey,
  titleId
}) => {
  const due = dueInfo(p);
  const mine = save.kind !== 'idle' && save.id === p.id ? save : undefined;

  return (
    <div className={styles.details}>
      <h2 className={styles.title} id={titleId}>
        {p.title}
      </h2>
      <div className={styles.badges}>
        <StatusBadge status={p.status} size="large" shakeKey={statusShakeKey} />
        <span className={styles.phaseChip}>
          {p.phase} phase · {p.percentComplete}% complete
        </span>
      </div>
      {p.summary && <p className={styles.summary}>{p.summary}</p>}
      <PhaseSteps phase={p.phase} />
      <dl className={styles.facts}>
        <div>
          <dt>Owner</dt>
          <dd>
            <Avatar name={p.owner.displayName} size={24} color="colorful" aria-hidden="true" />
            <span>{p.owner.displayName}</span>
          </dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd>
            <span>{p.department || 'None'}</span>
          </dd>
        </div>
        <div>
          <dt>Started</dt>
          <dd>
            <span>{formatFull(p.startDate)}</span>
          </dd>
        </div>
        <div>
          <dt>{p.status === 'Complete' ? 'Delivered' : 'Due'}</dt>
          <dd>
            <span>{formatFull(p.dueDate)}</span>
          </dd>
        </div>
      </dl>

      {canEditStatus ? (
        <section className={styles.status} aria-labelledby={`${titleId}-status`}>
          <h3 id={`${titleId}-status`}>Update status</h3>
          <StatusPicker value={p.status} onChange={onStatusChange} labelledBy={`${titleId}-status`} />
          <div className={styles.saveLine} aria-live="polite">
            {mine && mine.kind === 'saving' && (
              <>
                <Spinner size="extra-tiny" />
                Saving {STATUS_META[mine.to].label}…{mine.queued && mine.queued !== mine.to ? ` then ${STATUS_META[mine.queued].label}` : ''}
              </>
            )}
            {mine && mine.kind === 'saved' && (
              <>
                <SavedTick />
                Saved to the Projects list
              </>
            )}
          </div>
          {mine && mine.kind === 'failed' && (
            <Entering>
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>
                  <MessageBarTitle>Status didn’t save.</MessageBarTitle>
                  SharePoint didn’t respond, so it’s back to {STATUS_META[mine.from].label}.
                </MessageBarBody>
                <MessageBarActions>
                  <Button onClick={onRetrySave}>Try again</Button>
                </MessageBarActions>
              </MessageBar>
            </Entering>
          )}
          {mine && mine.kind === 'conflict' && (
            <Entering>
              <MessageBar intent="warning" layout="multiline">
                <MessageBarBody>
                  <MessageBarTitle>
                    {mine.by.displayName} changed this to {STATUS_META[mine.theirs].label} {timeAgo(mine.at)}.
                  </MessageBarTitle>
                  Keep their change, or save yours over it.
                </MessageBarBody>
                <MessageBarActions>
                  <Button onClick={() => onResolveConflict('theirs')}>Keep {STATUS_META[mine.theirs].label}</Button>
                  <Button appearance="primary" onClick={() => onResolveConflict('mine')}>
                    Save {STATUS_META[mine.mine].label}
                  </Button>
                </MessageBarActions>
              </MessageBar>
            </Entering>
          )}
        </section>
      ) : (
        <p className={styles.readonly}>Only {p.owner.displayName} can change this project’s status.</p>
      )}

      <p className={styles.meta}>
        Last updated by {p.modifiedBy.displayName} · {timeAgo(p.modified)}
        {due.tone && (
          <>
            {' · '}
            <b data-tone={due.tone}>{due.text}</b>
          </>
        )}
      </p>
    </div>
  );
};
