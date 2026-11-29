import * as React from 'react';
import { Tab, TabList } from '@fluentui/react-components';
import { STATUS_KEYS, STATUS_META, StatusFilterValue } from '../../models/IProject';
import { StatusCounts } from '../../state/view';
import { useMotionPrefs } from '../../hooks/useMedia';
import { useTickingNumber } from '../../hooks/useTiming';
import { haptic } from '../../utils/format';
import styles from './StatusFilter.module.scss';

export interface IStatusFilterProps {
  value: StatusFilterValue;
  counts: StatusCounts;
  onChange: (value: StatusFilterValue) => void;
  /** id of the panel the tabs control */
  panelId: string;
}

const Count: React.FC<{ n: number }> = ({ n }) => {
  const { reduced } = useMotionPrefs();
  const shown = useTickingNumber(n, reduced);
  return <span className={styles.count}>{shown}</span>;
};

const VALUES: StatusFilterValue[] = ['All', ...STATUS_KEYS];

export const StatusFilter: React.FC<IStatusFilterProps> = ({ value, counts, onChange, panelId }) => {
  const scroller = React.useRef<HTMLDivElement>(null);

  // Keep the selected tab in view when the row scrolls sideways on a phone.
  React.useEffect(() => {
    const sc = scroller.current;
    const tab = sc && (sc.querySelector('[aria-selected="true"]') as HTMLElement | null);
    if (!sc || !tab) return;
    const l = tab.offsetLeft;
    const r = l + tab.offsetWidth;
    if (l < sc.scrollLeft || r > sc.scrollLeft + sc.clientWidth) sc.scrollLeft = Math.max(0, l - 16);
  }, [value]);

  return (
    <div className={styles.scroller} ref={scroller}>
      <TabList
        selectedValue={value}
        onTabSelect={(_, d) => {
          haptic(8);
          onChange(d.value as StatusFilterValue);
        }}
        aria-label="Filter by status"
        className={styles.tabs}
      >
        {VALUES.map((v) => (
          <Tab key={v} value={v} className={styles.tab} aria-controls={panelId}>
            <span className={styles.label}>
              {v !== 'All' && <span className={styles.dot} data-tone={STATUS_META[v].tone} aria-hidden="true" />}
              {v === 'All' ? 'All' : STATUS_META[v].label}
              <Count n={counts[v]} />
            </span>
          </Tab>
        ))}
      </TabList>
    </div>
  );
};
