import * as React from 'react';
import { STATUS_KEYS, STATUS_META } from '../../models/IProject';
import { StatusCounts } from '../../state/view';
import styles from './StatusHealthBar.module.scss';

export interface IStatusHealthBarProps {
  counts: StatusCounts;
}

/** Decorative: the same numbers are on the filter tabs, which screen readers get instead. */
export const StatusHealthBar: React.FC<IStatusHealthBarProps> = ({ counts }) => (
  <div className={styles.health} aria-hidden="true">
    {STATUS_KEYS.map((k) => (
      <i key={k} className={styles.segment} data-tone={STATUS_META[k].tone} style={{ flexGrow: counts[k] }} />
    ))}
  </div>
);
