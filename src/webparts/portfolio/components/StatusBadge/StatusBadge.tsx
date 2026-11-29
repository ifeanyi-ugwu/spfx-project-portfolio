import * as React from 'react';
import { Badge } from '@fluentui/react-components';
import { CheckmarkCircleRegular, DismissCircleRegular, FlagRegular, WarningRegular } from '@fluentui/react-icons';
import { ProjectStatus, STATUS_META, StatusTone } from '../../models/IProject';
import { useMotionPrefs } from '../../hooks/useMedia';
import { pop, shake } from '../../motion/animate';
import styles from './StatusBadge.module.scss';

export const STATUS_ICON: Record<ProjectStatus, React.ComponentType<{ className?: string }>> = {
  OnTrack: CheckmarkCircleRegular,
  AtRisk: WarningRegular,
  OffTrack: DismissCircleRegular,
  Complete: FlagRegular
};

const BADGE_COLOR: Record<StatusTone, 'success' | 'warning' | 'danger' | 'brand'> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  brand: 'brand'
};

export interface IStatusBadgeProps {
  status: ProjectStatus;
  size?: 'medium' | 'large';
  /** Change this to shake the badge (a rolled-back save). */
  shakeKey?: number;
}

/** Status never relies on colour alone: each one has its own icon and label. */
export const StatusBadge: React.FC<IStatusBadgeProps> = ({ status, size = 'medium', shakeKey }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const { reduced } = useMotionPrefs();
  const first = React.useRef(true);
  const meta = STATUS_META[status];
  const Icon = STATUS_ICON[status];

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop(ref.current, reduced, 0.88);
  }, [status, reduced]);

  React.useEffect(() => {
    if (shakeKey) shake(ref.current, reduced);
  }, [shakeKey, reduced]);

  return (
    <Badge
      ref={ref}
      appearance="tint"
      shape="rounded"
      color={BADGE_COLOR[meta.tone]}
      size={size === 'large' ? 'large' : 'medium'}
      icon={<Icon />}
      className={styles.badge}
      data-tone={meta.tone}
    >
      {meta.label}
    </Badge>
  );
};
