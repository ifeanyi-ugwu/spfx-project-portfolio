import * as React from 'react';
import { Avatar } from '@fluentui/react-components';
import { CalendarLtrRegular } from '@fluentui/react-icons';
import { IProject } from '../../models/IProject';
import { dueInfo } from '../../utils/format';
import { usePress } from '../../hooks/usePress';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import { FollowButton } from '../FollowButton/FollowButton';
import styles from './ProjectCard.module.scss';

export interface IProjectCardProps {
  project: IProject;
  isOwner: boolean;
  onOpen: (id: number, returnFocusEl: HTMLElement) => void;
  onToggleFollow: (id: number) => void;
  followPending: boolean;
  followShakeKey?: number;
  statusShakeKey?: number;
  /** Brief highlight after a refresh changed this project. */
  flash?: boolean;
}

/**
 * A card is an article with one stretched button over it (the title), so the whole card opens the
 * project while the follow star stays its own control.
 */
export const ProjectCard: React.FC<IProjectCardProps> = React.memo(function ProjectCard({
  project: p,
  isOwner,
  onOpen,
  onToggleFollow,
  followPending,
  followShakeKey,
  statusShakeKey,
  flash
}) {
  const due = dueInfo(p);
  const press = usePress<HTMLElement>('button[aria-pressed]');

  return (
    <article
      className={styles.card}
      data-flash={flash || undefined}
      {...press}
    >
      <div className={styles.top}>
        <span className={styles.code}>{p.code}</span>
        <StatusBadge status={p.status} shakeKey={statusShakeKey} />
      </div>
      <h3 className={styles.title}>
        <button
          type="button"
          className={styles.open}
          onClick={(e) => onOpen(p.id, e.currentTarget)}
        >
          {p.title}
        </button>
      </h3>
      <p className={styles.summary}>{p.summary}</p>
      <div className={styles.meter} role="img" aria-label={`${p.phase} phase, ${p.percentComplete}% complete`}>
        <div className={styles.meterRow}>
          <span>
            <b>{p.phase}</b> phase
          </span>
          <span>{p.percentComplete}%</span>
        </div>
        <div className={styles.track}>
          <div className={styles.fill} style={{ '--p': p.percentComplete / 100 } as React.CSSProperties} />
        </div>
      </div>
      <div className={styles.foot}>
        <span className={styles.person}>
          <Avatar name={p.owner.displayName} size={24} color="colorful" aria-hidden="true" />
          <span className={styles.name}>{p.owner.displayName}</span>
          {isOwner && <span className={styles.you}>You</span>}
        </span>
        <span className={styles.due} data-tone={due.tone}>
          <CalendarLtrRegular aria-hidden="true" />
          {due.text}
        </span>
        <FollowButton
          following={p.isFollowing}
          pending={followPending}
          projectTitle={p.title}
          onToggle={() => onToggleFollow(p.id)}
          shakeKey={followShakeKey}
        />
      </div>
    </article>
  );
});
