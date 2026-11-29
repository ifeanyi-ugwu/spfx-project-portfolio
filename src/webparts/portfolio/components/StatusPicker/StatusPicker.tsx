import * as React from 'react';
import { ProjectStatus, STATUS_KEYS, STATUS_META } from '../../models/IProject';
import { usePress } from '../../hooks/usePress';
import { STATUS_ICON } from '../StatusBadge/StatusBadge';
import styles from './StatusPicker.module.scss';

export interface IStatusPickerProps {
  value: ProjectStatus;
  onChange: (status: ProjectStatus) => void;
  disabled?: boolean;
  labelledBy: string;
}

const Option: React.FC<{
  status: ProjectStatus;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  // eslint-disable-next-line @rushstack/no-new-null -- React callback refs pass null on unmount
  refCb: (el: HTMLButtonElement | null) => void;
}> = ({ status, checked, disabled, onSelect, refCb }) => {
  const press = usePress<HTMLButtonElement>();
  const Icon = STATUS_ICON[status];
  return (
    <button
      ref={refCb}
      type="button"
      role="radio"
      aria-checked={checked}
      tabIndex={checked ? 0 : -1}
      disabled={disabled}
      className={styles.option}
      onClick={onSelect}
      {...press}
    >
      <span className={styles.icon} data-tone={STATUS_META[status].tone} aria-hidden="true">
        <Icon />
      </span>
      {STATUS_META[status].label}
    </button>
  );
};

/** A 2 by 2 radio group. Arrow keys move and select, like a native radio group. */
export const StatusPicker: React.FC<IStatusPickerProps> = ({ value, onChange, disabled, labelledBy }) => {
  const refs = React.useRef<Record<string, HTMLButtonElement | undefined>>({});
  const onKeyDown = (e: React.KeyboardEvent): void => {
    const i = STATUS_KEYS.indexOf(value);
    let j = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % STATUS_KEYS.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i + STATUS_KEYS.length - 1) % STATUS_KEYS.length;
    else return;
    e.preventDefault();
    const next = STATUS_KEYS[j];
    onChange(next);
    const el = refs.current[next];
    if (el) el.focus();
  };
  return (
    <div className={styles.picker} role="radiogroup" aria-labelledby={labelledBy} onKeyDown={onKeyDown}>
      {STATUS_KEYS.map((k) => (
        <Option
          key={k}
          status={k}
          checked={value === k}
          disabled={disabled}
          onSelect={() => onChange(k)}
          refCb={(el) => (refs.current[k] = el || undefined)}
        />
      ))}
    </div>
  );
};
