// GENERATED from "S21 Reconciliation Drive.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S21 Reconciliation Drive"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Badge, Button, Card, DefinitionsPanel, Input, Logo, Meter, NavRail, ThemeToggle, TopBar
import './S21ReconciliationDrive.pseudo.css'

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

const NLW = 'NEEDS_LIVE_WIRE: the integers for that machine are set in the LLD.';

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
    { id: 'vocab', label: 'State vocabulary', icon: 'menu_book' },
    { id: 'audit', label: 'Audit trail', icon: 'policy' }
  ] }
];

const WALKS = [
  { site: 'Bengaluru, Metro Central hub', walker: 'Walked by Meera Raghavan', started: true, verified: 96, expected: 118, found: 3, missing: 2,
    walkedOn: '18 to 21 Aug', walkedNote: 'Four sessions', stateWord: 'Walk in progress' },
  { site: 'Bengaluru, Southgate clinic', walker: 'Walked by Suresh Pillai', started: true, verified: 41, expected: 41, found: 1, missing: 0,
    walkedOn: '19 Aug', walkedNote: 'One session', stateWord: 'Walk complete' },
  { site: 'Hyderabad, Techpark lab', walker: 'Walked by Kavya Iyer', started: true, verified: 58, expected: 74, found: 2, missing: 1,
    walkedOn: '20 to 22 Aug', walkedNote: 'Three sessions', stateWord: 'Walk in progress' },
  { site: 'Delhi, Northside lab', walker: 'Assigned to Sneha Kulkarni', started: false, verified: 0, expected: 63,
    walkedOn: 'Scheduled 26 Aug', walkedNote: 'Not started', stateWord: 'Walk not started' },
  { site: 'Noida, Central hub', walker: 'Assigned to Deepak Shetty', started: false, verified: 0, expected: 47,
    walkedOn: 'Scheduled 28 Aug', walkedNote: 'Not started', stateWord: 'Walk not started' }
];

const SCANS = {
  'LAP-BLR-0402': {
    tag: 'LAP-BLR-0402', model: 'Lenovo ThinkPad L14', idLine: 'SN R9D4E7F2. 2024. 16 GB RAM. 512 GB storage.',
    verdictWord: 'Matches the register', verdictTone: 'success',
    registerHolder: 'Priyanka Nambiar, lab operations', registerPlace: 'Bengaluru, Metro Central hub, first floor',
    registerStateCode: '0120', registerStateWord: 'issued to person',
    movementNote: 'Movement kind permanent issue, MOV-2026-3980. No return by on that row.',
    foundHolder: 'Priyanka Nambiar, at her desk', foundPlace: 'Bengaluru, Metro Central hub, first floor',
    foundNote: 'Holder and place both confirmed in front of the walker',
    config: [
      { label: 'RAM', registerValue: '16 GB', capturedOn: '12 Jun 2024', capturedBy: 'Kavya Iyer', word: 'Matches in hand', tone: 'success' },
      { label: 'Storage', registerValue: '512 GB', capturedOn: '12 Jun 2024', capturedBy: 'Kavya Iyer', word: 'Matches in hand', tone: 'success' },
      { label: 'Operating system', registerValue: 'Windows 11 Pro, 23H2', capturedOn: '12 Jun 2024', capturedBy: 'Kavya Iyer', word: 'Captured 14 months ago', tone: 'neutral' },
      { label: 'Encryption', registerValue: 'BitLocker on', capturedOn: '12 Jun 2024', capturedBy: 'Kavya Iyer', word: 'Captured 14 months ago', tone: 'neutral' }
    ],
    outcomes: [
      { word: 'Observation written', tone: 'success', label: 'Verified, holder and place confirmed', note: 'An observation row is appended against this record with the cycle, the walker and today\u2019s date. Custody does not move: it was already right.' },
      { word: 'Nothing handed on', tone: 'neutral', label: 'No correction needed', note: 'There is nothing to supersede, because the register was not wrong about this one.' }
    ],
    btnLabel: 'Write the verified observation for LAP-BLR-0402',
    btnHint: 'Appends an observation carrying the cycle, the walker, the date and the sentence you wrote. It changes no custody state, because a walk observes, it does not move.',
    noteHint: 'Optional here. The record already holds the holder, the place, the custody state and the config.',
    noteRequired: false,
    log: [
      { event: 'Cycle REC-2026-Q3 opened, population named and frozen at 343 records.', when: '15 Aug 09:00 IST', actor: 'Anil Kapoor', stateLine: 'Cycle state, word alias only: in progress', tone: 'grey' },
      { event: 'Metro Central hub walk started.', when: '18 Aug 09:30 IST', actor: 'Meera Raghavan', stateLine: 'Walk state, word alias only: in progress', tone: 'grey' },
      { event: 'LAP-BLR-0402 scanned. Holder and place match the register.', when: '21 Aug 11:14 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: resolved, register confirmed', tone: 'green' },
      { event: 'Config last captured 12 June 2024. No MDM exists, so the date travels with every config fact.', when: '21 Aug 11:14 IST', actor: 'System', stateLine: 'Custody state 0120, issued to person', tone: 'grey' }
    ]
  },
  'LAP-BLR-0377': {
    tag: 'LAP-BLR-0377', model: 'Lenovo ThinkPad E14', idLine: 'SN R9C4D5E6. 2023. 16 GB RAM. 512 GB storage.',
    verdictWord: 'Custodian mismatch', verdictTone: 'neutral',
    registerHolder: 'Rohit Varma, finance', registerPlace: 'Bengaluru, Metro Central hub, second floor',
    registerStateCode: '0120', registerStateWord: 'issued to person',
    movementNote: 'Movement kind permanent issue, MOV-2026-3612. No return by on that row.',
    foundHolder: 'Anjali Menon, finance', foundPlace: 'Bengaluru, Metro Central hub, second floor',
    foundNote: 'Anjali says Rohit handed it over in June when he changed teams',
    hasConfigMismatch: true,
    recaptureLine: 'The machine in hand has 32 GB of RAM. The register holds 16 GB, captured on 04 September 2023. The config changed and nobody told the register, which is exactly what a walk is for.',
    config: [
      { label: 'RAM', registerValue: '16 GB', capturedOn: '04 Sep 2023', capturedBy: 'Meera Raghavan', word: 'Does not match', tone: 'neutral', mismatch: true, foundValue: '32 GB' },
      { label: 'Storage', registerValue: '512 GB', capturedOn: '04 Sep 2023', capturedBy: 'Meera Raghavan', word: 'Matches in hand', tone: 'success' },
      { label: 'Operating system', registerValue: 'Windows 11 Pro, 22H2', capturedOn: '04 Sep 2023', capturedBy: 'Meera Raghavan', word: 'Captured 23 months ago', tone: 'neutral' },
      { label: 'Encryption', registerValue: 'BitLocker on', capturedOn: '04 Sep 2023', capturedBy: 'Meera Raghavan', word: 'Captured 23 months ago', tone: 'neutral' }
    ],
    outcomes: [
      { word: 'Observation written', tone: 'success', label: 'Custodian mismatch observed', note: 'The observation records that the walker found Anjali holding it. It is a claim about what was seen, and it moves nothing.' },
      { word: 'Handed to corrections', tone: 'neutral', label: 'Custodian correction, as a superseding row', note: 'This record exists, so the fix is a supersession: a new row naming Anjali that supersedes the row naming Rohit. The corrections screen owns that write. This screen cannot move custody.' },
      { word: 'Recapture offered', tone: 'neutral', label: 'Config recapture on the intake capture path', note: 'The RAM changed. Recapture runs on the intake screen\u2019s path, which stamps its own captured on date. No second form is drawn here.' }
    ],
    btnLabel: 'Write the observation and hand the correction to corrections',
    btnHint: 'One write here, the observation. The custodian change leaves as a superseding row for the corrections screen, and this record stays at custody state 0120 until that row is accepted there.',
    noteHint: 'Required. What Anjali told you, and what you saw, is the only new fact in this scan.',
    noteRequired: true,
    log: [
      { event: 'Metro Central hub walk started.', when: '18 Aug 09:30 IST', actor: 'Meera Raghavan', stateLine: 'Walk state, word alias only: in progress', tone: 'grey' },
      { event: 'LAP-BLR-0377 scanned. Register names Rohit Varma, the walker found Anjali Menon holding it.', when: '21 Aug 14:02 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Config mismatch on RAM. Register holds 16 GB captured 04 September 2023, the machine in hand reports 32 GB.', when: '21 Aug 14:03 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Custodian correction handed to the corrections screen as a superseding row. Custody unchanged here.', when: '21 Aug 14:06 IST', actor: 'Meera Raghavan', stateLine: 'Custody state 0120, issued to person', tone: 'grey' }
    ]
  },
  'LNR-BLR-0011': {
    tag: 'LNR-BLR-0011', model: 'Apple MacBook Air M1', idLine: 'SN FVFJ7K1M. 2021. 8 GB RAM. 256 GB storage.',
    verdictWord: 'Matches the register', verdictTone: 'success',
    registerHolder: 'Lakshmi Suresh, quality', registerPlace: 'Bengaluru, Metro Central hub, second floor',
    registerStateCode: '0120', registerStateWord: 'issued to person',
    movementNote: 'Movement kind loan, MOV-2026-4544, return by 28 Aug 2026 on that same row. Not 0140: somebody is holding it.',
    foundHolder: 'Lakshmi Suresh, at her desk', foundPlace: 'Bengaluru, Metro Central hub, second floor',
    foundNote: 'Holder, place and the loan on the movement row all confirmed',
    config: [
      { label: 'RAM', registerValue: '8 GB', capturedOn: '09 Mar 2025', capturedBy: 'Suresh Pillai', word: 'Matches in hand', tone: 'success' },
      { label: 'Storage', registerValue: '256 GB', capturedOn: '09 Mar 2025', capturedBy: 'Suresh Pillai', word: 'Matches in hand', tone: 'success' },
      { label: 'Operating system', registerValue: 'macOS Sonoma 14.5', capturedOn: '09 Mar 2025', capturedBy: 'Suresh Pillai', word: 'Captured 17 months ago', tone: 'neutral' },
      { label: 'Spec bar', registerValue: '8 GB, under the 16 GB minimum on POL-SPEC-01', capturedOn: '09 Mar 2025', capturedBy: 'Suresh Pillai', word: 'Below spec bar', tone: 'neutral' }
    ],
    outcomes: [
      { word: 'Observation written', tone: 'success', label: 'Verified, and the loan confirmed on its movement row', note: 'A loan and a permanent issue are both custody state 0120, so state alone cannot tell them apart. The walker reads the movement kind and the return by from the movement row, and confirms both.' },
      { word: 'Nothing handed on', tone: 'neutral', label: 'No correction needed', note: 'The register was right about the holder, the place and the loan.' },
      { word: 'Below spec bar', tone: 'neutral', label: '8 GB, under the minimum spec bar', note: 'A grey fact on the unit and not part of this finding. Being old is not a fault.' }
    ],
    btnLabel: 'Write the verified observation for LNR-BLR-0011',
    btnHint: 'Appends an observation against the record. It does not touch the movement row and it does not move custody: a loaner in somebody\u2019s hands stays at custody state 0120.',
    noteHint: 'Optional here. The holder, the place, the movement kind and the return by are all already held.',
    noteRequired: false,
    log: [
      { event: 'LNR-BLR-0011 scanned at the Metro Central hub. Lakshmi Suresh holding it.', when: '21 Aug 15:05 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: resolved, register confirmed', tone: 'green' },
      { event: 'Movement row MOV-2026-4544 read: movement kind loan, return by 28 August 2026.', when: '21 Aug 15:05 IST', actor: 'System', stateLine: 'Custody state 0120, issued to person', tone: 'grey' },
      { event: 'Not in custody state 0140. Custody state 0140 is where a loaner sits while nobody holds it, and somebody holds this one.', when: '21 Aug 15:05 IST', actor: 'System', stateLine: 'Custody state 0120, issued to person', tone: 'grey' }
    ]
  },
  'MON-BLR-0288': {
    tag: 'MON-BLR-0288', model: 'Dell P2422H monitor', idLine: 'SN CN0X4471. 2024. RAM not applicable. Storage not applicable.',
    verdictWord: 'Not found where the register says', verdictTone: 'danger',
    registerHolder: 'Held by the site, not a person', registerPlace: 'Bengaluru, Metro Central hub, meeting room 2',
    registerStateCode: '0130', registerStateWord: 'issued to location',
    foundHolder: 'Nobody. Not in the room.', foundPlace: 'Searched meeting room 2 and the adjacent store, twice',
    foundNote: 'Searched on 19 August and again on 21 August by two different walkers',
    config: [
      { label: 'Panel size', registerValue: '24 inch', capturedOn: '02 Feb 2024', capturedBy: 'Arjun Menon', word: 'Cannot be checked', tone: 'neutral' },
      { label: 'Connector', registerValue: 'DisplayPort and HDMI', capturedOn: '02 Feb 2024', capturedBy: 'Arjun Menon', word: 'Cannot be checked', tone: 'neutral' }
    ],
    outcomes: [
      { word: 'Observation written', tone: 'success', label: 'Not found, searched twice, recorded', note: 'The observation records two searches on two dates by two walkers. It is evidence of looking, not a conclusion about where the asset is.' },
      { word: 'Handed to corrections', tone: 'neutral', label: 'Not found correction, as a superseding row', note: 'This record exists, so the write is a supersession and it belongs to the corrections screen. Nothing here writes off an asset or moves it out of custody state 0130.' },
      { word: 'Needs somebody to act', tone: 'danger', label: 'A monitor we own and cannot locate', note: 'Red because it needs doing something about, not because the walk failed. A device we cannot account for is the expensive kind of unknown.' }
    ],
    btnLabel: 'Write the not found observation for MON-BLR-0288',
    btnHint: 'Two searches on two dates are already on the record. Your sentence says what you looked at and who was with you.',
    noteHint: 'Required. Where you looked and who was with you is the only thing the record does not already hold.',
    noteRequired: true,
    log: [
      { event: 'MON-BLR-0288 searched in meeting room 2, not found.', when: '19 Aug 15:20 IST', actor: 'Suresh Pillai', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Second search of meeting room 2 and the adjacent store, not found.', when: '21 Aug 10:05 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: open', tone: 'red' },
      { event: 'Escalated for a decision. This screen does not write off an asset and does not move it out of custody state 0130.', when: '21 Aug 10:30 IST', actor: 'Meera Raghavan', stateLine: 'Custody state 0130, issued to location', tone: 'red' }
    ]
  },
  'LAP-HYD-0231': {
    tag: 'LAP-HYD-0231', model: 'Lenovo ThinkPad L14', idLine: 'SN R7P2Q8R4. 2022. 8 GB RAM. 256 GB storage.',
    verdictWord: 'Duplicate serial detected', verdictTone: 'neutral',
    registerHolder: 'Naveen Kumar, lab operations', registerPlace: 'Hyderabad, Techpark lab',
    registerStateCode: '0120', registerStateWord: 'issued to person',
    movementNote: 'Movement kind permanent issue, MOV-2026-2841. No return by on that row.',
    foundHolder: 'Naveen Kumar, at his desk', foundPlace: 'Hyderabad, Techpark lab',
    foundNote: 'Serial R7P2Q8R4 also sits on LAP-HYD-0244, created 11 March 2024',
    config: [
      { label: 'RAM', registerValue: '8 GB', capturedOn: '18 Jan 2023', capturedBy: 'Kavya Iyer', word: 'Matches in hand', tone: 'success' },
      { label: 'Storage', registerValue: '256 GB', capturedOn: '18 Jan 2023', capturedBy: 'Kavya Iyer', word: 'Matches in hand', tone: 'success' },
      { label: 'Operating system', registerValue: 'Windows 11 Pro, 22H2', capturedOn: '18 Jan 2023', capturedBy: 'Kavya Iyer', word: 'Captured 31 months ago', tone: 'neutral' }
    ],
    outcomes: [
      { word: 'Observation written', tone: 'success', label: 'Duplicate serial observed on two tags', note: 'The observation records both tags and the serial they share. Which one is the survivor is not decided here.' },
      { word: 'Handed to corrections', tone: 'neutral', label: 'Duplicate serial, as a superseding row', note: 'Both records exist, so the resolution is a supersession on the corrections screen. This screen does not merge records, and merging is not something it will grow later.' },
      { word: 'Below spec bar', tone: 'neutral', label: '8 GB, under the minimum spec bar', note: 'A grey fact on the unit, not a fault and not part of this finding. Being old is not an issue.' }
    ],
    btnLabel: 'Write the duplicate serial observation',
    btnHint: 'Both tags and the shared serial are already held. Your sentence records which physical machine you had in your hands.',
    noteHint: 'Required. Which physical machine you held, and its condition, is what the records cannot tell apart.',
    noteRequired: true,
    log: [
      { event: 'Techpark lab walk started.', when: '20 Aug 09:15 IST', actor: 'Kavya Iyer', stateLine: 'Walk state, word alias only: in progress', tone: 'grey' },
      { event: 'LAP-HYD-0231 scanned. Serial R7P2Q8R4 matched a second record, LAP-HYD-0244.', when: '22 Aug 11:40 IST', actor: 'Kavya Iyer', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Duplicate handed to the corrections screen as a superseding row. No merge happens on this screen.', when: '22 Aug 11:44 IST', actor: 'Kavya Iyer', stateLine: 'Custody state 0120, issued to person', tone: 'grey' }
    ]
  }
};

const GHOSTS = [
  { id: 'G1', model: 'Lenovo ThinkPad E14', idLine: 'SN R8T4U9V2. Purchase year not known. 16 GB RAM. 512 GB storage.',
    where: 'Found in the Metro Central hub store room, second shelf, no asset tag on the chassis',
    capturedLine: 'Captured on 20 Aug 2026 by Meera Raghavan, cycle REC-2026-Q3',
    facts: [['Serial', 'R8T4U9V2, read off the chassis'], ['Model', 'Lenovo ThinkPad E14'], ['RAM captured', '16 GB, 20 Aug 2026'], ['Storage captured', '512 GB, 20 Aug 2026'], ['Found at', 'Metro Central hub store room'], ['Found by', 'Meera Raghavan, cycle REC-2026-Q3']],
    unknownNote: 'Purchase year, purchase cost and the order it arrived on are not known, so no figure is shown for any of them. Identity and coverage capture on the intake path is what fills those, and until it does this record is provisional rather than register truth.',
    log: [
      { event: 'Found in the Metro Central hub store room with no asset tag.', when: '20 Aug 14:10 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Serial R8T4U9V2 searched against every record. No match, so there is no row to supersede.', when: '20 Aug 14:12 IST', actor: 'System', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Config captured on the walk: 16 GB RAM, 512 GB storage. Captured on date stamped, no MDM exists.', when: '20 Aug 14:18 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: open', tone: 'grey' }
    ] },
  { id: 'G2', model: 'Apple MacBook Air M1', idLine: 'SN FVFH2K8L. Purchase year not known. 8 GB RAM. 256 GB storage.',
    where: 'Found in a desk drawer at the Southgate clinic, tag illegible, holder unknown',
    capturedLine: 'Captured on 19 Aug 2026 by Suresh Pillai, cycle REC-2026-Q3',
    facts: [['Serial', 'FVFH2K8L, read off the chassis'], ['Model', 'Apple MacBook Air M1'], ['RAM captured', '8 GB, 19 Aug 2026'], ['Storage captured', '256 GB, 19 Aug 2026'], ['Found at', 'Southgate clinic, desk drawer'], ['Found by', 'Suresh Pillai, cycle REC-2026-Q3']],
    unknownNote: 'Nobody claims this machine and no purchase record matches the serial, so the holder, the purchase year and the cost are all unknown and none of them is filled with a guess. The Apple axis of the vendor reconciliation accounts for the serial, which is why both axes are run.',
    log: [
      { event: 'Found in a desk drawer at the Southgate clinic, tag illegible.', when: '19 Aug 11:35 IST', actor: 'Suresh Pillai', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Serial FVFH2K8L searched against every record. No match.', when: '19 Aug 11:36 IST', actor: 'System', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Cross checked against the Apple Business Manager pull of 16 August. The serial appears there under our organisation.', when: '19 Aug 12:02 IST', actor: 'Suresh Pillai', stateLine: 'Observation state, word alias only: open', tone: 'grey' }
    ] },
  { id: 'G3', model: 'Dell P2422H monitor', idLine: 'SN CN0X9902. Purchase year not known. RAM not applicable. Storage not applicable.',
    where: 'Found in Techpark lab meeting room 4, no tag, not on any room list',
    capturedLine: 'Captured on 22 Aug 2026 by Kavya Iyer, cycle REC-2026-Q3',
    facts: [['Serial', 'CN0X9902, read off the back panel'], ['Model', 'Dell P2422H monitor'], ['Panel captured', '24 inch, 22 Aug 2026'], ['Connector captured', 'DisplayPort and HDMI, 22 Aug 2026'], ['Found at', 'Techpark lab, meeting room 4'], ['Found by', 'Kavya Iyer, cycle REC-2026-Q3']],
    unknownNote: 'The purchase year and cost are not known. The Dell axis lists this serial against our account, so the record created here carries that as its first evidence rather than a purchase figure nobody can produce today.',
    log: [
      { event: 'Found in Techpark lab meeting room 4, no tag, not on the room list.', when: '22 Aug 10:20 IST', actor: 'Kavya Iyer', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Serial CN0X9902 searched against every record. No match.', when: '22 Aug 10:21 IST', actor: 'System', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Matched against the Dell TechDirect pull of 17 August, listed under our account.', when: '22 Aug 10:44 IST', actor: 'Kavya Iyer', stateLine: 'Observation state, word alias only: open', tone: 'grey' }
    ] }
];

const DISPUTES = [
  { id: 'D1', ref: 'OBS-2026-0311', claim: '"I do not hold this laptop. I returned it in July."',
    assetLine: 'LAP-BLR-0361, Lenovo ThinkPad L14, SN R9B7C2D9', raisedLine: 'Raised 18 Aug 2026',
    registerLine: 'Register says custody state 0120 issued to person, Deepak Rao, Metro Central hub. Movement kind permanent issue, last movement row 14 March 2026.',
    word: 'Open, awaiting resolution', tone: 'neutral', claimant: 'Deepak Rao, inside sales',
    log: [
      { event: 'Holder raised an observation: does not hold LAP-BLR-0361.', when: '18 Aug 09:12 IST', actor: 'Deepak Rao', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'An observation is a claim. Custody stays at custody state 0120 until a superseding row is accepted on the corrections screen.', when: '18 Aug 09:12 IST', actor: 'System', stateLine: 'Custody state 0120, issued to person', tone: 'grey' },
      { event: 'No return movement row exists for July. Searched the Metro Central hub store on 21 August, not found.', when: '21 Aug 16:30 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: open', tone: 'grey' }
    ] },
  { id: 'D2', ref: 'OBS-2026-0314', claim: '"This is not the monitor on my record. Mine is a 27 inch."',
    assetLine: 'MON-HYD-0121, Dell P2422H, SN CN0X4402', raisedLine: 'Raised 20 Aug 2026',
    registerLine: 'Register says custody state 0120 issued to person, Naveen Kumar, Techpark lab. Config captured 09 January 2024.',
    word: 'Open, awaiting resolution', tone: 'neutral', claimant: 'Naveen Kumar, lab operations',
    log: [
      { event: 'Holder raised an observation: the monitor on the desk is not the one on the record.', when: '20 Aug 14:40 IST', actor: 'Naveen Kumar', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Config on the record was captured 09 January 2024. There is no MDM, so the record cannot confirm itself.', when: '20 Aug 14:41 IST', actor: 'System', stateLine: 'Custody state 0120, issued to person', tone: 'grey' }
    ] },
  { id: 'D3', ref: 'OBS-2026-0308', claim: '"The scanner left with the courier on 04 August. I signed it over."',
    assetLine: 'SCN-BLR-0098, Honeywell 1900, SN HW19J904', raisedLine: 'Raised 16 Aug 2026',
    registerLine: 'Register says custody state 0170 in transit between cities, on transfer TRF-2026-0179 to Delhi, Northside lab.',
    word: 'Resolved, register confirmed', tone: 'success', claimant: 'Meera Raghavan, IT asset ops',
    log: [
      { event: 'Observation raised: the scanner is not at the Metro Central hub.', when: '16 Aug 10:05 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: open', tone: 'grey' },
      { event: 'Register already held custody state 0170 in transit, on TRF-2026-0179. The claim and the register agree.', when: '16 Aug 10:20 IST', actor: 'Meera Raghavan', stateLine: 'Observation state, word alias only: resolved, register confirmed', tone: 'green' },
      { event: 'Nothing superseded and nothing moved. The register was right, so the observation closes on its own.', when: '16 Aug 10:20 IST', actor: 'System', stateLine: 'Custody state 0170, in transit between cities', tone: 'grey' }
    ] }
];

const VENDORS = [
  { id: 'V1', vendor: 'Dell', source: 'TechDirect asset list, pulled by Meera Raghavan', theirCount: '84 serials', theirNote: 'Under our account',
    matched: '79 matched', matchedNote: '94.0 percent (79 of 84)', gap: '5 unmatched', gapNote: 'In their records, not in ours', pulledOn: '17 Aug 2026', pulledNote: 'Manual export, no live feed',
    items: [
      { model: 'Dell P2422H monitor', idLine: 'SN CN0X9902', note: 'Also found on the Techpark lab walk on 22 August. Both axes found the same gap, which is the point of running both.', word: 'Found on the walk too', tone: 'success', action: 'Record created here' },
      { model: 'Dell P2422H monitor', idLine: 'SN CN0X9915', note: 'In Dell\u2019s records against our account. Not found by any walk, and no site claims it.', word: 'In no record, not walked', tone: 'neutral', action: 'Awaiting the Northside lab walk' },
      { model: 'Dell Latitude 5440', idLine: 'SN 9XKQ3L2', note: 'Shipped to Noida in March 2025 per Dell. Noida has not been walked yet this cycle.', word: 'In no record, not walked', tone: 'neutral', action: 'Awaiting the Central hub walk' }
    ],
    foot: 'The remaining 2 unmatched Dell serials are warranty replacements shipped directly to a vendor site and never received by us. They carry no purchase record on our side, so no value is shown for them.' },
  { id: 'V2', vendor: 'Apple', source: 'Apple Business Manager device list, pulled by Suresh Pillai', theirCount: '31 serials', theirNote: 'Under our organisation',
    matched: '29 matched', matchedNote: '93.5 percent (29 of 31)', gap: '2 unmatched', gapNote: 'In their records, not in ours', pulledOn: '16 Aug 2026', pulledNote: 'Manual export, no live feed',
    items: [
      { model: 'Apple MacBook Air M1', idLine: 'SN FVFH2K8L', note: 'Also found in a desk drawer at the Southgate clinic on 19 August. Two axes, one gap.', word: 'Found on the walk too', tone: 'success', action: 'Record created here' },
      { model: 'Apple MacBook Pro M2', idLine: 'SN FVFM4P7Q', note: 'Enrolled under our organisation in Apple Business Manager. No walk has found it and no record exists.', word: 'In no record, not walked', tone: 'neutral', action: 'Awaiting the Northside lab walk' }
    ],
    foot: 'Apple Business Manager tells us what is enrolled, not where it is or who holds it. It closes the "does a record exist" question and nothing else, so a walk is still the only thing that establishes custody.' },
  { id: 'V3', vendor: 'Google', source: 'Workspace admin device list, pulled by Deepak Shetty', theirCount: '112 devices', theirNote: 'Signed in to our domain',
    matched: '104 matched', matchedNote: '92.9 percent (104 of 112)', gap: '8 unmatched', gapNote: 'Signed in, not in our register', pulledOn: '18 Aug 2026', pulledNote: 'Manual export, no live feed',
    items: [
      { model: 'Devices signed in but not in the register', idLine: '6 devices', note: 'Personal phones under the bring your own device policy, which are correctly not asset records. That is a rule working, not a gap.', word: 'Correctly not a record', tone: 'neutral', action: 'No action, by policy' },
      { model: 'Windows laptop, hostname BLR-FIN-014', idLine: 'Serial not exposed by the Workspace export', note: 'Signed in to our domain from Bengaluru. The export carries no serial, so it cannot be matched to a record or created as one.', word: 'Cannot be matched', tone: 'neutral', action: 'Needs a serial from the walk' },
      { model: 'Windows laptop, hostname HYD-LAB-021', idLine: 'Serial not exposed by the Workspace export', note: 'Signed in from Hyderabad. Same limitation: no serial in the export.', word: 'Cannot be matched', tone: 'neutral', action: 'Needs a serial from the walk' }
    ],
    foot: 'A sign in is not ownership. The Workspace axis is the weakest of the four because its export carries no serial, so it can raise a question but rarely answer one. Where it cannot be matched, that is stated rather than counted as a finding.' },
  { id: 'V4', vendor: 'Microsoft', source: 'Entra ID device list, pulled by Deepak Shetty', theirCount: '96 devices', theirNote: 'Joined to our tenant',
    matched: '91 matched', matchedNote: '94.8 percent (91 of 96)', gap: '5 unmatched', gapNote: 'Joined, not in our register', pulledOn: '18 Aug 2026', pulledNote: 'Manual export, no live feed',
    items: [
      { model: 'Devices joined but not in the register', idLine: '3 devices', note: 'Stale entries for machines disposed of in 2025, still joined to the tenant. The disposal is evidenced on the returns side, so this is a cleanup in Entra, not a gap in our register.', word: 'Stale in their records', tone: 'neutral', action: 'Cleanup in Entra ID' },
      { model: 'Lenovo ThinkPad E14', idLine: 'SN R8T4U9V2', note: 'Joined to our tenant and also found in the Metro Central hub store room on 20 August with no asset tag.', word: 'Found on the walk too', tone: 'success', action: 'Record created here' },
      { model: 'Lenovo ThinkPad L14', idLine: 'SN R8W2X6Y1', note: 'Joined to our tenant, last seen 11 August. No record exists and no walk has found it.', word: 'In no record, not walked', tone: 'neutral', action: 'Awaiting the Central hub walk' }
    ],
    foot: 'A device joined to the tenant is evidence a machine exists and is being used. It is not evidence of who holds it or where it is, so it raises the question the walk answers.' }
];

const CYCLE = { verified: 195, population: 343, matched: 178, discrepancy: 17 };

const DEFINITIONS = [
  { term: 'Slice', definition: 'The named set of records a view is showing. Every count on this screen belongs to cycle REC-2026-Q3, over the population frozen when the cycle opened, as at the stated time.' },
  { term: 'Reconciliation cycle', definition: 'A bounded exercise with a population frozen when it opens and a set of site walks that cover it. REC-2026-Q3 opened 15 August 2026 over a population of 343 records.' },
  { term: 'Site walk', definition: 'The unit of work. One site, one named walker, one pass through the records the register says are there. A site that has not been walked has no found count and no missing count, because deriving one would invent the work.' },
  { term: 'Coverage', definition: 'The share of the cycle population verified by a walk so far.', formula: 'Coverage = records verified in this cycle divided by the cycle population, 195 of 343' },
  { term: 'Coverage floor', definition: 'The minimum coverage a cycle must reach before its accuracy figure is publishable. It is a policy dial that is not yet set and has no named owner, so no accuracy percentage is printed on this screen. Coverage and the raw counts are shown instead.' },
  { term: 'Accuracy', definition: 'The share of verified records that matched the register on holder, place and custody state. It is computable today but not publishable, because the floor that would make it trustworthy does not exist yet.', formula: 'Accuracy = records verified with no discrepancy divided by records verified. Not printed until a coverage floor is set.' },
  { term: 'Drift', definition: 'The change in raw counts against the previous cycle, REC-2026-Q2, which closed over its own population of 438. Two cycles measured over different populations are not the same measurement, so both populations are named.' },
  { term: 'Found and unrecorded', definition: 'An asset found in the field whose serial matches no record. It has no prior row, so it cannot be a supersession. This is the one record this screen creates.' },
  { term: 'Not found', definition: 'A record the register claims, searched for and not physically located. Red, because a device we cannot account for needs somebody to act.' },
  { term: 'Observation', definition: 'A claim recorded against a record: what a walker saw, or what a holder says. It never moves an asset by itself and it never changes a custody state. It is the write this screen owns.' },
  { term: 'Superseding row', definition: 'A correction against an existing record, written as a new row that supersedes the prior one. A supersession needs a prior row, so this is the only shape a correction can take. The corrections screen owns that write, not this one.' },
  { term: 'Provisional record', definition: 'A record created from a walk at custody state 0110 available central stock, carrying its captured on date and the cycle that found it, and marked provisional. Provisional is a marker on the record, not a custody state, so it carries no code of its own. The record is not register truth until identity and coverage capture completes on the intake path.' },
  { term: 'Config recapture', definition: 'When the machine in hand does not match the config the register holds, the walker recaptures it on the intake screen\u2019s capture path. There is no second config form on this screen, because two forms writing the same facts is how two versions of the truth start.' },
  { term: 'Captured on date', definition: 'There is no MDM, so no config fact is live. Every config fact carries the date it was captured and the person who captured it, on this screen and everywhere else it appears. A fact captured months ago is still a fact with a date on it.' },
  { term: 'State code, xxyy', definition: 'Every state code is four digits. The first two name the place, the last two name the state in that place: 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. The same last two digits in a different place is a different code, and the code says which, so the two can never be confused. A bare two digit state is never printed on this screen.' },
  { term: 'The places', definition: '01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. No code is ever borrowed across places.' },
  { term: 'Custody states, flow 01', definition: '0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0150 In repair. 0160 Reserved for an upcoming hire. 0170 In transit between cities. 0180 Pending retrieval. 0190 Pending inspection. Stored as the four digit code, shown as editable word aliases. This screen writes 0110 on a provisional record and reads the rest.' },
  { term: 'Request states, flow 02', definition: '0205 Draft. 0210 Submitted. 0220 Manager approval pending. 0225 Security approval pending. 0230 Pool check. 0240 Finance approval pending. 0250 Executing. 0260 Issued. 0270 PO raised. 0280 Rejected. 0285 Cancelled. 0290 Expired. Shown for completeness: this screen writes none of them.' },
  { term: 'The loaner trap', definition: 'A loaner in a person\u2019s hands is custody state 0120, not 0140. Custody state 0140 is where a loaner sits while nobody holds it, so nothing person held is ever in 0140. A loan and a permanent issue both land in 0120, so state alone cannot tell them apart: the loan is marked by the movement kind on the movement row that moved the asset into 0120, and the return by date lives on that same movement row.' },
  { term: 'Flows 03 to 06 carry no state numbers yet', definition: 'The cycle, the walk and the observation belong to band 06 reconciliation drive, and the individual state numbers inside that band are not assigned by the pack. Each shows its word alias and no number at all. ' + NLW + ' Borrowing a custody code for one of them would look authoritative and be wrong: 0150 means the asset sits in repair custody, which is a different fact from where a repair has got to.' },
  { term: 'Vendor reconciliation', definition: 'The second axis. Our register compared against Dell, Apple, Google and Microsoft records, which catches assets we own that the register never knew about. Every pull is a manual export with its own pulled on date: there is no live feed from any of the four.' },
  { term: 'Spec bar', definition: 'Minimum spec bar POL-SPEC-01: 16 GB RAM and 256 GB storage on a laptop. A unit below the bar carries a grey word alias, because being old is a fact and not a fault.' },
  { term: 'Book value and purchase cost', definition: 'Two different finance facts with two different meanings. They are never conflated and never summed, and every figure drills to its evidence.' }
];

class S21ReconciliationDrive extends DCLogic {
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
                <__DS.TopBar title={"Reconciliation"} subtitle={R(v," topSub ")} actions={R(v," topActions ")} />
              </div>
              {"\n\n    "}
              <main style={{"flex":"1","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={"The two numbers this screen exists for"} subtitle={R(v," twoSub ")}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(300px, 1fr) minmax(300px, 1fr) minmax(280px, 0.86fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n          "}
                      <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Found that the register did not know about"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","marginTop":"var(--space-3xs)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--font-weight-bold) var(--text-4xl)/var(--leading-tight) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," ghost.count ")}
                          </div>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                              {"Needs a record created"}
                            </__DS.Badge>
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)"}}>
                          {T(v," ghost.line ")}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          {Arr(R(v," ghost.rows ")).map((__it, __i) => { const v14 = { ...v, "g": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                    {T(v14," g.label ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","fontWeight":"var(--font-weight-bold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," g.value ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v14," g.note ")}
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
                          {T(v," ghost.foot ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n\n          "}
                      <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Claimed by the register, not physically found"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","marginTop":"var(--space-3xs)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--font-weight-bold) var(--text-4xl)/var(--leading-tight) var(--font-brand)","color":"var(--text-danger)","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," phantom.count ")}
                          </div>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"danger"} dot={R(v," true ")}>
                              {"Not found, needs action"}
                            </__DS.Badge>
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)"}}>
                          {T(v," phantom.line ")}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          {Arr(R(v," phantom.rows ")).map((__it, __i) => { const v14 = { ...v, "p": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                    {T(v14," p.label ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","fontWeight":"var(--font-weight-bold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," p.value ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v14," p.note ")}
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
                          {T(v," phantom.foot ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Neither number is a row count"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"A row count tells you how much walking happened. These two tell you how wrong the register is, in both directions. One direction is an asset we own and cannot account for, the other is a claim in the register with nothing behind it. A cycle that produced neither number would not have been worth walking."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                          {"Not found is red because somebody has to act: a device we cannot locate may have held patient data. Found and unrecorded is grey with its word alias, because it needs a decision rather than marking a rule being broken. Red is for acting, green is for confirmed, and grey carries everything in between with the word doing the separating."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                          {"Book value of the 4 not found, actual: "}
                          {T(v," phantom.bookValue ")}
                          {". Value of the 6 found and unrecorded is not known: they carry no purchase record, so no figure is shown rather than a placeholder. Book value is not purchase cost, and the two are never summed. "}
                          <a href={"#"}>
                            {"Evidence: 4 purchase records"}
                          </a>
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
                  <__DS.Card title={"Accuracy for this cycle, and why no percentage is printed"} subtitle={R(v," accuracySub ")}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(380px, 1.1fr) minmax(300px, 0.9fr) minmax(260px, 0.8fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"border":"2px solid var(--border-strong)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"The accuracy figure is not yet publishable"}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                            {T(v," floorBody ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                          {"Not publishable is a stated absence, not a breach and not a failed run, so it is not red. A decision is owed here: what the floor should be, and who owns it. The words carry that, not a colour, because there is no colour in this system between red and grey for a decision."}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Coverage so far, cycle REC-2026-Q3"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--font-weight-bold) var(--text-2xl)/var(--leading-tight) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","marginTop":"var(--space-3xs)"}}>
                          {T(v," coverage.headline ")}
                        </div>
                        {"\n            "}
                        <div style={{"marginTop":"var(--space-sm)"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Meter value={R(v," coverage.verified ")} max={R(v," coverage.population ")} tone={"accent"} />
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                          {T(v," coverage.note ")}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          {Arr(R(v," coverage.rawCounts ")).map((__it, __i) => { const v14 = { ...v, "c": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                  {T(v14," c.label ")}
                                </span>
                                {"\n                  "}
                                <span style={{"marginLeft":"auto","font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," c.value ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Drift against the previous cycle"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-sm)"}}>
                          {"\n              "}
                          {Arr(R(v," drift ")).map((__it, __i) => { const v14 = { ...v, "d": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                    {T(v14," d.label ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={S(R(v14," d.valueStyle "))}>
                                    {T(v14," d.value ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v14," d.note ")}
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
                          {"Drift compares raw counts against REC-2026-Q2, which closed at 71.2 percent coverage (312 of 438 in that cycle's own population). Two cycles measured over different populations are not the same measurement, so both populations are named rather than assumed equal."}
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
                  <__DS.Card title={"Progress by location, a site walk is the unit of work"} subtitle={R(v," walkSub ")} flush={R(v," true ")}>
                    {"\n        "}
                    <div style={{"overflowX":"auto","padding":"0 var(--space-xl) var(--space-xl)"}}>
                      {"\n          "}
                      <div style={S(R(v," walkHeadStyle "))}>
                        {"\n            "}
                        {Arr(R(v," walkColumns ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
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
                      {Arr(R(v," walkRows ")).map((__it, __i) => { const v12 = { ...v, "w": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div onClick={R(v12," w.onClick ")} style={S(R(v12," w.rowStyle "))}>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                {T(v12," w.site ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," w.walker ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," w.verifiedLine ")}
                              </div>
                              {"\n                "}
                              <div style={{"marginTop":"var(--space-3xs)"}}>
                                {"\n                  "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Meter value={R(v12," w.verified ")} max={R(v12," w.expected ")} tone={"accent"} />
                                </div>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," w.outstanding ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," w.outstandingWord ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={S(R(v12," w.foundStyle "))}>
                                {T(v12," w.found ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," w.foundWord ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={S(R(v12," w.missingStyle "))}>
                                {T(v12," w.missing ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," w.missingWord ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," w.walkedOn ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," w.walkedNote ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," w.stateTone ")} dot={R(v12," true ")}>
                                  {T(v12," w.stateWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                {"Walk state, word alias only"}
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
                        {T(v," walkFoot ")}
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
                                <__DS.Input label={"Scan a tag or a serial"} hint={"The register already holds the holder, the place, the custody state and the config. None of it is asked for here."} icon={"qr_code_scanner"} value={R(v," searchValue ")} onChange={R(v," onSearch ")} placeholder={"Scanner ready, or type a serial"} />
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
                                <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {T(v," scan.tag ")}
                                </div>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={R(v," scan.verdictTone ")} dot={R(v," true ")}>
                                    {T(v," scan.verdictWord ")}
                                  </__DS.Badge>
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"2px"}}>
                                {T(v," scan.model ")}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v," scan.idLine ")}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-md)","marginTop":"var(--space-md)","paddingTop":"var(--space-md)","borderTop":"1px solid var(--border-subtle)"}}>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"The register says"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v," scan.registerHolder ")}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v," scan.registerPlace ")}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                    {"Custody state "}
                                    {T(v," scan.registerStateCode ")}
                                    {", "}
                                    {T(v," scan.registerStateWord ")}
                                  </div>
                                  {"\n                      "}
                                  {R(v," scan.hasMovementNote ") ? (<>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                      {T(v," scan.movementNote ")}
                                    </div>
                                    {"\n                      "}
                                  </>) : null}
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"The walk found"}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v," scan.foundHolder ")}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v," scan.foundPlace ")}
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                    {T(v," scan.foundNote ")}
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Config the register holds, with its captured on date"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," scan.config ")).map((__it, __i) => { const v17 = { ...v, "c": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","padding":"var(--space-sm) var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {T(v17," c.label ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," c.registerValue ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {"Captured on "}
                                          {T(v17," c.capturedOn ")}
                                          {" by "}
                                          {T(v17," c.capturedBy ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right","maxWidth":"190px"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," c.tone ")}>
                                            {T(v17," c.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        {R(v17," c.mismatch ") ? (<>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-caption)","color":"var(--text-body)","marginTop":"2px","fontVariantNumeric":"tabular-nums"}}>
                                            {"In hand: "}
                                            {T(v17," c.foundValue ")}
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
                                {"There is no MDM, so no config fact is live. Every one of them carries the date it was captured and the person who captured it, here and on every other screen that shows it. A fact captured months ago is still a fact with a date on it, so it is grey and not a warning."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            {R(v," scan.hasConfigMismatch ") ? (<>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                                {"\n                    "}
                                <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {"Recapture the config"}
                                </div>
                                {"\n                    "}
                                <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                  {T(v," scan.recaptureLine ")}
                                </div>
                                {"\n                    "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                  {"Recapture opens the intake screen's capture path, the same one that captured this config in the first place. There is no second config form on this screen: two forms writing the same facts is how two versions of the truth start."}
                                </div>
                                {"\n                    "}
                                <div style={{"marginTop":"var(--space-md)"}}>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} size={"sm"} icon={"open_in_new"} onClick={R(v," noop ")}>
                                      {"Recapture config on the intake capture path"}
                                    </__DS.Button>
                                  </div>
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
                                {"What this screen can do with this scan"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," scan.outcomes ")).map((__it, __i) => { const v17 = { ...v, "o": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                      {"\n                        "}
                                      <div className="sc-host-x" style={{ display: "contents" }}>
                                        <__DS.Badge tone={R(v17," o.tone ")} dot={R(v17," true ")}>
                                          {T(v17," o.word ")}
                                        </__DS.Badge>
                                      </div>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                          {T(v17," o.label ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v17," o.note ")}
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
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence for the observation"} hint={R(v," scan.noteHint ")} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," scanNote ")} onChange={R(v," onScanNote ")} placeholder={"What you saw in front of you"} />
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
                                {T(v," scan.btnHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isGhost ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div style={{"border":"2px solid var(--border-strong)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                              {"\n                  "}
                              <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"The one record this screen creates"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {"An asset found in the field that exists in no record has no prior row to supersede, and a supersession needs a prior row. So this is the single write this screen owns besides the observation: a record is created here, born from the walk, at custody state 0110 available central stock, marked provisional until identity and coverage capture completes. It is created through the intake screen's capture path, never a second implementation of that form."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Found in the field, in no record, cycle REC-2026-Q3"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," ghostList ")).map((__it, __i) => { const v17 = { ...v, "g": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div onClick={R(v17," g.onClick ")} style={S(R(v17," g.rowStyle "))}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                          {T(v17," g.model ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," g.idLine ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," g.where ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," g.capturedLine ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={"neutral"} dot={R(v17," true ")}>
                                            {"In no record"}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                          {"No prior row to supersede"}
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
                                {T(v," ghostListNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"What the walk already knows about "}
                                {T(v," ghostSel.model ")}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-md)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," ghostSel.facts ")).map((__it, __i) => { const v17 = { ...v, "f": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {T(v17," f.label ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v17," f.value ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                                {T(v," ghostSel.unknownNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence on where it turned up"} hint={"The serial, model, config, place, walker, cycle and captured on date are already held. This is the only thing you write."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," ghostNote ")} onChange={R(v," onGhostNote ")} placeholder={"Where it was and who had it, if anyone"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," ghostBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," ghostBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," ghostBtnHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isDispute ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                              {"\n                  "}
                              <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"An observation is a claim, not a custody change"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {"A holder saying \"I do not hold this\" arrives here as an observation against a record. It never moves the asset by itself, and nothing on this screen moves custody. Resolving it either confirms the register or hands a superseding row to the corrections screen, and the observation stays on the record either way."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Observations to resolve in this cycle"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," disputes ")).map((__it, __i) => { const v17 = { ...v, "d": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div onClick={R(v17," d.onClick ")} style={S(R(v17," d.rowStyle "))}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," d.ref ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                          {T(v17," d.claim ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," d.assetLine ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," d.registerLine ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right","maxWidth":"190px"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," d.tone ")} dot={R(v17," true ")}>
                                            {T(v17," d.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                          {"Observation state, word alias only"}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," d.raisedLine ")}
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
                                {"Resolving "}
                                {T(v," disputeSel.ref ")}
                                {", and where the write goes"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," disputeOutcomes ")).map((__it, __i) => { const v17 = { ...v, "o": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," o.onClick ")} style={S(R(v17," o.style "))}>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                        {T(v17," o.label ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                        {T(v17," o.note ")}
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
                                <__DS.Input label={"One sentence for the resolution"} hint={"What you established, and how. The claim, the claimant, the record and the cycle are already held."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," disputeNote ")} onChange={R(v," onDisputeNote ")} placeholder={"What you established"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," disputeBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," disputeBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," disputeBtnHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isVendor ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"The second axis, our register against the vendor's own records"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {"A site walk only finds what somebody walks past. A vendor's own records catch the other kind of gap: an asset we own, that the vendor knows we own, and that our register never knew about. Neither axis replaces the other."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"overflowX":"auto"}}>
                              {"\n                  "}
                              <div style={S(R(v," vendorHeadStyle "))}>
                                {"\n                    "}
                                {Arr(R(v," vendorColumns ")).map((__it, __i) => { const v17 = { ...v, "c": __it, $index: __i }; return (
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
                              {Arr(R(v," vendorRows ")).map((__it, __i) => { const v16 = { ...v, "v": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <div onClick={R(v16," v.onClick ")} style={S(R(v16," v.rowStyle "))}>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                        {T(v16," v.vendor ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," v.source ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," v.theirCount ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," v.theirNote ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," v.matched ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," v.matchedNote ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-bold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," v.gap ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," v.gapNote ")}
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                      "}
                                    <div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," v.pulledOn ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," v.pulledNote ")}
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
                                {T(v," vendorSel.vendor ")}
                                {", the gap in detail"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," vendorSel.items ")).map((__it, __i) => { const v17 = { ...v, "i": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                          {T(v17," i.model ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," i.idLine ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," i.note ")}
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
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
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
                                {T(v," vendorSel.foot ")}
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
                            {"What this screen writes, and what it hands on"}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-md)"}}>
                            {"\n                "}
                            {Arr(R(v," boundaries ")).map((__it, __i) => { const v15 = { ...v, "b": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Badge tone={R(v15," b.tone ")} dot={R(v15," true ")}>
                                      {T(v15," b.word ")}
                                    </__DS.Badge>
                                  </div>
                                  {"\n                    "}
                                  <div style={{"minWidth":"0"}}>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                      {T(v15," b.label ")}
                                    </div>
                                    {"\n                      "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v15," b.note ")}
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
                            {"Handing a correction on is not a failure and it is not a refusal: it is where that write belongs. A supersession needs a prior row, so a correction against an existing record can only ever take that shape, and the corrections screen owns it."}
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

  state = { mode: null, scan: 'LAP-BLR-0377', walk: 0, ghost: 'G1', dispute: 'D1', vendor: 'V1', scanNote: '', ghostNote: '', disputeNote: '', disputeOutcome: '', searchValue: '' };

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
    const ghostSel = GHOSTS.find(g => g.id === this.state.ghost) || GHOSTS[0];
    const disputeSel = DISPUTES.find(d => d.id === this.state.dispute) || DISPUTES[0];
    const vendorSel = VENDORS.find(v => v.id === this.state.vendor) || VENDORS[0];

    const walkGrid = '206px 150px 92px 106px 106px 120px 158px';
    const vendorGrid = '190px 122px 130px 130px 120px';
    const coveragePct = Math.round(CYCLE.verified / CYCLE.population * 1000) / 10;

    const scanBlocked = !!scan.noteRequired && this.state.scanNote.trim().length < 4;
    const ghostBlocked = this.state.ghostNote.trim().length < 4;
    const disputeBlocked = !this.state.disputeOutcome || this.state.disputeNote.trim().length < 4;

    let log, logSubject;
    if (mode === 'scan') { log = scan.log; logSubject = scan.tag + ', and cycle REC-2026-Q3'; }
    else if (mode === 'ghost') { log = ghostSel.log; logSubject = ghostSel.model + ', found on the walk, in no record'; }
    else if (mode === 'dispute') { log = disputeSel.log; logSubject = disputeSel.ref + ', raised by ' + disputeSel.claimant; }
    else {
      log = [
        { event: 'Dell TechDirect asset list exported and loaded, 84 serials.', when: '17 Aug 09:20 IST', actor: 'Meera Raghavan', stateLine: 'Vendor axis state, word alias only: loaded', tone: 'grey' },
        { event: 'Apple Business Manager device list exported and loaded, 31 serials.', when: '16 Aug 15:40 IST', actor: 'Suresh Pillai', stateLine: 'Vendor axis state, word alias only: loaded', tone: 'grey' },
        { event: 'Workspace and Entra ID device lists exported and loaded.', when: '18 Aug 11:05 IST', actor: 'Deepak Shetty', stateLine: 'Vendor axis state, word alias only: loaded', tone: 'grey' },
        { event: 'No live feed exists from any of the four vendors, so every pull carries its own pulled on date.', when: '18 Aug 11:05 IST', actor: 'System', stateLine: 'Vendor axis state, word alias only: loaded', tone: 'grey' }
      ];
      logSubject = 'The four vendor pulls behind this axis';
    }

    const disputeOutcomes = [
      { key: 'confirm', label: 'The register is right, close the observation', note: 'Nothing is superseded and nothing moves. The observation stays on the record as evidence that it was checked.' },
      { key: 'correct', label: 'The register is wrong, hand a superseding row to corrections', note: 'This record exists, so the fix is a supersession, and the corrections screen owns that write. Custody does not move from this screen.' },
      { key: 'open', label: 'Neither the claim nor the register can be established, keep it open', note: 'Recorded as still open with what was searched and when. An unresolved observation is honest; a closed one that was never established is not.' }
    ];

    return {
      noop: () => {},
      railGroups: RAIL_GROUPS,
      railActive: 'recon',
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
        if (DS.Button) parts.push(React.createElement(DS.Button, { key: 's', variant: 'primary', size: 'sm', icon: 'qr_code_scanner', onClick: () => this.setState({ mode: 'scan' }) }, 'Scan capture'));
        if (DS.ExportMenu) parts.push(React.createElement(DS.ExportMenu, { key: 'e', onExport: () => {}, size: 'sm', align: 'right', label: 'Export' }));
        return parts.length ? React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' } }, parts) : null;
      })(),
      searchValue: this.state.searchValue,
      onSearch: e => this.setState({ searchValue: e.target.value }),
      topSub: 'Cycle REC-2026-Q3, as at 23 August 2026',

      twoSub: 'Cycle REC-2026-Q3, five sites in Bengaluru, Hyderabad, Delhi and Noida, over the population frozen when the cycle opened. As at 23 August 2026, 09:40 IST. No fleet total is shown: the fleet count is unverified.',
      ghost: {
        count: '6',
        line: 'Six assets found whose serial matches no record at all. Three were found on a walk, three came only from a vendor pull, and none of them has a prior row to supersede.',
        rows: [
          { label: 'Found on a site walk', value: '3', note: 'Metro Central hub store room, Southgate clinic drawer, Techpark lab meeting room 4' },
          { label: 'Found only in a vendor pull', value: '3', note: 'Awaiting the Northside lab and Central hub walks, both scheduled' },
          { label: 'Records created from the walk so far', value: '3', note: 'Created at custody state 0110 available central stock, marked provisional' }
        ],
        foot: 'Found and unrecorded is grey with its word alias, because a gap in the register is a decision owed rather than a rule being broken. A record created here is not register truth yet. It is born from the walk at custody state 0110, marked provisional, carrying its captured on date and the cycle that found it, and it becomes truth when identity and coverage capture completes on the intake path.'
      },
      phantom: {
        count: '4',
        line: 'Four records the register claims that nothing physical was found behind, each searched at least twice on separate dates by a named walker.',
        rows: [
          { label: 'Searched twice, not found', value: '3', note: 'One monitor at Metro Central hub, one laptop at Techpark lab, one scanner at Metro Central hub' },
          { label: 'Holder disputes holding it', value: '1', note: 'OBS-2026-0311, raised 18 August, still open' },
          { label: 'Handed to corrections as a superseding row', value: '4', note: 'Every one of them. This screen writes no correction itself.' }
        ],
        foot: 'This is the expensive direction. A device we own and cannot locate may have held patient data, and none of these four can be closed here: the write off is a supersession and it belongs to the corrections screen.',
        bookValue: money(3840000)
      },

      accuracySub: 'Cycle REC-2026-Q3, opened 15 August 2026 over a population of 343 records. As at 23 August 2026, 09:40 IST.',
      floorBody: 'An accuracy figure is only publishable once a cycle passes a minimum coverage floor. That floor is a policy dial that is not yet set, and no owner has been named for setting it. So this screen shows coverage and the raw counts instead of a percentage. 178 of 195 verified records matched the register on holder, place and custody state, which is a number you can act on. Turning it into an accuracy percentage over an incomplete walk would be the old spreadsheet lying again.',
      coverage: {
        headline: coveragePct + ' percent (195 of 343)',
        verified: CYCLE.verified, population: CYCLE.population,
        note: 'Verified against the population frozen when the cycle opened on 15 August 2026. Two of the five sites have not been walked yet, and both are scheduled rather than blocked.',
        rawCounts: [
          { label: 'Verified, matched the register', value: '178' },
          { label: 'Verified, discrepancy found', value: '17' },
          { label: 'Outstanding in the population', value: '148' },
          { label: 'Found and unrecorded, outside the population', value: '6' }
        ]
      },
      drift: [
        { label: 'Found and unrecorded', value: '6, up from 4', note: 'REC-2026-Q2 found 4 over its own population of 438. More walking is finding more gaps, which is the axis working.', tone: 'grey' },
        { label: 'Not found', value: '4, up from 2', note: 'Two of the four are new this cycle. Red because each one needs somebody to act.', tone: 'red' },
        { label: 'Custodian mismatches', value: '9, down from 14', note: 'Fewer holders holding something the register attributes to someone else. All 9 handed to corrections as superseding rows.', tone: 'green' }
      ].map(d => Object.assign({}, d, {
        valueStyle: {
          marginLeft: 'auto', font: 'var(--type-body-sm)', fontWeight: 'var(--font-weight-bold)', fontVariantNumeric: 'tabular-nums',
          color: d.tone === 'red' ? 'var(--text-danger)' : (d.tone === 'green' ? 'var(--text-success)' : 'var(--text-heading)')
        }
      })),

      walkSub: 'Cycle REC-2026-Q3, five sites, as at 23 August 2026, 09:40 IST. Expected is what the register says is at that site, not a fleet figure.',
      walkColumns: ['Site, and walker', 'Verified against expected', 'Outstanding', 'Found, unrecorded', 'Claimed, not found', 'Walked on', 'Walk state'],
      walkHeadStyle: { display: 'grid', gridTemplateColumns: walkGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', borderLeft: '3px solid transparent' },
      walkRows: WALKS.map((w, i) => {
        const started = w.started === true;
        const missing = started ? w.missing : null;
        const found = started ? w.found : null;
        return {
          site: w.site, walker: w.walker, verified: w.verified, expected: w.expected,
          verifiedLine: started ? w.verified + ' of ' + w.expected : 'Not walked, 0 of ' + w.expected,
          outstanding: String(w.expected - w.verified),
          outstandingWord: started ? (w.verified === w.expected ? 'Site complete' : 'Still to walk') : 'All still to walk',
          found: started ? String(found) : 'No count',
          foundWord: started ? (found > 0 ? 'In no record' : 'None found') : 'The walk has not run',
          foundStyle: { font: 'var(--type-body-sm)', fontWeight: started && found > 0 ? 'var(--font-weight-bold)' : 'var(--font-weight-regular)', color: 'var(--text-heading)', fontVariantNumeric: 'tabular-nums' },
          missing: started ? String(missing) : 'No count',
          missingWord: started ? (missing > 0 ? 'Needs action' : 'None missing') : 'The walk has not run',
          missingStyle: { font: 'var(--type-body-sm)', fontWeight: started && missing > 0 ? 'var(--font-weight-bold)' : 'var(--font-weight-regular)', color: started && missing > 0 ? 'var(--text-danger)' : 'var(--text-heading)', fontVariantNumeric: 'tabular-nums' },
          walkedOn: w.walkedOn, walkedNote: w.walkedNote,
          stateWord: w.stateWord,
          stateTone: w.stateWord === 'Walk complete' ? 'success' : 'neutral',
          onClick: () => this.setState({ walk: i }),
          rowStyle: {
            display: 'grid', gridTemplateColumns: walkGrid, gap: 'var(--space-sm)',
            alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', cursor: 'pointer',
            borderBottom: '1px solid var(--border-subtle)',
            background: i === this.state.walk ? 'var(--surface-inset)' : 'transparent',
            borderLeft: '3px solid ' + (i === this.state.walk ? 'var(--border-accent)' : 'transparent')
          }
        };
      }),
      walkFoot: 'A site is walked once per cycle by a named walker. The two unstarted sites show no found count and no missing count at all, because a walk that has not run has produced no findings and deriving a zero from it would invent the work. Not started and in progress are waiting, so both are grey with their word alias, and no unstarted site carries red. Walk state is not a custody state, so it carries no integer. ' + NLW,

      paneTitle: mode === 'scan' ? 'Scan capture' : (mode === 'ghost' ? 'Found in the field, in no record' : (mode === 'dispute' ? 'Observations from holders' : 'Vendor reconciliation, the second axis')),
      paneSub: mode === 'scan'
        ? 'Scan a tag or a serial and the register answers with the holder, the place, the custody state and the config it holds. You confirm what is in front of you.'
        : (mode === 'ghost'
          ? 'The one record this screen creates, because there is no prior row to supersede. Created on the intake capture path at custody state 0110, marked provisional.'
          : (mode === 'dispute'
            ? 'A holder saying "I do not hold this" arrives here as an observation. It is a claim, and it never moves an asset by itself.'
            : 'Our register against Dell, Apple, Google and Microsoft records. Four manual pulls, each with its own pulled on date. There is no live feed.')),
      modes: [
        { key: 'scan', label: 'Scan capture' },
        { key: 'ghost', label: 'Found in no record' },
        { key: 'dispute', label: 'Observations from holders' },
        { key: 'vendor', label: 'Vendor reconciliation' }
      ].map(m => ({ label: m.label, onClick: () => this.setState({ mode: m.key }), style: this.tab(mode === m.key) })),
      isScan: mode === 'scan',
      isGhost: mode === 'ghost',
      isDispute: mode === 'dispute',
      isVendor: mode === 'vendor',

      scanSamples: Object.keys(SCANS).map(k => ({
        label: k, onClick: () => this.setState({ scan: k, scanNote: '' }), style: this.chip(this.state.scan === k)
      })),
      scan: Object.assign({}, scan, {
        hasConfigMismatch: scan.hasConfigMismatch === true,
        hasMovementNote: typeof scan.movementNote === 'string',
        movementNote: scan.movementNote || '',
        config: scan.config.map(c => Object.assign({}, c, { mismatch: c.mismatch === true, foundValue: c.foundValue || '' }))
      }),
      scanNote: this.state.scanNote,
      onScanNote: e => this.setState({ scanNote: e.target.value }),
      scanBlocked: scanBlocked,
      scanBtnLabel: scanBlocked ? 'Write the observation, one sentence first' : scan.btnLabel,

      ghostList: GHOSTS.map(g => Object.assign({}, g, {
        onClick: () => this.setState({ ghost: g.id, ghostNote: '' }),
        rowStyle: this.listRow(g.id === this.state.ghost)
      })),
      ghostListNote: '3 found on a walk in this cycle. A further 3 appear only in a vendor pull and are waiting on the Northside lab and Central hub walks, so no record has been created for those: creating one from a vendor list alone would record an asset nobody has seen.',
      ghostSel: ghostSel,
      ghostNote: this.state.ghostNote,
      onGhostNote: e => this.setState({ ghostNote: e.target.value }),
      ghostBlocked: ghostBlocked,
      ghostBtnLabel: ghostBlocked
        ? 'Create the record, write one sentence first'
        : 'Create the record at custody state 0110, provisional, on the intake capture path',
      ghostBtnHint: ghostBlocked
        ? 'Where it turned up is the one thing no record holds, because no record exists yet.'
        : 'Opens the intake screen\u2019s capture path with the serial, model, config, place, walker, cycle and captured on date already filled. It lands at custody state 0110 available central stock, marked provisional, and it is not register truth until identity and coverage capture completes there.',

      disputes: DISPUTES.map(d => Object.assign({}, d, {
        onClick: () => this.setState({ dispute: d.id, disputeNote: '', disputeOutcome: '' }),
        rowStyle: this.listRow(d.id === this.state.dispute)
      })),
      disputeSel: disputeSel,
      disputeOutcomes: disputeOutcomes.map(o => ({
        label: o.label, note: o.note,
        onClick: () => this.setState({ disputeOutcome: o.key }),
        style: this.choice(this.state.disputeOutcome === o.key)
      })),
      disputeNote: this.state.disputeNote,
      onDisputeNote: e => this.setState({ disputeNote: e.target.value }),
      disputeBlocked: disputeBlocked,
      disputeBtnLabel: !this.state.disputeOutcome
        ? 'Resolve the observation, pick an outcome first'
        : (this.state.disputeOutcome === 'correct'
          ? 'Record the resolution and hand a superseding row to corrections'
          : (this.state.disputeOutcome === 'confirm'
            ? 'Record the resolution, register confirmed'
            : 'Record what was searched and keep the observation open')),
      disputeBtnHint: this.state.disputeOutcome === 'correct'
        ? 'The observation is written here. The custody change is a supersession against an existing row, so it leaves for the corrections screen and nothing moves until it is accepted there.'
        : 'Nothing on this screen moves custody. Whatever the outcome, the observation stays on the record: an append only log does not lose the claim once it is answered.',

      vendorColumns: ['Vendor, and source', 'In their records', 'Matched to ours', 'Gap', 'Pulled on'],
      vendorHeadStyle: { display: 'grid', gridTemplateColumns: vendorGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', borderLeft: '3px solid transparent', minWidth: '700px' },
      vendorRows: VENDORS.map(v => Object.assign({}, v, {
        onClick: () => this.setState({ vendor: v.id }),
        rowStyle: {
          display: 'grid', gridTemplateColumns: vendorGrid, gap: 'var(--space-sm)', minWidth: '700px',
          alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', cursor: 'pointer',
          borderBottom: '1px solid var(--border-subtle)',
          background: v.id === this.state.vendor ? 'var(--surface-inset)' : 'transparent',
          borderLeft: '3px solid ' + (v.id === this.state.vendor ? 'var(--border-accent)' : 'transparent')
        }
      })),
      vendorSel: vendorSel,

      boundaries: [
        { word: 'Writes here', tone: 'success', label: 'The observation', note: 'What a walker saw, or what a holder claims, appended against a record with the cycle, the walker and the date. It moves nothing.' },
        { word: 'Writes here', tone: 'success', label: 'A record for an asset in no record', note: 'The only other write. No prior row exists, so it cannot be a supersession. Created on the intake capture path at custody state 0110, marked provisional.' },
        { word: 'Hands on', tone: 'neutral', label: 'Every correction against an existing record', note: 'Custodian mismatches, duplicate serials, not found, wrong place. All of them are supersessions, and the corrections screen owns that write.' },
        { word: 'Never here', tone: 'neutral', label: 'Merging records, and moving custody', note: 'This screen detects. It does not merge two records into one and it never changes a custody state. That is a boundary, not a limitation waiting to be lifted.' }
      ],
      codeNotes: [
        { label: 'Every code is four digits, xxyy', note: 'The first two digits name the place, the last two name the state in that place. 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. Same last two digits, different place, and the code says which. A bare two digit state is never printed here.' },
        { label: 'The custody codes on this screen', note: '0110 available central stock, 0120 issued to person, 0130 issued to location, 0140 loaner pool, 0150 in repair, 0160 reserved for an upcoming hire, 0170 in transit between cities, 0180 pending retrieval, 0190 pending inspection. Every code shown here is one of those nine, and the only one this screen writes is 0110 on a provisional record.' },
        { label: 'A loan is a movement kind, not a state', note: 'A loaner somebody holds is custody state 0120, never 0140, because 0140 is where a loaner sits while nobody holds it. A loan and a permanent issue are both 0120, so the walker reads the movement kind and the return by from the movement row, not from the state.' },
        { label: 'Flows 03 to 06 carry no state numbers yet', note: 'The cycle, the walk and the observation belong to band 06 reconciliation drive, and the state numbers inside that band are not assigned by the pack. Each shows its word alias and no number. ' + NLW }
      ],
      logSubject: logSubject,
      log: log.map(l => Object.assign({}, l, { dotStyle: this.dot(l.tone) })),

      definitions: DEFINITIONS,
      definitionNotes: 'This screen uses three colours for state. Red means an issue that needs somebody to act, and here that is one thing: a record the register claims that nothing physical was found behind. Green means confirmed or healthy: a walk complete, a config that matches the machine in hand, an observation written, a write this screen owns. Grey is everything else, and the word alias is what separates the kinds of grey, because there is no fourth colour between red and grey for the middle cases. A decision somebody owes is grey with an explicit word, never red and never a brand colour: the coverage floor that is not set, an asset found with no record to put it in, and a config that no longer matches what the register holds. Waiting is grey too, including a scheduled walk that has not started, a config fact captured months ago, an 8 GB machine below the spec bar, a personal phone correctly kept out of the register, and a correction handed to the screen that owns it. Handing a write on is the system working, not the system failing. A site that has not been walked shows no found count and no missing count at all. No state is carried by colour alone, and every custody code is written as four digits while any state in band 06 shows its word alias with no number at all.',
      definitionSources: 'Movement log, append only, read at 23 August 2026, 09:40 IST. Cycle REC-2026-Q3, opened 15 August 2026 over a frozen population of 343 records, compared against REC-2026-Q2 over its own population of 438. Vendor pulls: Dell TechDirect 17 August, Apple Business Manager 16 August, Google Workspace 18 August, Microsoft Entra ID 18 August, each a manual export with no live feed. Policy POL-SPEC-01 for the spec bar. The coverage floor policy dial is unset and unowned, which is why no accuracy percentage appears. No fleet total is printed anywhere: the fleet count is unverified.'
    };
  }
}

export default S21ReconciliationDrive
