# Project portfolio web part

A SharePoint Framework web part that lists a department's projects from a SharePoint list. Staff filter, search and open each project. A project's owner changes its weekly status from the detail panel, and the save is guarded by the item's ETag.

Built with SPFx 1.24, React 18, Fluent UI v9, PnPjs 4 and TypeScript. Each component has its own `Component.module.scss`.

![Desktop, full-width section](docs/desktop.png)

| Detail drawer, status saved | Dark theme, ⅔ column |
| --- | --- |
| ![Drawer](docs/drawer.png) | ![Dark](docs/dark-two-thirds.png) |

| Phone (SharePoint app width) | Bottom sheet |
| --- | --- |
| ![Phone](docs/phone.png) | ![Sheet](docs/phone-sheet.png) |

## Running it

Node 22 LTS.

```bash
npm install
npm run preview        # the web part on a stand-in page, against example data. No tenant needed.
npm test               # build, lint and 40 unit tests
npm run build          # production bundle and sharepoint/solution/spfx-project-portfolio.sppkg
```

`npm run preview` serves the components through Vite on a stand-in SharePoint page. The **Demo** button in the corner switches between every state below. The query string sets them too: `?data=throttled&saves=conflict&theme=dark&col=one&motion=reduced`.

### On a SharePoint page

The SharePoint Online hosted workbench retired on 1 December 2026, so debugging happens on a real page.

1. `npm start` (runs `heft start`, which serves the bundle from `https://localhost:4321`).
2. Open any modern page in edit mode and add `?loadSPFX=true&debugManifestsFile=https://localhost:4321/temp/build/manifests.js`.
3. Allow the debug scripts, then add **Project portfolio** from the toolbox.

The web part starts on example data. To read a real list, run the provisioning script, then set **Data source** to **SharePoint list on this site** in the property pane.

### Provisioning

`provisioning/Provision-PortfolioLists.ps1` creates the `Projects` and `ProjectFollows` lists and seeds the same 30 rows the example data uses. It needs PnP PowerShell 2.x and an Entra ID app registration.

```powershell
./provisioning/Provision-PortfolioLists.ps1 -SiteUrl https://<tenant>.sharepoint.com/sites/<site> `
  -ClientId <app id> -MyEmail you@<tenant>.onmicrosoft.com -OthersEmail colleague@<tenant>.onmicrosoft.com
```

Rows owned by Daniel Okafor in the example data are assigned to `-MyEmail`, so the status editor appears on four projects.

## Data contract

The UI never touches SharePoint. `PortfolioService` maps list items to `IProject` and the components take typed props only. `MockPortfolioService` implements the same interface and can be told to fail in each of the ways the real one can.

```ts
interface IPortfolioService {
  getItemCount(signal?: AbortSignal): Promise<number>;
  pages(pageSize: number, signal: AbortSignal): AsyncIterable<IProject[]>;
  setStatus(id: number, status: ProjectStatus, etag: string): Promise<ISaveResult>;
  setFollowing(id: number, following: boolean): Promise<void>;
}
```

| List column | Type | Notes |
| --- | --- | --- |
| Title, ProjectCode, Summary | Text | ProjectCode indexed |
| Status | Choice | On track, At risk, Off track, Complete |
| Phase | Choice | Discovery, Build, Pilot, Live |
| Department | Choice | Seven departments |
| Owner | Person | Expanded as `Owner/Id,Title,EMail` |
| StartDate, DueDate | Date only | DueDate indexed for the server-side sort |
| PercentComplete | Number 0 to 100 | |

Following is stored in `ProjectFollows`: one row per person per project, with a lookup to the project.

## States

Every interactive part is a reducer with named states in `src/webparts/portfolio/state/`. Each transition has a unit test.

| Machine | States | Behaviour |
| --- | --- | --- |
| Data load | loading, streaming, ready, throttled, partial, empty, error, refreshing | The skeleton appears only after 150 ms and stays at least 400 ms. The first page renders while the rest stream in. A 429 waits for `Retry-After` with a visible countdown. A failed later page keeps the cards and shows "Showing 24 of 30". Refresh keeps the content on screen behind a 2px progress bar. |
| Status save | idle, saving, saved, failed, conflict | The badge changes on tap. Picking again mid-save queues the newest choice and only that one is sent. A 412 shows who changed the item and offers to keep their value or save over it with their ETag. A failure rolls back with a shake. |
| Follow | pending, following, rolled back | The star fills on tap. A failure reverts it with a shake and a toast with Try again. |
| Detail panel | opening, open, dragging, settling, closing | Focus moves into the panel and returns to the card. The grid holds its order while the panel is open, so a card never disappears behind it. |

## Layout, touch and motion

- The web part lays out by its own width with container queries (`repeat(auto-fill, minmax(272px, 1fr))`), because a web part in a ⅓ column on a wide screen sees a desktop viewport.
- Under `(pointer: coarse)` every control is at least 44 by 44 px and status options are 48 px tall. Search text is 16px on touch so iOS does not zoom on focus.
- Press feedback uses pointer events and a `data-pressed` attribute because iOS WebViews skip `:active`. On touch it waits 60 ms and cancels after 8 px of movement, so scrolling never flashes a card.
- Timed motion uses Fluent's duration and curve tokens. Finger-driven motion uses springs: one function simulates each spring, CSS gets it as a `linear()` easing and the bottom sheet runs the same physics live, carrying the finger's release velocity.
- The bottom sheet dismisses past 30% of its height or above 900 px/s. Only the handle and header drag, so the body scrolls.
- Under `prefers-reduced-motion` nothing moves: transforms are dropped, entrances become 100 ms fades and the skeleton stops shimmering.
- The SharePoint theme is mapped to a Fluent v9 theme with `createV9Theme`, and `supportsThemeVariants` lets the web part match its section background.
- PnPjs runs with `BrowserFetch` in place of its retrying fetch, so throttling reaches the UI and the countdown shows.

## Layout of the source

```
src/webparts/portfolio/
  PortfolioWebPart.ts        property pane, theme mapping, service selection
  models/                    IProject, mappers from list items
  services/                  PortfolioService (PnPjs), MockPortfolioService, mock data
  state/                     data, save and follow reducers, filter and sort
  motion/                    tokens, spring simulation, gesture maths
  hooks/                     data loading, press feedback, media queries, toasts
  components/                one folder per component, each with its .module.scss
provisioning/                list creation and seed data
preview/                     Vite harness for working without a tenant
```
