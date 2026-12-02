// GENERATED from "S25 Migration And Dedup Console.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S25 Migration And Dedup Console"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Badge, Button, Card, DefinitionsPanel, Input, Logo, Meter, NavRail, ThemeToggle, TopBar
import './S25MigrationAndDedupConsole.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultMode": "scan"
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1280,"height":1000}

const money = (paise) => {
  const r = Math.round(paise / 100);
  const s = String(r);
  if (s.length <= 3) return '\u20B9' + s;
  const head = s.slice(0, s.length - 3), tail = s.slice(-3);
  return '\u20B9' + head.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + tail;
};

const LOG_TONE = {
  'Drive state: import staged, word alias only': 'grey',
  'Drive state: in progress, word alias only': 'grey',
  'Row state: unverified, word alias only': 'grey',
  'Row state: verified, word alias only': 'green',
  'Row state: rejected, word alias only': 'red',
  'Custody state 0120, issued to person': 'green',
  'Work item state: open, word alias only': 'grey',
  'Binding state: awaiting a SKU, word alias only': 'grey',
  'SKU record state: proposed, word alias only': 'grey',
  'Licence axis state: pulled, word alias only': 'grey',
  'Licence axis state: not started, word alias only': 'grey',
  'Not a state, a note on the source': 'grey'
};

const NLW = 'NEEDS_LIVE_WIRE: this is not a custody state, and the pack has not numbered this machine. The state numbers for that flow are set in the LLD, so the word alias is shown and no code.';

const RAIL_GROUPS = [
  { label: 'Today', items: [
    { id: 'queue', label: 'My queue', icon: 'inbox' },
    { id: 'approvals', label: 'Approvals waiting', icon: 'fact_check', badge: '4' },
    { id: 'dispatch', label: 'Today\u2019s dispatches', icon: 'local_shipping' }
  ] },
  { label: 'Assets', items: [
    { id: 'register', label: 'Asset register', icon: 'inventory_2' },
    { id: 'stock', label: 'Stock position', icon: 'warehouse' },
    { id: 'transfers', label: 'Transfers and in transit', icon: 'swap_horiz' },
    { id: 'assignments', label: 'Assignments', icon: 'assignment_ind' },
    { id: 'loaners', label: 'Loaner pool', icon: 'devices' },
    { id: 'returns', label: 'Returns, repair and disposal', icon: 'build_circle' }
  ] },
  { label: 'Software', items: [
    { id: 'licences', label: 'Licences', icon: 'key' },
    { id: 'subs', label: 'Subscriptions', icon: 'autorenew' }
  ] },
  { label: 'People', items: [
    { id: 'joiners', label: 'Joiners and leavers', icon: 'group' },
    { id: 'custody', label: 'Custody by person', icon: 'person' }
  ] },
  { label: 'Places', items: [
    { id: 'sites', label: 'Sites and hubs', icon: 'location_on' },
    { id: 'rooms', label: 'Room audits', icon: 'meeting_room' }
  ] },
  { label: 'Services', items: [
    { id: 'vendors', label: 'Vendors', icon: 'handshake' },
    { id: 'warranty', label: 'Warranty and AMC', icon: 'verified' }
  ] },
  { label: 'Money', items: [
    { id: 'spend', label: 'Spend', icon: 'payments' },
    { id: 'book', label: 'Book value', icon: 'account_balance' }
  ] },
  { label: 'Insight', items: [
    { id: 'reports', label: 'Reports', icon: 'trending_up' },
    { id: 'recon', label: 'Reconciliation', icon: 'rule' },
    { id: 'movement', label: 'Movement log', icon: 'history' }
  ] },
  { label: 'Requests', items: [
    { id: 'requests', label: 'Requests', icon: 'list_alt' },
    { id: 'raise', label: 'Raise a request', icon: 'add_circle' }
  ] },
  { label: '\u2500\u2500\u2500\u2500  Governance', items: [
    { id: 'policies', label: 'Policies', icon: 'gavel' },
    { id: 'corrections', label: 'Corrections', icon: 'edit_note' },
    { id: 'migration', label: 'Migration and dedup', icon: 'move_down' },
    { id: 'vocab', label: 'State vocabulary', icon: 'menu_book' },
    { id: 'audit', label: 'Audit trail', icon: 'policy' }
  ] }
];

const IMPORT = { rowsIn: 1808, quarantined: 1593, verified: 184, rejected: 31 };

const SHEET_ROWS = [
  { what: 'Duplicate serials', where: 'Across 5 of the 13 tabs', measure: '12 serials', measureNote: 'Each on 2 or more rows',
    becomes: 'One work item per serial: establish which physical machine exists, then supersede the losing row on the corrections screen.',
    owner: 'Meera Raghavan', ownerRole: 'IT asset ops, Bengaluru', word: 'Rule broken, needs action', tone: 'danger',
    codeNote: 'Work item state, word alias only' },
  { what: 'Blank statuses', where: 'Largest tab, "Laptop Master"', measure: '198 of 295', measureNote: '67.1 percent (198 of 295)',
    becomes: 'One work item per row: determine the custody state from a scan or an MDM record, never from the neighbouring row.',
    owner: 'Kavya Iyer', ownerRole: 'IT asset ops, Hyderabad', word: 'Open, awaiting the walk', tone: 'neutral',
    codeNote: 'Work item state, word alias only' },
  { what: 'A block pasted four times', where: 'Tabs "Assets 2024" and "Assets final"', measure: '148 rows', measureNote: '37 distinct rows, pasted 4 times',
    becomes: 'One work item to collapse the block: keep one row per serial, quarantine the rest, and keep every paste in the log.',
    owner: 'Suresh Pillai', ownerRole: 'IT asset ops, Bengaluru', word: 'In progress', tone: 'neutral',
    codeNote: 'Work item state, word alias only' },
  { what: 'Eleven spellings of "In Use"', where: 'Across 9 of the 13 tabs', measure: '11 spellings', measureNote: '8 map cleanly, 3 do not',
    becomes: 'One work item to map each spelling to one custody state. Three spellings are ambiguous and are settled by a scan, not by a mapping.',
    owner: 'Anil Kapoor', ownerRole: 'IT governance, Bengaluru', word: 'In progress', tone: 'neutral',
    codeNote: 'Work item state, word alias only' },
  { what: 'A dashboard tab that disagrees with its own sheet', where: 'Tab "Dashboard"', measure: '96 against 1,808', measureNote: 'Claimed 96 assets, the tabs carry 1,808 rows',
    becomes: 'Not a work item and not imported. Recorded as the reason this drive exists, and the tab is not a source of any figure.',
    owner: 'Anil Kapoor', ownerRole: 'IT governance, Bengaluru', word: 'Not imported, recorded', tone: 'neutral',
    codeNote: 'Not a state, a note on the source' }
];

const WORK = [
  { id: 'W1', title: 'Resolve 12 duplicate serials', scope: '12 serials, 27 rows between them', owner: 'Owner: Meera Raghavan, IT asset ops, Bengaluru',
    word: 'Rule broken, needs action', tone: 'danger', progress: '4 of 12 settled', codeNote: 'Work item state, word alias only',
    detail: 'A serial identifies one machine. Two rows claiming the same serial means at least one of them is wrong, and until it is settled neither can leave quarantine. This is red because somebody has to act: nothing resolves itself here.',
    items: [
      { label: 'R9C4D5E6, on rows 411 and 1,109', note: 'Both rows name a Lenovo ThinkPad E14. Row 411 says Bengaluru, row 1,109 says Hyderabad. One machine cannot be in two cities.', word: 'Needs a scan to settle', tone: 'danger', action: 'Scan queued at Metro Central hub' },
      { label: 'FVFK9L2Q, on rows 88 and 903', note: 'Scanned on 20 August at the Southgate clinic. One physical machine found, so row 903 is the survivor and row 88 is superseded.', word: 'Settled by a scan', tone: 'success', action: 'Superseded on the corrections screen' },
      { label: 'CN0X4471, on rows 512, 1,204 and 1,661', note: 'Three rows, one monitor serial. Two of the three came from the block pasted four times, so they collapse with that work item.', word: 'Settled by a scan', tone: 'success', action: 'Superseded on the corrections screen' },
      { label: 'R7P2Q8R4, on rows 233 and 1,455', note: 'The reconciliation drive raised the same duplicate on 22 August from a walk. Same finding, two sources, one work item.', word: 'Needs a scan to settle', tone: 'danger', action: 'Scan queued at Techpark lab' }
    ],
    noteHint: 'Which physical machine you had in your hands is the only thing the two rows cannot tell apart.',
    btnHint: 'The verification row is written here. The losing row is superseded on the corrections screen, because a supersession needs a prior row and that screen owns it. Nothing on this screen merges two records.',
    foot: '4 of 12 settled, all four by a physical scan. The remaining 8 have scans queued at the site the sheet claims, and none of them is counted as an asset while it waits.' },
  { id: 'W2', title: 'Determine 198 blank statuses', scope: '198 of 295 rows on tab "Laptop Master"', owner: 'Owner: Kavya Iyer, IT asset ops, Hyderabad',
    word: 'Open, awaiting the walk', tone: 'neutral', progress: '61 of 198 determined', codeNote: 'Work item state, word alias only',
    detail: 'A blank status is not a status. Each of the 198 becomes one work item, and each is settled by a scan or an MDM record that says where the machine is and who holds it. Nothing is inferred from the row above it, which is how the sheet got here.',
    items: [
      { label: '61 determined from an MDM record', note: 'The machine reported in to Intune or Jamf with a signed in user, so custody state 0120 Issued to person is evidence rather than a guess.', word: 'Determined, custody state 20', tone: 'success', action: 'Out of quarantine' },
      { label: '112 awaiting a scan at the site the row claims', note: 'Queued against the reconciliation walks. Waiting is not an issue, so these are grey with their word alias.', word: 'Open, awaiting the walk', tone: 'neutral', action: 'Queued, no date promised' },
      { label: '25 where the row names no site either', note: 'No status and no location, so there is nowhere to send a walker. These sit until a scan finds the serial somewhere, and no state is guessed for them.', word: 'Open, no site to walk', tone: 'neutral', action: 'Held, absence recorded' }
    ],
    noteHint: 'What the scan or the MDM record showed. The row, the serial and the tab it came from are already held.',
    btnHint: 'Determining a status moves a row out of quarantine onto a custody state with its evidence attached. It does not create an asset: the row already existed in the sheet, and it becomes truth when the evidence does.',
    foot: '61 of 198 determined, 30.8 percent (61 of 198). The other 137 have no determined state and no assumed one.' },
  { id: 'W3', title: 'Collapse the block pasted four times', scope: '148 rows, 37 distinct, across 2 tabs', owner: 'Owner: Suresh Pillai, IT asset ops, Bengaluru',
    word: 'In progress', tone: 'neutral', progress: '37 of 37 identified, 22 collapsed', codeNote: 'Work item state, word alias only',
    detail: 'Someone pasted the same 37 rows into two tabs twice each. The 148 rows are 37 machines at most, and the paste is why the sheet\u2019s row count was never an asset count.',
    items: [
      { label: '22 collapsed to one row per serial', note: 'One row kept per serial, the other three quarantined with a pointer to the survivor. Every paste stays in the log: an append only log does not lose the mess it cleaned.', word: 'Collapsed', tone: 'success', action: '66 rows quarantined behind 22' },
      { label: '11 collapsed but not yet verified', note: 'One row survives per serial, and that survivor is still unverified. Collapsing is not verifying: it removes a duplicate, it does not prove a machine exists.', word: 'Collapsed, still unverified', tone: 'neutral', action: 'Awaiting a scan' },
      { label: '4 where the four pastes disagree with each other', note: 'The same serial carries two different models across the pastes, so which paste is right is not decidable from the sheet.', word: 'Open, pastes disagree', tone: 'neutral', action: 'Awaiting a scan' }
    ],
    noteHint: 'Which row you kept and why. The four pastes and their tabs are already held.',
    btnHint: 'Collapsing keeps one row per serial and quarantines the rest with a pointer to the survivor. No row is deleted, because the log is append only.',
    foot: '22 of 37 collapsed. The 15 remaining are not counted anywhere, and the 148 raw rows are never used as a count of anything.' },
  { id: 'W4', title: 'Map eleven spellings of "In Use" to one code', scope: '11 spellings across 9 tabs', owner: 'Owner: Anil Kapoor, IT governance, Bengaluru',
    word: 'In progress', tone: 'neutral', progress: '8 of 11 mapped', codeNote: 'Work item state, word alias only',
    detail: 'Eleven spellings are not eleven states. Eight of them mean one custody state and map cleanly. Three of them are ambiguous, and a mapping cannot settle an ambiguity: a scan can.',
    items: [
      { label: '"In Use", "in use", "In-Use", "IN USE", "Inuse", "In Use ", "Active", "Assigned"', note: 'All eight mean a live person holds the machine. They map to custody state 0120 Issued to person, and the mapping is recorded once with its author.', word: 'Mapped to custody state 20', tone: 'success', action: '8 spellings, 1 code' },
      { label: '"In Use - Lab"', note: 'This could mean a person in a lab holds it, custody state 0120, or the lab itself holds it, custody state 0130. The sheet cannot tell, so it is not mapped.', word: 'Ambiguous, not mapped', tone: 'neutral', action: 'Settled by a scan' },
      { label: '"In Use (Loaner)"', note: 'A loaner in a person\u2019s hands is custody state 0120, not 0140. State 0140 is where a loaner sits while nobody holds it. The spelling does not say which, so it is not mapped: the loan is marked by the movement kind on the row that moved it into 20, and the return by date lives on that same movement row.', word: 'Ambiguous, not mapped', tone: 'neutral', action: 'Settled by a scan' },
      { label: '"In Use?"', note: 'A question mark is not a state. Whoever typed it did not know either, so nothing is inferred from it.', word: 'Ambiguous, not mapped', tone: 'neutral', action: 'Settled by a scan' }
    ],
    noteHint: 'What the scan showed for an ambiguous spelling. The eight clean mappings need no sentence from you.',
    btnHint: 'The mapping is recorded once, with its author and its date, and every row carrying one of the eight spellings inherits it. The three ambiguous spellings stay unmapped, and their rows stay in quarantine.',
    foot: '8 of 11 mapped, covering 1,142 rows. The 3 ambiguous spellings cover 74 rows and none of them is given a state by this work item.' }
];

const SCANS = {
  'R9M8P2K1': {
    serial: 'R9M8P2K1', word: 'Verified, out of quarantine', tone: 'success',
    legacyLine: 'Legacy row 611, tab "Laptop Master". The sheet\u2019s status cell was blank.',
    codeNote: 'Landed on custody state 0120 Issued to person. That is a custody state, so it carries its four digit code in full.',
    enrichment: [
      { label: 'Model', value: 'Lenovo ThinkPad L14 Gen 4', sourceLine: 'Lenovo warranty API, read 22 Aug 2026', word: 'From the serial', tone: 'success' },
      { label: 'RAM and storage', value: '16 GB, 512 GB', sourceLine: 'Lenovo warranty API, read 22 Aug 2026', word: 'From the serial', tone: 'success', hasSheet: true, sheetValue: 'blank' },
      { label: 'Warranty', value: 'In coverage to 14 Mar 2027', sourceLine: 'Lenovo warranty API, read 22 Aug 2026', word: 'From the serial', tone: 'success' },
      { label: 'Purchase year', value: '2024', sourceLine: 'Lenovo warranty API, ship date 14 Mar 2024', word: 'From the serial', tone: 'success', hasSheet: true, sheetValue: '2023' },
      { label: 'Holder', value: 'Ananya Rao, lab operations, Metro Central hub', sourceLine: 'Confirmed by the scan on 22 Aug 2026', word: 'Confirmed at the scan', tone: 'success', hasSheet: true, sheetValue: 'A. Rao' }
    ],
    enrichmentFoot: 'Five facts, none of them typed. The vendor API answers model, config, warranty and ship date from the serial alone, and where the sheet disagreed the sheet is shown next to it rather than silently overwritten.',
    choices: [
      { key: 'confirm', label: 'The holder in front of me is the holder on the row', note: 'Lands on custody state 0120 Issued to person, with the scan as its evidence. The sheet\u2019s spelling of the name does not need correcting, because the row is bound to the person record, not to the string.' },
      { key: 'other', label: 'Somebody else holds it', note: 'Lands on custody state 0120 against the person actually holding it. The sheet\u2019s claim stays on the record as the superseded row.' },
      { key: 'nobody', label: 'Nobody holds it, it was in a cupboard', note: 'Lands on custody state 0110 Available, central stock. A machine in a cupboard is not issued to anyone, whatever the sheet said.' }
    ],
    noteHint: 'Where you were standing and who handed it to you. Everything else on this scan came from the serial or the register.',
    log: [
      ['Sheet imported. 1,808 rows staged, every one unverified.', '15 Aug 09:00 IST', 'Anil Kapoor', 'Drive state: import staged, word alias only'],
      ['Row 611 quarantined: status cell blank, no state inferred.', '15 Aug 09:04 IST', 'System', 'Row state: unverified, word alias only'],
      ['Serial R9M8P2K1 scanned at Metro Central hub. Ananya Rao holding it.', '22 Aug 11:20 IST', 'Meera Raghavan', 'Custody state 0120, issued to person'],
      ['Lenovo warranty API read from the serial: model, config, warranty and ship date filled.', '22 Aug 11:20 IST', 'System', 'Row state: verified, word alias only'],
      ['Sheet said purchase year 2023, the API ship date says 2024. Both kept, API taken as the source.', '22 Aug 11:21 IST', 'System', 'Row state: verified, word alias only']
    ]
  },
  'FVFL2M4P': {
    serial: 'FVFL2M4P', word: 'Verified, out of quarantine', tone: 'success',
    legacyLine: 'Legacy row 244, tab "Macs". The sheet\u2019s status cell said "In Use (Loaner)".',
    codeNote: 'Landed on custody state 0120 Issued to person, and the movement row carries the movement kind loan with its return by date. Not custody state 0140: nobody person held is ever in 0140.',
    enrichment: [
      { label: 'Model', value: 'Apple MacBook Air M2', sourceLine: 'Apple Business Manager, read 21 Aug 2026', word: 'From the serial', tone: 'success' },
      { label: 'RAM and storage', value: '16 GB, 512 GB', sourceLine: 'Apple Business Manager, read 21 Aug 2026', word: 'From the serial', tone: 'success', hasSheet: true, sheetValue: '8 GB, 256 GB' },
      { label: 'Warranty', value: 'In coverage to 09 Feb 2027', sourceLine: 'Apple Business Manager, read 21 Aug 2026', word: 'From the serial', tone: 'success' },
      { label: 'Purchase year', value: '2024', sourceLine: 'Apple Business Manager, enrolled 09 Feb 2024', word: 'From the serial', tone: 'success' },
      { label: 'Holder', value: 'Nikhil Bansal, inside sales, Northside lab', sourceLine: 'Confirmed by the scan on 21 Aug 2026', word: 'Confirmed at the scan', tone: 'success' }
    ],
    enrichmentFoot: 'The sheet said 8 GB and 256 GB. Apple Business Manager says 16 GB and 512 GB against the same serial, so the sheet\u2019s config was wrong and is kept next to the truth rather than deleted.',
    choices: [
      { key: 'loan', label: 'It is a loan, and the loan record says when it is due back', note: 'Lands on custody state 0120 Issued to person. The loan is marked by the movement kind on that movement row, and the return by date lives on the same row: state alone cannot tell a loan from a permanent issue, and nothing here tries.' },
      { key: 'perm', label: 'It is a permanent issue, not a loan', note: 'Also custody state 0120 Issued to person, with no loan movement kind and no return by. Same state, different movement kind: that is the only thing that distinguishes them.' },
      { key: 'nobody', label: 'Nobody holds it', note: 'A loaner nobody holds is custody state 0140 Loaner pool. A loaner in somebody\u2019s hands never is.' }
    ],
    noteHint: 'Whether Nikhil is holding it as a loan or as his own machine is the one thing the sheet\u2019s spelling could not say.',
    log: [
      ['Row 244 quarantined: status "In Use (Loaner)" is one of the 3 ambiguous spellings, so no state was inferred.', '15 Aug 09:06 IST', 'System', 'Row state: unverified, word alias only'],
      ['Serial FVFL2M4P scanned at Northside lab. Nikhil Bansal holding it.', '21 Aug 15:40 IST', 'Sneha Kulkarni', 'Custody state 0120, issued to person'],
      ['Apple Business Manager read from the serial. Config on the sheet contradicted: 8 GB against 16 GB.', '21 Aug 15:40 IST', 'System', 'Row state: verified, word alias only'],
      ['Marked as a loan by the movement kind on the movement row, with the return by date on that same row.', '21 Aug 15:44 IST', 'Sneha Kulkarni', 'Custody state 0120, issued to person']
    ]
  },
  'R8W2X6Y1': {
    serial: 'R8W2X6Y1', word: 'Rejected, needs action', tone: 'danger',
    legacyLine: 'Legacy row 1,377, tab "Assets final". The sheet gave this serial and no other field.',
    codeNote: 'No custody state. A rejected row never reaches one, so there is no code to show.',
    enrichment: [
      { label: 'Model', value: 'Not returned', sourceLine: 'Lenovo warranty API, read 22 Aug 2026', word: 'Serial not recognised', tone: 'danger' },
      { label: 'RAM and storage', value: 'Not known', sourceLine: 'No source, so no value is shown', word: 'No source', tone: 'neutral' },
      { label: 'Warranty', value: 'Not known', sourceLine: 'No source, so no value is shown', word: 'No source', tone: 'neutral' },
      { label: 'Purchase year', value: 'Not known', sourceLine: 'No source, so no value is shown', word: 'No source', tone: 'neutral' },
      { label: 'Holder', value: 'Not known', sourceLine: 'The row named nobody', word: 'No source', tone: 'neutral' }
    ],
    enrichmentFoot: 'The serial is 8 characters where Lenovo serials are 8, so it passed the format check and failed the vendor lookup. Nothing is filled in from a guess: four facts show their absence with the reason, and no placeholder figure appears.',
    choices: [
      { key: 'retype', label: 'The serial was mistyped in the sheet, I have the real one', note: 'A corrected serial is a new import row, not an edit of this one. This row stays rejected in the log with its reason.' },
      { key: 'exists', label: 'The machine exists, I am holding it', note: 'Then the serial on the chassis is the truth and the sheet\u2019s was wrong. Scanning the chassis creates the row from evidence, and this row stays rejected.' },
      { key: 'gone', label: 'No such machine can be found', note: 'The row stays rejected with its reason. A rejected row is never counted as an asset, and it is never deleted either.' }
    ],
    noteHint: 'Required. Why this row was rejected in your words, because the automated reason only says the lookup failed.',
    log: [
      ['Row 1,377 imported: serial present, every other field blank.', '15 Aug 09:11 IST', 'System', 'Row state: unverified, word alias only'],
      ['Lenovo warranty API returned no record for R8W2X6Y1.', '22 Aug 10:02 IST', 'System', 'Row state: rejected, word alias only'],
      ['Rejected with reason: serial not recognised by the vendor and no other field to identify the machine.', '22 Aug 10:02 IST', 'System', 'Row state: rejected, word alias only'],
      ['Red because somebody has to act. A serial the vendor does not know is either a typo or a machine nobody can account for.', '22 Aug 10:03 IST', 'Meera Raghavan', 'Row state: rejected, word alias only']
    ]
  }
};

const SKUS = [
  { id: 'S1', serial: 'R9M8P2K1', model: 'Lenovo ThinkPad L14 Gen 4', idLine: 'Legacy row 611. 2024. 16 GB RAM. 512 GB storage.',
    word: 'Verified, awaiting a SKU', tone: 'neutral', codeNote: 'Binding state, word alias only',
    lead: 'The verified row carries a model and a config from the vendor API. Binding it to a SKU record is what lets the register say what this machine would cost to replace, and that figure is never the book value.',
    options: [
      { key: 'match', label: 'Bind to SKU-LAP-W-16-512, Windows laptop, 16 GB, 512 GB', price: money(7899000), note: 'An exact config match on the existing SKU record. 41 verified rows are already bound to it.', codeNote: 'SKU record state: active, word alias only' },
      { key: 'near', label: 'Bind to SKU-LAP-W-16-256, Windows laptop, 16 GB, 256 GB', price: money(6699000), note: 'Storage does not match. Binding to a near SKU would make every replacement estimate off by one tier, which is how a catalogue starts lying.', codeNote: 'SKU record state: active, word alias only' },
      { key: 'propose', label: 'Create a new SKU record in a proposed state', price: 'Price not set yet', note: 'Only if no SKU fits. A proposed SKU carries no price until procurement quotes it, so no replacement figure is available while it is proposed.', codeNote: 'SKU record state: proposed, word alias only' }
    ],
    moneyNote: 'Replacement value is what the SKU costs today, actual quote from procurement on 04 August 2026. Purchase cost on legacy row 611 was blank in the sheet, so no purchase figure is shown for it. Book value is a separate finance fact and is never the same number as either. Committed spend against SKU-LAP-W-16-512 today, 2 approved orders: ' + money(15798000) + '. Actual and committed are never summed.' },
  { id: 'S2', serial: 'FVFL2M4P', model: 'Apple MacBook Air M2', idLine: 'Legacy row 244. 2024. 16 GB RAM. 512 GB storage.',
    word: 'Verified, awaiting a SKU', tone: 'neutral', codeNote: 'Binding state, word alias only',
    lead: 'The sheet\u2019s config was wrong and Apple Business Manager corrected it. The SKU has to be bound to the config the vendor reports, not to the config the sheet claimed, or the catalogue inherits the sheet\u2019s error.',
    options: [
      { key: 'match', label: 'Bind to SKU-LAP-M-16-512, Mac laptop, 16 GB, 512 GB', price: money(13499000), note: 'Matches what Apple Business Manager reports against this serial. 18 verified rows are already bound to it.', codeNote: 'SKU record state: active, word alias only' },
      { key: 'sheet', label: 'Bind to SKU-LAP-M-8-256, Mac laptop, 8 GB, 256 GB', price: money(9999000), note: 'This is what the sheet said. Binding to it would carry the sheet\u2019s error into the catalogue and understate every replacement of this machine.', codeNote: 'SKU record state: active, word alias only' },
      { key: 'propose', label: 'Create a new SKU record in a proposed state', price: 'Price not set yet', note: 'Not needed here: an exact SKU already exists. A proposed SKU is for a config the catalogue has never seen.', codeNote: 'SKU record state: proposed, word alias only' }
    ],
    moneyNote: 'Replacement value is the SKU price today, actual quote from procurement on 04 August 2026. The sheet recorded a purchase cost of ' + money(9499000) + ' on row 244, which is a purchase cost and not a book value and not a replacement value. Three different figures, three different meanings, never added together.' },
  { id: 'S3', serial: 'HW19J904', model: 'Honeywell 1900 barcode scanner', idLine: 'Legacy row 1,502. 2022. RAM not applicable. Storage not applicable.',
    word: 'Verified, no SKU exists', tone: 'warning', codeNote: 'Binding state, word alias only',
    lead: 'The catalogue has no scanner SKU at all. This is the case a proposed SKU record exists for: a real config the catalogue has never carried, created here and priced by procurement later.',
    options: [
      { key: 'propose', label: 'Create SKU-SCN-1900 in a proposed state', price: 'Price not set yet', note: 'Carries the model, the vendor and the config from the verified row. It is proposed, not active, so nothing can be ordered against it and no replacement figure is published from it.', codeNote: 'SKU record state: proposed, word alias only' },
      { key: 'near', label: 'Bind to SKU-LAP-W-16-512, Windows laptop', price: money(7899000), note: 'A scanner is not a laptop. Binding to the nearest existing SKU because one exists is how a catalogue becomes fiction.', codeNote: 'SKU record state: active, word alias only' },
      { key: 'skip', label: 'Leave it unbound for now', note: 'Honest, and it stays out of every replacement figure until it is bound. Unbound is not an error, it is a stated gap.', price: 'No figure available', codeNote: 'Binding state, word alias only' }
    ],
    moneyNote: 'A proposed SKU has no price until procurement quotes it, so no replacement value is shown rather than a placeholder. The sheet recorded a purchase cost of ' + money(1899000) + ' on row 1,502, which is evidence of what was paid in 2022 and is not a price today.' }
];

const LICENCES = [
  { id: 'L1', vendor: 'Google Workspace', console: 'Admin console, pulled by Deepak Shetty',
    consoleHolds: '214 licensed accounts', pulledOn: 'Pulled 18 Aug 2026, manual export',
    registerBelieves: '187 assignments', registerNote: 'From the sheet\u2019s "Licences" tab',
    orphanSeats: '19 seats', orphanNote: 'Account live, no live holder', orphanTone: 'danger',
    orphanHolders: '6 holders', holderNote: 'Register says a seat, console has none',
    word: 'Pulled, work items raised', tone: 'success', owner: 'Owner: Deepak Shetty, IT operations, Noida',
    codeNote: 'Licence work item state, word alias only',
    items: [
      { label: '19 seats with no live holder', note: 'Each seat is a work item: confirm the person has left, then reclaim the seat. 13 match a leaver record from 2025 or 2026, and 6 match nobody at all, which is the harder half.', owner: 'Owner: Deepak Shetty, IT operations, Noida', word: 'Needs action, still billing', tone: 'danger', codeNote: 'Work item state, word alias only' },
      { label: '6 holders the register gives a seat and the console does not', note: 'Either the register is wrong or the person lost access quietly. Each is a work item to check with the person, not a seat to create.', owner: 'Owner: Deepak Shetty, IT operations, Noida', word: 'Open, awaiting a check', tone: 'neutral', codeNote: 'Work item state, word alias only' },
      { label: '27 accounts the register never knew about', note: 'In the console under our domain, absent from the sheet\u2019s licence tab. The sheet was never a seat register, which is the finding.', owner: 'Owner: Anil Kapoor, IT governance, Bengaluru', word: 'Open, awaiting a check', tone: 'neutral', codeNote: 'Work item state, word alias only' }
    ],
    foot: '19 seats with no live holder are red because each one is money leaving every month for nobody. The other two work items are waiting on a check, so they are grey with their word alias.' },
  { id: 'L2', vendor: 'Microsoft 365', console: 'Entra ID and admin centre, pulled by Deepak Shetty',
    consoleHolds: '168 assigned licences', pulledOn: 'Pulled 18 Aug 2026, manual export',
    registerBelieves: '151 assignments', registerNote: 'From the sheet\u2019s "Licences" tab',
    orphanSeats: '11 seats', orphanNote: 'Licence assigned, no live holder', orphanTone: 'danger',
    orphanHolders: '9 holders', holderNote: 'Register says a seat, console has none',
    word: 'Pulled, work items raised', tone: 'success', owner: 'Owner: Deepak Shetty, IT operations, Noida',
    codeNote: 'Licence work item state, word alias only',
    items: [
      { label: '11 licences assigned to accounts with no live holder', note: 'Each is a work item to confirm the leaver and reclaim the licence. 3 of the 11 are E3 licences, which are the expensive ones to leave running.', owner: 'Owner: Deepak Shetty, IT operations, Noida', word: 'Needs action, still billing', tone: 'danger', codeNote: 'Work item state, word alias only' },
      { label: '9 holders the register gives a seat and the console does not', note: 'Checked with the person, not created in the console. A seat created to match a register is a seat nobody asked for.', owner: 'Owner: Deepak Shetty, IT operations, Noida', word: 'Open, awaiting a check', tone: 'neutral', codeNote: 'Work item state, word alias only' },
      { label: '17 assignments the register never knew about', note: 'In the tenant, absent from the sheet. Same shape of finding as the Google axis and the same kind of gap.', owner: 'Owner: Anil Kapoor, IT governance, Bengaluru', word: 'Open, awaiting a check', tone: 'neutral', codeNote: 'Work item state, word alias only' }
    ],
    foot: '11 licences with no live holder are red because they are billing now. Everything else here is waiting on a check.' },
  { id: 'L3', vendor: 'Adobe', console: 'Admin console, access not yet granted',
    consoleHolds: 'Not known', pulledOn: 'No pull has run',
    registerBelieves: '24 assignments', registerNote: 'From the sheet\u2019s "Licences" tab, unverified',
    orphanSeats: 'No count', orphanNote: 'The check has not run', orphanTone: 'grey',
    orphanHolders: 'No count', holderNote: 'The check has not run',
    word: 'Not started, access requested', tone: 'neutral', owner: 'Owner: Deepak Shetty, IT operations, Noida',
    codeNote: 'Licence work item state, word alias only',
    items: [
      { label: 'No orphan seat count for Adobe', note: 'Admin console access was requested on 20 August 2026 and has not been granted. No pull has run, so there is nothing to compare the register against.', owner: 'Owner: Deepak Shetty, IT operations, Noida', word: 'Not started, no count', tone: 'neutral', codeNote: 'Work item state, word alias only' },
      { label: 'The 24 assignments the sheet claims are unverified', note: 'They are in quarantine like every other imported row. A number the sheet asserted is not a seat until the console confirms it.', owner: 'Owner: Anil Kapoor, IT governance, Bengaluru', word: 'Unverified, held', tone: 'neutral', codeNote: 'Row state, word alias only' }
    ],
    foot: 'Adobe shows no orphan count and no gap figure. A check that has not run has no failure count: deriving one from 24 unverified rows would invent the work. Not started is waiting, so it is grey with its word alias, not red.' }
];

const DEFINITIONS = [
  { term: 'Slice', definition: 'The named set of rows a view is showing. Every count on this screen belongs to the one time Phase 1 migration drive, over the 1,808 rows imported from the 13 tab spreadsheet on 15 August 2026, as at the stated time.' },
  { term: 'One time drive', definition: 'This screen runs once, to move a spreadsheet into the register. It is not a recurring job and it has no schedule. Ongoing accuracy is measured by the reconciliation cycles, which are a different screen and a different rhythm.' },
  { term: 'Quarantine', definition: 'The visible holding area every imported row lands in. A quarantined row is unverified, is not register truth, and is never counted as an asset anywhere in the product. It is a place you can look at, not a background process.' },
  { term: 'Unverified', definition: 'A row the sheet asserted and nothing has confirmed. The sheet is not evidence of itself.' },
  { term: 'Verified', definition: 'A row confirmed by one of exactly three things: a physical scan, an MDM record, or a vendor API record against the serial. Confirmed rows leave quarantine and land on a custody state.' },
  { term: 'Rejected', definition: 'A row that cannot become an asset and carries the reason why. A rejected row is never deleted and never counted. Red, because a serial no vendor recognises needs somebody to act on it.' },
  { term: 'Accuracy denominator', definition: 'The imported set is the denominator and what verification confirms is the numerator. Both are stated, always, so nobody can quote the share without the base it was measured against.', formula: 'Verified share = rows verified divided by rows imported, 184 of 1,808' },
  { term: 'No fleet total', definition: 'This screen prints no verified fleet count. The count is unknown until the drive completes, and the old sheet\u2019s dashboard tab claiming 96 assets over 1,808 rows is exactly what printing an unverified total looks like.' },
  { term: 'No seat total', definition: 'Two consoles have been pulled and one has not, so no seat estate figure exists. The orphan seat baseline is the output of this drive, not an input to it.' },
  { term: 'Work item', definition: 'What the sheet\u2019s mess becomes: a task with an owner and its own resolution, not a data value to accept. A duplicate serial, a blank status, a paste to collapse and a spelling to map are all work items.' },
  { term: 'Vendor API enrichment', definition: 'Model, config, warranty and ship date read from the serial by the vendor\u2019s own API, so nobody types them. Where the sheet disagrees, both are shown and the API is the source.' },
  { term: 'SKU binding', definition: 'Attaching a verified row to a SKU record so the register can say what the machine would cost to replace today. Where no SKU fits, a new one is created in a proposed state, which carries no price until procurement quotes it.' },
  { term: 'Replacement value, purchase cost and book value', definition: 'Three different figures with three different meanings. Replacement value is what the SKU costs today. Purchase cost is what was paid, where the sheet recorded it. Book value is a finance fact. They are never conflated and never summed.' },
  { term: 'Actual and committed', definition: 'An invoice paid is actual. An approved order not yet invoiced is committed. Shown separately, never added into one number.' },
  { term: 'State codes are four digits, xxyy', definition: 'The first two digits name the place, the last two name the state in that place. 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. The same last two digits in a different place is a different code, and the code says which, so the two can never be confused. A bare two digit state is never printed on this screen. The places: 01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive.' },
  { term: 'Custody states, flow 01', definition: '0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0150 In repair. 0160 Reserved for an upcoming hire. 0170 In transit between cities. 0180 Pending retrieval. 0190 Pending inspection. Stored as integers, shown as editable word aliases. These are the only integers on this screen.' },
  { term: 'The loaner trap', definition: 'A loaner in a person\u2019s hands is custody state 0120, not 0140. State 0140 is where a loaner sits while nobody holds it, so nothing person held is ever in 0140 and no overdue loaner view may key on 0140. A loan and a permanent issue both land in 0120, so state alone cannot tell them apart: the loan is marked by the movement kind on the movement row that moved the asset into 0120, and the return by date lives on that same movement row.' },
  { term: 'Non custody states on this screen', definition: 'The drive, a row, a work item, a binding, the licence axis and a SKU record each have their own lifecycle and the pack has not numbered any of them. No code is borrowed from another place to fill the gap: a row awaiting a SKU is not 0110, and a rejected row is not 0280, because 0280 is a request state and a legacy row is not a request. Their word aliases are shown and no integer at all. NEEDS_LIVE_WIRE: the integers for those machines are set in the LLD. Borrowing a custody integer for one of them would look authoritative and be wrong.' },
  { term: 'Superseding row', definition: 'Nothing is edited in place. A duplicate resolved, a config corrected or a status determined is a new row that supersedes the prior one, and the corrections screen owns that write. The append only log keeps every paste and every rejection.' }
];

class S25MigrationAndDedupConsole extends DCLogic {
  render() {
    const v = this.vals()
    // #dc-root > .sc-host reproduces the two wrapper divs the canvas runtime
    // creates around every screen: boot() replaces <x-dc> with div#dc-root, and
    // the host component renders div.sc-host inside it. Both are unstyled, but
    // reproducing them keeps the DOM the gate photographs identical to the one
    // the master was photographed from.
    return (
      <div id="dc-root">
        <div className="sc-host">
          <div style={{"display":"flex","minHeight":"100vh","minWidth":"1280px","background":"var(--surface-sunken)","fontFamily":"var(--font-brand)","color":"var(--text-body)","textWrap":"pretty"}}>
            {"\n\n  "}
            <div className="sc-host-x" style={{ display: "contents" }}>
              <__DS.NavRail groups={R(v," railGroups ")} active={R(v," railActive ")} onSelect={R(v," noop ")} header={R(v," railHeader ")} />
            </div>
            {"\n\n  "}
            <div style={{"flex":"1","minWidth":"1044px","display":"flex","flexDirection":"column"}}>
              {"\n\n    "}
              <header style={{"height":"var(--header-height)","flex":"none","display":"flex","alignItems":"center","gap":"var(--space-lg)","padding":"0 var(--space-xl)","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)"}}>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Logo variant={"horizontal"} tone={"colour"} height={R(v," 24 ")} assetPath={"assets"} />
                </div>
                {"\n      "}
                <div style={{"flex":"1","maxWidth":"420px"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Input icon={"search"} value={R(v," searchValue ")} onChange={R(v," onSearch ")} placeholder={"Scan a tag, or type a serial or REQ-2026-00417"} aria-label={"Global search"} />
                  </div>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"marginLeft":"auto","display":"flex","alignItems":"center","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"textAlign":"right"}}>
                    {"\n          "}
                    <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Meera Raghavan"}
                    </div>
                    {"\n          "}
                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT asset ops, Bengaluru, Metro Central hub. Signed in with SSO OAuth."}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.ThemeToggle compact={R(v," true ")} />
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </header>
              {"\n\n    "}
              <div className="sc-host-x" style={{ display: "contents" }}>
                <__DS.TopBar title={"Migration and dedup console"} subtitle={R(v," topSub ")} actions={R(v," topActions ")} />
              </div>
              {"\n\n    "}
              <main style={{"flex":"1","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={"Quarantine, and what came in"} subtitle={R(v," importSub ")}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(320px, 1fr) minmax(330px, 1.05fr) minmax(280px, 0.9fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n\n          "}
                      <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Quarantine, unverified, not register truth"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","marginTop":"var(--space-3xs)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--font-weight-bold) var(--text-4xl)/var(--leading-tight) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," quarantine.count ")}
                          </div>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                              {"Unverified, held"}
                            </__DS.Badge>
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)"}}>
                          {T(v," quarantine.line ")}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          {Arr(R(v," quarantine.rows ")).map((__it, __i) => { const v14 = { ...v, "q": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                    {T(v14," q.label ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","fontWeight":"var(--font-weight-bold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," q.value ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v14," q.note ")}
                                </div>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                          {T(v," quarantine.foot ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Import summary, one time Phase 1 drive"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                          {"\n              "}
                          {Arr(R(v," summary ")).map((__it, __i) => { const v14 = { ...v, "s": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v14," s.label ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={S(R(v14," s.valueStyle "))}>
                                    {T(v14," s.value ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"marginTop":"var(--space-3xs)"}}>
                                  {"\n                    "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Meter value={R(v14," s.count ")} max={R(v14," s.total ")} tone={R(v14," s.meterTone ")} />
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                                  {T(v14," s.note ")}
                                </div>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                          {T(v," summaryFoot ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"The accuracy denominator, stated"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--font-weight-bold) var(--text-2xl)/var(--leading-tight) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","marginTop":"var(--space-3xs)"}}>
                          {T(v," denominator.headline ")}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)"}}>
                          {T(v," denominator.line ")}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          {Arr(R(v," denominator.rows ")).map((__it, __i) => { const v14 = { ...v, "d": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                  {T(v14," d.label ")}
                                </span>
                                {"\n                  "}
                                <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," d.value ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                          {T(v," denominator.foot ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n        "}
                    </div>
                    {"\n      "}
                  </__DS.Card>
                </div>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={"The sheet this drive replaces"} subtitle={R(v," sheetSub ")} flush={R(v," true ")}>
                    {"\n        "}
                    <div style={{"overflowX":"auto","padding":"0 var(--space-xl) var(--space-xl)"}}>
                      {"\n          "}
                      <div style={S(R(v," sheetHeadStyle "))}>
                        {"\n            "}
                        {Arr(R(v," sheetColumns ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n              "}
                            <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {T(v13," c ")}
                            </div>
                            {"\n            "}
                          </React.Fragment>
                        ) })}
                        {"\n          "}
                      </div>
                      {"\n          "}
                      {Arr(R(v," sheetRows ")).map((__it, __i) => { const v12 = { ...v, "r": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div style={S(R(v12," r.rowStyle "))}>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                {T(v12," r.what ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," r.where ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.measure ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," r.measureNote ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                {T(v12," r.becomes ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {T(v12," r.owner ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," r.ownerRole ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," r.tone ")} dot={R(v12," true ")}>
                                  {T(v12," r.word ")}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                {T(v12," r.codeNote ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n          "}
                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                        {T(v," sheetFoot ")}
                      </div>
                      {"\n        "}
                    </div>
                    {"\n      "}
                  </__DS.Card>
                </div>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={R(v," paneTitle ")} subtitle={R(v," paneSub ")}>
                    {"\n        "}
                    <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","marginBottom":"var(--space-lg)"}}>
                      {"\n          "}
                      {Arr(R(v," modes ")).map((__it, __i) => { const v12 = { ...v, "m": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <button onClick={R(v12," m.onClick ")} style={S(R(v12," m.style "))}>
                            {T(v12," m.label ")}
                          </button>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n        "}
                    </div>
                    {"\n\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(440px, 1.2fr) minmax(340px, 1fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n\n          "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)","minWidth":"0"}}>
                        {"\n\n            "}
                        {R(v," isScan ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"Scan the serial on the machine"} hint={R(v," scanHint ")} icon={"qr_code_scanner"} value={R(v," searchValue ")} onChange={R(v," onSearch ")} placeholder={"Scanner ready, or type a serial"} />
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," scanSamples ")).map((__it, __i) => { const v17 = { ...v, "s": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," s.onClick ")} style={S(R(v17," s.style "))}>
                                      {T(v17," s.label ")}
                                    </button>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-inset)"}}>
                              {"\n                  "}
                              <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                {"\n                    "}
                                <div style={{"font":"var(--type-label)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v," scan.serial ")}
                                </div>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={R(v," scan.tone ")} dot={R(v," true ")}>
                                    {T(v," scan.word ")}
                                  </__DS.Badge>
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                {T(v," scan.legacyLine ")}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                {T(v," scan.codeNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Filled from the serial, nobody types these"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," scan.enrichment ")).map((__it, __i) => { const v17 = { ...v, "e": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","padding":"var(--space-sm) var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {T(v17," e.label ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," e.value ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," e.sourceLine ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right","maxWidth":"200px"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," e.tone ")}>
                                            {T(v17," e.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        {R(v17," e.hasSheet ") ? (<>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-caption)","color":"var(--text-body)","marginTop":"2px"}}>
                                            {"Sheet said: "}
                                            {T(v17," e.sheetValue ")}
                                          </div>
                                          {"\n                          "}
                                        </>) : null}
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," scan.enrichmentFoot ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"The one choice this scan needs"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," scan.choices ")).map((__it, __i) => { const v17 = { ...v, "c": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," c.onClick ")} style={S(R(v17," c.style "))}>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                        {T(v17," c.label ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                        {T(v17," c.note ")}
                                      </div>
                                      {"\n                      "}
                                    </button>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence for the verification row"} hint={R(v," scan.noteHint ")} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," scanNote ")} onChange={R(v," onScanNote ")} placeholder={"What you had in your hands, and where"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," scanBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," scanBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," scanBtnHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isWork ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Hardware work items, each one a task with an owner"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," workItems ")).map((__it, __i) => { const v17 = { ...v, "w": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div onClick={R(v17," w.onClick ")} style={S(R(v17," w.rowStyle "))}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                          {T(v17," w.title ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," w.scope ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," w.owner ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," w.tone ")} dot={R(v17," true ")}>
                                            {T(v17," w.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                          {T(v17," w.codeNote ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," w.progress ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {T(v," workSel.title ")}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {T(v," workSel.detail ")}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-md)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," workSel.items ")).map((__it, __i) => { const v17 = { ...v, "i": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," i.label ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," i.note ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right","maxWidth":"220px"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," i.tone ")} dot={R(v17," true ")}>
                                            {T(v17," i.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," i.action ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," workSel.foot ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence on how you settled it"} hint={R(v," workSel.noteHint ")} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," workNote ")} onChange={R(v," onWorkNote ")} placeholder={"What you established, and from what"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," workBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," workBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," workSel.btnHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isSku ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Legacy rows waiting on a SKU binding"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," skuRows ")).map((__it, __i) => { const v17 = { ...v, "s": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div onClick={R(v17," s.onClick ")} style={S(R(v17," s.rowStyle "))}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," s.serial ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                          {T(v17," s.model ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," s.idLine ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," s.tone ")} dot={R(v17," true ")}>
                                            {T(v17," s.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                          {T(v17," s.codeNote ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Binding "}
                                {T(v," skuSel.serial ")}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {T(v," skuSel.lead ")}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)"}}>
                                {"\n                    "}
                                {Arr(R(v," skuOptions ")).map((__it, __i) => { const v17 = { ...v, "o": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," o.onClick ")} style={S(R(v17," o.style "))}>
                                      {"\n                        "}
                                      <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                          {T(v17," o.label ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," o.price ")}
                                        </span>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                        {T(v17," o.note ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                        {T(v17," o.codeNote ")}
                                      </div>
                                      {"\n                      "}
                                    </button>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                                {T(v," skuSel.moneyNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence for the binding row"} hint={"The serial, the model, the config and the SKU catalogue are already held. Why this SKU is the only new fact."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," skuNote ")} onChange={R(v," onSkuNote ")} placeholder={"Why this SKU"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," skuBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," skuBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," skuBtnHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isLicence ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"The licence half of the drive, which the hardware work does not cover"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {"Walking a floor finds machines. It finds no seats. Every licence pool is reconciled against the vendor's own admin console in this same one time drive, as work items with owners in the same shape as the hardware ones. This is the orphan seat baseline, and it does not exist until this runs."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"overflowX":"auto"}}>
                              {"\n                  "}
                              <div style={S(R(v," licenceHeadStyle "))}>
                                {"\n                    "}
                                {Arr(R(v," licenceColumns ")).map((__it, __i) => { const v17 = { ...v, "c": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {T(v17," c ")}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              {Arr(R(v," licenceRows ")).map((__it, __i) => { const v16 = { ...v, "l": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <div onClick={R(v16," l.onClick ")} style={S(R(v16," l.rowStyle "))}>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                        {T(v16," l.vendor ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," l.console ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," l.consoleHolds ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," l.pulledOn ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," l.registerBelieves ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," l.registerNote ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={S(R(v16," l.orphanStyle "))}>
                                        {T(v16," l.orphanSeats ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," l.orphanNote ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," l.orphanHolders ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," l.holderNote ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div className="sc-host-x" style={{ display: "contents" }}>
                                        <__DS.Badge tone={R(v16," l.tone ")} dot={R(v16," true ")}>
                                          {T(v16," l.word ")}
                                        </__DS.Badge>
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                        {T(v16," l.owner ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                        {T(v16," l.codeNote ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {T(v," licenceSel.vendor ")}
                                {", the work items this produced"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," licenceSel.items ")).map((__it, __i) => { const v17 = { ...v, "i": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                          {T(v17," i.label ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," i.note ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," i.owner ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right","maxWidth":"200px"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," i.tone ")} dot={R(v17," true ")}>
                                            {T(v17," i.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                          {T(v17," i.codeNote ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," licenceSel.foot ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                              {"\n                  "}
                              <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"No seat total is printed"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {"Two consoles have been pulled and one has not. Adding what two consoles hold and calling it the seat estate would be the dashboard tab's mistake in a new colour. The orphan seat baseline is what this drive produces, so it does not exist until the drive completes."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n          "}
                      </div>
                      {"\n\n          "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)","minWidth":"0"}}>
                        {"\n            "}
                        <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-sunken)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"What makes a row register truth"}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-md)"}}>
                            {"\n                "}
                            {Arr(R(v," truthRules ")).map((__it, __i) => { const v15 = { ...v, "t": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Badge tone={R(v15," t.tone ")} dot={R(v15," true ")}>
                                      {T(v15," t.word ")}
                                    </__DS.Badge>
                                  </div>
                                  {"\n                    "}
                                  <div style={{"minWidth":"0"}}>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                      {T(v15," t.label ")}
                                    </div>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v15," t.note ")}
                                    </div>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)","paddingTop":"var(--space-md)","borderTop":"1px solid var(--border-subtle)"}}>
                            {"A row the sheet asserted is not evidence. Until one of the three above confirms it, it stays in quarantine, and a quarantined row is never counted as an asset anywhere in the product."}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n\n            "}
                        <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Codes on this screen"}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                            {"A verified row lands on a custody state, and every code is written as four digits. Only custody states carry a code on this screen."}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)"}}>
                            {"\n                "}
                            {Arr(R(v," codeNotes ")).map((__it, __i) => { const v15 = { ...v, "c": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v15," c.label ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v15," c.note ")}
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n\n            "}
                        <div>
                          {"\n              "}
                          <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Movement log"}
                            </div>
                            {"\n                "}
                            <div style={{"marginLeft":"auto","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Append only, never deleted"}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                            {T(v," logSubject ")}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-md)"}}>
                            {"\n                "}
                            {Arr(R(v," log ")).map((__it, __i) => { const v15 = { ...v, "l": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"display":"grid","gridTemplateColumns":"10px minmax(0, 1fr)","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <div style={S(R(v15," l.dotStyle "))} />
                                  {"\n                    "}
                                  <div>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                      {T(v15," l.event ")}
                                    </div>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v15," l.when ")}
                                      {". "}
                                      {T(v15," l.actor ")}
                                      {". "}
                                      {T(v15," l.stateLine ")}
                                    </div>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n        "}
                    </div>
                    {"\n      "}
                  </__DS.Card>
                </div>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.DefinitionsPanel title={"Definitions, formulas and sources"} items={R(v," definitions ")} notes={R(v," definitionNotes ")} sources={R(v," definitionSources ")} />
                </div>
                {"\n\n    "}
              </main>
              {"\n  "}
            </div>
          </div>
        </div>
      </div>
    )
  }

  state = { mode: null, scan: 'R9M8P2K1', work: 'W1', sku: 'S1', licence: 'L1', scanChoice: '', skuChoice: '', scanNote: '', workNote: '', skuNote: '', searchValue: '' };

  get mode() { return this.state.mode || this.props.defaultMode || 'scan'; }

  choice(on) {
    return {
      width: '100%', textAlign: 'left', cursor: 'pointer',
      padding: 'var(--space-md)', borderRadius: 'var(--radius-control)',
      background: on ? 'var(--surface-accent-soft)' : 'var(--surface-card)',
      border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
      font: 'var(--type-body-sm)', color: 'var(--text-body)'
    };
  }

  chip(on) {
    return {
      cursor: 'pointer', padding: 'var(--space-2xs) var(--space-sm)', borderRadius: 'var(--radius-xs)',
      background: on ? 'var(--surface-accent-soft)' : 'var(--surface-card)',
      border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
      font: 'var(--type-caption)', fontVariantNumeric: 'tabular-nums',
      color: on ? 'var(--text-heading)' : 'var(--text-body)'
    };
  }

  tab(on) {
    return {
      cursor: 'pointer', padding: 'var(--space-2xs) var(--space-md)', borderRadius: 'var(--radius-control)',
      background: on ? 'var(--surface-accent-soft)' : 'var(--surface-card)',
      border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
      font: 'var(--type-body-sm)', fontWeight: on ? 'var(--font-weight-semibold)' : 'var(--font-weight-regular)',
      color: on ? 'var(--text-heading)' : 'var(--text-body)'
    };
  }

  dot(tone) {
    const c = tone === 'red' ? 'var(--text-danger)' : (tone === 'green' ? 'var(--text-success)' : 'var(--border-strong)');
    return { width: '10px', height: '10px', marginTop: '5px', borderRadius: 'var(--radius-circle)', background: c, flex: '0 0 auto' };
  }

  listRow(on) {
    return {
      display: 'flex', alignItems: 'flex-start', gap: 'var(--space-sm)',
      padding: 'var(--space-md)', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer',
      background: on ? 'var(--surface-inset)' : 'transparent',
      borderLeft: '3px solid ' + (on ? 'var(--border-accent)' : 'transparent')
    };
  }

  renderVals() {
    const mode = this.mode;
    const scan = SCANS[this.state.scan];
    const workSel = WORK.find(w => w.id === this.state.work) || WORK[0];
    const skuSel = SKUS.find(s => s.id === this.state.sku) || SKUS[0];
    const licenceSel = LICENCES.find(l => l.id === this.state.licence) || LICENCES[0];

    const sheetGrid = '188px 138px 268px 138px 168px';
    const licenceGrid = '168px 140px 132px 128px 128px 158px';

    const scanBlocked = !this.state.scanChoice || this.state.scanNote.trim().length < 4;
    const workBlocked = this.state.workNote.trim().length < 4;
    const skuBlocked = !this.state.skuChoice || this.state.skuNote.trim().length < 4;

    let log, logSubject;
    if (mode === 'scan') { log = scan.log; logSubject = 'Serial ' + scan.serial + ', and the drive that imported it'; }
    else if (mode === 'work') {
      log = [
        ['13 tab spreadsheet imported. 1,808 rows staged, every one unverified.', '15 Aug 09:00 IST', 'Anil Kapoor', 'Drive state: import staged, word alias only'],
        ['31 rows rejected at import with a reason recorded against each.', '15 Aug 09:12 IST', 'System', 'Row state: rejected, word alias only'],
        ['Work items raised from the sheet\u2019s defects, each with a named owner.', '15 Aug 14:30 IST', 'Anil Kapoor', 'Work item state: open, word alias only'],
        ['The "Dashboard" tab was excluded as a source. It claimed 96 assets against 1,808 rows.', '15 Aug 14:34 IST', 'Anil Kapoor', 'Not a state, a note on the source']
      ];
      logSubject = workSel.title;
    }
    else if (mode === 'sku') {
      log = [
        ['Serial ' + skuSel.serial + ' verified and left quarantine.', '22 Aug 11:20 IST', 'Meera Raghavan', 'Row state: verified, word alias only'],
        ['Model and config read from the vendor API against the serial.', '22 Aug 11:20 IST', 'System', 'Row state: verified, word alias only'],
        ['SKU catalogue searched on the vendor reported config, not on the sheet\u2019s config.', '22 Aug 11:26 IST', 'System', 'Binding state: awaiting a SKU, word alias only'],
        ['A proposed SKU carries no price until procurement quotes it, so no replacement figure is published from one.', '22 Aug 11:26 IST', 'System', 'SKU record state: proposed, word alias only']
      ];
      logSubject = 'Legacy row behind ' + skuSel.serial;
    }
    else {
      log = [
        ['Google Workspace admin console exported and loaded, 214 licensed accounts.', '18 Aug 10:15 IST', 'Deepak Shetty', 'Licence axis state: pulled, word alias only'],
        ['Microsoft 365 admin centre and Entra ID exported and loaded, 168 assigned licences.', '18 Aug 11:40 IST', 'Deepak Shetty', 'Licence axis state: pulled, word alias only'],
        ['Adobe admin console access requested. Not granted, so no pull has run and no count exists.', '20 Aug 09:30 IST', 'Deepak Shetty', 'Licence axis state: not started, word alias only'],
        ['No seat estate figure published. Two consoles pulled, one not, so the baseline does not exist yet.', '20 Aug 09:31 IST', 'System', 'Drive state: in progress, word alias only']
      ];
      logSubject = 'The three licence consoles in this drive';
    }

    return {
      noop: () => {},
      railGroups: RAIL_GROUPS,
      railActive: 'migration',
      railHeader: (() => {
        const DS = window.NorthstarOpsDesignSystem_7cbced || {};
        if (!DS.Logo) return null;
        return React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', padding: 'var(--space-sm) var(--space-sm) var(--space-md)', borderBottom: '1px solid var(--border-subtle)' } },
          React.createElement(DS.Logo, { variant: 'emblem', height: 22, assetPath: 'assets', alt: 'Northstar Operations' }),
          React.createElement('span', { style: { font: 'var(--type-label)', color: 'var(--text-heading)' } }, 'IT asset management')
        );
      })(),
      topActions: (() => {
        const DS = window.NorthstarOpsDesignSystem_7cbced || {};
        const parts = [];
        if (DS.Button) parts.push(React.createElement(DS.Button, { key: 's', variant: 'primary', size: 'sm', icon: 'qr_code_scanner', onClick: () => this.setState({ mode: 'scan' }) }, 'Scan to verify'));
        if (DS.ExportMenu) parts.push(React.createElement(DS.ExportMenu, { key: 'e', onExport: () => {}, size: 'sm', align: 'right', label: 'Export' }));
        return parts.length ? React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' } }, parts) : null;
      })(),
      searchValue: this.state.searchValue,
      onSearch: e => this.setState({ searchValue: e.target.value }),
      topSub: 'One time Phase 1 drive, as at 23 August 2026',

      importSub: 'Slice: the 1,808 rows imported from the 13 tab spreadsheet on 15 August 2026. As at 23 August 2026, 09:40 IST. No verified fleet total is printed: the count is unknown until the drive completes.',
      quarantine: {
        count: '1,593',
        line: 'Every imported row landed here and none of them is register truth. A quarantined row is not counted as an asset anywhere in the product, and it leaves only when a scan, an MDM record or a vendor API confirms it.',
        rows: [
          { label: 'Held, awaiting a scan', value: '1,247', note: 'Queued against the sites the rows claim. Waiting is not an issue.' },
          { label: 'Held, awaiting an MDM record', value: '272', note: 'Machines that have not reported in to Intune or Jamf yet.' },
          { label: 'Held, no route to evidence yet', value: '74', note: 'The row names no site and no vendor recognises the serial, so there is nowhere to look. The absence is recorded, no state is guessed.' }
        ],
        foot: 'Quarantine is a place, not a process. Nothing leaves it quietly, and the count on this card is the count the register uses.'
      },
      summary: [
        { label: 'Rows in', count: IMPORT.rowsIn, total: IMPORT.rowsIn, value: '1,808', note: 'Across 13 tabs. The row count is not an asset count: 148 of these rows are one block pasted four times.', meterTone: 'neutral' },
        { label: 'Rows quarantined, unverified', count: IMPORT.quarantined, total: IMPORT.rowsIn, value: '88.1 percent (1,593 of 1,808)', note: 'The default landing state. Nothing was trusted on arrival.', meterTone: 'neutral' },
        { label: 'Rows verified, out of quarantine', count: IMPORT.verified, total: IMPORT.rowsIn, value: '10.2 percent (184 of 1,808)', note: '96 by a physical scan, 61 by an MDM record, 27 by a vendor API record.', meterTone: 'success' },
        { label: 'Rows rejected, with a reason', count: IMPORT.rejected, total: IMPORT.rowsIn, value: '1.7 percent (31 of 1,808)', note: '18 serials no vendor recognises, 9 rows with no serial at all, 4 rows whose serial belongs to a disposed asset with an ITAD certificate.', meterTone: 'danger' }
      ].map(s => Object.assign({}, s, {
        valueStyle: { marginLeft: 'auto', font: 'var(--type-body-sm)', fontWeight: 'var(--font-weight-bold)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-heading)' }
      })),
      summaryFoot: '1,593 plus 184 plus 31 is 1,808, and the three add up on purpose: a row is in exactly one of the three places at any moment. Rejected rows are red because each one needs somebody to act, and none of them is deleted.',

      denominator: {
        headline: '10.2 percent (184 of 1,808)',
        line: 'The imported set is the denominator. What verification confirms is the numerator. Both are printed together everywhere on this screen, so nobody can quote the share without the base.',
        rows: [
          { label: 'Denominator, rows imported', value: '1,808' },
          { label: 'Numerator, rows verified', value: '184' },
          { label: 'Verified by a physical scan', value: '96' },
          { label: 'Verified by an MDM record', value: '61' },
          { label: 'Verified by a vendor API record', value: '27' }
        ],
        foot: 'The denominator is the sheet, not the estate. 1,808 rows are not 1,808 machines, and no verified fleet total appears on this screen: it is unknown until the drive completes. The old sheet\u2019s dashboard tab claimed 96 assets over these same 1,808 rows, which is what printing an unverified total looks like.'
      },

      sheetSub: 'The 13 tab spreadsheet as imported on 15 August 2026. Each defect below is a task with an owner, not a data value to accept. As at 23 August 2026, 09:40 IST.',
      sheetColumns: ['What the sheet had', 'How much', 'What it becomes', 'Owner', 'State'],
      sheetHeadStyle: { display: 'grid', gridTemplateColumns: sheetGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', minWidth: '940px' },
      sheetRows: SHEET_ROWS.map(r => Object.assign({}, r, {
        rowStyle: { display: 'grid', gridTemplateColumns: sheetGrid, gap: 'var(--space-sm)', minWidth: '940px', alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', borderBottom: '1px solid var(--border-subtle)' }
      })),
      sheetFoot: 'One row above is red: a serial claimed by two records breaks the rule that a serial identifies one machine, and somebody has to settle it. Blank statuses, the four times pasted block and the eleven spellings are waiting on work, not breaching anything, so they are grey with their word alias. None of these five carries an integer, because none of them is a custody state. ' + NLW,

      paneTitle: mode === 'scan' ? 'Scan to verify, serial by serial' : (mode === 'work' ? 'Work items, and their owners' : (mode === 'sku' ? 'Bind a verified row to a SKU' : 'Licence pools against the vendor consoles')),
      paneSub: mode === 'scan'
        ? 'A scan is one of the three things that can make a row register truth. The serial answers the model, the config and the warranty through the vendor API, so nobody types them.'
        : (mode === 'work'
          ? 'The sheet\u2019s mess as tasks. Each has an owner, a scope and its own resolution, and none of them is a value you can accept your way out of.'
          : (mode === 'sku'
            ? 'A verified row still needs a SKU before the register can say what replacing the machine would cost. Where no SKU fits, one is created in a proposed state.'
            : 'The half of the drive the floor walk cannot reach. Three consoles, two pulled and one not, reconciled against what the register believes.')),
      modes: [
        { key: 'scan', label: 'Scan to verify' },
        { key: 'work', label: 'Work items' },
        { key: 'sku', label: 'SKU binding' },
        { key: 'licence', label: 'Licence pools' }
      ].map(m => ({ label: m.label, onClick: () => this.setState({ mode: m.key }), style: this.tab(mode === m.key) })),
      isScan: mode === 'scan',
      isWork: mode === 'work',
      isSku: mode === 'sku',
      isLicence: mode === 'licence',

      scanHint: 'The legacy row, the tab it came from and everything the vendor API can answer are already held. Only the serial in your hand is new.',
      scanSamples: Object.keys(SCANS).map(k => ({
        label: k, onClick: () => this.setState({ scan: k, scanChoice: '', scanNote: '' }), style: this.chip(this.state.scan === k)
      })),
      scan: Object.assign({}, scan, {
        enrichment: scan.enrichment.map(e => Object.assign({}, e, { hasSheet: !!e.hasSheet, sheetValue: e.sheetValue || '' })),
        choices: scan.choices.map(c => ({
          label: c.label, note: c.note,
          onClick: () => this.setState({ scanChoice: c.key }),
          style: this.choice(this.state.scanChoice === c.key)
        }))
      }),
      scanNote: this.state.scanNote,
      onScanNote: e => this.setState({ scanNote: e.target.value }),
      scanBlocked: scanBlocked,
      scanBtnLabel: !this.state.scanChoice
        ? 'Write the verification row, pick what you found first'
        : (this.state.scanNote.trim().length < 4
          ? 'Write the verification row, one sentence first'
          : 'Write the verification row for ' + scan.serial),
      scanBtnHint: 'One write: the verification row, carrying the scan, the vendor API read, the drive and your sentence. Where it contradicts the sheet, the sheet\u2019s value stays on the record as the superseded one, because nothing is edited in place.',

      workItems: WORK.map(w => Object.assign({}, w, {
        onClick: () => this.setState({ work: w.id, workNote: '' }),
        rowStyle: this.listRow(w.id === this.state.work)
      })),
      workSel: workSel,
      workNote: this.state.workNote,
      onWorkNote: e => this.setState({ workNote: e.target.value }),
      workBlocked: workBlocked,
      workBtnLabel: workBlocked ? 'Record the resolution, write one sentence first' : 'Record the resolution on this work item',

      skuRows: SKUS.map(s => Object.assign({}, s, {
        onClick: () => this.setState({ sku: s.id, skuChoice: '', skuNote: '' }),
        rowStyle: this.listRow(s.id === this.state.sku)
      })),
      skuSel: skuSel,
      skuOptions: skuSel.options.map(o => ({
        label: o.label, price: o.price, note: o.note, codeNote: o.codeNote,
        onClick: () => this.setState({ skuChoice: o.key }),
        style: this.choice(this.state.skuChoice === o.key)
      })),
      skuNote: this.state.skuNote,
      onSkuNote: e => this.setState({ skuNote: e.target.value }),
      skuBlocked: skuBlocked,
      skuBtnLabel: !this.state.skuChoice
        ? 'Write the binding, pick a SKU first'
        : (this.state.skuNote.trim().length < 4 ? 'Write the binding, one sentence first' : 'Write the binding row for ' + skuSel.serial),
      skuBtnHint: 'A binding is a row, not an edit. A proposed SKU is created here and stays proposed until procurement prices it, so nothing is ordered against it and no replacement figure is published from it. ' + NLW,

      licenceColumns: ['Vendor, and console', 'Console holds', 'Register believes', 'Seats, no live holder', 'Holders, no seat', 'State and owner'],
      licenceHeadStyle: { display: 'grid', gridTemplateColumns: licenceGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', minWidth: '880px' },
      licenceRows: LICENCES.map(l => Object.assign({}, l, {
        orphanStyle: {
          font: 'var(--type-body-sm)', fontVariantNumeric: 'tabular-nums',
          fontWeight: l.orphanTone === 'danger' ? 'var(--font-weight-bold)' : 'var(--font-weight-regular)',
          color: l.orphanTone === 'danger' ? 'var(--text-danger)' : 'var(--text-heading)'
        },
        onClick: () => this.setState({ licence: l.id }),
        rowStyle: {
          display: 'grid', gridTemplateColumns: licenceGrid, gap: 'var(--space-sm)', minWidth: '880px',
          alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', cursor: 'pointer',
          borderBottom: '1px solid var(--border-subtle)',
          background: l.id === this.state.licence ? 'var(--surface-inset)' : 'transparent',
          borderLeft: '3px solid ' + (l.id === this.state.licence ? 'var(--border-accent)' : 'transparent')
        }
      })),
      licenceSel: licenceSel,

      truthRules: [
        { word: 'Makes it truth', tone: 'success', label: 'A physical scan', note: 'Somebody held the machine and read the serial off it. 96 of the 184 verified rows came this way.' },
        { word: 'Makes it truth', tone: 'success', label: 'An MDM record', note: 'The machine reported in to Intune or Jamf with a signed in user. 61 rows came this way.' },
        { word: 'Makes it truth', tone: 'success', label: 'A vendor API record', note: 'The vendor recognises the serial and answers model, config and warranty from it. 27 rows came this way.' },
        { word: 'Never truth', tone: 'neutral', label: 'The sheet saying so', note: 'A row the spreadsheet asserted is the thing being checked, not the check. That is not a failure of the sheet, it is what a sheet is.' }
      ],
      codeNotes: [
        { label: 'Every code is four digits, xxyy', note: 'The first two digits name the place, the last two name the state in that place. 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. The same last two digits in a different place is a different code, and the code says which. A bare two digit state is never printed here, because a bare integer looks authoritative and carries no evidence of which machine owns it.' },
        { label: 'The custody codes a verified row can land on', note: '0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0150 In repair. 0160 Reserved for an upcoming hire. 0170 In transit between cities. 0180 Pending retrieval. 0190 Pending inspection. A verified row lands on one of these nine and on no other code.' },
        { label: 'The loaner trap, in codes', note: 'The sheet spelling "In Use (Loaner)" cannot be mapped to a code. A loaner somebody holds is 0120, and 0140 is where a loaner sits while nobody holds it, so nothing person held is ever in 0140. A loan and a permanent issue both land in 0120: the loan is marked by the movement kind on the movement row that moved the asset into 0120, and the return by date lives on that same movement row.' },
        { label: 'Everything else shows a word and no code at all', note: 'The drive, a row, a work item, a binding, the licence axis and a SKU record all have their own lifecycles, and the pack has not numbered any of them. ' + NLW + ' No code is borrowed from another place to fill the gap: a row awaiting a SKU is not 0110, and a rejected row is not 0280, because 0280 is a request state and a legacy row is not a request.' }
      ],
      logSubject: logSubject,
      log: log.map(l => ({
        event: l[0], when: l[1], actor: l[2], stateLine: l[3],
        dotStyle: this.dot(LOG_TONE[l[3]] === undefined ? 'grey' : LOG_TONE[l[3]])
      })),

      definitions: DEFINITIONS,
      definitionNotes: 'Red on this screen means an issue somebody has to act on, and here that is three things: a rejected row whose serial no vendor recognises, a serial claimed by two records, and a licence seat billing every month for nobody. Everything else is grey with its word alias: quarantine, a blank status awaiting a walk, a paste awaiting a collapse, an ambiguous spelling, a console pull that has not run, and a row correctly held back by a rule. A check that has not run has no failure count, so Adobe shows no orphan figure at all rather than a zero derived from nothing. Only custody states carry integers here. No state is carried by colour alone.',
      definitionSources: 'The 13 tab spreadsheet as imported on 15 August 2026, 1,808 rows, held in quarantine. Movement log, append only, read at 23 August 2026, 09:40 IST. Vendor APIs read against the serial: Lenovo warranty API 22 August, Apple Business Manager 21 August. MDM records from Intune and Jamf. Licence consoles: Google Workspace admin console pulled 18 August, Microsoft 365 admin centre and Entra ID pulled 18 August, Adobe admin console not pulled because access was requested on 20 August and has not been granted. SKU prices are actual procurement quotes dated 04 August 2026 and are not book values. No verified fleet total and no seat total are printed: both are outputs of this drive and neither exists until it completes.'
    };
  }
}

export default S25MigrationAndDedupConsole
