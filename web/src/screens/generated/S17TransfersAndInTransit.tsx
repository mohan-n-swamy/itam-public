// GENERATED from "S17 Transfers And In Transit.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S17 Transfers And In Transit"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Badge, Button, Card, DefinitionsPanel, Icon, Input, Logo, NavRail, Tabs, ThemeToggle, TopBar
import './S17TransfersAndInTransit.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultScope": "all",
  "defaultMode": "create"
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

const NLW = 'NEEDS_LIVE_WIRE: the state numbers inside flow 04 are set in the LLD.';
const FLOW04 = 'Transfer flow, band 04. State number not yet assigned. ' + NLW;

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

const BUCKETS = [
  { site: 'Metro Central hub', city: 'Bengaluru', deployable: 14, outbound: 7, inbound: 0,
    outboundNote: '3 transfers out, custody state 0170', inboundNote: 'No transfer inbound to this site today' },
  { site: 'Techpark lab', city: 'Hyderabad', deployable: 6, outbound: 2, inbound: 3,
    outboundNote: '1 transfer out, custody state 0170', inboundNote: '1 transfer inbound, custody state 0170' },
  { site: 'Northside lab', city: 'Delhi', deployable: 4, outbound: 0, inbound: 6,
    outboundNote: 'No transfer out of this site today', inboundNote: '2 transfers inbound, custody state 0170' },
  { site: 'Central hub', city: 'Noida', deployable: 3, outbound: 1, inbound: 1,
    outboundNote: '1 transfer out, custody state 0170', inboundNote: '1 transfer inbound, custody state 0170' }
];

const TRANSFERS = [
  { id: 'TRF-2026-0171', ref: 'TRF-2026-0171', origin: 'Bengaluru, Metro Central hub', destination: 'Delhi, Northside lab',
    dispatcher: 'Meera Raghavan', receiverLine: 'Receiving operator, Sneha Kulkarni',
    courierRef: 'BD-4471902', courier: 'Blue Dart, surface', units: '4 units', unitsNote: '3 laptops, 1 monitor',
    dispatchedOn: '05 Aug 2026', ageDays: 18, raisedLine: 'Raised against REQ-2026-00388, request state 0260 issued',
    stateWord: 'In transit', stateTone: 'neutral', custodyLine: 'Units at custody state 0170, in transit between cities',
    declaredLoss: false, scope: 'out',
    facts: [['Origin', 'Bengaluru, Metro Central hub'], ['Destination', 'Delhi, Northside lab'], ['Courier reference', 'BD-4471902'], ['Dispatched', '05 Aug 2026'], ['Age in transit', '18 days'], ['Units', '4']],
    log: [
      ['Transfer raised against REQ-2026-00388. Request state 0260 issued.', '04 Aug 16:20 IST', 'Meera Raghavan', 'Transfer state, word alias only: raised. ' + NLW, 'grey'],
      ['4 units dispatched from Metro Central hub. Courier reference BD-4471902 captured at the counter.', '05 Aug 11:05 IST', 'Meera Raghavan', 'Units moved from custody state 0110 to 0170', 'grey'],
      ['In transit out at Metro Central hub, in transit in at Northside lab. Deployable at neither.', '05 Aug 11:05 IST', 'System', 'Custody state 0170, in transit between cities', 'grey'],
      ['Courier tracking last updated 09 August, no movement since. No expected arrival exists to compare against.', '09 Aug 08:40 IST', 'System', 'Custody state 0170, in transit between cities', 'grey']
    ] },
  { id: 'TRF-2026-0166', ref: 'TRF-2026-0166', origin: 'Bengaluru, Metro Central hub', destination: 'Noida, Central hub',
    dispatcher: 'Meera Raghavan', receiverLine: 'Receiving operator, Deepak Shetty',
    courierRef: 'DL-77120445', courier: 'Delhivery, surface', units: '1 unit', unitsNote: '1 laptop',
    dispatchedOn: '02 Aug 2026', ageDays: 21, raisedLine: 'Raised against REQ-2026-00381, request state 0260 issued',
    stateWord: 'Loss declared', stateTone: 'danger', custodyLine: 'Unit at custody state 0170, in transit between cities',
    issue: 'Loss declared 20 August, needs action', declaredLoss: true, scope: 'out',
    facts: [['Origin', 'Bengaluru, Metro Central hub'], ['Destination', 'Noida, Central hub'], ['Courier reference', 'DL-77120445'], ['Dispatched', '02 Aug 2026'], ['Age in transit', '21 days'], ['Declared by', 'Meera Raghavan, 20 Aug']],
    log: [
      ['Transfer raised against REQ-2026-00381. Request state 0260 issued.', '01 Aug 15:10 IST', 'Meera Raghavan', 'Transfer state, word alias only: raised. ' + NLW, 'grey'],
      ['1 unit dispatched from Metro Central hub. Courier reference DL-77120445 captured.', '02 Aug 10:25 IST', 'Meera Raghavan', 'Unit moved from custody state 0110 to 0170', 'grey'],
      ['Courier confirmed in writing that the consignment cannot be traced past the Bengaluru sorting hub.', '19 Aug 17:30 IST', 'Delhivery', 'Custody state 0170, in transit between cities', 'grey'],
      ['Loss in transit declared by Meera Raghavan with the courier\u2019s written statement attached.', '20 Aug 09:15 IST', 'Meera Raghavan', 'Transfer state, word alias only: loss declared. ' + NLW, 'red'],
      ['The unit stays at custody state 0170. It is on neither the sender\u2019s register nor the destination\u2019s stock, and writing it off is a supersession the corrections screen owns.', '20 Aug 09:15 IST', 'System', 'Custody state 0170, in transit between cities', 'red']
    ] },
  { id: 'TRF-2026-0179', ref: 'TRF-2026-0179', origin: 'Bengaluru, Metro Central hub', destination: 'Delhi, Northside lab',
    dispatcher: 'Suresh Pillai', receiverLine: 'Receiving operator, Sneha Kulkarni',
    courierRef: 'BD-4482117', courier: 'Blue Dart, surface', units: '2 units', unitsNote: '1 scanner, 1 monitor',
    dispatchedOn: '14 Aug 2026', ageDays: 9, raisedLine: 'Raised against REQ-2026-00396, request state 0260 issued',
    stateWord: 'In transit', stateTone: 'neutral', custodyLine: 'Units at custody state 0170, in transit between cities',
    declaredLoss: false, scope: 'out',
    facts: [['Origin', 'Bengaluru, Metro Central hub'], ['Destination', 'Delhi, Northside lab'], ['Courier reference', 'BD-4482117'], ['Dispatched', '14 Aug 2026'], ['Age in transit', '9 days'], ['Units', '2']],
    log: [
      ['Transfer raised against REQ-2026-00396. Request state 0260 issued.', '13 Aug 12:40 IST', 'Suresh Pillai', 'Transfer state, word alias only: raised. ' + NLW, 'grey'],
      ['2 units dispatched from Metro Central hub. Courier reference BD-4482117 captured.', '14 Aug 09:50 IST', 'Suresh Pillai', 'Units moved from custody state 0110 to 0170', 'grey'],
      ['A holder observation on the scanner was answered from this transfer: the register already held custody state 0170.', '16 Aug 10:20 IST', 'Meera Raghavan', 'Custody state 0170, in transit between cities', 'green']
    ] },
  { id: 'TRF-2026-0182', ref: 'TRF-2026-0182', origin: 'Hyderabad, Techpark lab', destination: 'Delhi, Northside lab',
    dispatcher: 'Kavya Iyer', receiverLine: 'Receiving operator, Sneha Kulkarni',
    courierRef: 'SF-90114772', courier: 'Safexpress, surface', units: '4 units', unitsNote: '2 laptops, 2 monitors',
    dispatchedOn: '17 Aug 2026', ageDays: 6, raisedLine: 'Raised against REQ-2026-00404, request state 0260 issued',
    stateWord: 'In transit', stateTone: 'neutral', custodyLine: 'Units at custody state 0170, in transit between cities',
    declaredLoss: false, scope: 'in',
    facts: [['Origin', 'Hyderabad, Techpark lab'], ['Destination', 'Delhi, Northside lab'], ['Courier reference', 'SF-90114772'], ['Dispatched', '17 Aug 2026'], ['Age in transit', '6 days'], ['Units', '4']],
    log: [
      ['Transfer raised against REQ-2026-00404. Request state 0260 issued.', '16 Aug 14:05 IST', 'Kavya Iyer', 'Transfer state, word alias only: raised. ' + NLW, 'grey'],
      ['4 units dispatched from Techpark lab. Courier reference SF-90114772 captured.', '17 Aug 10:15 IST', 'Kavya Iyer', 'Units moved from custody state 0110 to 0170', 'grey'],
      ['On the Northside lab inbound worklist. Not received, so not deployable at either site.', '17 Aug 10:15 IST', 'System', 'Custody state 0170, in transit between cities', 'grey']
    ] },
  { id: 'TRF-2026-0185', ref: 'TRF-2026-0185', origin: 'Noida, Central hub', destination: 'Hyderabad, Techpark lab',
    dispatcher: 'Deepak Shetty', receiverLine: 'Receiving operator, Kavya Iyer',
    courierRef: 'DL-77133908', courier: 'Delhivery, surface', units: '1 unit', unitsNote: '1 laptop',
    dispatchedOn: '19 Aug 2026', ageDays: 4, raisedLine: 'Raised against REQ-2026-00410, request state 0260 issued',
    stateWord: 'In transit', stateTone: 'neutral', custodyLine: 'Unit at custody state 0170, in transit between cities',
    declaredLoss: false, scope: 'in',
    facts: [['Origin', 'Noida, Central hub'], ['Destination', 'Hyderabad, Techpark lab'], ['Courier reference', 'DL-77133908'], ['Dispatched', '19 Aug 2026'], ['Age in transit', '4 days'], ['Units', '1']],
    log: [
      ['Transfer raised against REQ-2026-00410. Request state 0260 issued.', '18 Aug 16:30 IST', 'Deepak Shetty', 'Transfer state, word alias only: raised. ' + NLW, 'grey'],
      ['1 unit dispatched from Central hub. Courier reference DL-77133908 captured.', '19 Aug 11:40 IST', 'Deepak Shetty', 'Unit moved from custody state 0110 to 0170', 'grey']
    ] },
  { id: 'TRF-2026-0188', ref: 'TRF-2026-0188', origin: 'Bengaluru, Metro Central hub', destination: 'Hyderabad, Techpark lab',
    dispatcher: 'Meera Raghavan', receiverLine: 'Receiving operator, Kavya Iyer',
    courierRef: 'BD-4491550', courier: 'Blue Dart, surface', units: '2 units', unitsNote: '2 laptops',
    dispatchedOn: '21 Aug 2026', ageDays: 2, raisedLine: 'Raised against REQ-2026-00415, request state 0260 issued',
    stateWord: 'In transit', stateTone: 'neutral', custodyLine: 'Units at custody state 0170, in transit between cities',
    declaredLoss: false, scope: 'out',
    facts: [['Origin', 'Bengaluru, Metro Central hub'], ['Destination', 'Hyderabad, Techpark lab'], ['Courier reference', 'BD-4491550'], ['Dispatched', '21 Aug 2026'], ['Age in transit', '2 days'], ['Units', '2']],
    log: [
      ['Transfer raised against REQ-2026-00415. Request state 0260 issued.', '20 Aug 15:20 IST', 'Meera Raghavan', 'Transfer state, word alias only: raised. ' + NLW, 'grey'],
      ['2 units dispatched from Metro Central hub. Courier reference BD-4491550 captured.', '21 Aug 09:35 IST', 'Meera Raghavan', 'Units moved from custody state 0110 to 0170', 'grey']
    ] },
  { id: 'TRF-2026-0177', ref: 'TRF-2026-0177', origin: 'Bengaluru, Metro Central hub', destination: 'Delhi, Northside lab',
    dispatcher: 'Meera Raghavan', receiverLine: 'Received by Sneha Kulkarni',
    courierRef: 'BD-4479221', courier: 'Blue Dart, surface', units: '3 units', unitsNote: '2 laptops, 1 monitor',
    dispatchedOn: '11 Aug 2026', ageDays: null, raisedLine: 'Raised against REQ-2026-00392, request state 0260 issued',
    stateWord: 'Received with discrepancy', stateTone: 'neutral', custodyLine: '2 units at custody state 0110 at Northside. 1 unit stays at 0170.',
    declaredLoss: false, scope: 'in', received: true,
    facts: [['Origin', 'Bengaluru, Metro Central hub'], ['Destination', 'Delhi, Northside lab'], ['Courier reference', 'BD-4479221'], ['Dispatched', '11 Aug 2026'], ['Received', '18 Aug 2026'], ['Dispatched 3, arrived 2']],
    log: [
      ['3 units dispatched from Metro Central hub. Courier reference BD-4479221 captured.', '11 Aug 10:10 IST', 'Meera Raghavan', 'Units moved from custody state 0110 to 0170', 'grey'],
      ['Receipt at Northside lab. 2 of 3 units confirmed physically present, answered one at a time.', '18 Aug 15:25 IST', 'Sneha Kulkarni', 'Transfer state, word alias only: received with discrepancy. ' + NLW, 'grey'],
      ['2 units moved to custody state 0110 available central stock at Northside lab.', '18 Aug 15:25 IST', 'Sneha Kulkarni', 'Custody state 0110, available central stock', 'green'],
      ['Discrepancy recorded on 1 monitor: on the manifest, not in the carton. The manifest was not accepted for it.', '18 Aug 15:28 IST', 'Sneha Kulkarni', 'Custody state 0170, in transit between cities', 'grey'],
      ['The unaccounted unit stays at custody state 0170 pending a loss declaration by a named person. Nothing infers one.', '18 Aug 15:28 IST', 'System', 'Custody state 0170, in transit between cities', 'grey']
    ] }
];

const STOCK = [
  { tag: 'LAP-BLR-0455', model: 'Lenovo ThinkPad L14', idLine: 'SN R9K3M8P1. 2025. 16 GB RAM. 512 GB storage.', note: 'At Metro Central hub, unallocated.', word: 'Available', tone: 'success' },
  { tag: 'LAP-BLR-0457', model: 'Lenovo ThinkPad L14', idLine: 'SN R9K4N2Q7. 2025. 16 GB RAM. 512 GB storage.', note: 'At Metro Central hub, unallocated.', word: 'Available', tone: 'success' },
  { tag: 'LAP-BLR-0412', model: 'Lenovo ThinkPad E14', idLine: 'SN R8P1R5T9. 2022. 8 GB RAM. 256 GB storage.', note: 'At Metro Central hub, unallocated.', word: 'Available', tone: 'success', belowSpec: true, belowSpecWord: 'Below spec bar, 8 GB' },
  { tag: 'MON-BLR-0301', model: 'Dell P2422H monitor', idLine: 'SN CN0X5518. 2024. RAM not applicable. Storage not applicable.', note: 'At Metro Central hub store, unallocated.', word: 'Available', tone: 'success' }
];

const DESTINATIONS = [
  { key: 'DEL', site: 'Delhi, Northside lab', note: 'Receiving operator, Sneha Kulkarni' },
  { key: 'HYD', site: 'Hyderabad, Techpark lab', note: 'Receiving operator, Kavya Iyer' },
  { key: 'NOI', site: 'Noida, Central hub', note: 'Receiving operator, Deepak Shetty' },
  { key: 'Southgate', site: 'Bengaluru, Southgate clinic', note: 'Receiving operator, Suresh Pillai' }
];

const COURIERS = ['Blue Dart, surface', 'Delhivery, surface', 'Safexpress, surface'];

const MANIFESTS = {
  'TRF-2026-0182': [
    { tag: 'LAP-HYD-0288', model: 'Lenovo ThinkPad L14', idLine: 'SN R7X2Y6Z4. 2024. 16 GB RAM. 512 GB storage.' },
    { tag: 'LAP-HYD-0291', model: 'Lenovo ThinkPad L14', idLine: 'SN R7X8A1B5. 2024. 16 GB RAM. 512 GB storage.' },
    { tag: 'MON-HYD-0144', model: 'Dell P2422H monitor', idLine: 'SN CN0X6602. 2024. RAM not applicable. Storage not applicable.' },
    { tag: 'MON-HYD-0146', model: 'Dell P2422H monitor', idLine: 'SN CN0X6618. 2024. RAM not applicable. Storage not applicable.' }
  ],
  'TRF-2026-0171': [
    { tag: 'LAP-BLR-0441', model: 'Lenovo ThinkPad L14', idLine: 'SN R9G2H7J3. 2025. 16 GB RAM. 512 GB storage.' },
    { tag: 'LAP-BLR-0443', model: 'Lenovo ThinkPad L14', idLine: 'SN R9G5K1L8. 2025. 16 GB RAM. 512 GB storage.' },
    { tag: 'LAP-BLR-0419', model: 'Lenovo ThinkPad E14', idLine: 'SN R8M2N9P4. 2022. 8 GB RAM. 256 GB storage.' },
    { tag: 'MON-BLR-0294', model: 'Dell P2422H monitor', idLine: 'SN CN0X5490. 2024. RAM not applicable. Storage not applicable.' }
  ]
};

const LOSS_GROUNDS = [
  { key: 'traced', label: 'The courier states in writing that the consignment cannot be traced', note: 'The strongest ground. The written statement is attached to the declaration and travels with the transfer.' },
  { key: 'damaged', label: 'The carton arrived opened and the unit was not inside', note: 'Recorded on the receipt at the destination as well, so both the receipt and the declaration carry it.' },
  { key: 'nostatement', label: 'The courier will not give a written statement', note: 'Declarable, and the absence of the statement is recorded as part of the declaration rather than left blank.' }
];

const DEFINITIONS = [
  { term: 'Slice', definition: 'The named set of records a view is showing. Every count and list on this screen belongs to the four sites named on it, at the as at time stated in the header, and no fleet total is printed anywhere.' },
  { term: 'Transfer', definition: 'A custody move between two sites in three steps: dispatch from origin, in transit, receive at destination. The middle step is a real state, not a gap.' },
  { term: 'In transit out', definition: 'Units dispatched from this site and not yet received anywhere. Location scoped to the origin. Not deployable here.' },
  { term: 'In transit in', definition: 'Units dispatched to this site and not yet received here. Location scoped to the destination. Not deployable here either. The same units appear in both buckets, and the two are never merged into one figure.' },
  { term: 'Deployable today', definition: 'What a site can actually hand to somebody now.', formula: 'Deployable today = units at custody state 0110 at that site. Units at 0170 are excluded from both ends of their journey.' },
  { term: 'Age in transit', definition: 'Days since the dispatch movement row was written, sorted longest first, shown in grey with its word alias.', formula: 'Age in transit = today minus the dispatched date' },
  { term: 'Overdue in transit', definition: 'Not defined in this system. Nothing captured at dispatch could produce an expected arrival date, so there is no expected arrival column and no flag derived from elapsed time. The age at which a transfer counts as overdue is not set anywhere and no owner has been named for setting it, so no number is chosen here and no owner is named.' },
  { term: 'Loss in transit', definition: 'The in transit bucket\u2019s own exception, declared by a named person against a specific transfer with what the courier said and what evidence exists. Never inferred from age. It sits on neither the sender\u2019s register nor the destination\u2019s stock, and the units stay at custody state 0170 with the declaration recorded against them.' },
  { term: 'Discrepancy on receipt', definition: 'A difference between what the manifest says was dispatched and what the receiving operator physically confirmed. Every unit is answered one at a time, and there is no accept the manifest action, because accepting the manifest is how a missing unit becomes invisible. An unaccounted unit stays at custody state 0170 until somebody declares a loss.' },
  { term: 'State codes are four digits', definition: 'The first two digits name the flow, the last two name the state inside it. Flows: 01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. A code is always written in full, never as a bare two digit number.' },
  { term: 'Custody states, flow 01', definition: '0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0150 In repair. 0160 Reserved for an upcoming hire. 0170 In transit between cities. 0180 Pending retrieval. 0190 Pending inspection. Stored as the four digit value, shown as an editable word alias.' },
  { term: 'Request states, flow 02', definition: '0205 Draft. 0210 Submitted. 0220 Manager approval pending. 0225 Security approval pending. 0230 Pool check. 0240 Finance approval pending. 0250 Executing. 0260 Issued. 0270 PO raised. 0280 Rejected. 0285 Cancelled. 0290 Expired. Every transfer on this screen was raised against a request at 0260 issued.' },
  { term: 'Transfer states, flow 04', definition: 'The transfer lifecycle has its own band, 04. Its individual state numbers are not yet assigned by the pack, so this screen shows the word alias and the band only: raised, in transit, received, received with discrepancy, loss declared. ' + NLW + ' No custody code is ever borrowed for one of them: a transfer in flight is not 0130, because 0130 means issued to a location.' },
  { term: 'The loaner trap', definition: 'A loaner in a person\u2019s hands is custody state 0120, not 0140, because 0140 is where a loaner sits while nobody holds it. A loan and a permanent issue both land in 0120, so state alone cannot tell them apart: the loan is marked by the movement kind on the movement row that moved the asset into 0120, and the return by date lives on that same movement row. Nothing on this screen keys on 0140.' },
  { term: 'Superseding row', definition: 'Nothing is edited in place. A correction against an existing record is a new row that supersedes the prior one, and the corrections screen owns that write. Writing off a lost unit takes that shape.' },
  { term: 'Below spec bar', definition: 'Minimum spec bar POL-SPEC-01: 16 GB RAM and 256 GB storage on a laptop. A unit below the bar carries a grey word alias, because being old is a fact and not a fault, and it can still be transferred.' },
  { term: 'Actual and committed', definition: 'An invoice paid is actual. A courier booking not yet invoiced is committed. The two are shown separately and never summed, and neither is a purchase cost. Book value is not purchase cost.' }
];

class S17TransfersAndInTransit extends DCLogic {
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
                <__DS.TopBar title={"Transfers and in transit"} subtitle={R(v," topSub ")} actions={R(v," topActions ")} />
              </div>
              {"\n\n    "}
              <main style={{"flex":"1","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={"In transit is two buckets, never one figure"} subtitle={R(v," bucketSub ")}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(430px, 1.25fr) minmax(300px, 0.85fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"overflowX":"auto"}}>
                          {"\n              "}
                          <div style={S(R(v," bucketHeadStyle "))}>
                            {"\n                "}
                            {Arr(R(v," bucketColumns ")).map((__it, __i) => { const v15 = { ...v, "c": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                  {T(v15," c ")}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," bucketRows ")).map((__it, __i) => { const v14 = { ...v, "b": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={S(R(v14," b.rowStyle "))}>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                    {T(v14," b.site ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," b.city ")}
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," b.deployable ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {"Custody state 0110, available central stock"}
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," b.outbound ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," b.outboundNote ")}
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," b.inbound ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," b.inboundNote ")}
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," b.deployableToday ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," b.deployableNote ")}
                                  </div>
                                  {"\n                  "}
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
                          {T(v," bucketFoot ")}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Why two buckets and not one"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"Stock in transit is neither deployable at the origin nor at the destination. Merging the two into a single in transit figure hides which site cannot deploy it, and every site would then read the same number as if it were theirs. In transit out belongs to the origin, in transit in belongs to the destination, and the same units appear in both because they left one place and have not arrived at the other."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-md)"}}>
                          {"Custody sits at 0170 in transit between cities for the whole middle step. The middle step is a real state, not a gap between two events. Nothing is at 0110 available central stock while it is on a courier."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                          {"Book value of units at custody state 0170 across these four sites, actual: "}
                          {T(v," transitBookValue ")}
                          {". Committed transport cost on open courier bookings, 3 bookings not yet invoiced: "}
                          {T(v," transitCommitted ")}
                          {". The two are never summed, and neither is a purchase cost. "}
                          <a href={"#"}>
                            {"Evidence: 11 purchase records, 3 courier bookings"}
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
                  <__DS.Card title={"Transfers in flight"} subtitle={R(v," listSub ")} flush={R(v," true ")}>
                    {"\n        "}
                    <div style={{"padding":"0 var(--space-xl)"}}>
                      {"\n          "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Tabs tabs={R(v," scopeTabs ")} active={R(v," scopeKey ")} onSelect={R(v," onScope ")} />
                      </div>
                      {"\n        "}
                    </div>
                    {"\n        "}
                    <div style={{"overflowX":"auto","padding":"var(--space-md) var(--space-xl) var(--space-xl)"}}>
                      {"\n          "}
                      <div style={S(R(v," listHeadStyle "))}>
                        {"\n            "}
                        {Arr(R(v," listColumns ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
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
                      {Arr(R(v," listRows ")).map((__it, __i) => { const v12 = { ...v, "t": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div onClick={R(v12," t.onClick ")} style={S(R(v12," t.rowStyle "))}>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," t.ref ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," t.raisedLine ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {T(v12," t.origin ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Dispatched by "}
                                {T(v12," t.dispatcher ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {T(v12," t.destination ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," t.receiverLine ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," t.courierRef ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," t.courier ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," t.units ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," t.unitsNote ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," t.dispatchedOn ")}
                              </div>
                              {"\n                "}
                              <div style={S(R(v12," t.ageStyle "))}>
                                {T(v12," t.age ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," t.ageWord ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," t.stateTone ")} dot={R(v12," true ")}>
                                  {T(v12," t.stateWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                {T(v12," t.codeLine ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                {T(v12," t.custodyLine ")}
                              </div>
                              {"\n                "}
                              {R(v12," t.hasIssue ") ? (<>
                                {"\n                  "}
                                <div style={{"font":"var(--font-weight-semibold) var(--text-xs)/var(--leading-snug) var(--font-brand)","color":"var(--text-danger)","marginTop":"2px"}}>
                                  {T(v12," t.issue ")}
                                </div>
                                {"\n                "}
                              </>) : null}
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n          "}
                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                        {T(v," listFoot ")}
                      </div>
                      {"\n        "}
                    </div>
                    {"\n      "}
                  </__DS.Card>
                </div>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={"Age in transit, and the threshold this system does not have"} subtitle={R(v," ageSub ")}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(360px, 1fr) minmax(300px, 0.9fr) minmax(280px, 0.8fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Days since dispatch, longest first"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                          {"\n              "}
                          {Arr(R(v," ageBars ")).map((__it, __i) => { const v14 = { ...v, "a": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," a.ref ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"marginLeft":"auto","font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," a.label ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={S(R(v14," a.trackStyle "))}>
                                  {"\n                    "}
                                  <div style={S(R(v14," a.fillStyle "))} />
                                  {"\n                  "}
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
                          {"Title: age in transit by transfer, cycle to date. Legend: one grey bar per open transfer, length is days since dispatch, all bars the same colour because no band on this chart means anything yet. Source: dispatch movement rows, read 23 August 2026, 09:40 IST."}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"border":"2px solid var(--border-strong)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"There is no overdue in transit on this screen"}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                            {"Nothing is captured at dispatch that could produce an expected arrival date, so there is no expected arrival column here and no flag derived from elapsed time. The age at which a transfer counts as overdue is not set anywhere in this system, and no owner has been named for setting it. So age is shown as a fact in grey, sorted longest first, and the reader decides what to do about the top of that list."}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                            {"A number picked here would look like policy and be a guess. An old transfer is a fact, not a fault, so nothing in this card is red."}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Loss in transit, the one exception that is red"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"Loss in transit is declared by a named person against a specific transfer, with what the courier said and what evidence exists. It is never inferred from age, because a slow courier and a lost consignment are different facts and only one of them needs somebody to act."}
                        </div>
                        {"\n            "}
                        <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-md)","overflow":"hidden"}}>
                          {"\n              "}
                          {Arr(R(v," losses ")).map((__it, __i) => { const v14 = { ...v, "l": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                {"\n                  "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," l.ref ")}
                                  </span>
                                  {"\n                    "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Badge tone={"danger"} dot={R(v14," true ")}>
                                      {T(v14," l.word ")}
                                    </__DS.Badge>
                                  </div>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"2px"}}>
                                  {T(v14," l.line ")}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                  {T(v14," l.declaredLine ")}
                                </div>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                  {T(v14," l.custodyLine ")}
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
                          {"A declared loss sits on neither the sender's register nor the destination's stock. It stays in the in transit bucket at custody state 0170 with the loss recorded against it, because writing it off is a supersession the corrections screen owns."}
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
                        {R(v," isCreate ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Step one, units from Metro Central hub stock at custody state 0110"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," pickable ")).map((__it, __i) => { const v17 = { ...v, "u": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div onClick={R(v17," u.onClick ")} style={S(R(v17," u.rowStyle "))}>
                                      {"\n                        "}
                                      <div style={S(R(v17," u.boxStyle "))}>
                                        {"\n                          "}
                                        {R(v17," u.picked ") ? (<>
                                          {"\n                            "}
                                          <div className="sc-host-x" style={{ display: "contents" }}>
                                            <__DS.Icon name={"check"} size={R(v17," 12 ")} />
                                          </div>
                                          {"\n                          "}
                                        </>) : null}
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                          {T(v17," u.tag ")}
                                          {", "}
                                          {T(v17," u.model ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," u.idLine ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," u.note ")}
                                        </div>
                                        {"\n                          "}
                                        {R(v17," u.belowSpec ") ? (<>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)","marginTop":"2px"}}>
                                            {T(v17," u.belowSpecWord ")}
                                          </div>
                                          {"\n                          "}
                                        </>) : null}
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," u.badgeTone ")}>
                                            {T(v17," u.badgeWord ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {"Custody state 0110"}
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
                                {T(v," pickNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Step two, destination"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," destinations ")).map((__it, __i) => { const v17 = { ...v, "d": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," d.onClick ")} style={S(R(v17," d.style "))}>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                        {T(v17," d.site ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v17," d.note ")}
                                      </div>
                                      {"\n                      "}
                                    </button>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {"The receiving operator at each site is already known from the site record, so it is shown rather than asked for. There is no expected arrival field, because nothing captured at dispatch could fill one honestly."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"Step three, courier reference"} hint={"The one fact only the person at the counter has. Everything else on this dispatch is already held."} value={R(v," courierRef ")} onChange={R(v," onCourierRef ")} placeholder={"Consignment number from the courier receipt"} />
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," courierChoices ")).map((__it, __i) => { const v17 = { ...v, "c": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," c.onClick ")} style={S(R(v17," c.style "))}>
                                      {T(v17," c.label ")}
                                    </button>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {"Courier picked from the three the sites use. No promised date is captured, because none of the three gives one for this lane."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"What the dispatch will write"}
                              </div>
                              {"\n                  "}
                              <div style={S(R(v," boxStyle "))}>
                                {"\n                    "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                  {"\n                      "}
                                  {Arr(R(v," dispatchEffects ")).map((__it, __i) => { const v18 = { ...v, "e": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                        "}
                                      <div style={{"display":"grid","gridTemplateColumns":"10px minmax(0, 1fr)","gap":"var(--space-sm)"}}>
                                        {"\n                          "}
                                        <div style={S(R(v18," e.dotStyle "))} />
                                        {"\n                          "}
                                        <div>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                            {T(v18," e.label ")}
                                          </div>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                            {T(v18," e.note ")}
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
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence for the movement row"} hint={"Optional. Anything the manifest and the courier receipt do not already say."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," createNote ")} onChange={R(v," onCreateNote ")} placeholder={"Anything worth knowing at handover"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," createBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," createBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," createHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isReceive ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Inbound worklist at Delhi, Northside lab"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," inbound ")).map((__it, __i) => { const v17 = { ...v, "i": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div onClick={R(v17," i.onClick ")} style={S(R(v17," i.rowStyle "))}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," i.ref ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                          {T(v17," i.line ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {T(v17," i.meta ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right","maxWidth":"180px"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," i.tone ")} dot={R(v17," true ")}>
                                            {T(v17," i.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                          {T(v17," i.codeLine ")}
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
                                {"This list is why the screen exists apart from the register. The receiving operator works it top to bottom, and until a row is received its units are in transit in at Northside and deployable at neither end."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Confirm what physically arrived against the dispatch manifest, "}
                                {T(v," receiveSel.ref ")}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," manifest ")).map((__it, __i) => { const v17 = { ...v, "m": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                        {"\n                          "}
                                        <div style={{"minWidth":"0","flex":"1"}}>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                            {T(v17," m.tag ")}
                                            {", "}
                                            {T(v17," m.model ")}
                                          </div>
                                          {"\n                            "}
                                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                            {T(v17," m.idLine ")}
                                          </div>
                                          {"\n                          "}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"flex":"none","display":"flex","gap":"var(--space-2xs)"}}>
                                          {"\n                            "}
                                          {Arr(R(v17," m.options ")).map((__it, __i) => { const v22 = { ...v17, "o": __it, $index: __i }; return (
                                            <React.Fragment key={__i}>
                                              {"\n                              "}
                                              <button onClick={R(v22," o.onClick ")} style={S(R(v22," o.style "))}>
                                                {T(v22," o.label ")}
                                              </button>
                                              {"\n                            "}
                                            </React.Fragment>
                                          ) })}
                                          {"\n                          "}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      {R(v17," m.hasVerdict ") ? (<>
                                        {"\n                          "}
                                        <div style={S(R(v17," m.verdictStyle "))}>
                                          {T(v17," m.verdictLine ")}
                                        </div>
                                        {"\n                        "}
                                      </>) : null}
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {"Every unit is answered one at a time. There is no accept the manifest button, because a receipt that accepts what was dispatched rather than what arrived is how a missing unit becomes invisible."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={S(R(v," boxStyle "))}>
                                {"\n                    "}
                                <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {T(v," reconcile.title ")}
                                </div>
                                {"\n                    "}
                                <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                  {T(v," reconcile.line ")}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr 1fr","gap":"var(--space-md)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                                  {"\n                      "}
                                  {Arr(R(v," reconcile.counts ")).map((__it, __i) => { const v18 = { ...v, "c": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                        "}
                                      <div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {T(v18," c.label ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={S(R(v18," c.valueStyle "))}>
                                          {T(v18," c.value ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                      "}
                                    </React.Fragment>
                                  ) })}
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence for the receipt"} hint={R(v," receiveNoteHint ")} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," receiveNote ")} onChange={R(v," onReceiveNote ")} placeholder={"Condition of the carton, and who handed it over"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," receiveBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," receiveBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," receiveHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isLoss ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div style={{"border":"2px solid var(--border-strong)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                              {"\n                  "}
                              <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"A loss is declared by a person, never inferred by the system"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {"Nothing here turns into a loss because time passed. Somebody names the transfer, says what the courier told them, and attaches what evidence exists. That is a judgement with a name on it, and it is the only thing on this screen that makes a transfer red."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Declare against which transfer"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," lossCandidates ")).map((__it, __i) => { const v17 = { ...v, "c": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," c.onClick ")} style={S(R(v17," c.style "))}>
                                      {"\n                        "}
                                      <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," c.ref ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"marginLeft":"auto","font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," c.age ")}
                                        </span>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"2px"}}>
                                        {T(v17," c.line ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                        {T(v17," c.courierLine ")}
                                      </div>
                                      {"\n                      "}
                                    </button>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {"Age is shown because it is a fact you may want while you decide. It is not the reason for the decision, and none of these three is flagged by the system."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"What the courier says, on the record"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," lossGrounds ")).map((__it, __i) => { const v17 = { ...v, "g": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," g.onClick ")} style={S(R(v17," g.style "))}>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                        {T(v17," g.label ")}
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
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence, in your words"} hint={"Required. The transfer, the units, the courier reference, the dispatcher and the dates are all already held. Your account of what happened is not."} multiline={R(v," true ")} rows={R(v," 3 ")} value={R(v," lossNote ")} onChange={R(v," onLossNote ")} placeholder={"What you were told, by whom, and when"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," lossBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," lossBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {"A declared loss stays at custody state 0170 in transit between cities with the declaration recorded against it. It does not return to the sender's register and it does not land in the destination's stock, because it is in neither place. Writing the units off is a supersession against existing records, and the corrections screen owns that write."}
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
                          <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div style={{"font":"var(--type-label)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {T(v," sel.ref ")}
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={R(v," sel.tone ")} dot={R(v," true ")}>
                                {T(v," sel.stateWord ")}
                              </__DS.Badge>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"2px"}}>
                            {T(v," sel.line ")}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                            {T(v," sel.codeLine ")}
                          </div>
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

  state = { scope: null, mode: null, sel: 'TRF-2026-0171', picked: {}, dest: '', courier: '', courierRef: '', createNote: '',
    receiveSel: 'TRF-2026-0182', verdicts: {}, receiveNote: '', lossSel: 'TRF-2026-0171', lossGround: '', lossNote: '', search: '' };

  get scope() { return this.state.scope || this.props.defaultScope || 'all'; }
  get mode() { return this.state.mode || this.props.defaultMode || 'create'; }

  choice(on) {
    return {
      width: '100%', textAlign: 'left', cursor: 'pointer',
      padding: 'var(--space-md)', borderRadius: 'var(--radius-control)',
      background: on ? 'var(--surface-accent-soft)' : 'var(--surface-card)',
      border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
      font: 'var(--type-body-sm)', color: 'var(--text-body)'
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
  smallBtn(on) {
    return {
      cursor: 'pointer', padding: '4px var(--space-sm)', borderRadius: 'var(--radius-xs)',
      background: on ? 'var(--surface-accent-soft)' : 'var(--surface-card)',
      border: '1px solid ' + (on ? 'var(--border-accent)' : 'var(--border-default)'),
      font: 'var(--type-caption)', fontWeight: on ? 'var(--font-weight-semibold)' : 'var(--font-weight-regular)',
      color: on ? 'var(--text-heading)' : 'var(--text-body)', whiteSpace: 'nowrap'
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
    const scope = this.scope;
    const mode = this.mode;

    const open = TRANSFERS.filter(t => t.received !== true);
    const shown = TRANSFERS.filter(t => {
      if (scope === 'all') return true;
      if (scope === 'out') return t.scope === 'out' && t.received !== true;
      if (scope === 'in') return t.scope === 'in' && t.received !== true;
      return t.received === true || t.declaredLoss === true;
    }).slice().sort((a, b) => (b.ageDays === null ? -1 : b.ageDays) - (a.ageDays === null ? -1 : a.ageDays));

    const sel = TRANSFERS.find(t => t.id === this.state.sel) || TRANSFERS[0];
    const receiveSel = TRANSFERS.find(t => t.id === this.state.receiveSel) || TRANSFERS[3];
    const lossSel = TRANSFERS.find(t => t.id === this.state.lossSel) || TRANSFERS[0];

    const listGrid = '156px 168px 168px 148px 104px 116px 176px';
    const bucketGrid = '162px 128px 132px 130px 132px';

    const pickedTags = Object.keys(this.state.picked).filter(k => this.state.picked[k] === true);
    const createBlocked = pickedTags.length === 0 || !this.state.dest || !this.state.courier || this.state.courierRef.trim().length < 4;
    const destName = (DESTINATIONS.find(d => d.key === this.state.dest) || {}).site || '';

    const manifest = MANIFESTS[receiveSel.id] || MANIFESTS['TRF-2026-0182'];
    const verdicts = this.state.verdicts;
    const answered = manifest.filter(m => typeof verdicts[m.tag] === 'string');
    const arrived = manifest.filter(m => verdicts[m.tag] === 'arrived');
    const notArrived = manifest.filter(m => verdicts[m.tag] === 'notArrived');
    const wrong = manifest.filter(m => verdicts[m.tag] === 'notOnManifest');
    const allAnswered = answered.length === manifest.length;
    const hasDiscrepancy = notArrived.length > 0 || wrong.length > 0;
    const receiveBlocked = !allAnswered || (hasDiscrepancy && this.state.receiveNote.trim().length < 4);

    const lossBlocked = !this.state.lossGround || this.state.lossNote.trim().length < 4;

    const maxAge = 21;
    const ageBars = open.slice().sort((a, b) => b.ageDays - a.ageDays).map(t => ({
      ref: t.ref, label: t.ageDays + ' days since dispatch',
      trackStyle: { height: '10px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-inset)', overflow: 'hidden', marginTop: '2px' },
      fillStyle: { height: '10px', width: Math.round(t.ageDays / maxAge * 100) + '%', background: 'var(--border-strong)', borderRadius: 'var(--radius-pill)' }
    }));

    let log, logSubject;
    if (mode === 'receive') { log = receiveSel.log; logSubject = receiveSel.ref + ', inbound at Delhi, Northside lab'; }
    else if (mode === 'loss') { log = lossSel.log; logSubject = lossSel.ref + ', the transfer a loss would be declared against'; }
    else { log = sel.log; logSubject = sel.ref + ', ' + sel.origin + ' to ' + sel.destination; }

    return {
      noop: () => {},
      railGroups: RAIL_GROUPS,
      railActive: 'transfers',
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
        if (DS.Button) parts.push(React.createElement(DS.Button, { key: 'c', variant: 'primary', size: 'sm', icon: 'add_circle', onClick: () => this.setState({ mode: 'create' }) }, 'Create a transfer'));
        if (DS.ExportMenu) parts.push(React.createElement(DS.ExportMenu, { key: 'e', onExport: () => {}, size: 'sm', align: 'right', label: 'Export' }));
        return parts.length ? React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' } }, parts) : null;
      })(),
      searchValue: this.state.search,
      onSearch: e => this.setState({ search: e.target.value }),
      topSub: 'Four sites, as at 23 August 2026',

      bucketSub: 'Slice: the four sites that have a transfer open today, as at 23 August 2026, 09:40 IST. Per site figures only: no fleet total is shown, the fleet count is unverified.',
      bucketColumns: ['Site', 'Deployable now', 'In transit out', 'In transit in', 'Deployable today'],
      bucketHeadStyle: { display: 'grid', gridTemplateColumns: bucketGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', minWidth: '690px' },
      bucketRows: BUCKETS.map(b => ({
        site: b.site, city: b.city,
        deployable: String(b.deployable),
        outbound: String(b.outbound), outboundNote: b.outboundNote,
        inbound: String(b.inbound), inboundNote: b.inboundNote,
        deployableToday: b.deployable + ' of ' + (b.deployable + b.inbound) + ' on site or coming',
        deployableNote: b.inbound > 0
          ? b.inbound + ' inbound cannot be deployed here until they are received.'
          : 'Nothing inbound, so nothing waiting to be received here.',
        rowStyle: { display: 'grid', gridTemplateColumns: bucketGrid, gap: 'var(--space-sm)', minWidth: '690px', alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', borderBottom: '1px solid var(--border-subtle)' }
      })),
      bucketFoot: 'In transit out and in transit in are counted at different sites, so they are not added together and no total in transit figure appears anywhere on this screen. A unit on the Metro Central to Northside lane is in Metro Central\u2019s out bucket and in Northside\u2019s in bucket at the same time, and deployable in neither.',
      transitBookValue: money(11640000),
      transitCommitted: money(184000),

      listSub: 'Open transfers plus those closed in the last 14 days, sorted by age in transit, longest first. As at 23 August 2026, 09:40 IST. There is no expected arrival column, because nothing captured at dispatch could fill one.',
      scopeTabs: [
        { id: 'all', label: 'All lanes', count: TRANSFERS.length },
        { id: 'out', label: 'In transit out of Bengaluru', count: TRANSFERS.filter(t => t.scope === 'out' && t.received !== true).length },
        { id: 'in', label: 'In transit in to a destination', count: TRANSFERS.filter(t => t.scope === 'in' && t.received !== true).length },
        { id: 'closed', label: 'Received or loss declared', count: TRANSFERS.filter(t => t.received === true || t.declaredLoss === true).length }
      ],
      scopeKey: scope,
      onScope: k => this.setState({ scope: k }),
      listColumns: ['Transfer', 'Origin', 'Destination', 'Courier reference', 'Units', 'Dispatched, and age', 'Transfer state'],
      listHeadStyle: { display: 'grid', gridTemplateColumns: listGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', borderLeft: '3px solid transparent', minWidth: '1030px' },
      listRows: shown.map(t => ({
        ref: t.ref, raisedLine: t.raisedLine, origin: t.origin, destination: t.destination,
        dispatcher: t.dispatcher, receiverLine: t.receiverLine,
        courierRef: t.courierRef, courier: t.courier, units: t.units, unitsNote: t.unitsNote,
        dispatchedOn: t.dispatchedOn,
        age: t.ageDays === null ? 'Closed' : t.ageDays + ' days',
        ageWord: t.ageDays === null ? 'Received 18 Aug, no longer in transit' : 'Age in transit, no threshold set',
        ageStyle: { font: 'var(--type-body-sm)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--text-heading)', fontVariantNumeric: 'tabular-nums' },
        stateWord: t.stateWord, stateTone: t.stateTone,
        codeLine: FLOW04,
        custodyLine: t.custodyLine,
        hasIssue: typeof t.issue === 'string', issue: t.issue || '',
        onClick: () => this.setState({ sel: t.id }),
        rowStyle: {
          display: 'grid', gridTemplateColumns: listGrid, gap: 'var(--space-sm)', minWidth: '1030px',
          alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', cursor: 'pointer',
          borderBottom: '1px solid var(--border-subtle)',
          background: t.id === sel.id ? 'var(--surface-inset)' : 'transparent',
          borderLeft: '3px solid ' + (t.id === sel.id ? 'var(--border-accent)' : 'transparent')
        }
      })),
      listFoot: 'One transfer is red on this list: TRF-2026-0166, where a person declared a loss in transit on 20 August with the courier\u2019s written statement attached. Nothing else here is red, including the 18 day transfer at the top, because an old transfer is a fact and there is no threshold in this system that would make it a fault. In transit and received with discrepancy are grey with their word aliases: one is waiting, the other is a recorded difference somebody already handled. Transfer states show the word alias and the band only, never a state number.',

      ageSub: 'Six open transfers, days since dispatch, as at 23 August 2026, 09:40 IST.',
      ageBars: ageBars,
      losses: [{
        ref: 'TRF-2026-0166',
        word: 'Loss declared',
        line: '1 laptop, Bengaluru Metro Central hub to Noida Central hub, courier reference DL-77120445.',
        declaredLine: 'Declared 20 Aug 2026, 09:15 IST by Meera Raghavan. Ground: the courier stated in writing that the consignment cannot be traced past the Bengaluru sorting hub. Statement attached.',
        custodyLine: 'Unit stays at custody state 0170, in transit between cities. Transfer state, word alias only: loss declared. ' + NLW
      }],

      paneTitle: mode === 'create' ? 'Create a transfer' : (mode === 'receive' ? 'Receive at destination' : 'Declare a loss in transit'),
      paneSub: mode === 'create'
        ? 'Three things are asked: which units, which destination, and the courier reference. Everything else is already held.'
        : (mode === 'receive'
          ? 'Northside lab, Delhi. Confirm what physically arrived against what was dispatched, one unit at a time.'
          : 'A judgement with a name on it. Nothing here is inferred from how long a transfer has been in transit.'),
      modes: [
        { key: 'create', label: 'Create a transfer' },
        { key: 'receive', label: 'Receive at destination' },
        { key: 'loss', label: 'Declare a loss in transit' }
      ].map(m => ({ label: m.label, onClick: () => this.setState({ mode: m.key }), style: this.tab(mode === m.key) })),
      isCreate: mode === 'create',
      isReceive: mode === 'receive',
      isLoss: mode === 'loss',

      pickable: STOCK.map(u => {
        const on = this.state.picked[u.tag] === true;
        return Object.assign({}, u, {
          picked: on,
          badgeWord: on ? 'Picked' : u.word,
          badgeTone: on ? 'neutral' : u.tone,
          belowSpec: u.belowSpec === true, belowSpecWord: u.belowSpecWord || '',
          onClick: () => this.setState(s => ({ picked: Object.assign({}, s.picked, { [u.tag]: !s.picked[u.tag] }) })),
          rowStyle: { display: 'flex', alignItems: 'flex-start', gap: 'var(--space-sm)', padding: 'var(--space-md)', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer', background: on ? 'var(--surface-inset)' : 'transparent' },
          boxStyle: { width: '16px', height: '16px', flex: 'none', marginTop: '2px', borderRadius: 'var(--radius-xs)', background: on ? 'var(--accent)' : 'transparent', border: '1px solid ' + (on ? 'var(--accent)' : 'var(--border-strong)'), display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-on-accent)' }
        });
      }),
      pickNote: '4 units at custody state 0110 available central stock at Metro Central hub. ' + pickedTags.length + ' picked. Dispatching moves each one to 0170 in transit between cities, and from that moment Metro Central cannot deploy it and the destination cannot either.',
      destinations: DESTINATIONS.map(d => ({
        site: d.site, note: d.note,
        onClick: () => this.setState({ dest: d.key }),
        style: Object.assign({}, this.choice(this.state.dest === d.key), { width: 'auto', minWidth: '220px' })
      })),
      courierRef: this.state.courierRef,
      onCourierRef: e => this.setState({ courierRef: e.target.value }),
      courierChoices: COURIERS.map(c => ({
        label: c, onClick: () => this.setState({ courier: c }), style: this.smallBtn(this.state.courier === c)
      })),
      dispatchEffects: [
        { label: pickedTags.length > 0 ? pickedTags.length + ' units move from custody state 0110 to 0170' : 'Units move from custody state 0110 to 0170', note: 'One movement row per unit, carrying the transfer reference, the courier reference and the dispatcher. Append only.', tone: 'grey' },
        { label: 'Metro Central hub deployable count drops by the same number', note: 'The units leave the origin\u2019s deployable figure the moment they are dispatched, not when they arrive.', tone: 'grey' },
        { label: destName ? 'In transit in appears at ' + destName : 'In transit in appears at the destination', note: 'On the destination\u2019s inbound worklist immediately. It is not added to their deployable stock, because it is not there yet.', tone: 'grey' },
        { label: 'No expected arrival is written, because none is captured', note: 'Age in transit starts counting from today. There is no threshold in this system that would turn that age into an overdue flag.', tone: 'grey' }
      ].map(e => Object.assign({}, e, { dotStyle: this.dot(e.tone) })),
      boxStyle: { border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', padding: 'var(--space-lg)', background: 'var(--surface-inset)', marginTop: 'var(--space-sm)' },
      createNote: this.state.createNote,
      onCreateNote: e => this.setState({ createNote: e.target.value }),
      createBlocked: createBlocked,
      createBtnLabel: pickedTags.length === 0
        ? 'Dispatch, pick units from stock first'
        : (!this.state.dest ? 'Dispatch, pick a destination' : (!this.state.courier ? 'Dispatch, pick a courier' : (this.state.courierRef.trim().length < 4 ? 'Dispatch, enter the courier reference' : 'Dispatch ' + pickedTags.length + ' units to ' + destName))),
      createHint: createBlocked
        ? 'The courier reference is the only thing typed in this flow, because it is the only fact the system could not already have.'
        : 'Writes one dispatch movement row per unit and puts the transfer on the destination\u2019s inbound worklist. Nothing arrives until the receiving operator confirms it unit by unit.',

      inbound: TRANSFERS.filter(t => t.destination === 'Delhi, Northside lab').map(t => ({
        ref: t.ref,
        line: t.units + ' from ' + t.origin,
        meta: 'Dispatched ' + t.dispatchedOn + (t.ageDays === null ? ', received 18 Aug 2026' : ', ' + t.ageDays + ' days in transit') + '. Courier reference ' + t.courierRef + '.',
        word: t.stateWord, tone: t.stateTone, codeLine: FLOW04,
        onClick: () => t.received === true ? this.setState({ sel: t.id }) : this.setState({ receiveSel: t.id, verdicts: {}, receiveNote: '' }),
        rowStyle: this.listRow(t.id === receiveSel.id)
      })),
      receiveSel: receiveSel,
      manifest: manifest.map(m => Object.assign({}, m, {
        options: [
          { key: 'arrived', label: 'Arrived' },
          { key: 'notArrived', label: 'Not in the carton' },
          { key: 'notOnManifest', label: 'Arrived damaged' }
        ].map(o => ({
          label: o.label,
          onClick: () => this.setState(s => ({ verdicts: Object.assign({}, s.verdicts, { [m.tag]: o.key }) })),
          style: this.smallBtn(verdicts[m.tag] === o.key)
        })),
        hasVerdict: typeof verdicts[m.tag] === 'string',
        verdictLine: verdicts[m.tag] === 'arrived'
          ? 'Confirmed physically present. This unit moves to custody state 0110 available central stock at Northside lab on receipt.'
          : (verdicts[m.tag] === 'notArrived'
            ? 'On the manifest, not in the carton. A discrepancy is recorded and this unit stays at custody state 0170 until somebody declares a loss. The manifest is not accepted for it.'
            : (verdicts[m.tag] === 'notOnManifest'
              ? 'Arrived with visible damage. A discrepancy is recorded, the unit moves to custody state 0190 pending inspection at Northside lab, and the returns screen owns the grade.'
              : '')),
        verdictStyle: {
          font: 'var(--type-caption)', color: 'var(--text-muted)', marginTop: 'var(--space-sm)',
          paddingTop: 'var(--space-2xs)', borderTop: '1px solid var(--border-subtle)'
        }
      })),
      reconcile: {
        title: allAnswered ? 'Dispatched ' + manifest.length + ', answered ' + answered.length : 'Answer every unit before the receipt can be written',
        line: allAnswered
          ? (hasDiscrepancy
            ? 'The counts differ, so the receipt records a discrepancy rather than accepting the manifest. Nothing is silently written off, and nothing is assumed to have arrived.'
            : 'Every unit on the manifest was confirmed physically present, so the receipt matches the dispatch with no discrepancy to record.')
          : 'A receipt covering ' + answered.length + ' of ' + manifest.length + ' units would be a receipt for a carton nobody finished opening. There is no accept all action here.',
        counts: [
          { label: 'Dispatched on the manifest', value: String(manifest.length), tone: 'grey' },
          { label: 'Confirmed physically present', value: String(arrived.length), tone: arrived.length > 0 ? 'green' : 'grey' },
          { label: 'Discrepancies recorded', value: String(notArrived.length + wrong.length), tone: 'grey' }
        ].map(c => Object.assign({}, c, {
          valueStyle: {
            font: 'var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)',
            fontVariantNumeric: 'tabular-nums',
            color: c.tone === 'green' ? 'var(--text-success)' : 'var(--text-heading)'
          }
        }))
      },
      receiveNote: this.state.receiveNote,
      onReceiveNote: e => this.setState({ receiveNote: e.target.value }),
      receiveNoteHint: hasDiscrepancy
        ? 'Required, because a discrepancy is recorded. What the carton looked like and who handed it over is the part no record holds.'
        : 'Optional. The manifest, the courier reference and the dispatcher are all already held.',
      receiveBlocked: receiveBlocked,
      receiveBtnLabel: !allAnswered
        ? 'Write the receipt, answer all ' + manifest.length + ' units first'
        : (hasDiscrepancy
          ? (this.state.receiveNote.trim().length < 4 ? 'Write the receipt, one sentence first' : 'Receive ' + arrived.length + ' of ' + manifest.length + ' and record ' + (notArrived.length + wrong.length) + ' discrepancies')
          : 'Receive all ' + manifest.length + ' units at Northside lab'),
      receiveHint: hasDiscrepancy
        ? 'Confirmed units move to custody state 0110 at Northside lab. Units not in the carton stay at 0170 in transit between cities, because they are in neither place, and only a named person can declare a loss on them. A damaged unit lands at 0190 pending inspection.'
        : 'Every confirmed unit moves from custody state 0170 to 0110 available central stock at Northside lab, and only then does it count as deployable there.',

      lossCandidates: open.filter(t => t.declaredLoss !== true).slice(0, 3).map(t => ({
        ref: t.ref, age: t.ageDays + ' days in transit',
        line: t.units + ', ' + t.origin + ' to ' + t.destination,
        courierLine: 'Courier reference ' + t.courierRef + ', ' + t.courier + '. Dispatched by ' + t.dispatcher + ' on ' + t.dispatchedOn + '.',
        onClick: () => this.setState({ lossSel: t.id }),
        style: this.choice(t.id === lossSel.id)
      })),
      lossGrounds: LOSS_GROUNDS.map(g => ({
        label: g.label, note: g.note,
        onClick: () => this.setState({ lossGround: g.key }),
        style: this.choice(this.state.lossGround === g.key)
      })),
      lossNote: this.state.lossNote,
      onLossNote: e => this.setState({ lossNote: e.target.value }),
      lossBlocked: lossBlocked,
      lossBtnLabel: !this.state.lossGround
        ? 'Declare the loss, pick what the courier said first'
        : (this.state.lossNote.trim().length < 4 ? 'Declare the loss, write one sentence first' : 'Declare a loss in transit on ' + lossSel.ref + ', in your name'),

      sel: {
        ref: sel.ref, stateWord: sel.stateWord, tone: sel.stateTone, codeLine: FLOW04,
        line: sel.units + ', ' + sel.origin + ' to ' + sel.destination + '. ' + sel.custodyLine,
        facts: sel.facts.map(f => ({ label: f[0], value: f.length > 1 ? f[1] : '' }))
      },
      codeNotes: [
        { label: 'Custody codes are 01xx and appear in full', note: '0110 available central stock, 0170 in transit between cities, 0190 pending inspection are the three this screen writes. 0120 issued to person, 0130 issued to location, 0140 loaner pool, 0150 in repair, 0160 reserved for an upcoming hire and 0180 pending retrieval exist in the same flow and are not used here.' },
        { label: 'Request codes are 02xx', note: 'Every transfer on this screen was raised against a request at 0260 issued. No transfer is raised from a request still at 0220 manager approval pending or 0240 finance approval pending.' },
        { label: 'Transfer states are flow 04, and carry no number yet', note: 'Raised, in transit, received, received with discrepancy and loss declared are word aliases. The state numbers inside flow 04 are not assigned by the pack. ' + NLW },
        { label: 'No code is ever borrowed across flows', note: 'A transfer in flight is not 0130, because 0130 means the asset is issued to a location and this one is not anywhere yet. A bare two digit number is never printed, because it looks authoritative and carries no evidence of which flow owns it.' }
      ],
      logSubject: logSubject,
      log: log.map(l => ({ event: l[0], when: l[1], actor: l[2], stateLine: l[3], dotStyle: this.dot(l[4]) })),

      definitions: DEFINITIONS,
      definitionNotes: 'Red on this screen means an issue that needs somebody to act, and here that is exactly one thing: TRF-2026-0166, where a person declared a loss in transit. Age in transit is grey however long it is, because this system holds no threshold that would make an old transfer a fault, and inventing one would be inventing policy. In transit is grey with its word alias, because waiting is not an issue. Received with discrepancy is grey, because a difference somebody recorded and handled is the system working. A unit below the spec bar is grey, because being old is a fact and not a fault. Green marks confirmed: a unit physically present on receipt, and a unit that reached custody state 0110 at its destination. No state is carried by colour alone, every code is written as four digits, and any state in flow 04 shows its word alias and its band with no state number at all.',
      definitionSources: 'Movement log, append only, read at 23 August 2026, 09:40 IST. Dispatch movement rows for every age in transit figure. Courier references from Blue Dart, Delhivery and Safexpress consignment receipts, and the written statement attached to the TRF-2026-0166 loss declaration. Requests REQ-2026-00381, 00388, 00392, 00396, 00404, 00410 and 00415, all at request state 0260 issued. Policy POL-SPEC-01 for the spec bar. There is no transit SLA policy record, which is why no expected arrival or overdue figure appears. Per site figures only: no fleet total is printed, the fleet count is unverified.'
    };
  }
}

export default S17TransfersAndInTransit
