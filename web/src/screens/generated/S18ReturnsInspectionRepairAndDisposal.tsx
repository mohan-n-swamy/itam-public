// GENERATED from "S18 Returns Inspection Repair And Disposal.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S18 Returns Inspection Repair And Disposal"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Button, Card, DefinitionsPanel, Input, Logo, Meter, NavRail, PercentWithCount, Tabs, ThemeToggle, TopBar
import './S18ReturnsInspectionRepairAndDisposal.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultLane": "inspect"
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
    { id: 'movement', label: 'Movement log', icon: 'history' }
  ] },
  { label: 'Requests', items: [
    { id: 'requests', label: 'Requests', icon: 'list_alt' },
    { id: 'raise', label: 'Raise a request', icon: 'add_circle' }
  ] },
  { label: '\u2500\u2500\u2500\u2500  Governance', items: [
    { id: 'policies', label: 'Policies', icon: 'gavel' },
    { id: 'vocab', label: 'State vocabulary', icon: 'menu_book' },
    { id: 'audit', label: 'Audit trail', icon: 'policy' }
  ] }
];

const SPEC_BAR = 'Minimum spec bar POL-SPEC-01: 16 GB RAM and 256 GB storage on a laptop.';

const NLW03 = 'NEEDS_LIVE_WIRE: the state numbers inside flow 03 are set in the LLD.';
const NLW05 = 'NEEDS_LIVE_WIRE: the state numbers inside flow 05 are set in the LLD.';

const BANDS = {
  inspect: 'Return and inspect. The pack names no band and no state numbers for this lane, so the word alias is all that is stored here. ' + NLW05,
  repair: 'Repair flow, band 03. State number not yet assigned. ' + NLW03,
  gate: 'Data gate, band 05 disposal and data gate. State number not yet assigned. ' + NLW05,
  disposal: 'Disposal flow, band 05 disposal and data gate. State number not yet assigned. ' + NLW05
};

const CUSTODY = {
  'INS-0388': 'Custody state 0190, pending inspection',
  'INS-0106': 'Custody state 0190, pending inspection',
  'INS-0044': 'Custody state 0190, pending inspection',
  'INS-0341': 'Custody state 0190, pending inspection',
  'REP-0424': 'Custody state 0150, in repair',
  'REP-0421': 'Custody state 0150, in repair',
  'REP-0418': 'Custody state 0150, in repair',
  'REP-0415': 'Custody state 0150, in repair',
  'REP-0402': 'Custody state 0190, pending inspection at the hub',
  'GAT-0389': 'Custody state 0190, pending inspection',
  'GAT-0198': 'Custody state 0190, pending inspection',
  'GAT-0341': 'Custody state 0190, pending inspection',
  'GAT-0088': 'Custody state 0180, pending retrieval',
  'DIS-0377': 'Last custody state written: 0190, pending inspection. The pack has no custody state for an asset handed to a lessor and not yet confirmed received, so none is written.',
  'DIS-0061': 'Last custody state written: 0190, pending inspection. The lessor confirmed receipt, so the asset left the estate and no further custody state applies.',
  'DIS-0341': 'Custody state 0190, pending inspection. The pack has no post wipe holding state, so nothing further is written until collection.',
  'DIS-0114': 'Last custody state written: 0190, pending inspection. Disposal is evidenced, so no further custody state applies.'
};

const A = {
  'LAP-BLR-0388': { tag: 'LAP-BLR-0388', model: 'Lenovo ThinkPad L14', idLine: 'SN R8H2J4K1. 2024. 16 GB RAM. 512 GB storage.', belowSpec: false },
  'LAP-NOI-0106': { tag: 'LAP-NOI-0106', model: 'Lenovo ThinkPad L14', idLine: 'SN R8H5M7T3. 2023. 8 GB RAM. 256 GB storage.', belowSpec: true },
  'TAB-DEL-0044': { tag: 'TAB-DEL-0044', model: 'Samsung Tab A9', idLine: 'SN SMA9J812. 2025. 4 GB RAM. 64 GB storage.', belowSpec: false },
  'LAP-BLR-0355': { tag: 'LAP-BLR-0355', model: 'Lenovo ThinkPad E14', idLine: 'SN R9A1B2C3. 2022. 8 GB RAM. 256 GB storage.', belowSpec: true },
  'PRN-BLR-0022': { tag: 'PRN-BLR-0022', model: 'Zebra ZD220 label printer', idLine: 'SN 8ZD1041. 2023. RAM not applicable. Storage not applicable.', belowSpec: false },
  'LAP-HYD-0217': { tag: 'LAP-HYD-0217', model: 'Lenovo ThinkPad E14', idLine: 'SN R7K9P2Q6. 2024. 16 GB RAM. 512 GB storage.', belowSpec: false },
  'LAP-BLR-0341': { tag: 'LAP-BLR-0341', model: 'Lenovo ThinkPad L14', idLine: 'SN R8G6H9J2. 2021. 8 GB RAM. 256 GB storage.', belowSpec: true },
  'LAP-DEL-0198': { tag: 'LAP-DEL-0198', model: 'Lenovo ThinkPad L14', idLine: 'SN R6L3N8V2. 2023. 16 GB RAM. 512 GB storage.', belowSpec: false },
  'LAP-BLR-0389': { tag: 'LAP-BLR-0389', model: 'Lenovo ThinkPad E14', idLine: 'SN R8H9K2L5. 2024. 16 GB RAM. 512 GB storage.', belowSpec: false },
  'LAP-NOI-0088': { tag: 'LAP-NOI-0088', model: 'Lenovo ThinkPad L14', idLine: 'SN R7T4U5V6. 2022. 8 GB RAM. 256 GB storage.', belowSpec: true },
  'LAP-BLR-0377': { tag: 'LAP-BLR-0377', model: 'Lenovo ThinkPad L14', idLine: 'SN R9C4D5E6. 2024. 16 GB RAM. 512 GB storage.', belowSpec: false },
  'MON-NOI-0061': { tag: 'MON-NOI-0061', model: 'Dell P2422H monitor', idLine: 'SN CN0X7741. 2024. RAM not applicable. Storage not applicable.', belowSpec: false },
  'MON-HYD-0114': { tag: 'MON-HYD-0114', model: 'Dell P2422H monitor', idLine: 'SN CN0X5528. 2020. RAM not applicable. Storage not applicable.', belowSpec: false }
};

const ITEMS = {
  'INS-0388': { lane: 'inspect', asset: 'LAP-BLR-0388', stateInt: 52, stateWord: 'Wiped, awaiting grade', tone: 'neutral', action: true,
    from: 'Priya Nair, lab operations, leaver', site: 'Bengaluru, Metro Central hub', returned: '20 Aug',
    wipeDone: true, wipeLine: '19 Aug 2026, NIST 800 88 Purge, Kavya Iyer, certificate WIPE-2026-0309',
    grade: '', gradeNote: 'Grade is the next action', issuedGrade: 'grade A on 12 June 2024',
    facts: [['Ownership', 'Owned, purchased 2024'], ['Repairs in 12 months', 'None'], ['Warranty', 'In warranty to 09 June 2027'], ['Spec bar', 'At or above the bar']],
    log: [
      ['Assignment ended, custody moved to Metro Central hub', '20 Aug 09:05', 'Priya Nair', 50, 'Returned, awaiting wipe', 'grey'],
      ['Backup confirmed, 38 GB to OneDrive, checksum recorded', '19 Aug 10:12', 'Kavya Iyer', 50, 'Returned, awaiting wipe', 'green'],
      ['Wipe attested, certificate WIPE-2026-0309 attached', '19 Aug 15:40', 'Kavya Iyer', 52, 'Wiped, awaiting grade', 'green']
    ] },
  'INS-0106': { lane: 'inspect', asset: 'LAP-NOI-0106', stateInt: 50, stateWord: 'Returned, awaiting wipe', tone: 'neutral', action: true, issue: 'Inspection overdue, 4 days',
    from: 'Rahul Bhatia, field phlebotomy', site: 'Noida, Central hub', returned: '12 Aug',
    wipeDone: false, wipeLine: 'No wipe evidence yet, so grading is closed',
    grade: '', gradeNote: 'Blocked until the wipe is attested', issuedGrade: 'grade B on 03 March 2023',
    facts: [['Ownership', 'Owned, purchased 2023'], ['Repairs in 12 months', '1, November 2025'], ['Warranty', 'Out of warranty since 18 February 2026'], ['Spec bar', 'Below the bar, 8 GB RAM']],
    log: [
      ['Assignment ended, custody moved to Central hub', '12 Aug 11:20', 'Rahul Bhatia', 50, 'Returned, awaiting wipe', 'grey'],
      ['Inspection deadline passed under POL-RET-03', '19 Aug 23:59', 'System', 50, 'Returned, awaiting wipe', 'red']
    ] },
  'INS-0044': { lane: 'inspect', asset: 'TAB-DEL-0044', stateInt: 52, stateWord: 'Wiped, awaiting grade', tone: 'neutral', action: true,
    from: 'Ananya Sharma, home collection', site: 'Delhi, Northside lab', returned: '21 Aug',
    wipeDone: true, wipeLine: '21 Aug 2026, crypto erase with TPM key destroy, Suresh Pillai, certificate WIPE-2026-0318',
    grade: '', gradeNote: 'Damage assessed, grade is the next action', issuedGrade: 'grade A on 28 January 2025',
    facts: [['Ownership', 'Owned, purchased 2025'], ['Repairs in 12 months', 'None'], ['Warranty', 'In warranty, accidental damage not in scope'], ['Spec bar', 'Tablet bar, at the bar']],
    log: [
      ['Returned with damage reported by the holder', '21 Aug 10:40', 'Ananya Sharma', 50, 'Returned, awaiting wipe', 'grey'],
      ['Wipe attested, certificate WIPE-2026-0318 attached', '21 Aug 14:05', 'Suresh Pillai', 52, 'Wiped, awaiting grade', 'green'],
      ['Not covered decision recorded, fair wear, no recovery from the employee', '21 Aug 16:40', 'Suresh Pillai', 52, 'Wiped, awaiting grade', 'grey']
    ] },
  'INS-0341': { lane: 'inspect', asset: 'LAP-BLR-0341', stateInt: 54, stateWord: 'Graded C', tone: 'neutral', action: false,
    from: 'Ramesh Kotian, courier desk', site: 'Bengaluru, Metro Central hub', returned: '14 Aug',
    wipeDone: true, wipeLine: '16 Aug 2026, NIST 800 88 Purge, Meera Raghavan, certificate WIPE-2026-0311',
    grade: 'C', gradeNote: 'Certified e-waste, certificate recorded against the asset tag', issuedGrade: 'grade B on 20 April 2021',
    facts: [['Ownership', 'Owned, purchased 2021'], ['Repairs in 12 months', '1, December 2025'], ['Warranty', 'Out of warranty since 20 April 2024'], ['Spec bar', 'Below the bar, 8 GB RAM']],
    log: [
      ['Wipe attested, certificate WIPE-2026-0311 attached', '16 Aug 11:15', 'Meera Raghavan', 52, 'Wiped, awaiting grade', 'green'],
      ['Graded C, routed to certified e-waste, grade written against the asset tag', '16 Aug 11:30', 'Meera Raghavan', 54, 'Graded C', 'grey']
    ] },

  'REP-0424': { lane: 'repair', asset: 'TAB-DEL-0044', stateInt: 60, stateWord: 'Triaged', tone: 'neutral', action: true, ageInState: '1 day',
    ref: 'REP-2026-0424', fault: 'Cracked digitiser, touch dead on the left third', vendor: 'Not appointed yet',
    covered: false, coverWord: 'In warranty, accidental damage not in scope',
    coverDetail: 'The unit is inside its warranty to 27 January 2028, but accidental damage sits outside the scope of that cover, so this repair is payable by us.',
    quote: 1840000, payable: 1840000, replacement: 2190000, bookValue: 980000,
    sku: 'Samsung Tab A9 128 GB, the standard SKU for home collection, level 2, under role then level',
    repairs12: 'None', triggerCost: true, triggerThird: false,
    facts: [['Ownership', 'Owned, purchased 2025'], ['Repairs in 12 months', 'None'], ['Warranty', 'In warranty, damage out of scope'], ['Spec bar', 'Tablet bar, at the bar']],
    log: [
      ['Triaged upstream and written to this queue', '21 Aug 17:10', 'Suresh Pillai', 60, 'Triaged', 'grey'],
      ['Quote SQ-2026-0912 received from the vendor', '22 Aug 09:20', 'Suresh Pillai', 60, 'Triaged', 'grey'],
      ['Trigger 20 fired on the cost test, repair or replace surfaced', '22 Aug 09:21', 'System', 60, 'Triaged', 'grey']
    ] },
  'REP-0421': { lane: 'repair', asset: 'LAP-BLR-0355', stateInt: 62, stateWord: 'Awaiting parts', tone: 'neutral', action: true, ageInState: '6 days',
    ref: 'REP-2026-0421', fault: 'Keyboard deck replacement, second failure of the same part', vendor: 'Nucleus Infotech, Bengaluru. AMC not applicable.',
    covered: false, coverWord: 'Out of warranty since 02 February 2026',
    coverDetail: 'Coverage expired on 02 February 2026, so this is payable by us in full. The clock was read before this quote reached an authorise button, which is the point of this gate.',
    quote: 1180000, payable: 1180000, replacement: 5240000, bookValue: 1960000,
    sku: 'Lenovo ThinkPad E14, 16 GB and 512 GB, the standard SKU for inside sales, level 3, under role then level',
    repairs12: '2, September 2025 and February 2026', triggerCost: false, triggerThird: true,
    facts: [['Ownership', 'Owned, purchased 2022'], ['Repairs in 12 months', '2 already authorised'], ['Warranty', 'Out of warranty since 02 February 2026'], ['Spec bar', 'Below the bar, 8 GB RAM']],
    log: [
      ['Triaged upstream and written to this queue', '16 Aug 14:22', 'Meera Raghavan', 60, 'Triaged', 'grey'],
      ['Moved to awaiting parts, keyboard deck on back order', '16 Aug 16:05', 'Meera Raghavan', 62, 'Awaiting parts', 'grey'],
      ['Trigger 20 fired on the third repair test, repair or replace surfaced', '21 Aug 10:06', 'System', 62, 'Awaiting parts', 'grey']
    ] },
  'REP-0418': { lane: 'repair', asset: 'PRN-BLR-0022', stateInt: 64, stateWord: 'With vendor', tone: 'neutral', action: true, ageInState: '8 days', issue: 'Promised return date passed, 2 days',
    ref: 'REP-2026-0418', fault: 'Print head misfeed, labels skewing past tolerance', vendor: 'Zebra authorised service, Bengaluru',
    covered: true, coverWord: 'In warranty to 30 August 2026, covered',
    coverDetail: 'Covered to 30 August 2026, 8 days left, and the work order was raised inside the warranty channel. Nothing is payable by us.',
    quote: 0, payable: 0, replacement: 1450000, bookValue: 520000,
    sku: 'Zebra ZD220, the standard label printer for a collection desk',
    repairs12: '1, August 2026', triggerCost: false, triggerThird: false,
    facts: [['Ownership', 'Owned, purchased 2023'], ['Repairs in 12 months', '1, August 2026'], ['Warranty', 'In warranty to 30 August 2026'], ['Spec bar', 'Not applicable to a printer']],
    log: [
      ['Triaged upstream and written to this queue', '13 Aug 15:40', 'Meera Raghavan', 60, 'Triaged', 'grey'],
      ['Authorised under warranty, nothing payable', '13 Aug 16:10', 'Meera Raghavan', 62, 'Awaiting parts', 'green'],
      ['Moved to with vendor, work order WO-2026-0771', '14 Aug 11:00', 'Meera Raghavan', 64, 'With vendor', 'grey'],
      ['Promised return date passed without delivery', '20 Aug 23:59', 'System', 64, 'With vendor', 'red']
    ] },
  'REP-0415': { lane: 'repair', asset: 'LAP-HYD-0217', stateInt: 66, stateWord: 'Resolved', tone: 'neutral', action: true, ageInState: '2 days',
    ref: 'REP-2026-0415', fault: 'Screen flicker under load, reproducible on an external display test', vendor: 'Sri Tech Care, Hyderabad, authorised service partner',
    covered: true, coverWord: 'In warranty to 14 March 2027, covered',
    coverDetail: 'Covered to 14 March 2027, 204 days left. The work went through the warranty channel, so nothing was payable and nothing was paid.',
    quote: 0, payable: 0, replacement: 5240000, bookValue: 3120000,
    sku: 'Lenovo ThinkPad E14, 16 GB and 512 GB, the standard SKU for lab operations, level 3, under role then level',
    repairs12: '1, January 2026', triggerCost: false, triggerThird: false,
    facts: [['Ownership', 'Owned, purchased 2024'], ['Repairs in 12 months', '1, January 2026'], ['Warranty', 'In warranty to 14 March 2027'], ['Spec bar', 'At or above the bar']],
    log: [
      ['Triaged upstream and written to this queue', '15 Aug 12:10', 'Kavya Iyer', 60, 'Triaged', 'grey'],
      ['Moved to with vendor under the warranty channel', '16 Aug 09:35', 'Kavya Iyer', 64, 'With vendor', 'green'],
      ['Moved to resolved, screen assembly replaced, unit tested', '20 Aug 15:02', 'Kavya Iyer', 66, 'Resolved', 'green']
    ] },
  'REP-0402': { lane: 'repair', asset: 'LAP-DEL-0198', stateInt: 68, stateWord: 'Closed', tone: 'success', action: false, ageInState: '11 days',
    ref: 'REP-2026-0402', fault: 'Battery swelling, replaced under a paid repair', vendor: 'Delhi Systems Care, Northside',
    covered: false, coverWord: 'Out of warranty since 12 November 2025',
    coverDetail: 'Coverage expired on 12 November 2025. The repair was authorised and paid, and the record is closed here.',
    quote: 940000, payable: 940000, paid: 940000, replacement: 5240000, bookValue: 2280000,
    sku: 'Lenovo ThinkPad L14, 16 GB and 512 GB, the standard SKU for lab operations, level 2, under role then level',
    repairs12: '1, August 2026', triggerCost: false, triggerThird: false,
    facts: [['Ownership', 'Owned, purchased 2023'], ['Repairs in 12 months', '1, August 2026'], ['Warranty', 'Out of warranty since 12 November 2025'], ['Spec bar', 'At or above the bar']],
    log: [
      ['Moved to resolved, battery replaced', '09 Aug 16:20', 'Sneha Kulkarni', 66, 'Resolved', 'green'],
      ['Moved to closed, invoice INV-2026-0771 matched and paid', '11 Aug 10:05', 'Sneha Kulkarni', 68, 'Closed', 'green'],
      ['Closed is terminal on this screen. Retention and archiving run on their own cadence elsewhere.', '11 Aug 10:05', 'System', 68, 'Closed', 'grey']
    ] },

  'GAT-0389': { lane: 'gate', asset: 'LAP-BLR-0389', stateInt: 70, stateWord: 'Backup pending', tone: 'neutral', action: true,
    backupDone: false, backupWord: 'Backup not confirmed', backupNote: 'Requested 20 Aug, no checksum returned',
    wipeLine: 'Blocked. A wipe cannot happen before the backup is confirmed.', evidence: 'None, and none possible yet', due: '27 Aug', wipeable: true,
    facts: [['Ownership', 'Owned, purchased 2024'], ['Repairs in 12 months', 'None'], ['Warranty', 'In warranty to 09 June 2027'], ['Spec bar', 'At or above the bar']],
    log: [
      ['Returned by a leaver, custody at Metro Central hub', '20 Aug 12:05', 'Meera Raghavan', 50, 'Returned, awaiting wipe', 'grey'],
      ['Backup requested from the holder, awaiting a checksum', '20 Aug 12:20', 'Meera Raghavan', 70, 'Backup pending', 'grey']
    ] },
  'GAT-0198': { lane: 'gate', asset: 'LAP-DEL-0198', stateInt: 72, stateWord: 'Backup confirmed, wipe pending', tone: 'neutral', action: true,
    backupDone: true, backupWord: 'Backup confirmed', backupNote: '19 Aug, Kavya Iyer, 42 GB to OneDrive, checksum recorded',
    wipeLine: 'Not wiped yet. Date and operator come from the system at the attestation.', evidence: 'None yet', due: '26 Aug', wipeable: true,
    facts: [['Ownership', 'Owned, purchased 2023'], ['Repairs in 12 months', '1, August 2026'], ['Warranty', 'Out of warranty since 12 November 2025'], ['Spec bar', 'At or above the bar']],
    log: [
      ['Repair closed, unit returned to the hub', '11 Aug 10:05', 'Sneha Kulkarni', 68, 'Closed', 'green'],
      ['Backup confirmed, 42 GB to OneDrive, checksum recorded', '19 Aug 10:12', 'Kavya Iyer', 72, 'Backup confirmed, wipe pending', 'green'],
      ['Wipe due 26 Aug under POL-DATA-01, seven days', '19 Aug 10:12', 'System', 72, 'Backup confirmed, wipe pending', 'grey']
    ] },
  'GAT-0341': { lane: 'gate', asset: 'LAP-BLR-0341', stateInt: 75, stateWord: 'Wiped, evidence attached', tone: 'success', action: false,
    backupDone: true, backupWord: 'Backup confirmed', backupNote: '14 Aug, Meera Raghavan, 18 GB to OneDrive',
    wipeLine: '16 Aug 2026. NIST 800 88 Purge. Meera Raghavan.', evidence: 'WIPE-2026-0311 attached', due: 'Met on 21 Aug', wipeable: false,
    facts: [['Ownership', 'Owned, purchased 2021'], ['Repairs in 12 months', '1, December 2025'], ['Warranty', 'Out of warranty since 20 April 2024'], ['Spec bar', 'Below the bar, 8 GB RAM']],
    log: [
      ['Backup confirmed, 18 GB to OneDrive', '14 Aug 09:40', 'Meera Raghavan', 72, 'Backup confirmed, wipe pending', 'green'],
      ['Wipe attested, NIST 800 88 Purge, certificate WIPE-2026-0311 attached', '16 Aug 11:15', 'Meera Raghavan', 75, 'Wiped, evidence attached', 'green']
    ] },
  'GAT-0088': { lane: 'gate', asset: 'LAP-NOI-0088', stateInt: 78, stateWord: 'Missing, record open', tone: 'danger', action: true, issue: 'Not a closeable state, 34 days open',
    backupDone: false, backupWord: 'Backup not confirmed', backupNote: 'Device unreachable since 19 July',
    wipeLine: 'No wipe evidence exists, so this record cannot close.', evidence: 'None. The absence is stated, not filled in.', due: 'Passed on 26 July', wipeable: false, missing: true,
    missingAge: '34 days', lastSeen: '19 July 2026, Central hub sign out', escalatedTo: 'Anil Kapoor, head of IT operations',
    facts: [['Ownership', 'Owned, purchased 2022'], ['Repairs in 12 months', 'None'], ['Warranty', 'Out of warranty since 21 July 2025'], ['Spec bar', 'Below the bar, 8 GB RAM']],
    log: [
      ['Reported missing by the holder, no return recorded', '21 Jul 09:15', 'Deepak Shetty', 78, 'Missing, record open', 'red'],
      ['Escalated to the head of IT operations', '24 Jul 10:00', 'Meera Raghavan', 78, 'Missing, record open', 'red'],
      ['Wipe deadline passed with no evidence, record held open by POL-DATA-01', '26 Jul 23:59', 'System', 78, 'Missing, record open', 'red'],
      ['Site search of the Central store room, not found', '05 Aug 16:30', 'Deepak Shetty', 78, 'Missing, record open', 'red']
    ] },

  'DIS-0377': { lane: 'disposal', asset: 'LAP-BLR-0377', stateInt: 90, stateWord: 'Returned to vendor, receipt unconfirmed', tone: 'neutral', action: true, issue: 'Vendor receipt overdue, 7 days',
    ownership: 'Rented from Rentomojo', ownTone: 'neutral', rented: true,
    path: 'Return to vendor. Rentomojo, contract RTM-2024-0219. The disposal path is refused.',
    date: '15 Aug', value: 235000, valueNote: 'Rent per month, committed while the obligation is open',
    rentedText: 'Rented from Rentomojo under contract RTM-2024-0219. It is not ours to destroy, so the disposal path is closed and this record runs on return to vendor instead.',
    ackOverdue: true, ackAge: '7 days', rentAccrued: 54000,
    facts: [['Ownership', 'Rented from Rentomojo'], ['Repairs in 12 months', 'None'], ['Warranty', 'Vendor maintained, lessor liability'], ['Spec bar', 'At or above the bar']],
    log: [
      ['Wipe attested, NIST 800 88 Clear, certificate WIPE-2026-0298 attached', '13 Aug 15:20', 'Meera Raghavan', 75, 'Wiped, evidence attached', 'green'],
      ['Disposal refused by rule, the asset is rented, routed to return to vendor', '14 Aug 09:05', 'System', 88, 'Disposal refused, rented', 'grey'],
      ['Handed to Rentomojo against return note RTN-2026-0142', '15 Aug 12:40', 'Meera Raghavan', 90, 'Returned to vendor, receipt unconfirmed', 'grey'],
      ['Vendor confirmation not received within three days, the obligation is open and rent is still accruing', '18 Aug 23:59', 'System', 90, 'Returned to vendor, receipt unconfirmed', 'red']
    ] },
  'DIS-0061': { lane: 'disposal', asset: 'MON-NOI-0061', stateInt: 92, stateWord: 'Return confirmed by vendor', tone: 'success', action: false,
    ownership: 'Rented from Rentomojo', ownTone: 'neutral', rented: true, ackOverdue: false,
    path: 'Return to vendor. Receipt confirmed, RTM-ACK-4412, billing stopped.',
    date: '05 Aug', value: 118000, valueNote: 'Rent per month, stopped on 07 August 2026',
    rentedText: 'Rented from Rentomojo under contract RTM-2024-0219. The lessor confirmed receipt, so the obligation is closed and billing has stopped.',
    ackAge: 'Confirmed in two days', rentAccrued: 0,
    facts: [['Ownership', 'Rented from Rentomojo'], ['Repairs in 12 months', 'None'], ['Warranty', 'Vendor maintained, lessor liability'], ['Spec bar', 'Not applicable to a monitor']],
    log: [
      ['Handed to Rentomojo against return note RTN-2026-0131', '05 Aug 10:15', 'Deepak Shetty', 90, 'Returned to vendor, receipt unconfirmed', 'grey'],
      ['Vendor confirmed receipt, RTM-ACK-4412, billing stopped on 07 August', '07 Aug 11:48', 'Rentomojo', 92, 'Return confirmed by vendor', 'green']
    ] },
  'DIS-0341': { lane: 'disposal', asset: 'LAP-BLR-0341', stateInt: 80, stateWord: 'Awaiting disposal', tone: 'neutral', action: true,
    ownership: 'Owned outright', ownTone: 'neutral', disposable: true,
    path: 'Disposal. Greenscape Recyclers, contract ITAD-GS-2025. Graded C on 16 August.',
    date: 'Not set', value: 420000, valueNote: 'Book value at disposal, a finance fact',
    itad: 'Greenscape Recyclers', bookValue: 420000, proceeds: 310000,
    facts: [['Ownership', 'Owned, purchased 2021'], ['Grade', 'C, certified e-waste'], ['Warranty', 'Out of warranty since 20 April 2024'], ['Spec bar', 'Below the bar, 8 GB RAM']],
    log: [
      ['Wipe attested, certificate WIPE-2026-0311 attached', '16 Aug 11:15', 'Meera Raghavan', 75, 'Wiped, evidence attached', 'green'],
      ['Graded C, routed to certified e-waste', '16 Aug 11:30', 'Meera Raghavan', 54, 'Graded C', 'grey'],
      ['Queued for ITAD collection with Greenscape Recyclers', '17 Aug 09:30', 'Meera Raghavan', 80, 'Awaiting disposal', 'grey']
    ] },
  'DIS-0114': { lane: 'disposal', asset: 'MON-HYD-0114', stateInt: 85, stateWord: 'Disposed, certificate on file', tone: 'success', action: false, closed: true,
    ownership: 'Owned outright', ownTone: 'neutral',
    path: 'Disposal. Greenscape Recyclers, certificate ITAD-2026-0188.',
    date: '08 Aug', value: 145000, valueNote: 'Proceeds received, actual',
    itad: 'Greenscape Recyclers',
    facts: [['Ownership', 'Owned, purchased 2020'], ['Grade', 'C, certified e-waste'], ['Warranty', 'Out of warranty since 27 February 2023'], ['Spec bar', 'Not applicable to a monitor']],
    log: [
      ['Wipe attested, certificate WIPE-2026-0271 attached', '02 Aug 10:05', 'Kavya Iyer', 75, 'Wiped, evidence attached', 'green'],
      ['Collected by Greenscape Recyclers', '06 Aug 14:20', 'Kavya Iyer', 80, 'Awaiting disposal', 'grey'],
      ['ITAD certificate ITAD-2026-0188 received, proceeds of \u20B91,450 remitted', '08 Aug 17:02', 'Greenscape Recyclers', 85, 'Disposed, certificate on file', 'green']
    ] }
};

const LANES = [
  { key: 'inspect', label: 'Return and inspect', keys: ['INS-0388', 'INS-0044', 'INS-0106', 'INS-0341'],
    title: 'Return and inspect queue',
    gate: 'The unit is wiped first, then graded the same day it comes back. Three grades, and each grade is a destination: A to the city loaner pool, B to parts in Bengaluru, C to certified e-waste with the certificate recorded against the asset tag.',
    actionNote: 'Records waiting on a grade or an overdue inspection.',
    cols: ['Asset', 'Returned by, from', 'Returned', 'Wipe gate', 'Grade and destination', 'State'],
    grid: '200px 150px 74px 140px 180px 150px' },
  { key: 'repair', label: 'Repair', keys: ['REP-0424', 'REP-0421', 'REP-0418', 'REP-0415', 'REP-0402'],
    title: 'Repair queue, grouped by lifecycle state',
    gate: 'The warranty clock is read before any payment is authorised. The lifecycle is triaged, awaiting parts, with vendor, resolved, closed. Triaged is written upstream, and closed is terminal here.',
    actionNote: 'Repairs with a step available to this screen.',
    cols: ['Asset', 'Fault, as inspected', 'Vendor', 'Warranty clock', 'Quote and replacement', 'Age in state', 'State'],
    grid: '190px 130px 112px 132px 132px 66px 120px' },
  { key: 'gate', label: 'Data gate', keys: ['GAT-0389', 'GAT-0198', 'GAT-0341', 'GAT-0088'],
    title: 'Data gate queue',
    gate: 'Backup confirmed, then wipe, with date, method and operator captured and the certificate attached. Each wipe is a separate attestation, so there is no bulk action on this lane.',
    actionNote: 'Records holding an open data obligation.',
    cols: ['Asset', 'Backup', 'Wipe: date, method, operator', 'Evidence', 'Policy due', 'State'],
    grid: '200px 142px 196px 132px 90px 132px' },
  { key: 'disposal', label: 'Disposal and vendor return', keys: ['DIS-0377', 'DIS-0341', 'DIS-0061', 'DIS-0114'],
    title: 'Disposal and vendor return queue',
    gate: 'Wipe evidence first, then a certificate. A rented asset cannot be disposed of at all: the path is refused and the record runs on return to vendor until the lessor confirms receipt.',
    actionNote: 'Records waiting on a certificate or a vendor confirmation.',
    cols: ['Asset', 'Ownership', 'Path, partner or lessor', 'Date', 'Value', 'State'],
    grid: '200px 138px 214px 80px 132px 132px' }
];

const REPAIR_ORDER = [
  { code: 60, word: 'Triaged', note: 'Written upstream by triage. This screen does not classify or re-triage. Word alias only, no state number.' },
  { code: 62, word: 'Awaiting parts', note: 'Written here.' },
  { code: 64, word: 'With vendor', note: 'Written here.' },
  { code: 66, word: 'Resolved', note: 'Written here.' },
  { code: 68, word: 'Closed', note: 'Written here, and terminal. Archiving is a retention cadence that arrives months later and belongs elsewhere. Word alias only, no state number.' }
];

const GRADES = [
  { key: 'A', label: 'Grade A', dest: 'To the city loaner pool', note: 'As issued or near it. The loaner pool reads this grade to admit the unit, and it lands there at custody state 0140 loaner pool, because nobody holds it in the pool.' },
  { key: 'B', label: 'Grade B', dest: 'To parts, Bengaluru', note: 'Not fit to issue, worth harvesting. Known issues travel with the parts record.' },
  { key: 'C', label: 'Grade C', dest: 'To certified e-waste', note: 'End of life. The e-waste certificate is recorded against the asset tag.' }
];

const ISSUES = ['Battery health below 70 percent', 'Screen flicker', 'Keyboard fault', 'Port damage', 'Chassis cracked'];
const METHODS = ['NIST 800 88 Clear', 'NIST 800 88 Purge', 'Crypto erase, TPM key destroy'];

const DEFINITIONS = [
  { term: 'Slice', definition: 'The named set of records a view is showing. Every count and every cost on this screen belongs to the slice in the header, as at the stated time.' },
  { term: 'State code, xxyy', definition: 'Every state code is four digits. The first two name the place, the last two name the state in that place: 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. The same last two digits in a different place is a different code, and the code says which, so the two can never be confused. A bare two digit state is never printed.' },
  { term: 'The places', definition: '01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. No code is ever borrowed across places.' },
  { term: 'Custody states, flow 01', definition: '0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0150 In repair. 0160 Reserved for an upcoming hire. 0170 In transit between cities. 0180 Pending retrieval. 0190 Pending inspection. This screen writes 0150, 0180 and 0190 and reads the rest.' },
  { term: 'Request states, flow 02', definition: '0205 Draft. 0210 Submitted. 0220 Manager approval pending. 0225 Security approval pending. 0230 Pool check. 0240 Finance approval pending. 0250 Executing. 0260 Issued. 0270 PO raised. 0280 Rejected. 0285 Cancelled. 0290 Expired. Shown here for completeness: this screen writes none of them.' },
  { term: 'Flows 03 to 06 carry no state numbers yet', definition: 'The repair lifecycle is band 03 and the data gate and disposal lanes are band 05, but the individual state numbers inside those bands are not assigned by the pack. Every one of them shows its word alias and no integer at all. NEEDS_LIVE_WIRE: the state numbers inside flows 03 and 05 are set in the LLD. A repair that is with a vendor is not 0150, because 0150 is a custody state meaning the asset sits in repair custody.' },
  { term: 'The loaner trap', definition: 'A loaner in a person\u2019s hands is custody state 0120, not 0140, because 0140 is where a loaner sits while nobody holds it. A loan and a permanent issue both land in 0120, so state alone cannot tell them apart: the loan is marked by the movement kind on the movement row that moved the asset into 0120, and the return by date lives on that same movement row. A grade A unit admitted to the pool by this screen lands at 0140, because nobody holds it there.' },
  { term: 'State code and word alias', definition: 'A state is stored as its four digit code and shown to a person as a word. The word can change without the data changing. Where a flow has no assigned numbers yet, the word alias is all there is, and no number is invented to fill the gap.' },
  { term: 'Superseding row', definition: 'Nothing is edited in place. A correction is a new row that supersedes the earlier one, and the earlier row stays readable.' },
  { term: 'Grade A, B and C', definition: 'The only grades. Each is a destination, not a label. A goes to the city loaner pool, B goes to parts in Bengaluru, C goes to certified e-waste with the certificate recorded against the asset tag. Grading happens the day the unit comes back, after the wipe.' },
  { term: 'Spec bar', definition: SPEC_BAR + ' A unit below the bar is marked in grey with its word alias, because being old is a fact and not a fault.' },
  { term: 'Repair lifecycle', definition: 'Triaged, awaiting parts, with vendor, resolved, closed. Triaged is the inbound state written upstream. This screen writes the other four, and closed is terminal here.' },
  { term: 'Age in state', definition: 'Days since the current state was written.', formula: 'Age in state = today minus the timestamp of the current state row' },
  { term: 'Trigger 20', definition: 'Repair or replace is surfaced when either test fires: the quoted repair reaches half of replacement value, or this is the third repair in twelve months.', formula: 'Test one: quote divided by replacement value is 50 percent or more. Test two: repairs authorised in the last 12 months is 3 or more.' },
  { term: 'Replacement value', definition: 'What the replacement SKU costs today under role then level. It is the only figure the cost test uses.' },
  { term: 'Book value', definition: 'Written down value after depreciation. A finance fact that appears beside a decision and gates nothing.' },
  { term: 'Purchase cost', definition: 'What was paid for the unit when it was bought. Never conflated with book value or with replacement value.' },
  { term: 'Committed and actual', definition: 'A quote is committed and unspent. An invoice paid is actual. The two are shown separately and never summed.' },
  { term: 'Data gate', definition: 'Backup confirmed, then wipe. A wipe cannot be attested before the backup is confirmed, and each wipe is one attestation by a named operator with its own certificate.' },
  { term: 'Missing', definition: 'A record whose device cannot be located. It is not a closeable state: the record stays open until wipe evidence and disposal evidence both exist.' },
  { term: 'Confirmation of receipt', definition: 'The lessor\u2019s written acknowledgement that a returned rented device arrived. Without it the obligation is open and the device is still billing.' },
  { term: 'ITAD certificate', definition: 'The certificate of destruction or resale issued by the IT asset disposal partner, recorded against the asset tag.' }
];

class S18ReturnsInspectionRepairAndDisposal extends DCLogic {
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
              <__DS.NavRail groups={R(v," railGroups ")} active={R(v," railActive ")} onSelect={R(v," onRail ")} header={R(v," railHeader ")} />
            </div>
            {"\n\n  "}
            <div style={{"flex":"1","minWidth":"1044px","display":"flex","flexDirection":"column"}}>
              {"\n\n    "}
              <header style={{"height":"var(--header-height)","flex":"none","display":"flex","alignItems":"center","gap":"var(--space-lg)","padding":"0 var(--space-xl)","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)"}}>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Logo variant={"horizontal"} tone={R(v," logoTone ")} height={R(v," 24 ")} assetPath={"assets"} />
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
                <__DS.TopBar title={"Returns, inspection, repair and disposal"} subtitle={R(v," topSub ")} actions={R(v," topActions ")} />
              </div>
              {"\n\n    "}
              <main style={{"flex":"1","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={"Four lanes, four queues"} subtitle={"Slice: end of life records owned by Bengaluru, Metro Central hub, plus records assigned to me at other sites. As at 22 August 2026, 14:20 IST. A record moves on only when its lane's gate holds evidence. Counts are open records in this slice."}>
                    {"\n        "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Tabs tabs={R(v," laneTabs ")} active={R(v," laneKey ")} onSelect={R(v," onLane ")} />
                    </div>
                    {"\n        "}
                    <div style={{"display":"flex","gap":"var(--space-xl)","flexWrap":"wrap","alignItems":"flex-start"}}>
                      {"\n          "}
                      <div style={{"flex":"1 1 480px","minWidth":"380px"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"The gate on this lane"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {T(v," laneGate ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div style={{"flex":"0 1 260px","minWidth":"220px"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Needs action in this lane"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)","fontVariantNumeric":"tabular-nums"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.PercentWithCount count={R(v," laneActionCount ")} total={R(v," laneTotal ")} lead={"count"} />
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                          {T(v," laneActionNote ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div style={{"flex":"0 1 240px","minWidth":"220px"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Slice and as at"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                          {"Records owned by Bengaluru, Metro Central hub, plus records assigned to me at other sites. As at 22 August 2026, 14:20 IST. No fleet total is shown: the fleet count is unverified."}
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
                  <__DS.Card title={R(v," queueTitle ")} subtitle={R(v," queueSub ")} flush={R(v," true ")}>
                    {"\n        "}
                    <div style={{"overflowX":"auto","padding":"0 var(--space-xl) var(--space-xl)"}}>
                      {"\n          "}
                      <div style={S(R(v," headStyle "))}>
                        {"\n            "}
                        {Arr(R(v," columns ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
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
                      {Arr(R(v," rows ")).map((__it, __i) => { const v12 = { ...v, "r": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div>
                            {"\n              "}
                            {R(v12," r.isGroupHead ") ? (<>
                              {"\n                "}
                              <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","padding":"var(--space-lg) 0 var(--space-3xs)","borderBottom":"1px solid var(--border-subtle)"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {T(v12," r.groupLabel ")}
                                </span>
                                {"\n                  "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v12," r.groupNote ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </>) : null}
                            {"\n              "}
                            {R(v12," r.isRow ") ? (<>
                              {"\n                "}
                              <div onClick={R(v12," r.onClick ")} style={S(R(v12," r.rowStyle "))}>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                    {T(v12," r.tag ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                    {T(v12," r.model ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v12," r.idLine ")}
                                  </div>
                                  {"\n                    "}
                                  {R(v12," r.belowSpec ") ? (<>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)","marginTop":"2px"}}>
                                      {"Below spec bar, a fact and not a fault"}
                                    </div>
                                    {"\n                    "}
                                  </>) : null}
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                {Arr(R(v12," r.cells ")).map((__it, __i) => { const v17 = { ...v12, "cell": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                    "}
                                    <div>
                                      {"\n                      "}
                                      {R(v17," cell.hasBadge ") ? (<>
                                        {"\n                        "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," cell.tone ")} dot={R(v17," true ")}>
                                            {T(v17," cell.badge ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                      "}
                                      </>) : null}
                                      {"\n                      "}
                                      {R(v17," cell.hasText ") ? (<>
                                        {"\n                        "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," cell.text ")}
                                        </div>
                                        {"\n                      "}
                                      </>) : null}
                                      {"\n                      "}
                                      {R(v17," cell.hasNote ") ? (<>
                                        {"\n                        "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," cell.note ")}
                                        </div>
                                        {"\n                      "}
                                      </>) : null}
                                      {"\n                      "}
                                      {R(v17," cell.hasIssue ") ? (<>
                                        {"\n                        "}
                                        <div style={{"font":"var(--font-weight-semibold) var(--text-xs)/var(--leading-snug) var(--font-brand)","color":"var(--text-danger)","marginTop":"2px"}}>
                                          {T(v17," cell.issue ")}
                                        </div>
                                        {"\n                      "}
                                      </>) : null}
                                      {"\n                      "}
                                      {R(v17," cell.hasStateInt ") ? (<>
                                        {"\n                        "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," cell.codeLine ")}
                                        </div>
                                        {"\n                      "}
                                      </>) : null}
                                      {"\n                      "}
                                      {R(v17," cell.hasCustody ") ? (<>
                                        {"\n                        "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," cell.custodyLine ")}
                                        </div>
                                        {"\n                      "}
                                      </>) : null}
                                      {"\n                    "}
                                    </div>
                                    {"\n                  "}
                                  </React.Fragment>
                                ) })}
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </>) : null}
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n        "}
                    </div>
                    {"\n      "}
                  </__DS.Card>
                </div>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={R(v," paneTitle ")} subtitle={R(v," paneSub ")}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(420px, 1.15fr) minmax(360px, 1fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n\n          "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)","minWidth":"0"}}>
                        {"\n\n            "}
                        {R(v," isInspect ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Gate one, the wipe comes first"}
                              </div>
                              {"\n                  "}
                              <div style={{"marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Alert tone={R(v," wipeGateTone ")} title={R(v," wipeGateTitle ")}>
                                    {T(v," wipeGateText ")}
                                  </__DS.Alert>
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Gate two, grade the unit the day it is back"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                                {"Three grades, no fourth. Each grade is a destination, and the loaner pool reads this grade to admit a unit."}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," grades ")).map((__it, __i) => { const v17 = { ...v, "g": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," g.onClick ")} disabled={R(v17," g.disabled ")} style={S(R(v17," g.style "))}>
                                      {"\n                        "}
                                      <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-bold)","color":"var(--text-heading)"}}>
                                          {T(v17," g.label ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v17," g.dest ")}
                                        </span>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                        {T(v17," g.note ")}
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
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Known issues, so a known bad machine never reaches a new joiner"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," issues ")).map((__it, __i) => { const v17 = { ...v, "i": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," i.onClick ")} style={S(R(v17," i.style "))}>
                                      {T(v17," i.label ")}
                                    </button>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," issuesNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence for the record"} hint={"Everything else on this unit is already known. This is the only thing you write."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," inspectNote ")} onChange={R(v," onInspectNote ")} placeholder={"What you saw on inspection"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," inspectBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," inspectBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," inspectHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isRepair ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"The warranty clock is read before any payment"}
                              </div>
                              {"\n                  "}
                              <div style={{"marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {R(v," sel.covered ") ? (<>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Alert tone={"success"} title={R(v," sel.coverWord ")}>
                                      {T(v," sel.coverDetail ")}
                                    </__DS.Alert>
                                  </div>
                                  {"\n                    "}
                                </>) : null}
                                {"\n                    "}
                                {R(v," sel.notCovered ") ? (<>
                                  {"\n                      "}
                                  <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-inset)"}}>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                      {T(v," sel.coverWord ")}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                      {T(v," sel.coverDetail ")}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                                      {"Out of coverage is a fact, not a breach, so it is grey. It is also the reason this authorisation spends real money."}
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </>) : null}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"What is being authorised"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," authoriseFacts ")).map((__it, __i) => { const v17 = { ...v, "f": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)","paddingBottom":"var(--space-3xs)"}}>
                                      {"\n                        "}
                                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                        {T(v17," f.label ")}
                                      </span>
                                      {"\n                        "}
                                      <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","fontWeight":"var(--font-weight-bold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","textAlign":"right"}}>
                                        {T(v17," f.value ")}
                                      </span>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," authoriseNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            {R(v," trigger.fires ") ? (<>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-card)"}}>
                                {"\n                    "}
                                <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {"Repair or replace, surfaced by trigger 20"}
                                </div>
                                {"\n                    "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                                  {"Two tests, either one is enough. Book value appears below as a finance fact and gates nothing."}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)"}}>
                                  {"\n                      "}
                                  {Arr(R(v," trigger.tests ")).map((__it, __i) => { const v18 = { ...v, "t": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                        "}
                                      <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v18," t.tone ")}>
                                            {T(v18," t.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"minWidth":"0"}}>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                            {T(v18," t.label ")}
                                          </div>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                            {T(v18," t.detail ")}
                                          </div>
                                          {"\n                          "}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </React.Fragment>
                                  ) })}
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-lg)","marginTop":"var(--space-lg)","paddingTop":"var(--space-md)","borderTop":"1px solid var(--border-subtle)"}}>
                                  {"\n                      "}
                                  <div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Quoted repair, committed"}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v," trigger.quote ")}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v," trigger.quoteNote ")}
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                      "}
                                  <div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Replacement value today"}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v," trigger.replacement ")}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v," trigger.sku ")}
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"marginTop":"var(--space-md)"}}>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Meter value={R(v," trigger.pct ")} max={R(v," 100 ")} tone={R(v," trigger.meterTone ")} label={"Quote as a share of replacement value"} showValue={R(v," true ")} absolute={R(v," trigger.absolute ")} />
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                  {T(v," trigger.bookNote ")}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","marginTop":"var(--space-md)"}}>
                                  {"\n                      "}
                                  {Arr(R(v," trigger.options ")).map((__it, __i) => { const v18 = { ...v, "o": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                        "}
                                      <button onClick={R(v18," o.onClick ")} style={S(R(v18," o.style "))}>
                                        {T(v18," o.label ")}
                                      </button>
                                      {"\n                      "}
                                    </React.Fragment>
                                  ) })}
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Repair lifecycle, one step at a time"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," ladder ")).map((__it, __i) => { const v17 = { ...v, "s": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                                      {"\n                        "}
                                      <div style={S(R(v17," s.dotStyle "))} />
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                        {T(v17," s.label ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"marginLeft":"auto","font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v17," s.meta ")}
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
                                {T(v," ladderNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence of authority"} hint={"Vendor, quote, coverage and repair history are already on the record."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," repairNote ")} onChange={R(v," onRepairNote ")} placeholder={"Why this decision"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," repairBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," repairBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," repairHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isGate ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            {R(v," sel.isMissing ") ? (<>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Alert tone={"danger"} title={R(v," missingTitle ")}>
                                    {T(v," missingText ")}
                                  </__DS.Alert>
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Input label={"Add a search action"} hint={"This appends a row. It cannot close the record, because no wipe evidence exists."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," searchNote ")} onChange={R(v," onSearchNote ")} placeholder={"What you did to find it"} />
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," searchBlocked ")} onClick={R(v," noop ")}>
                                      {T(v," searchBtnLabel ")}
                                    </__DS.Button>
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                    {"There is no close action on a missing record and there will not be one. Patient data may have been on this device."}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n\n                "}
                            {R(v," sel.isWipeable ") ? (<>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Gate one, backup confirmed"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.Alert tone={R(v," backupTone ")} title={R(v," backupTitle ")}>
                                        {T(v," backupText ")}
                                      </__DS.Alert>
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.Button variant={R(v," backupBtnVariant ")} size={"sm"} onClick={R(v," toggleBackup ")}>
                                        {T(v," backupBtnLabel ")}
                                      </__DS.Button>
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={S(R(v," wipeSectionStyle "))}>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Gate two, one wipe, one attestation"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                    {T(v," wipeRefusalText ")}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-md)","marginTop":"var(--space-md)"}}>
                                    {"\n                        "}
                                    <div>
                                      {"\n                          "}
                                      <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {"Date, from the clock"}
                                      </div>
                                      {"\n                          "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {"22 August 2026, 14:20 IST"}
                                      </div>
                                      {"\n                        "}
                                    </div>
                                    {"\n                        "}
                                    <div>
                                      {"\n                          "}
                                      <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {"Operator, from sign in"}
                                      </div>
                                      {"\n                          "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                        {"Meera Raghavan"}
                                      </div>
                                      {"\n                        "}
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)","marginTop":"var(--space-md)"}}>
                                    {"Method, your choice"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    {Arr(R(v," methods ")).map((__it, __i) => { const v19 = { ...v, "m": __it, $index: __i }; return (
                                      <React.Fragment key={__i}>
                                        {"\n                          "}
                                        <button onClick={R(v19," m.onClick ")} style={S(R(v19," m.style "))}>
                                          {T(v19," m.label ")}
                                        </button>
                                        {"\n                        "}
                                      </React.Fragment>
                                    ) })}
                                    {"\n                      "}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)","marginTop":"var(--space-md)"}}>
                                    {"Wipe evidence, attached to this asset alone"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    <button onClick={R(v," toggleEvidence ")} style={S(R(v," evidenceStyle "))}>
                                      {T(v," evidenceLabel ")}
                                    </button>
                                    {"\n                      "}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                    {T(v," evidenceNote ")}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," wipeBlocked ")} onClick={R(v," noop ")}>
                                      {T(v," wipeBtnLabel ")}
                                    </__DS.Button>
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                    {T(v," wipeHint ")}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isDisposal ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            {R(v," sel.isRented ") ? (<>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                                {"\n                    "}
                                <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-inset)"}}>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                    {"Disposal refused, this asset is rented"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                    {T(v," sel.rentedText ")}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Return to vendor, the only path open"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    {Arr(R(v," returnSteps ")).map((__it, __i) => { const v19 = { ...v, "s": __it, $index: __i }; return (
                                      <React.Fragment key={__i}>
                                        {"\n                          "}
                                        <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                          {"\n                            "}
                                          <div className="sc-host-x" style={{ display: "contents" }}>
                                            <__DS.Badge tone={R(v19," s.tone ")} dot={R(v19," true ")}>
                                              {T(v19," s.word ")}
                                            </__DS.Badge>
                                          </div>
                                          {"\n                            "}
                                          <div style={{"minWidth":"0"}}>
                                            {"\n                              "}
                                            <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                              {T(v19," s.label ")}
                                            </div>
                                            {"\n                              "}
                                            <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                              {T(v19," s.note ")}
                                            </div>
                                            {"\n                            "}
                                          </div>
                                          {"\n                          "}
                                        </div>
                                        {"\n                        "}
                                      </React.Fragment>
                                    ) })}
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                {R(v," sel.ackOverdue ") ? (<>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Alert tone={"danger"} title={R(v," ackTitle ")}>
                                      {T(v," ackText ")}
                                    </__DS.Alert>
                                  </div>
                                  {"\n                    "}
                                </>) : null}
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Input label={"Vendor confirmation of receipt"} hint={"The one fact the system cannot hold until the lessor sends it."} value={R(v," ackRef ")} onChange={R(v," onAckRef ")} placeholder={"Lessor acknowledgement reference"} />
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," ackBlocked ")} onClick={R(v," noop ")}>
                                      {T(v," ackBtnLabel ")}
                                    </__DS.Button>
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                    {"On confirmation the obligation closes and rent stops accruing from the confirmed date. Nothing closes on our word alone."}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n\n                "}
                            {R(v," sel.isDisposable ") ? (<>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Evidence already on the record"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    {Arr(R(v," disposalEvidence ")).map((__it, __i) => { const v19 = { ...v, "e": __it, $index: __i }; return (
                                      <React.Fragment key={__i}>
                                        {"\n                          "}
                                        <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                          {"\n                            "}
                                          <div className="sc-host-x" style={{ display: "contents" }}>
                                            <__DS.Badge tone={R(v19," e.tone ")} dot={R(v19," true ")}>
                                              {T(v19," e.word ")}
                                            </__DS.Badge>
                                          </div>
                                          {"\n                            "}
                                          <div style={{"minWidth":"0"}}>
                                            {"\n                              "}
                                            <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                              {T(v19," e.label ")}
                                            </div>
                                            {"\n                              "}
                                            <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                              {T(v19," e.note ")}
                                            </div>
                                            {"\n                            "}
                                          </div>
                                          {"\n                          "}
                                        </div>
                                        {"\n                        "}
                                      </React.Fragment>
                                    ) })}
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-md)"}}>
                                  {"\n                      "}
                                  {Arr(R(v," disposalFacts ")).map((__it, __i) => { const v18 = { ...v, "f": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                        "}
                                      <div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {T(v18," f.label ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v18," f.value ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v18," f.note ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </React.Fragment>
                                  ) })}
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"ITAD certificate"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    <button onClick={R(v," toggleItad ")} style={S(R(v," itadStyle "))}>
                                      {T(v," itadLabel ")}
                                    </button>
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," disposeBlocked ")} onClick={R(v," noop ")}>
                                      {T(v," disposeBtnLabel ")}
                                    </__DS.Button>
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                    {T(v," disposeHint ")}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n\n                "}
                            {R(v," sel.isClosed ") ? (<>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Closed with evidence"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-sm)"}}>
                                    {"\n                        "}
                                    {Arr(R(v," disposalEvidence ")).map((__it, __i) => { const v19 = { ...v, "e": __it, $index: __i }; return (
                                      <React.Fragment key={__i}>
                                        {"\n                          "}
                                        <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                          {"\n                            "}
                                          <div className="sc-host-x" style={{ display: "contents" }}>
                                            <__DS.Badge tone={R(v19," e.tone ")} dot={R(v19," true ")}>
                                              {T(v19," e.word ")}
                                            </__DS.Badge>
                                          </div>
                                          {"\n                            "}
                                          <div style={{"minWidth":"0"}}>
                                            {"\n                              "}
                                            <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                              {T(v19," e.label ")}
                                            </div>
                                            {"\n                              "}
                                            <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                              {T(v19," e.note ")}
                                            </div>
                                            {"\n                            "}
                                          </div>
                                          {"\n                          "}
                                        </div>
                                        {"\n                        "}
                                      </React.Fragment>
                                    ) })}
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                  {"Nothing on a closed record is edited. A correction is a superseding row in the movement log."}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </>) : null}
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
                            {T(v," sel.tag ")}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                            {T(v," sel.model ")}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," sel.idLine ")}
                          </div>
                          {"\n              "}
                          {R(v," sel.belowSpec ") ? (<>
                            {"\n                "}
                            <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)","marginTop":"2px"}}>
                              {"Below spec bar, a fact and not a fault"}
                            </div>
                            {"\n              "}
                          </>) : null}
                          {"\n              "}
                          <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-md)","marginTop":"var(--space-md)","paddingTop":"var(--space-md)","borderTop":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            {Arr(R(v," sel.facts ")).map((__it, __i) => { const v15 = { ...v, "f": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {T(v15," f.label ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v15," f.value ")}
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
                        <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Codes on this screen"}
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
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-sm)"}}>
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
                  <__DS.Card title={"Damage assessment, TAB-DEL-0044"} subtitle={"Assessed 21 August 2026. One asset, one assessment, attributable to a named person."}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(300px, 1.2fr) minmax(240px, 1fr) minmax(240px, 1fr)","gap":"var(--space-xl)"}}>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"What happened"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"Cracked digitiser, touch dead across the left third. The device fell from a collection bag during a home collection run in Northside on 20 August 2026."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                          {"Reported by Ananya Sharma, home collection, on return. Inspected by Suresh Pillai, IT operations lead."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"var(--space-sm)"}}>
                          {"SN SMA9J812. 2025. 4 GB RAM. 64 GB storage."}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Cost, shown separately"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                          {"\n              "}
                          {Arr(R(v," damageCosts ")).map((__it, __i) => { const v14 = { ...v, "d": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","paddingBottom":"var(--space-3xs)"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                  {T(v14," d.label ")}
                                </span>
                                {"\n                  "}
                                <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","fontWeight":"var(--font-weight-bold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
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
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                          {"Never summed. Book value is not purchase cost, and a quote is not a payment. "}
                          <a href={"#"}>
                            {"Evidence: quote SQ-2026-0912 and invoice INV-2025-2214"}
                          </a>
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"What cover paid"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                          {"\n              "}
                          {Arr(R(v," damageCover ")).map((__it, __i) => { const v14 = { ...v, "c": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","paddingBottom":"var(--space-3xs)"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                  {T(v14," c.label ")}
                                </span>
                                {"\n                  "}
                                <span style={{"marginLeft":"auto","font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums","textAlign":"right"}}>
                                  {T(v14," c.value ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                          {"The policy excess is ₹25,000, above the assessed cost, so nothing was payable. "}
                          <a href={"#"}>
                            {"Evidence: insurer letter, 20 August 2026"}
                          </a>
                        </div>
                        {"\n          "}
                      </div>
                      {"\n        "}
                    </div>
                    {"\n        "}
                    <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-inset)","marginTop":"var(--space-lg)"}}>
                      {"\n          "}
                      <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Not covered decision"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Fair wear, not negligence"}
                        </span>
                        {"\n            "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                          {"Decided by Suresh Pillai, IT operations lead, on 21 August 2026 at 16:40 IST. Recorded, not editable."}
                        </span>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)","maxWidth":"68ch"}}>
                        {"The bag was carrying the standard field kit, the sleeve was in place, and this holder has no history of damage. A fall during a field run is a cost of doing home collections, so it is treated as fair wear and nothing is recovered from the employee."}
                      </div>
                      {"\n          "}
                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                        {"Negligence or fair wear is a judgement, so it carries a name and a reason. A different view is recorded as a superseding decision, and this row stays."}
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

  state = { lane: null, sel: {}, grade: '', issues: {}, inspectNote: '', repairNote: '', rvr: '', backupOverride: null, method: '', evidence: false, itad: false, ackRef: '', searchNote: '', search: '' };

  get lane() {
    const k = this.state.lane || this.props.defaultLane || 'inspect';
    return LANES.find(l => l.key === k) || LANES[0];
  }

  selKey() {
    const l = this.lane;
    return this.state.sel[l.key] || l.keys[0];
  }

  choice(on, disabled) {
    return {
      width: '100%', textAlign: 'left', cursor: disabled ? 'not-allowed' : 'pointer',
      padding: 'var(--space-md)', borderRadius: 'var(--radius-control)',
      background: on ? 'var(--surface-accent-soft)' : 'var(--surface-card)',
      border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
      opacity: disabled ? 0.55 : 1, font: 'var(--type-body-sm)', color: 'var(--text-body)'
    };
  }

  chip(on) {
    return {
      cursor: 'pointer', padding: 'var(--space-2xs) var(--space-sm)', borderRadius: 'var(--radius-xs)',
      background: on ? 'var(--surface-accent-soft)' : 'var(--surface-card)',
      border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
      font: 'var(--type-caption)', color: on ? 'var(--text-heading)' : 'var(--text-body)'
    };
  }

  dot(tone) {
    const c = tone === 'red' ? 'var(--text-danger)' : (tone === 'green' ? 'var(--text-success)' : 'var(--border-strong)');
    return { width: '10px', height: '10px', marginTop: '5px', borderRadius: 'var(--radius-circle)', background: c, flex: '0 0 auto' };
  }

  cell(text, opts) {
    const o = opts || {};
    return {
      hasText: text != null && text !== '', text: text || '',
      hasBadge: !!o.badge, badge: o.badge || '', tone: o.tone || 'neutral',
      hasNote: !!o.note, note: o.note || '',
      hasIssue: !!o.issue, issue: o.issue || '',
      hasStateInt: o.codeLine != null, codeLine: o.codeLine || '',
      hasCustody: o.custodyLine != null, custodyLine: o.custodyLine || ''
    };
  }

  rowsFor(lane, selKey) {
    const out = [];
    const push = (key) => {
      const it = ITEMS[key];
      const a = A[it.asset];
      let cells = [];
      if (lane.key === 'inspect') {
        cells = [
          this.cell(it.from, { note: it.site }),
          this.cell(it.returned),
          this.cell(it.wipeDone ? 'Wipe attested' : 'Wipe outstanding', { note: it.wipeDone ? 'Grading is open' : 'Grading is closed until the wipe is attested' }),
          this.cell(it.grade ? 'Grade ' + it.grade : 'Not graded yet', { note: it.gradeNote }),
          this.cell('', { badge: it.stateWord, tone: it.issue ? 'danger' : it.tone, codeLine: BANDS[lane.key], custodyLine: CUSTODY[key], issue: it.issue })
        ];
      } else if (lane.key === 'repair') {
        cells = [
          this.cell(it.fault),
          this.cell(it.vendor),
          this.cell(it.coverWord, { badge: it.covered ? 'Covered' : 'Not covered', tone: it.covered ? 'success' : 'neutral' }),
          this.cell(it.quote > 0 ? money(it.quote) + ' of ' + money(it.replacement) : 'Nothing payable', { note: it.quote > 0 ? Math.round(it.quote / it.replacement * 1000) / 10 + ' percent of replacement value' : 'Inside the warranty channel' }),
          this.cell(it.ageInState, { issue: it.issue }),
          this.cell('', { badge: it.stateWord, tone: it.issue ? 'danger' : it.tone, codeLine: BANDS[lane.key], custodyLine: CUSTODY[key] })
        ];
      } else if (lane.key === 'gate') {
        cells = [
          this.cell(it.backupWord, { note: it.backupNote }),
          this.cell(it.wipeLine),
          this.cell(it.evidence),
          this.cell(it.due),
          this.cell('', { badge: it.stateWord, tone: it.issue ? 'danger' : it.tone, codeLine: BANDS[lane.key], custodyLine: CUSTODY[key], issue: it.issue })
        ];
      } else {
        cells = [
          this.cell(it.ownership),
          this.cell(it.path),
          this.cell(it.date),
          this.cell(money(it.value), { note: it.valueNote }),
          this.cell('', { badge: it.stateWord, tone: it.issue ? 'danger' : it.tone, codeLine: BANDS[lane.key], custodyLine: CUSTODY[key], issue: it.issue })
        ];
      }
      out.push({
        isRow: true, isGroupHead: false, key: key,
        tag: a.tag, model: a.model, idLine: a.idLine, belowSpec: a.belowSpec, cells: cells,
        onClick: () => this.setState(s => ({ sel: Object.assign({}, s.sel, { [lane.key]: key }), grade: '', method: '', evidence: false, itad: false, ackRef: '', rvr: '', backupOverride: null })),
        rowStyle: {
          display: 'grid', gridTemplateColumns: lane.grid, gap: 'var(--space-sm)',
          alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', cursor: 'pointer',
          borderBottom: '1px solid var(--border-subtle)',
          background: key === selKey ? 'var(--surface-inset)' : 'transparent',
          borderLeft: '3px solid ' + (key === selKey ? 'var(--border-accent)' : 'transparent')
        }
      });
    };

    if (lane.key === 'repair') {
      REPAIR_ORDER.forEach(st => {
        const keys = lane.keys.filter(k => ITEMS[k].stateInt === st.code);
        if (!keys.length) return;
        out.push({ isRow: false, isGroupHead: true, groupLabel: st.word, groupNote: keys.length + ' record' + (keys.length === 1 ? '' : 's') + '. ' + st.note });
        keys.forEach(push);
      });
    } else {
      lane.keys.forEach(push);
    }
    return out;
  }

  renderVals() {
    const lane = this.lane;
    const selKey = this.selKey();
    const it = ITEMS[selKey];
    const a = A[it.asset];
    const rows = this.rowsFor(lane, selKey);
    const laneItems = lane.keys.map(k => ITEMS[k]);
    const actionCount = laneItems.filter(x => x.action).length;

    const pickedIssues = ISSUES.filter(i => this.state.issues[i]);
    const gradeChosen = this.state.grade;
    const wipeDone = !!it.wipeDone;
    const inspectBlocked = !wipeDone || !gradeChosen || ((gradeChosen === 'B' || gradeChosen === 'C') && pickedIssues.length === 0);

    const backupDone = this.state.backupOverride === null ? !!it.backupDone : this.state.backupOverride;
    const wipeBlocked = !backupDone || !this.state.method || !this.state.evidence;

    const pct = it.replacement ? Math.round((it.quote || 0) / it.replacement * 1000) / 10 : 0;
    const triggerFires = !!(it.triggerCost || it.triggerThird);
    const payable = it.payable || 0;
    const repairBlocked = (triggerFires && !this.state.rvr) || this.state.repairNote.trim().length < 4;

    const nextStep = (() => {
      const i = REPAIR_ORDER.findIndex(s => s.code === it.stateInt);
      return i >= 0 && i < REPAIR_ORDER.length - 1 ? REPAIR_ORDER[i + 1] : null;
    })();

    return {
      noop: () => {},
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
        if (!DS.ExportMenu) return null;
        return React.createElement(DS.ExportMenu, { onExport: () => {}, size: 'sm', align: 'right', label: 'Export' });
      })(),
      railGroups: RAIL_GROUPS,
      railActive: 'returns',
      onRail: () => {},
      logoTone: 'colour',
      searchValue: this.state.search,
      onSearch: e => this.setState({ search: e.target.value }),
      topSub: 'Metro Central hub, as at 22 August 2026',

      laneTabs: LANES.map(l => ({ id: l.key, label: l.label, count: l.keys.length })),
      laneKey: lane.key,
      onLane: k => this.setState({ lane: k, grade: '', method: '', evidence: false, itad: false, ackRef: '', rvr: '', backupOverride: null }),
      laneGate: lane.gate,
      laneActionCount: actionCount,
      laneTotal: lane.keys.length,
      laneActionNote: lane.actionNote,

      queueTitle: lane.title,
      queueSub: lane.keys.length + ' open records in this slice, as at 22 August 2026, 14:20 IST. Pick a row to work it. Nothing here is edited in place.',
      columns: lane.cols,
      headStyle: { display: 'grid', gridTemplateColumns: lane.grid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', borderLeft: '3px solid transparent' },
      rows: rows,

      paneTitle: lane.key === 'inspect' ? 'Inspect and grade' : (lane.key === 'repair' ? 'Authorise and move one step' : (lane.key === 'gate' ? 'Data gate, one attestation' : 'End of life path')),
      paneSub: a.tag + '. ' + a.model + '. Name, role, site, config, coverage and history are already known, so only the choice and the sentence are asked for.',
      isInspect: lane.key === 'inspect',
      isRepair: lane.key === 'repair',
      isGate: lane.key === 'gate',
      isDisposal: lane.key === 'disposal',

      sel: Object.assign({}, it, {
        tag: a.tag, model: a.model, idLine: a.idLine, belowSpec: a.belowSpec,
        facts: (it.facts || []).map(f => ({ label: f[0], value: f[1] })),
        covered: !!it.covered, notCovered: !it.covered,
        isMissing: !!it.missing, isWipeable: !it.missing && !!it.wipeable,
        isRented: !!it.rented, isDisposable: !!it.disposable, isClosed: !!it.closed
      }),

      wipeGateTone: wipeDone ? 'success' : 'warning',
      wipeGateTitle: wipeDone ? 'Wipe attested, grading is open' : 'Wipe outstanding, grading is closed',
      wipeGateText: wipeDone
        ? it.wipeLine + ' Grading happens the day the unit is back, and this unit is wiped, so the grade can be written now.'
        : 'A unit is graded after it is wiped, never before. ' + it.wipeLine + ' Work this record in the data gate lane first.',
      grades: GRADES.map(g => ({
        label: g.label, dest: g.dest, note: g.note,
        disabled: !wipeDone,
        onClick: () => { if (wipeDone) this.setState({ grade: g.key }); },
        style: this.choice(gradeChosen === g.key, !wipeDone)
      })),
      issues: ISSUES.map(i => ({ label: i, onClick: () => this.setState(s => ({ issues: Object.assign({}, s.issues, { [i]: !s.issues[i] }) })), style: this.chip(!!this.state.issues[i]) })),
      issuesNote: (gradeChosen === 'B' || gradeChosen === 'C')
        ? (pickedIssues.length === 0
          ? 'Grade B and grade C both need at least one named issue, otherwise a known bad machine leaves this screen with nothing written down.'
          : pickedIssues.length + ' issue' + (pickedIssues.length === 1 ? '' : 's') + ' recorded against the unit. They travel with it to its destination.')
        : 'Recorded against the unit and read by the loaner pool before any unit is issued to a joiner.',
      inspectNote: this.state.inspectNote,
      onInspectNote: e => this.setState({ inspectNote: e.target.value }),
      inspectBlocked: inspectBlocked,
      inspectBtnLabel: !wipeDone ? 'Grade blocked until the wipe is attested'
        : (!gradeChosen ? 'Record the grade, pick A, B or C' : 'Record grade ' + gradeChosen + ', ' + GRADES.find(g => g.key === gradeChosen).dest.toLowerCase()),
      inspectHint: inspectBlocked
        ? 'The grade is the only judgement here. Everything else on this unit is already on the record.'
        : 'Appends a grade row and moves the unit to its destination. The condition it went out in stays on the record, so the two can be read against each other.',

      authoriseFacts: [
        { label: 'Vendor', value: it.vendor || 'Not appointed yet' },
        { label: 'Quote, committed and unspent', value: it.quote > 0 ? money(it.quote) : 'Nothing quoted' },
        { label: 'Payable by us after cover', value: payable > 0 ? money(payable) : 'Nothing, inside the warranty channel' },
        { label: 'Paid to date, actual', value: it.paid ? money(it.paid) : 'Nothing paid yet' }
      ],
      authoriseNote: payable > 0
        ? 'Committed and actual are separate figures and are never summed. Every figure drills to its evidence.'
        : 'Nothing is payable, so no payment is authorised here. Sending this outside the warranty channel would create a bill we do not owe.',

      trigger: {
        fires: triggerFires,
        tests: [
          { word: it.triggerCost ? 'Fired' : 'Not fired', tone: it.triggerCost ? 'completed' : 'neutral',
            label: 'Cost test, quote at half of replacement value or more',
            detail: money(it.quote || 0) + ' against ' + money(it.replacement || 0) + ' is ' + pct + ' percent, against a 50 percent threshold.' },
          { word: it.triggerThird ? 'Fired' : 'Not fired', tone: it.triggerThird ? 'completed' : 'neutral',
            label: 'History test, third repair in twelve months',
            detail: 'Repairs already authorised in the last twelve months: ' + (it.repairs12 || 'None') + '.' }
        ],
        quote: money(it.quote || 0),
        quoteNote: 'Vendor quote, not a payment',
        replacement: money(it.replacement || 0),
        sku: it.sku || 'No replacement SKU on file',
        pct: pct, meterTone: 'accent',
        absolute: money(it.quote || 0) + ' of ' + money(it.replacement || 0),
        bookNote: 'Book value of this unit is ' + money(it.bookValue || 0) + '. It is a finance fact, it is not replacement value, and it gates nothing here. Purchase cost sits on the unit\u2019s own record.',
        options: [
          { label: 'Repair, authorise this quote', onClick: () => this.setState({ rvr: 'repair' }), style: this.chip(this.state.rvr === 'repair') },
          { label: 'Replace, retire this unit onto the SKU above', onClick: () => this.setState({ rvr: 'replace' }), style: this.chip(this.state.rvr === 'replace') }
        ]
      },

      ladder: REPAIR_ORDER.map(s => ({
        label: s.word + (s.code === it.stateInt ? ', current' : ''),
        meta: s.code === it.stateInt
          ? 'Word alias only, no state number. Age in state ' + it.ageInState + '. ' + NLW03
          : 'Word alias only, no state number, repair flow band 03',
        dotStyle: this.dot(s.code === it.stateInt ? (it.issue ? 'red' : 'green') : 'grey')
      })),
      ladderNote: nextStep
        ? 'One step at a time. The only move available from ' + it.stateWord.toLowerCase() + ' is to ' + nextStep.word.toLowerCase() + '. ' + nextStep.note
        : 'Closed is terminal on this screen. There is no archive action here, because archiving is a retention cadence that arrives months later and belongs elsewhere.',
      repairNote: this.state.repairNote,
      onRepairNote: e => this.setState({ repairNote: e.target.value }),
      repairBlocked: !nextStep || repairBlocked,
      repairBtnLabel: !nextStep ? 'Closed, no further step on this screen'
        : (payable > 0
          ? (this.state.rvr === 'replace' ? 'Record the replace decision and move to ' + nextStep.word.toLowerCase() : 'Authorise ' + money(payable) + ' and move to ' + nextStep.word.toLowerCase())
          : 'Authorise under warranty and move to ' + nextStep.word.toLowerCase()),
      repairHint: !nextStep
        ? 'Nothing on a closed repair is edited. A correction is a superseding row in the log.'
        : (payable > 0
          ? 'The warranty clock was read first and this unit is not covered, so this authorises real money and needs one sentence of reasoning.'
          : 'Nothing is payable, so this moves the state and records who moved it. One sentence keeps the move readable a year from now.'),

      backupTone: backupDone ? 'success' : 'warning',
      backupTitle: backupDone ? 'Backup confirmed, the wipe gate is open' : 'Backup not confirmed, the wipe gate is shut',
      backupText: backupDone
        ? 'Backup confirmed. ' + (it.backupNote || '') + '. The checksum is on the record, so a wipe can be attested.'
        : 'Backup not confirmed. ' + (it.backupNote || '') + '. Nothing can be wiped until this reads confirmed.',
      toggleBackup: () => this.setState({ backupOverride: !backupDone }),
      backupBtnVariant: backupDone ? 'secondary' : 'primary',
      backupBtnLabel: backupDone ? 'View the backup checksum' : 'Confirm the backup for this asset',
      wipeSectionStyle: { border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', padding: 'var(--space-lg)', background: 'var(--surface-card)', opacity: backupDone ? 1 : 0.55 },
      wipeRefusalText: backupDone
        ? 'One asset, one attestation. Date and operator come from the system, so the only new facts are the method and the certificate.'
        : 'Refused in this order. A wipe cannot happen before the backup is confirmed, so these controls stay shut. Confirm the backup above first.',
      methods: METHODS.map(m => ({ label: m, onClick: () => { if (backupDone) this.setState({ method: m }); }, style: this.chip(this.state.method === m) })),
      toggleEvidence: () => { if (backupDone) this.setState(s => ({ evidence: !s.evidence })); },
      evidenceStyle: {
        width: '100%', textAlign: 'left', cursor: 'pointer', padding: 'var(--space-md)', borderRadius: 'var(--radius-control)',
        border: '1px dashed ' + (this.state.evidence ? 'var(--text-success)' : 'var(--border-default)'),
        background: this.state.evidence ? 'var(--surface-success-soft)' : 'var(--surface-card)',
        font: 'var(--type-body-sm)', color: this.state.evidence ? 'var(--text-success)' : 'var(--text-body)'
      },
      evidenceLabel: this.state.evidence ? 'Attached: wipe-certificate.pdf, 148 KB' : 'Attach the wipe certificate for this asset',
      evidenceNote: this.state.evidence
        ? 'Attached to this asset alone. It travels with the record into disposal.'
        : 'Without a certificate there is no evidence, and without evidence this record does not close.',
      wipeBlocked: wipeBlocked,
      wipeBtnLabel: !backupDone ? 'Wipe blocked, the backup is not confirmed'
        : (!this.state.method ? 'Attest the wipe, pick a method'
          : (!this.state.evidence ? 'Attest the wipe, attach the certificate' : 'Attest the wipe of ' + a.tag)),
      wipeHint: !backupDone
        ? 'The order is the control: backup confirmed, then wipe, never the other way round.'
        : 'Appends a wipe row with date, method, operator and certificate. There is no bulk action here, because a bulk attestation is not an attestation.',

      missingTitle: 'Missing is not a closeable state. Open ' + (it.missingAge || '') + '.',
      missingText: 'Last seen ' + (it.lastSeen || 'not recorded') + '. Patient data may have been on this device, so the record stays open until wipe evidence and disposal evidence both exist. Escalated to ' + (it.escalatedTo || 'the head of IT operations') + ' on 24 July 2026.',
      searchNote: this.state.searchNote,
      onSearchNote: e => this.setState({ searchNote: e.target.value }),
      searchBlocked: this.state.searchNote.trim().length < 4,
      searchBtnLabel: this.state.searchNote.trim().length < 4 ? 'Add a search action, write one sentence' : 'Add the search action to the record',

      returnSteps: [
        { word: 'Done, evidenced', tone: 'success', label: 'Wipe attested before handover', note: '13 August 2026. NIST 800 88 Clear. Meera Raghavan. Certificate WIPE-2026-0298.' },
        { word: 'Refused, rented', tone: 'neutral', label: 'Disposal path refused by rule', note: 'Destroying a rented machine destroys the lessor\u2019s property, so the path is closed.' },
        { word: 'Done', tone: 'neutral', label: 'Handed to the lessor against a return note', note: '15 August 2026. Return note RTN-2026-0142. Collected by a Rentomojo rider.' },
        { word: it.ackOverdue ? 'Outstanding' : 'Confirmed', tone: it.ackOverdue ? 'danger' : 'success', label: 'Lessor confirmation of receipt', note: it.ackOverdue ? 'Not received. Until it lands, the obligation is open and the unit is still billing.' : 'RTM-ACK-4412 received on 07 August 2026, billing stopped.' }
      ],
      ackTitle: 'Confirmation of receipt overdue, ' + (it.ackAge || ''),
      ackText: 'Handed to Rentomojo on 15 August 2026 against return note RTN-2026-0142. Until the lessor confirms receipt in writing the obligation is open and this device is still billing. Rent accruing, committed and unbilled to date: ' + money(it.rentAccrued || 0) + ', against ' + money(it.value || 0) + ' per month. Committed rent is never added to a spend figure until it is invoiced.',
      ackRef: this.state.ackRef,
      onAckRef: e => this.setState({ ackRef: e.target.value }),
      ackBlocked: this.state.ackRef.trim().length < 4,
      ackBtnLabel: this.state.ackRef.trim().length < 4 ? 'Close the obligation, the lessor reference is needed' : 'Record the lessor confirmation and close the obligation',

      disposalEvidence: it.closed
        ? [
          { word: 'On file', tone: 'success', label: 'Wipe evidence', note: '02 August 2026. NIST 800 88 Purge. Kavya Iyer. Certificate WIPE-2026-0271.' },
          { word: 'On file', tone: 'success', label: 'ITAD certificate', note: 'ITAD-2026-0188, Greenscape Recyclers, dated 08 August 2026, recorded against the asset tag.' },
          { word: 'Reconciled', tone: 'success', label: 'Proceeds received, actual', note: money(145000) + ' remitted on 08 August 2026. Evidence: remittance advice.' }
        ]
        : [
          { word: 'On file', tone: 'success', label: 'Wipe evidence', note: '16 August 2026. NIST 800 88 Purge. Meera Raghavan. Certificate WIPE-2026-0311.' },
          { word: 'Cleared', tone: 'success', label: 'Ownership check', note: 'Owned outright, so the disposal path is open for this unit.' },
          { word: 'Not knowable', tone: 'neutral', label: 'Proceeds received', note: 'The ITAD remittance has not landed, so no figure is shown rather than a placeholder.' }
        ],
      disposalFacts: [
        { label: 'Disposal date, from the clock', value: '22 August 2026', note: 'Written at the attestation' },
        { label: 'ITAD partner, from the contract', value: it.itad || 'Not appointed', note: 'Contract ITAD-GS-2025' },
        { label: 'Book value at disposal', value: money(it.bookValue || 0), note: 'A finance fact, not purchase cost' },
        { label: 'Proceeds quoted, committed', value: money(it.proceeds || 0), note: 'Received stays empty until the remittance lands' }
      ],
      toggleItad: () => this.setState(s => ({ itad: !s.itad })),
      itadStyle: {
        width: '100%', textAlign: 'left', cursor: 'pointer', padding: 'var(--space-md)', borderRadius: 'var(--radius-control)',
        border: '1px dashed ' + (this.state.itad ? 'var(--text-success)' : 'var(--border-default)'),
        background: this.state.itad ? 'var(--surface-success-soft)' : 'var(--surface-card)',
        font: 'var(--type-body-sm)', color: this.state.itad ? 'var(--text-success)' : 'var(--text-body)'
      },
      itadLabel: this.state.itad ? 'Attached: itad-certificate.pdf, 96 KB' : 'Attach the ITAD certificate from Greenscape Recyclers',
      disposeBlocked: !this.state.itad,
      disposeBtnLabel: !this.state.itad ? 'Record the disposal, the certificate is needed' : 'Record the disposal of ' + a.tag,
      disposeHint: !this.state.itad
        ? 'Disposal without a certificate is an unevidenced destruction of a device that held patient data, so the button stays shut.'
        : 'Appends a disposal row with the date, the book value, the quoted proceeds and the certificate against the asset tag.',

      damageCosts: [
        { label: 'Repair quote, committed', value: money(1840000) },
        { label: 'Replacement value today', value: money(2190000) },
        { label: 'Book value of this unit', value: money(980000) }
      ],
      damageCover: [
        { label: 'Warranty', value: 'Accidental damage not in scope' },
        { label: 'Insurance claim CLM-2026-0071', value: 'Declined, below excess' },
        { label: 'Recovered from cover, actual', value: money(0) }
      ],

      log: (it.log || []).map(l => ({
        event: l[0], when: l[1] + ' IST', actor: l[2],
        stateLine: l[4] + ', word alias only, no state number.',
        dotStyle: this.dot(l[5])
      })),

      codeNotes: [
        { label: 'Every code is four digits, xxyy', note: 'The first two digits name the place, the last two name the state in that place. 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. Same last two digits, different place, and the code says which, so the two can never be confused. A bare two digit state is never printed on this screen.' },
        { label: 'The custody codes this screen writes', note: '0150 in repair while a unit sits in repair custody. 0180 pending retrieval for a unit reported missing and not recovered. 0190 pending inspection for a unit back and awaiting its check and wipe. 0110 available central stock, 0120 issued to person, 0130 issued to location, 0140 loaner pool, 0160 reserved for an upcoming hire and 0170 in transit between cities exist in the same flow and are not written here.' },
        { label: 'The repair lifecycle is flow 03 and carries no number yet', note: 'Triaged, awaiting parts, with vendor, resolved and closed are word aliases. Their state numbers inside flow 03 are not assigned by the pack. ' + NLW03 + ' A repair with a vendor is not 0150: 0150 is a custody state meaning the asset sits in repair custody, which is a different fact from where the repair has got to.' },
        { label: 'The data gate and disposal lanes are flow 05 and carry no number yet', note: 'Backup pending, wiped with evidence attached, missing with the record open, disposal refused because rented, returned to vendor, disposed with a certificate on file: all word aliases, no state numbers. ' + NLW05 + ' Grade A, B and C are destinations written against the asset tag, not states, so they carry no code at all.' }
      ],

      definitions: DEFINITIONS,
      definitionNotes: 'Red on this screen means an issue that needs somebody to act: an inspection deadline passed, a vendor past its promised return date, a lessor receipt overdue while rent still accrues, a record held open because wipe evidence does not exist. Waiting is grey with its word alias, including backup pending, awaiting parts and awaiting disposal. A decision is grey too: disposal refused because the asset is rented is a rule doing its job, and a not covered decision is a judgement with a name on it, so neither is red. A unit below the spec bar is grey, because being old is a fact and not a fault. Green marks confirmed: a backup confirmed, a wipe attested with its certificate, a lessor receipt acknowledged, an invoice matched and paid. No state is carried by colour alone. Every state shows its word alias, every custody code is written as four digits, and any state in flow 03 or flow 05 shows its word alias with no number at all.',
      definitionSources: 'Movement log, append only, read at 22 August 2026, 14:20 IST. Custody codes from the flow 01 vocabulary; the repair, data gate and disposal lanes carry word aliases only because flows 03 and 05 are unnumbered in the pack. Policies POL-RET-03, POL-DATA-01, POL-SPEC-01. Warranty records, vendor quotes and invoices, insurer correspondence, ITAD contract ITAD-GS-2025, lessor contract RTM-2024-0219. No fleet total is printed anywhere: the fleet count is unverified.'
    };
  }
}

export default S18ReturnsInspectionRepairAndDisposal
