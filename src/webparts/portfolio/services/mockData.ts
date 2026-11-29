import { IPerson, IProject, ProjectPhase, ProjectStatus } from '../models/IProject';

/**
 * 30 example projects owned by 14 fictional people, under the Contoso name Microsoft uses for demos.
 * The same rows seed the real list (see provisioning/projects.json).
 */
const PEOPLE: Record<string, string> = {
  do: 'Daniel Okafor', ml: 'Mei Lin', os: 'Omar Saleh', hk: 'Hana Kobayashi', gm: 'Grace Mensah',
  lf: 'Lucas Ferreira', pr: 'Priya Raman', yd: 'Yusuf Demir', sl: 'Sara Lindqvist', tr: 'Tomás Ruiz',
  fk: 'Fatima Al-Kuwari', rm: 'Rahul Menon', ne: 'Ngozi Eze', ah: 'Amira Haddad'
};

type Row = [string, string, ProjectStatus, ProjectPhase, string, string, string, number];

export const MOCK_ROWS: Row[] = [
  ['Employee onboarding portal', 'One place for new joiners to finish paperwork, book IT kit and meet their buddy.', 'OnTrack', 'Build', 'Digital', 'do', '2027-02-15', 62],
  ['Expense claims on mobile', 'Snap a receipt, submit a claim and track approval from the SharePoint app.', 'AtRisk', 'Pilot', 'Finance', 'ml', '2026-12-18', 81],
  ['Contract repository migration', 'Move 14,000 contracts from file shares into a governed document library.', 'OffTrack', 'Build', 'Legal', 'os', '2026-12-05', 44],
  ['Meeting room booking', 'Live room availability on floor maps, with Teams links added automatically.', 'Complete', 'Live', 'Facilities', 'hk', '2026-10-30', 100],
  ['Service desk knowledge base', 'Searchable answers for the 50 most common IT tickets.', 'OnTrack', 'Discovery', 'Customer Service', 'gm', '2027-04-01', 15],
  ['Vendor onboarding workflow', 'Replace the emailed PDF form with a tracked approval flow.', 'OnTrack', 'Build', 'Finance', 'lf', '2027-01-20', 55],
  ['Policy acknowledgement tracker', 'Staff confirm they have read updated policies, and HR sees completion by team.', 'AtRisk', 'Build', 'People', 'pr', '2026-12-12', 70],
  ['Fleet maintenance scheduling', 'Book vehicle servicing from mileage readings instead of a shared spreadsheet.', 'OnTrack', 'Pilot', 'Operations', 'yd', '2027-01-08', 76],
  ['Intranet search tuning', 'Promote verified pages and retire 3,000 stale ones.', 'OnTrack', 'Build', 'Digital', 'do', '2027-03-01', 38],
  ['Leave planner', 'Team calendars that show who is away before you book leave.', 'Complete', 'Live', 'People', 'sl', '2026-09-15', 100],
  ['Procurement dashboard', 'Spend by category and supplier, refreshed nightly from the finance system.', 'AtRisk', 'Discovery', 'Finance', 'tr', '2027-02-28', 22],
  ['Visitor registration', 'Pre-register guests so reception can print badges before they arrive.', 'OnTrack', 'Pilot', 'Facilities', 'fk', '2026-12-20', 88],
  ['Records retention labels', 'Apply retention labels to 40 document libraries before the audit.', 'OffTrack', 'Discovery', 'Legal', 'rm', '2026-12-01', 18],
  ['Customer complaints triage', 'Route complaints to the right team within one working day.', 'OnTrack', 'Build', 'Customer Service', 'ne', '2027-02-10', 47],
  ['Laptop refresh 2027', 'Plan the swap of 1,200 laptops with self-service booking slots.', 'OnTrack', 'Discovery', 'Digital', 'do', '2027-06-30', 8],
  ['Learning catalogue', 'Every course in one searchable list, with manager approval built in.', 'AtRisk', 'Build', 'People', 'ah', '2027-01-15', 59],
  ['Energy usage reporting', 'Monthly energy use per building, published to the facilities hub.', 'OnTrack', 'Build', 'Facilities', 'hk', '2027-03-15', 34],
  ['Board papers library', 'A secure library for board packs, with read receipts.', 'Complete', 'Live', 'Legal', 'os', '2026-08-20', 100],
  ['Field inspection app', 'Inspectors complete checklists offline and sync when back in coverage.', 'OnTrack', 'Pilot', 'Operations', 'yd', '2026-12-22', 83],
  ['Supplier risk scoring', 'Score suppliers on financial and delivery risk each quarter.', 'OffTrack', 'Build', 'Finance', 'ml', '2026-12-10', 51],
  ['Arabic language intranet', 'Right-to-left layouts and translated navigation for every hub site.', 'OnTrack', 'Build', 'Digital', 'pr', '2027-03-20', 41],
  ['Shift swap requests', 'Staff propose swaps and supervisors approve in two taps.', 'OnTrack', 'Discovery', 'Operations', 'gm', '2027-05-01', 12],
  ['Accessibility audit fixes', 'Fix the 86 WCAG 2.2 issues found on the main hub sites.', 'AtRisk', 'Build', 'Digital', 'do', '2026-12-30', 66],
  ['Wellbeing hub', 'Benefits, support lines and events in one place for staff.', 'OnTrack', 'Build', 'People', 'sl', '2027-02-01', 52],
  ['Invoice matching automation', 'Match invoices to purchase orders and flag only the exceptions.', 'OnTrack', 'Pilot', 'Finance', 'lf', '2027-01-12', 79],
  ['Desk sharing pilot', 'Book a desk by floor and neighbourhood on two pilot floors.', 'Complete', 'Live', 'Facilities', 'fk', '2026-11-01', 100],
  ['Incident reporting form', 'A mobile form for safety incidents, with photo upload.', 'OnTrack', 'Build', 'Operations', 'tr', '2027-02-20', 45],
  ['Legal matter intake', 'One form for new legal requests, triaged by matter type.', 'OnTrack', 'Discovery', 'Legal', 'rm', '2027-04-15', 20],
  ['Customer feedback surveys', 'Short surveys after each service interaction, with weekly results.', 'AtRisk', 'Pilot', 'Customer Service', 'ne', '2026-12-15', 74],
  ['Team sites cleanup', 'Archive 400 inactive team sites and assign owners to the rest.', 'OnTrack', 'Build', 'Digital', 'ah', '2027-01-31', 57]
];

const PERSON_KEYS = Object.keys(PEOPLE);

export function mockPerson(key: string): IPerson {
  const name = PEOPLE[key];
  return {
    id: PERSON_KEYS.indexOf(key) + 1,
    displayName: name,
    email: name.toLowerCase().replace(/[^a-z\s-]/g, (c) => ({ á: 'a', é: 'e', ó: 'o' } as Record<string, string>)[c] || '').replace(/\s+/g, '.') + '@contoso.com'
  };
}

/** In mock mode the signed-in user is Daniel Okafor, who owns four projects. */
export const MOCK_CURRENT_USER: IPerson = mockPerson('do');

/** The mock dates were written for 28 Nov 2026. Shift them so "due in 5 days" still reads right on any day. */
const WRITTEN_FOR = new Date(2026, 10, 28).getTime();
const DAY = 864e5;

export function buildMockProjects(now: Date = new Date()): IProject[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const shift = Math.round((today - WRITTEN_FOR) / DAY) * DAY;
  return MOCK_ROWS.map((r, i): IProject => {
    const id = i + 1;
    const [y, m, d] = r[6].split('-').map(Number);
    const due = new Date(new Date(y, m - 1, d).getTime() + shift);
    const start = new Date(due.getTime() - (120 + ((id * 37) % 160)) * DAY);
    const modifiedHoursAgo = ((id * 29) % 70) + 1;
    return {
      id,
      code: 'DTO-' + String(id).padStart(3, '0'),
      title: r[0],
      summary: r[1],
      status: r[2],
      phase: r[3],
      department: r[4],
      owner: mockPerson(r[5]),
      startDate: start,
      dueDate: due,
      percentComplete: r[7],
      modified: new Date(now.getTime() - modifiedHoursAgo * 36e5),
      modifiedBy: mockPerson(r[5]),
      etag: '"1"',
      isFollowing: id === 2 || id === 23
    };
  });
}
