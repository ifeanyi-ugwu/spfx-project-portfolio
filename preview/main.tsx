import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { webDarkTheme, webLightTheme } from '@fluentui/react-components';
import { PortfolioApp } from '../src/webparts/portfolio/components/Portfolio/PortfolioApp';
import { MockPortfolioService, MockSaves, MockScenario } from '../src/webparts/portfolio/services/MockPortfolioService';

/**
 * Runs the web part outside SharePoint, against the mock service, so it can be reviewed
 * (and screenshotted) without a tenant. Settings come from the query string too:
 * ?data=throttled&saves=conflict&theme=dark&col=one&motion=reduced
 */
const q = new URLSearchParams(location.search);

function Bench(): React.ReactElement {
  const [data, setData] = React.useState<MockScenario>((q.get('data') as MockScenario) || 'normal');
  const [saves, setSaves] = React.useState<MockSaves>((q.get('saves') as MockSaves) || 'succeed');
  const [theme, setTheme] = React.useState(q.get('theme') === 'dark' ? 'dark' : 'light');
  const [col, setCol] = React.useState(q.get('col') || 'full');
  const [motion, setMotion] = React.useState(q.get('motion') || 'full');
  const [pageSize] = React.useState(Number(q.get('pageSize')) || 12);
  const [run, setRun] = React.useState(0);

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const service = React.useMemo(() => new MockPortfolioService({ scenario: data, saves }), [data, saves, run]);

  const select = (label: string, value: string, set: (v: string) => void, opts: string[]): React.ReactElement => (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)} data-control={label.toLowerCase()}>
        {opts.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="suite">
        <span>Contoso intranet</span>
        <span className="grow" />
        <span>DO</span>
      </div>
      <div className="site">
        <span className="logo">DT</span>
        <div>
          <h1>Digital Transformation Office</h1>
          <nav>
            <span>Home</span>
            <span className="on">Portfolio</span>
            <span>Documents</span>
            <span>Team</span>
          </nav>
        </div>
      </div>
      <div className="bench" aria-label="Preview settings">
        {select('Data', data, (v) => setData(v as MockScenario), ['normal', 'slow', 'empty', 'error', 'partial', 'throttled'])}
        {select('Saves', saves, (v) => setSaves(v as MockSaves), ['succeed', 'fail', 'conflict'])}
        {select('Theme', theme, setTheme, ['light', 'dark'])}
        {select('Column', col, setCol, ['full', 'two', 'one'])}
        {select('Motion', motion, setMotion, ['full', 'reduced'])}
        <button type="button" onClick={() => setRun((r) => r + 1)}>
          Reload
        </button>
        <span>Signed in as Daniel Okafor (owns 4 projects)</span>
      </div>
      <main className="canvas">
        <h2 className="page">Portfolio</h2>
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
          <div className="stub">Another web part (News)</div>
        </div>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Bench />);
