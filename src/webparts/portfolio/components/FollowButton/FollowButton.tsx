import * as React from 'react';
import { Tooltip } from '@fluentui/react-components';
import { StarFilled, StarRegular } from '@fluentui/react-icons';
import { useMotionPrefs } from '../../hooks/useMedia';
import { popStar, shake } from '../../motion/animate';
import styles from './FollowButton.module.scss';

export interface IFollowButtonProps {
  following: boolean;
  pending: boolean;
  projectTitle: string;
  onToggle: () => void;
  shakeKey?: number;
}

/** The star fills at once; a failed save shakes it back. */
export const FollowButton: React.FC<IFollowButtonProps> = ({ following, pending, projectTitle, onToggle, shakeKey }) => {
  const { reduced } = useMotionPrefs();
  const iconRef = React.useRef<HTMLSpanElement>(null);
  const ringRef = React.useRef<HTMLSpanElement>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (shakeKey) shake(btnRef.current, reduced);
  }, [shakeKey, reduced]);

  const onClick = (e: React.MouseEvent): void => {
    e.stopPropagation();
    if (pending) return;
    if (!following) popStar(iconRef.current, ringRef.current, reduced);
    onToggle();
  };

  return (
    <Tooltip content={following ? 'Unfollow' : 'Follow'} relationship="description" withArrow>
      <button
        ref={btnRef}
        type="button"
        className={styles.follow}
        aria-pressed={following}
        aria-busy={pending || undefined}
        aria-label={`Follow ${projectTitle}`}
        onClick={onClick}
      >
        <span ref={ringRef} className={styles.ring} aria-hidden="true" />
        <span ref={iconRef} className={styles.icon} aria-hidden="true">
          {following ? <StarFilled /> : <StarRegular />}
        </span>
      </button>
    </Tooltip>
  );
};
