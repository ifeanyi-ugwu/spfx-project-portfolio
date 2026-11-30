import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { webDarkTheme, webLightTheme } from '@fluentui/react-components';
import { PortfolioApp } from '../src/webparts/portfolio/components/Portfolio/PortfolioApp';
import { MockPortfolioService, MockSaves, MockScenario } from '../src/webparts/portfolio/services/MockPortfolioService';

/**
 * Runs the web part outside SharePoint, against the mock service, so it can be reviewed
 * (and screenshotted) without a tenant. The demo settings sit behind a floating button.
 * They can also come from the query string: ?data=throttled&saves=conflict&theme=dark&col=one&motion=reduced
 */
const q = new URLSearchParams(location.search);

interface ISegmentProps {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (v: string) => void;
  /** Lay the options out in this many equal columns. Defaults to one row. */
  cols?: number;
}

function Segment({ label, value, options, onChange, cols }: ISegmentProps): React.ReactElement {
  return (
    <div className="ctl" role="group" aria-label={label}>
      <span className="ctl-label">{label}</span>
      <div className="seg" style={{ gridTemplateColumns: `repeat(${cols || options.length}, minmax(0, 1fr))` }}>
        {options.map(([key, text]) => (
          <button key={key} type="button" aria-pressed={value === key} data-control={`${label.toLowerCase()}-${key}`} onClick={() => onChange(key)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

const Icon = {
  tune: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M3 6h8M15 6h2M3 14h2M9 14h8" />
      <circle cx="13" cy="6" r="2" />
      <circle cx="7" cy="14" r="2" />
    </svg>
  ),
  close: (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  ),
  search: (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M12.5 12.5l4.5 4.5" strokeLinecap="round" />
    </svg>
  )
};

function SiteNav(): React.ReactElement {
  return (
    <nav aria-label="Site">
      {['Home', 'Portfolio', 'Documents', 'Team', 'News'].map((name) =>
        name === 'Portfolio' ? (
          <a key={name} href="#" className="on" aria-current="page" onClick={(e) => e.preventDefault()}>
            {name}
          </a>
        ) : (
          <a key={name} href="#" data-tip="Not part of this demo" onClick={(e) => e.preventDefault()}>
            {name}
          </a>
        )
      )}
    </nav>
  );
}

/**
 * Watches the page scroll for the chrome: whether the full site header has gone under the
 * suite bar, and whether the reader is scrolling down (the Demo button gets out of the way).
 */
function useScrollChrome(siteRef: React.RefObject<HTMLElement>): { pastHeader: boolean; hideFab: boolean } {
  const [pastHeader, setPastHeader] = React.useState(false);
  const [hideFab, setHideFab] = React.useState(false);

  React.useEffect(() => {
    const el = siteRef.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([entry]) => setPastHeader(!entry.isIntersecting), { rootMargin: '-48px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [siteRef]);

  React.useEffect(() => {
    let lastY = window.scrollY;
    let idle = 0;
    const onScroll = (): void => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (Math.abs(dy) < 4) return;
      setHideFab(dy > 0 && y > 80);
      window.clearTimeout(idle);
      idle = window.setTimeout(() => setHideFab(false), 900);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(idle);
    };
  }, []);

  return { pastHeader, hideFab };
}

function Bench(): React.ReactElement {
  const [data, setData] = React.useState<MockScenario>((q.get('data') as MockScenario) || 'normal');
  const [saves, setSaves] = React.useState<MockSaves>((q.get('saves') as MockSaves) || 'succeed');
  const [theme, setTheme] = React.useState(q.get('theme') === 'dark' ? 'dark' : 'light');
  const [col, setCol] = React.useState(q.get('col') || 'full');
  const [motion, setMotion] = React.useState(q.get('motion') || 'full');
  const [pageSize] = React.useState(Number(q.get('pageSize')) || 12);
  const [run, setRun] = React.useState(0);
  const [open, setOpen] = React.useState(q.get('demo') === 'open');
  const fabRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const siteRef = React.useRef<HTMLDivElement>(null);
  const scroll = useScrollChrome(siteRef);

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Close on Escape or a click outside, and hand focus back to the button.
  React.useEffect(() => {
    if (!open) return undefined;
    const first = panelRef.current?.querySelector<HTMLElement>('button[aria-pressed="true"]');
    first?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false);
        fabRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent): void => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !fabRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const service = React.useMemo(() => new MockPortfolioService({ scenario: data, saves }), [data, saves, run]);
  const changed = data !== 'normal' || saves !== 'succeed' || motion !== 'full';

  return (
    <>
      <header className="top" data-scrolled={scroll.pastHeader || undefined}>
        <div className="suite">
          <span className="waffle" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} />
            ))}
          </span>
          <span className="brand">Contoso intranet</span>
          <span className="sbox" aria-hidden="true">
            {Icon.search}
            <span>Search this site</span>
          </span>
          <span className="sicon" aria-hidden="true">
            {Icon.search}
          </span>
          <span className="me" title="Daniel Okafor">
            DO
          </span>
        </div>
        {/* Once the full site header scrolls away, a slim copy slides down under the suite bar. */}
        <div className="site-compact" data-shown={scroll.pastHeader || undefined} aria-hidden={!scroll.pastHeader}>
          <span className="logo">DT</span>
          <span className="site-title">Digital Transformation Office</span>
          <SiteNav />
        </div>
      </header>
      <div className="site" ref={siteRef}>
        <span className="logo">DT</span>
        <div className="site-meta">
          <span className="site-title">Digital Transformation Office</span>
          <SiteNav />
        </div>
      </div>

      <main className="canvas">
        <h1 className="page">Portfolio</h1>
        <div className="section" data-col={col}>
          <div>
            <PortfolioApp
              key={`${data}-${saves}-${run}`}
              service={service}
              currentUser={service.currentUser}
              title="Project portfolio"
              pageSize={pageSize}
              listTitle="Projects"
              theme={theme === 'dark' ? webDarkTheme : webLightTheme}
              forceReducedMotion={motion === 'reduced'}
            />
          </div>
          <div className="stub" aria-hidden="true">
            <span>Another web part (News)</span>
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      </main>

      <button
        ref={fabRef}
        type="button"
        className="fab"
        data-away={(scroll.hideFab && !open) || undefined}
        aria-expanded={open}
        aria-controls="demo-panel"
        data-control="demo"
        onClick={() => setOpen((o) => !o)}
      >
        {Icon.tune}
        <span>Demo</span>
        {changed && <span className="fab-dot" aria-label="settings changed" />}
      </button>

      <div ref={panelRef} id="demo-panel" className="demo" role="dialog" aria-label="Demo settings" hidden={!open}>
        <div className="demo-head">
          <div>
            <strong>Demo settings</strong>
            <p>You are Daniel Okafor. Open one of his 4 projects to change its status.</p>
          </div>
          <button type="button" className="demo-x" aria-label="Close" onClick={() => setOpen(false)}>
            {Icon.close}
          </button>
        </div>
        <Segment
          label="Data"
          cols={3}
          value={data}
          onChange={(v) => setData(v as MockScenario)}
          options={[
            ['normal', 'Normal'],
            ['slow', 'Slow'],
            ['empty', 'Empty'],
            ['error', 'Error'],
            ['partial', 'Partial'],
            ['throttled', 'Throttled']
          ]}
        />
        <Segment
          label="Saves"
          value={saves}
          onChange={(v) => setSaves(v as MockSaves)}
          options={[
            ['succeed', 'Succeed'],
            ['fail', 'Fail'],
            ['conflict', 'Conflict']
          ]}
        />
        <div className="demo-row">
          <Segment
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              ['light', 'Light'],
              ['dark', 'Dark']
            ]}
          />
          <Segment
            label="Motion"
            value={motion}
            onChange={setMotion}
            options={[
              ['full', 'Full'],
              ['reduced', 'Reduced']
            ]}
          />
        </div>
        <Segment
          label="Column"
          value={col}
          onChange={setCol}
          options={[
            ['full', 'Full width'],
            ['two', '⅔'],
            ['one', '⅓']
          ]}
        />
        <button type="button" className="demo-reload" data-control="reload" onClick={() => setRun((r) => r + 1)}>
          Reload web part
        </button>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Bench />);
