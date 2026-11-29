import * as React from 'react';

export function useMediaQuery(query: string): boolean {
  const get = (): boolean => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches;
  const [matches, setMatches] = React.useState(get);
  React.useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mql = window.matchMedia(query);
    const onChange = (): void => setMatches(mql.matches);
    onChange();
    if (mql.addEventListener) mql.addEventListener('change', onChange);
    else mql.addListener(onChange);
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange);
      else mql.removeListener(onChange);
    };
  }, [query]);
  return matches;
}

export interface IMotionPrefs {
  reduced: boolean;
  coarse: boolean;
  /** Phone-width viewport: the detail panel becomes a bottom sheet. */
  sheet: boolean;
}

export const MotionContext = React.createContext<IMotionPrefs>({ reduced: false, coarse: false, sheet: false });

export function useMotionPrefs(): IMotionPrefs {
  return React.useContext(MotionContext);
}

export function useEnvironmentPrefs(forceReduced?: boolean): IMotionPrefs {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const coarse = useMediaQuery('(pointer: coarse)');
  const sheet = useMediaQuery('(max-width: 599px)');
  return React.useMemo(() => ({ reduced: reduced || !!forceReduced, coarse, sheet }), [reduced, forceReduced, coarse, sheet]);
}
