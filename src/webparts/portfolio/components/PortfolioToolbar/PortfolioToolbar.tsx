import * as React from 'react';
import {
  Button,
  Menu,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  SearchBox,
  Tooltip
} from '@fluentui/react-components';
import { ArrowClockwiseRegular, ArrowSortRegular } from '@fluentui/react-icons';
import { SortKey } from '../../models/IProject';
import { SORTS } from '../../state/view';
import { useDebounced } from '../../hooks/useTiming';
import { useMotionPrefs } from '../../hooks/useMedia';
import { CURVE, DURATION } from '../../motion/tokens';
import styles from './PortfolioToolbar.module.scss';

export interface IPortfolioToolbarProps {
  query: string;
  sort: SortKey;
  onQueryChange: (q: string) => void;
  onSortChange: (s: SortKey) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

const SORT_KEYS = Object.keys(SORTS) as SortKey[];

export const PortfolioToolbar: React.FC<IPortfolioToolbarProps> = ({ query, sort, onQueryChange, onSortChange, onRefresh, isRefreshing }) => {
  const { reduced } = useMotionPrefs();
  const [text, setText] = React.useState(query);
  const debounced = useDebounced(text, 200);
  const refreshIcon = React.useRef<HTMLSpanElement>(null);

  // Search is debounced by 200 ms. Clearing applies at once.
  React.useEffect(() => {
    if (debounced !== query) onQueryChange(debounced);
  }, [debounced]);
  React.useEffect(() => {
    // An outside clear (the no-match "Clear search" button) resets the box.
    if (query === '' && text !== '') setText('');
  }, [query]);

  const refresh = (): void => {
    if (!reduced && refreshIcon.current && refreshIcon.current.animate) {
      refreshIcon.current.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: DURATION.ultraSlow * 2, easing: CURVE.easyEaseMax });
    }
    onRefresh();
  };

  return (
    <div className={styles.tools}>
      <SearchBox
        className={styles.search}
        placeholder="Search projects"
        aria-label="Search projects"
        value={text}
        onChange={(_, d) => {
          setText(d.value);
          if (d.value === '') onQueryChange('');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && text) {
            e.stopPropagation();
            setText('');
            onQueryChange('');
          }
        }}
      />
      <Menu
        checkedValues={{ sort: [sort] }}
        onCheckedValueChange={(_, d) => d.checkedItems[0] && onSortChange(d.checkedItems[0] as SortKey)}
        positioning="below-end"
      >
        <MenuTrigger disableButtonEnhancement>
          <Tooltip content="Sort" relationship="description" withArrow>
            <Button appearance="subtle" className={styles.iconBtn} icon={<ArrowSortRegular />} aria-label={`Sort: ${SORTS[sort].label}`} />
          </Tooltip>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {SORT_KEYS.map((k) => (
              <MenuItemRadio key={k} name="sort" value={k} className={styles.menuItem}>
                {SORTS[k].label}
              </MenuItemRadio>
            ))}
          </MenuList>
        </MenuPopover>
      </Menu>
      <Tooltip content="Refresh" relationship="label" withArrow>
        <Button
          appearance="subtle"
          className={styles.iconBtn}
          icon={
            <span ref={refreshIcon} className={styles.spinIcon}>
              <ArrowClockwiseRegular />
            </span>
          }
          onClick={refresh}
          disabledFocusable={isRefreshing}
        />
      </Tooltip>
    </div>
  );
};
