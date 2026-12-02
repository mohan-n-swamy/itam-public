// GENERATED from "S19 Loaner Pool.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S19 Loaner Pool"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Button, Card, DefinitionsPanel, Icon, Input, Logo, Meter, NavRail, Tabs, ThemeToggle, TopBar
import './S19LoanerPool.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultCity": "BLR",
  "defaultMode": "issue"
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

const POLICY = {
  maxDays: 14,
  sourceLine: 'Policy record POL-LOAN-02, from the locked PRD section 7.4, loaner pool. Effective 01 April 2026, version 3. Read at 23 August 2026, 09:40 IST.',
  split: [
    { word: 'Working value', label: 'The general loaner window', note: 'What every derivation on this screen caps against today, counted in days from issue.' },
    { word: 'Split pending', label: 'The cap that applies only to substandard units', note: 'The pack records a cap specifically for 8 GB machines and Intel Macs, which are never permanent loaners. It is not recorded separately from the general window yet, so both read as the same number.' },
    { word: 'Split pending', label: 'The day 21 point at which a loan stops being a loan', note: 'The pack records that at day 21 the arrangement is no longer a loan. What it becomes, and what writes that, is not recorded, so nothing on this screen acts on day 21.' }
  ]
};

const CITIES = [
  { key: 'BLR', name: 'Bengaluru', sites: '4 sites, Metro Central hub is the pool store', inPool: 3, macActual: 1, macTarget: 1, winActual: 2, winTarget: 2 },
  { key: 'HYD', name: 'Hyderabad', sites: '2 sites, Techpark lab is the pool store', inPool: 2, macActual: 0, macTarget: 1, winActual: 2, winTarget: 2 },
  { key: 'DEL', name: 'Delhi', sites: '2 sites, Northside lab is the pool store', inPool: 2, macActual: 1, macTarget: 1, winActual: 1, winTarget: 2 },
  { key: 'NOI', name: 'Noida', sites: '1 site, Central hub is the pool store', inPool: 1, macActual: 0, macTarget: 1, winActual: 1, winTarget: 2 }
];

const U = {
  'LNR-BLR-0002': { tag: 'LNR-BLR-0002', model: 'Lenovo ThinkPad L14', idLine: 'SN R8M4N1P7. 2023. 16 GB RAM. 512 GB storage.' },
  'LNR-BLR-0004': { tag: 'LNR-BLR-0004', model: 'Lenovo ThinkPad E14', idLine: 'SN R9L2K7T4. 2022. 8 GB RAM. 256 GB storage.', belowSpec: true, belowSpecWord: 'Below spec bar, 8 GB, never a permanent loaner' },
  'LNR-BLR-0006': { tag: 'LNR-BLR-0006', model: 'Apple MacBook Air M2', idLine: 'SN FVFK9L2Q. 2023. 16 GB RAM. 512 GB storage.' },
  'LNR-BLR-0007': { tag: 'LNR-BLR-0007', model: 'Lenovo ThinkPad L14', idLine: 'SN R9M8P2K1. 2024. 16 GB RAM. 512 GB storage.' },
  'LNR-BLR-0009': { tag: 'LNR-BLR-0009', model: 'Lenovo ThinkPad E14', idLine: 'SN R9P8Q2R5. 2024. 16 GB RAM. 512 GB storage.' },
  'LNR-BLR-0011': { tag: 'LNR-BLR-0011', model: 'Apple MacBook Air M1', idLine: 'SN FVFJ7K1M. 2021. 8 GB RAM. 256 GB storage.', belowSpec: true, belowSpecWord: 'Below spec bar, 8 GB, never a permanent loaner' },
  'LNR-BLR-0013': { tag: 'LNR-BLR-0013', model: 'Lenovo ThinkPad L14', idLine: 'SN R9J1K5N2. 2024. 16 GB RAM. 512 GB storage.' },
  'LNR-BLR-0014': { tag: 'LNR-BLR-0014', model: 'Apple MacBook Pro Intel', idLine: 'SN C02X4471. 2019. 16 GB RAM. 256 GB storage.', belowSpec: true, belowSpecWord: 'Below spec bar, Intel Mac, never a permanent loaner' },
  'LNR-HYD-0001': { tag: 'LNR-HYD-0001', model: 'Lenovo ThinkPad E14', idLine: 'SN R7L4M8P2. 2023. 16 GB RAM. 512 GB storage.' },
  'LNR-HYD-0002': { tag: 'LNR-HYD-0002', model: 'Lenovo ThinkPad L14', idLine: 'SN R7T3U9V1. 2024. 16 GB RAM. 512 GB storage.' },
  'LNR-HYD-0003': { tag: 'LNR-HYD-0003', model: 'Lenovo ThinkPad L14', idLine: 'SN R7N9Q1R5. 2023. 16 GB RAM. 512 GB storage.' },
  'LNR-DEL-0001': { tag: 'LNR-DEL-0001', model: 'Lenovo ThinkPad L14', idLine: 'SN R6W1X4Y8. 2023. 16 GB RAM. 512 GB storage.' },
  'LNR-DEL-0002': { tag: 'LNR-DEL-0002', model: 'Apple MacBook Air M2', idLine: 'SN FVFL2M4P. 2024. 16 GB RAM. 512 GB storage.' },
  'LNR-DEL-0003': { tag: 'LNR-DEL-0003', model: 'Lenovo ThinkPad E14', idLine: 'SN R7Z5A2B6. 2024. 16 GB RAM. 512 GB storage.' },
  'LNR-DEL-0005': { tag: 'LNR-DEL-0005', model: 'Apple MacBook Air M2', idLine: 'SN FVFN3P8R. 2024. 16 GB RAM. 512 GB storage.' },
  'LNR-NOI-0002': { tag: 'LNR-NOI-0002', model: 'Lenovo ThinkPad L14', idLine: 'SN R8C7D3E9. 2022. 8 GB RAM. 256 GB storage.', belowSpec: true, belowSpecWord: 'Below spec bar, 8 GB, never a permanent loaner' },
  'LNR-NOI-0003': { tag: 'LNR-NOI-0003', model: 'Lenovo ThinkPad E14', idLine: 'SN R8K6L2M9. 2023. 16 GB RAM. 512 GB storage.' }
};

const LOANS = {
  BLR: [
    { id: 'LN-0311', unit: 'LNR-BLR-0004', holder: 'Ananya Rao', holderMeta: 'Lab operations, Metro Central hub',
      reasonWord: 'Repair cover', reasonNote: 'Covers LAP-BLR-0355, with Nucleus Infotech since 16 August',
      dueInForce: '21 Aug 2026', dueDerivation: 'Read from repair REP-2026-0421, plus one day for handover',
      over: '2 days over', overNote: 'Overdue from 22 August', overdue: true, issue: 'Overdue, 2 days',
      movementLine: 'Movement kind loan, MOV-2026-4471. Return by lives on that row.',
      issued: '11 Aug 2026', extended: false,
      facts: [['Reason', 'Repair cover'], ['Issued', '11 Aug 2026'], ['Return by in force', '21 Aug 2026'], ['Days over', '2'], ['Holder manager', 'Sunita Menon'], ['Policy cap on issue', '25 Aug 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00391. Return by 18 August written on that movement row.', '11 Aug 09:40 IST', 'Meera Raghavan', 'Custody state 0120, issued to person'],
        ['Approved extension executed. New movement row carries return by 21 August, superseding 18 August. Custody unchanged.', '14 Aug 16:05 IST', 'Meera Raghavan', 'Custody state 0120, issued to person'],
        ['Return by date passed without return, 1 day over.', '22 Aug 00:01 IST', 'System', 'Custody state 0120, issued to person'],
        ['Holder and manager notified, no reply recorded.', '22 Aug 09:15 IST', 'System', 'Custody state 0120, issued to person']
      ] },
    { id: 'LN-0298', unit: 'LNR-BLR-0002', holder: 'Deepak Rao', holderMeta: 'Inside sales, Metro Central hub',
      reasonWord: 'Short project', reasonNote: 'August audit sprint, project PRJ-2026-0044, extended once',
      dueInForce: '27 Aug 2026', dueDerivation: 'Read from the revised project end date on PRJ-2026-0044',
      over: 'Not over', overNote: '4 days left against the date in force', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4502. Return by lives on that row.',
      markerWord: 'Extended, both dates visible',
      issued: '13 Aug 2026', extended: true, dueOriginal: '20 Aug 2026', extensionRef: 'REQ-2026-00419',
      facts: [['Reason', 'Short project'], ['Issued', '13 Aug 2026'], ['Original return by', '20 Aug 2026'], ['Return by in force', '27 Aug 2026'], ['Authorised by', 'REQ-2026-00419'], ['Policy cap on issue', '27 Aug 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00377. Return by 20 August written on that movement row.', '13 Aug 11:20 IST', 'Meera Raghavan', 'Custody state 0120, issued to person'],
        ['Extension requested by the holder on the request tracker.', '18 Aug 10:02 IST', 'Deepak Rao', 'Request state 0210, submitted'],
        ['Extension approved on REQ-2026-00419 by Sunita Menon.', '19 Aug 12:40 IST', 'Sunita Menon', 'Request state 0260, issued'],
        ['Approved extension executed. New movement row carries return by 27 August, superseding 20 August. Both dates stay on the record.', '19 Aug 15:15 IST', 'Meera Raghavan', 'Custody state 0120, issued to person'],
        ['Superseding date sits at the policy cap counted from issue. Anything beyond it would need a named exception.', '19 Aug 15:15 IST', 'System', 'Custody state 0120, issued to person']
      ] },
    { id: 'LN-0316', unit: 'LNR-BLR-0007', holder: 'Vikram Shetty', holderMeta: 'Home collection, Southgate clinic',
      reasonWord: 'New joiner', reasonNote: 'Covers Sanjana Hegde until LAP-BLR-0441, reserved for her, is issued',
      dueInForce: '26 Aug 2026', dueDerivation: 'Read from the reserved unit, imaging scheduled 25 August, plus one day',
      over: 'Not over', overNote: '3 days left', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4530. Return by lives on that row.',
      issued: '17 Aug 2026', extended: false,
      facts: [['Reason', 'New joiner'], ['Issued', '17 Aug 2026'], ['Return by in force', '26 Aug 2026'], ['Reserved unit', 'LAP-BLR-0441, custody state 0160'], ['Holder manager', 'Arjun Menon'], ['Policy cap on issue', '31 Aug 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00402. Return by derived from the reserved unit at custody state 0160.', '17 Aug 14:10 IST', 'Meera Raghavan', 'Custody state 0120, issued to person']
      ] },
    { id: 'LN-0322', unit: 'LNR-BLR-0009', holder: 'Rohit Varma', holderMeta: 'Finance, Metro Central hub',
      reasonWord: 'Delivery delay', reasonNote: 'Covers the ordered unit on PO-2026-0349, carrier date 23 August',
      dueInForce: '23 Aug 2026', dueDerivation: 'Read from the order, carrier date 23 August, inside the policy cap',
      over: 'Not over', overNote: 'Due today, which is not overdue', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4518. Return by lives on that row.',
      markerWord: 'Due today, not overdue',
      issued: '14 Aug 2026', extended: false,
      facts: [['Reason', 'Delivery delay'], ['Issued', '14 Aug 2026'], ['Return by in force', '23 Aug 2026'], ['Order', 'PO-2026-0349'], ['Holder manager', 'Sunita Menon'], ['Policy cap on issue', '28 Aug 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00399. Return by read from PO-2026-0349.', '14 Aug 15:35 IST', 'Meera Raghavan', 'Custody state 0120, issued to person'],
        ['Due today. Overdue from tomorrow if it is not back. Due today is not overdue and is not red.', '23 Aug 00:01 IST', 'System', 'Custody state 0120, issued to person']
      ] },
    { id: 'LN-0325', unit: 'LNR-BLR-0011', holder: 'Lakshmi Suresh', holderMeta: 'Quality, Metro Central hub',
      reasonWord: 'Trial before buying', reasonNote: 'Evaluating a Mac for the quality desk before any purchase is raised',
      dueInForce: '28 Aug 2026', dueDerivation: 'Read from the stated trial end date, 28 August, inside the policy cap',
      over: 'Not over', overNote: '5 days left', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4544. Return by lives on that row.',
      issued: '21 Aug 2026', extended: false,
      facts: [['Reason', 'Trial before buying'], ['Issued', '21 Aug 2026'], ['Return by in force', '28 Aug 2026'], ['Trial ends', '28 Aug 2026'], ['Holder manager', 'Suresh Pillai'], ['Policy cap on issue', '04 Sep 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00417. Return by read from the stated trial end date.', '21 Aug 10:20 IST', 'Meera Raghavan', 'Custody state 0120, issued to person'],
        ['Unit is below the spec bar and is never a permanent loaner. That is a fact on the unit, not a breach.', '21 Aug 10:20 IST', 'System', 'Custody state 0120, issued to person']
      ] }
  ],
  HYD: [
    { id: 'LN-0305', unit: 'LNR-HYD-0002', holder: 'Kavya Iyer', holderMeta: 'Lab operations, Techpark lab',
      reasonWord: 'Repair cover', reasonNote: 'Covers LAP-HYD-0217, at custody state 0150 with Sri Tech Care',
      dueInForce: '26 Aug 2026', dueDerivation: 'Read from repair REP-2026-0415, plus one day for handover',
      over: 'Not over', overNote: '3 days left', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4536. Return by lives on that row.',
      issued: '19 Aug 2026', extended: false,
      facts: [['Reason', 'Repair cover'], ['Issued', '19 Aug 2026'], ['Return by in force', '26 Aug 2026'], ['Repair', 'REP-2026-0415'], ['Covered unit', 'LAP-HYD-0217, custody state 0150'], ['Policy cap on issue', '02 Sep 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00405. Return by derived from REP-2026-0415.', '19 Aug 12:40 IST', 'Kavya Iyer', 'Custody state 0120, issued to person']
      ] },
    { id: 'LN-0309', unit: 'LNR-HYD-0003', holder: 'Rohit Deshpande', holderMeta: 'Home collection, Brookside collection centre',
      reasonWord: 'Short project', reasonNote: 'Brookside route mapping, project PRJ-2026-0051, ends 04 September',
      dueInForce: '03 Sep 2026', dueDerivation: 'Project ends 04 September. The date stops at the policy cap counted from issue.',
      over: 'Not over', overNote: '11 days left', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4539. Return by lives on that row.',
      markerWord: 'Capped by policy, not the project date',
      issued: '20 Aug 2026', extended: false,
      facts: [['Reason', 'Short project'], ['Issued', '20 Aug 2026'], ['Project ends', '04 Sep 2026'], ['Return by in force', '03 Sep 2026'], ['Why not 04 Sep', 'Policy cap POL-LOAN-02'], ['Beyond the cap', 'Needs a named exception']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00411.', '20 Aug 09:15 IST', 'Kavya Iyer', 'Custody state 0120, issued to person'],
        ['Project end date 04 September ran past the policy cap. Return by set to the cap, 03 September, and the movement row records it as capped.', '20 Aug 09:15 IST', 'System', 'Custody state 0120, issued to person']
      ] }
  ],
  DEL: [
    { id: 'LN-0288', unit: 'LNR-DEL-0001', holder: 'Ananya Sharma', holderMeta: 'Home collection, Northside lab',
      reasonWord: 'Repair cover', reasonNote: 'Covers TAB-DEL-0044, at custody state 0150 after damage',
      dueInForce: '19 Aug 2026', dueDerivation: 'Read from repair REP-2026-0424, plus one day for handover',
      over: '4 days over', overNote: 'Overdue from 20 August', overdue: true, issue: 'Overdue, 4 days',
      movementLine: 'Movement kind loan, MOV-2026-4455. Return by lives on that row.',
      issued: '08 Aug 2026', extended: false,
      facts: [['Reason', 'Repair cover'], ['Issued', '08 Aug 2026'], ['Return by in force', '19 Aug 2026'], ['Days over', '4'], ['Holder manager', 'Sneha Kulkarni'], ['Policy cap on issue', '22 Aug 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00380.', '08 Aug 11:05 IST', 'Sneha Kulkarni', 'Custody state 0120, issued to person'],
        ['Return by date passed without return, 1 day over.', '20 Aug 00:01 IST', 'System', 'Custody state 0120, issued to person'],
        ['Escalated to the holder manager, no return date given.', '22 Aug 10:30 IST', 'Sneha Kulkarni', 'Custody state 0120, issued to person']
      ] },
    { id: 'LN-0313', unit: 'LNR-DEL-0002', holder: 'Nikhil Bansal', holderMeta: 'Inside sales, Northside lab',
      reasonWord: 'New joiner', reasonNote: 'Covers Harpreet Kaur until the ordered Mac on PO-2026-0341 is issued',
      dueInForce: '25 Aug 2026', dueDerivation: 'Read from the order on PO-2026-0341, landing 24 August, plus one day',
      over: 'Not over', overNote: '2 days left', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4529. Return by lives on that row.',
      issued: '17 Aug 2026', extended: false,
      facts: [['Reason', 'New joiner'], ['Issued', '17 Aug 2026'], ['Return by in force', '25 Aug 2026'], ['Order', 'PO-2026-0341'], ['Holder manager', 'Sneha Kulkarni'], ['Policy cap on issue', '31 Aug 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00399. Return by read from PO-2026-0341.', '17 Aug 10:20 IST', 'Sneha Kulkarni', 'Custody state 0120, issued to person']
      ] },
    { id: 'LN-0320', unit: 'LNR-DEL-0003', holder: 'Ritu Malhotra', holderMeta: 'Reports desk, Northside lab',
      reasonWord: 'Delivery delay', reasonNote: 'Covers the ordered unit on PO-2026-0352, no carrier date given',
      dueInForce: '26 Aug 2026', dueDerivation: 'No carrier date exists on the order, so the date runs to the review point and is marked provisional',
      over: 'Not over', overNote: '3 days left, date is provisional', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4535. Return by lives on that row.',
      markerWord: 'Return by provisional, vendor gave no date',
      issued: '19 Aug 2026', extended: false,
      facts: [['Reason', 'Delivery delay'], ['Issued', '19 Aug 2026'], ['Return by in force', '26 Aug 2026'], ['Order', 'PO-2026-0352'], ['Carrier date', 'Not given by the vendor'], ['Policy cap on issue', '02 Sep 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00409.', '19 Aug 16:45 IST', 'Sneha Kulkarni', 'Custody state 0120, issued to person'],
        ['Order carries no carrier date, so the return by on the movement row is marked provisional and set to the review point rather than a made up date.', '19 Aug 16:45 IST', 'System', 'Custody state 0120, issued to person']
      ] }
  ],
  NOI: [
    { id: 'LN-0317', unit: 'LNR-NOI-0002', holder: 'Deepak Shetty', holderMeta: 'IT operations, Central hub',
      reasonWord: 'Repair cover', reasonNote: 'Covers LAP-NOI-0106, at custody state 0150 since 12 August',
      dueInForce: '26 Aug 2026', dueDerivation: 'The repair carries no promised date, so the date runs to the review point and is marked provisional',
      over: 'Not over', overNote: '3 days left, date is provisional', overdue: false,
      movementLine: 'Movement kind loan, MOV-2026-4533. Return by lives on that row.',
      markerWord: 'Return by provisional, vendor gave no date',
      issued: '19 Aug 2026', extended: false,
      facts: [['Reason', 'Repair cover'], ['Issued', '19 Aug 2026'], ['Return by in force', '26 Aug 2026'], ['Repair', 'REP-2026-0426'], ['Vendor date', 'Not given'], ['Policy cap on issue', '02 Sep 2026']],
      log: [
        ['Moved to custody state 0120 with movement kind loan, against REQ-2026-00396.', '19 Aug 09:50 IST', 'Deepak Shetty', 'Custody state 0120, issued to person'],
        ['Repair carries no promised date, so the return by on the movement row is marked provisional and set to the review point.', '19 Aug 09:50 IST', 'System', 'Custody state 0120, issued to person']
      ] }
  ]
};

const POOL = {
  BLR: [
    { unit: 'LNR-BLR-0006', word: 'In pool, grade A', tone: 'success', note: 'Admitted 20 August after a grade A on the returns screen.' },
    { unit: 'LNR-BLR-0013', word: 'In pool, grade A', tone: 'success', note: 'Admitted 21 August after a grade A on the returns screen.' },
    { unit: 'LNR-BLR-0014', word: 'In pool, grade A', tone: 'success', note: 'Admitted 12 August. Below the spec bar, so short loans only.' }
  ],
  HYD: [
    { unit: 'LNR-HYD-0001', word: 'In pool, grade A', tone: 'success', note: 'Admitted 14 August after a grade A on the returns screen.' },
    { unit: 'LNR-HYD-0002', word: 'In pool, grade A', tone: 'success', note: 'Admitted 22 August after a grade A on the returns screen.' }
  ],
  DEL: [
    { unit: 'LNR-DEL-0005', word: 'In pool, grade A', tone: 'success', note: 'Admitted 16 August after a grade A on the returns screen.' },
    { unit: 'LNR-DEL-0003', word: 'In pool, grade A', tone: 'success', note: 'Admitted 21 August after a grade A on the returns screen.' }
  ],
  NOI: [
    { unit: 'LNR-NOI-0003', word: 'In pool, grade A', tone: 'success', note: 'Admitted 13 August after a grade A on the returns screen.' }
  ]
};

const AWAITING = {
  BLR: [
    { unit: 'LNR-BLR-0007', word: 'Awaiting grade', stateLine: 'Custody state 0190, pending inspection', tone: 'neutral', note: 'Back from Vikram Shetty on 22 August. The returns screen has not written a grade, so it is in no pool and is not deployable.' },
    { unit: 'LNR-BLR-0002', word: 'Graded B, to parts', stateLine: 'Custody state 0190, pending inspection', tone: 'neutral', note: 'Graded B on the returns screen, 21 August. It goes to parts in Bengaluru and does not re-enter this pool.' },
    { unit: 'LNR-BLR-0004', word: 'Graded C, to certified e-waste', stateLine: 'Custody state 0190, pending inspection', tone: 'neutral', note: 'Graded C on the returns screen, 18 August. Certificate recorded against the asset tag. It does not re-enter this pool.' }
  ],
  HYD: [
    { unit: 'LNR-HYD-0003', word: 'Awaiting grade', stateLine: 'Custody state 0190, pending inspection', tone: 'neutral', note: 'Back from Rohit Deshpande on 22 August. Waiting on the returns screen.' }
  ],
  DEL: [
    { unit: 'LNR-DEL-0002', word: 'Awaiting grade', stateLine: 'Custody state 0190, pending inspection', tone: 'neutral', note: 'Back from Nikhil Bansal on 22 August. Waiting on the returns screen.' }
  ],
  NOI: [
    { unit: 'LNR-NOI-0003', word: 'Awaiting grade', stateLine: 'Custody state 0190, pending inspection', tone: 'neutral', note: 'Back from Farhan Ali on 21 August. Waiting on the returns screen.' }
  ]
};

const REQUESTS = {
  BLR: [
    { ref: 'REQ-2026-00423', person: 'Sanjana Hegde', reasonWord: 'Repair cover', kind: 'repair',
      meta: 'Lab operations, reports to Sunita Menon, Metro Central hub. Approved 22 August by Sunita Menon.',
      record: 'Repair REP-2026-0429 for LAP-BLR-0361, at custody state 0150 with Nucleus Infotech, promised back 28 August 2026.' },
    { ref: 'REQ-2026-00425', person: 'Imran Qureshi', reasonWord: 'New joiner', kind: 'joiner',
      meta: 'Growth, reports to Arjun Menon, Southgate clinic. Approved 22 August by Arjun Menon.',
      record: 'LAP-BLR-0448 is at custody state 0160, reserved for this hire. Imaging is scheduled for 29 August 2026.' },
    { ref: 'REQ-2026-00427', person: 'Nandini Prasad', reasonWord: 'Delivery delay', kind: 'delivery',
      meta: 'Quality, reports to Suresh Pillai, Metro Central hub. Approved 23 August by Suresh Pillai.',
      record: 'Order PO-2026-0357. The vendor has given no carrier date.' },
    { ref: 'REQ-2026-00428', person: 'Yusuf Sait', reasonWord: 'Short project', kind: 'project',
      meta: 'Operations, reports to Arjun Menon, Metro Central hub. Approved 23 August by Arjun Menon.',
      record: 'Project PRJ-2026-0061, Bengaluru south route pilot, ends 12 September 2026.' },
    { ref: 'REQ-2026-00430', person: 'Meghna Iyer', reasonWord: 'Trial before buying', kind: 'trial',
      meta: 'Finance, reports to Sunita Menon, Metro Central hub. Approved 23 August by Sunita Menon.',
      record: 'Stated trial end date, 30 August 2026. No purchase is raised from this screen.' }
  ],
  HYD: [
    { ref: 'REQ-2026-00424', person: 'Naveen Kumar', reasonWord: 'Repair cover', kind: 'repair',
      meta: 'Lab operations, reports to Kavya Iyer, Techpark lab. Approved 22 August by Kavya Iyer.',
      record: 'Repair REP-2026-0431 for LAP-HYD-0231, at custody state 0150 with Sri Tech Care, promised back 28 August 2026.' },
    { ref: 'REQ-2026-00426', person: 'Divya Rangan', reasonWord: 'Trial before buying', kind: 'trial',
      meta: 'Quality, reports to Kavya Iyer, Brookside collection centre. Approved 23 August by Kavya Iyer.',
      record: 'Stated trial end date, 30 August 2026.' }
  ],
  DEL: [
    { ref: 'REQ-2026-00429', person: 'Harpreet Kaur', reasonWord: 'Short project', kind: 'project',
      meta: 'Home collection, reports to Sneha Kulkarni, Northside lab. Approved 22 August by Sneha Kulkarni.',
      record: 'Project PRJ-2026-0059, Northside night shift pilot, ends 12 September 2026.' }
  ],
  NOI: [
    { ref: 'REQ-2026-00431', person: 'Farhan Ali', reasonWord: 'Delivery delay', kind: 'delivery',
      meta: 'IT operations, reports to Deepak Shetty, Central hub. Approved 23 August by Deepak Shetty.',
      record: 'Order PO-2026-0361, carrier date 29 August 2026.' }
  ]
};

const APPROVALS = {
  'LN-0311': {
    ref: 'REQ-2026-00432', approvedLine: 'Approved 22 August 2026, 17:20 IST by Sunita Menon, on the request tracker.',
    grounds: 'The vendor moved the promised return of LAP-BLR-0355 from 20 August to 28 August, so the cover has to run longer. The holder raised it, the manager approved it, and this screen executes it.',
    currentDate: '21 Aug 2026', newDate: '25 Aug 2026',
    newDerivation: 'Read from repair REP-2026-0421, promised back 28 August, then stopped at the cap.',
    capNote: 'The derived date of 29 August would run past the policy cap counted from the issue date of 11 August, so it stops at 25 August. Anything beyond the cap needs a named exception recorded against POL-LOAN-02, which is not something this screen can grant.',
    recordNote: 'The extension record type, its trigger code and its own state are deliberately not specified in the pack, so this screen does not invent them and shows no integer for them. ' + NLW + ' What this screen writes is the movement row it owns, carrying the request reference that authorised it.'
  }
};

const DEFINITIONS = [
  { term: 'Slice', definition: 'The named set of records a view is showing. Every count and list on this screen belongs to the city named in the tab and the as at time stated in the header.' },
  { term: 'State code, xxyy', definition: 'Every state code is four digits. The first two name the place, the last two name the state in that place: 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. The same last two digits in a different place is a different code, and the code says which, so the two can never be confused. A bare two digit state is never printed on this screen.' },
  { term: 'The places', definition: '01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. No code is ever borrowed across places.' },
  { term: 'Custody states, flow 01', definition: '0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0150 In repair. 0160 Reserved for an upcoming hire. 0170 In transit between cities. 0180 Pending retrieval. 0190 Pending inspection. Stored as the four digit code, shown as editable word aliases. This screen writes 0120, 0140 and 0190 and reads the rest.' },
  { term: 'Request states, flow 02', definition: '0205 Draft. 0210 Submitted. 0220 Manager approval pending. 0225 Security approval pending. 0230 Pool check. 0240 Finance approval pending. 0250 Executing. 0260 Issued. 0270 PO raised. 0280 Rejected. 0285 Cancelled. 0290 Expired. Every loan on this screen was issued against a request at 0260 issued, and every extension executed here was authorised by a request at 0260 issued.' },
  { term: 'The loaner trap', definition: 'A loaner in a person\u2019s hands is custody state 0120, not 0140. Custody state 0140 is where a loaner sits while nobody holds it, so nothing person held is ever in 0140 and no overdue loaner view may key on 0140: it would return zero rows forever and read as a drained pool rather than a broken query. Overdue is read from custody state 0120 rows whose movement kind is loan.' },
  { term: 'Movement kind', definition: 'A loan and a permanent issue both land in custody state 0120, so state alone cannot tell them apart and nothing here tries. The loan is marked by the movement kind on the movement row that moved the asset into 0120, and the return by date lives on that same movement row, because one asset can be loaned many times with different return dates.' },
  { term: 'Non custody states on this screen', definition: 'The request, the extension record, the repair, the grade and the policy record each have their own lifecycle and the pack has not numbered any of them. Their word aliases are shown and no state number at all. ' + NLW + ' Borrowing a custody code for one of them would look authoritative and be wrong: 0150 means the asset sits in repair custody, which is a different fact from where a repair has got to.' },
  { term: 'In pool', definition: 'Units at custody state 0140 in the city\u2019s pool store that nobody holds. Only a grade A unit is admitted here.' },
  { term: 'Out on loan', definition: 'Units at custody state 0120 whose movement row carries the movement kind loan. This is the only bucket overdue is read from, and an extended loaner stays in it.' },
  { term: 'Overdue', definition: 'A loaner is overdue the day after its return by date. Due today is not overdue.', formula: 'Days over = today minus the return by date in force, counted from the day after' },
  { term: 'Headroom against target', definition: 'The policy target is 1 Mac plus 2 Windows per city. Headroom is what is at custody state 0140 in that city now against that target, so a city that cannot cover its next repair is visible before somebody needs it. It is a per city figure and is never added up: no fleet total is printed.', formula: 'Headroom = units at custody state 0140 in the city by platform minus the per city target by platform' },
  { term: 'Where the pool is filled from', definition: 'Wiped healthy recovered machines, not new purchases. A shortfall against target is a fact about recovery. Purchasing belongs to the request and procurement flow, and no buy action exists on this screen.' },
  { term: 'Reason, and the return by it derives', definition: 'Five reasons, each deriving its own date, never typed. Repair cover runs until the repaired machine returns. New joiner runs until the unit reserved or ordered for that hire is issued. Delivery delay runs until the ordered unit lands. Short project runs to the stated project end date. Trial before buying runs to the stated trial end date.' },
  { term: 'Maximum loan period', definition: 'A policy dial on record POL-LOAN-02, from the locked PRD section 7.4, effective 01 April 2026, version 3. Every derived date is capped against the value in force on the day of issue. The dial still conflates three rules: the general window, a cap that applies only to substandard units, and a day 21 point at which the loan stops being a loan. The split is pending and is shown as pending.' },
  { term: 'Capped by policy', definition: 'A derived date that ran past the policy cap and was set to the cap instead. It is a rule doing its job, not a breach, so it is grey with its word alias. Going beyond the cap needs a named exception recorded against the policy.' },
  { term: 'Return by provisional', definition: 'A derived date where the underlying record carries no date, for example a repair with no promised return or an order with no carrier date. The date runs to the review point and is labelled provisional rather than invented.' },
  { term: 'Extension', definition: 'A request raised by the holder or their manager on the request tracker and approved there. This screen executes an approved extension by writing a movement row whose new return by supersedes the previous one and which carries the authorising request reference. Custody does not change: the unit stays at custody state 0120. It is never a snooze, never a silent slip, and never an edit of the earlier date. The extension record type, its trigger code and its own state are not specified in the pack, so this screen does not invent them.' },
  { term: 'Superseding row', definition: 'Nothing is edited in place. A new return by is a new movement row and the earlier date stays readable, so an overdue loan cannot be made punctual after the fact.' },
  { term: 'Awaiting grade', definition: 'A unit back from loan at custody state 0190 pending inspection, whose grade the returns screen has not yet written. It is in no pool and it is not deployable. Waiting on a grade is waiting, so it carries a grey word alias.' },
  { term: 'Grade A, B and C', definition: 'Written on the returns screen, read here. Only grade A is admitted back into the loaner pool at custody state 0140. Grade B goes to parts and grade C goes to certified e-waste, and neither re-enters this pool. There is no grading control on this screen, and the grade is not a custody state so it carries no integer.' },
  { term: 'Below spec bar', definition: 'Minimum spec bar POL-SPEC-01: 16 GB RAM and 256 GB storage on a laptop. An 8 GB machine or an Intel Mac is below the bar and is never a permanent loaner. It carries a grey word alias, because being old is a fact and not a fault.' },
  { term: 'Committed and actual', definition: 'A purchase order not yet invoiced is committed. An invoice paid is actual. The two are shown separately and are never summed. Book value is not purchase cost.' }
];

class S19LoanerPool extends DCLogic {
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
                <__DS.TopBar title={"Loaner pool"} subtitle={R(v," topSub ")} actions={R(v," topActions ")} />
              </div>
              {"\n\n    "}
              <main style={{"flex":"1","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Card title={"The pool by city, and headroom against target"} subtitle={R(v," citySub ")} flush={R(v," true ")}>
                    {"\n        "}
                    <div style={{"padding":"0 var(--space-xl)"}}>
                      {"\n          "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Tabs tabs={R(v," cityTabs ")} active={R(v," cityKey ")} onSelect={R(v," onCity ")} />
                      </div>
                      {"\n        "}
                    </div>
                    {"\n        "}
                    <div style={{"overflowX":"auto","padding":"var(--space-md) var(--space-xl) 0"}}>
                      {"\n          "}
                      <div style={S(R(v," cityHeadStyle "))}>
                        {"\n            "}
                        {Arr(R(v," cityColumns ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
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
                      {Arr(R(v," cityRows ")).map((__it, __i) => { const v12 = { ...v, "r": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div onClick={R(v12," r.onClick ")} style={S(R(v12," r.rowStyle "))}>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                {T(v12," r.city ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," r.sites ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.inPool ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Custody state 0140, loaner pool. Nobody holds these."}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.onLoan ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Custody state 0120, issued to person, movement kind loan."}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.awaitingGrade ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Custody state 0190, pending inspection."}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.macLine ")}
                              </div>
                              {"\n                "}
                              <div style={{"marginTop":"var(--space-3xs)"}}>
                                {"\n                  "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Meter value={R(v12," r.macActual ")} max={R(v12," r.macTarget ")} tone={R(v12," r.macTone ")} />
                                </div>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div style={S(R(v12," r.macWordStyle "))}>
                                {T(v12," r.macWord ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.winLine ")}
                              </div>
                              {"\n                "}
                              <div style={{"marginTop":"var(--space-3xs)"}}>
                                {"\n                  "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Meter value={R(v12," r.winActual ")} max={R(v12," r.winTarget ")} tone={R(v12," r.winTone ")} />
                                </div>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div style={S(R(v12," r.winWordStyle "))}>
                                {T(v12," r.winWord ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," r.headroomTone ")} dot={R(v12," true ")}>
                                  {T(v12," r.headroomWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                {T(v12," r.headroomNote ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n        "}
                    </div>
                    {"\n        "}
                    <div style={{"display":"flex","gap":"var(--space-xl)","flexWrap":"wrap","padding":"var(--space-lg) var(--space-xl) 0"}}>
                      {"\n          "}
                      <div style={{"flex":"1 1 420px","minWidth":"360px"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Custody state 0140 is the cupboard, 0120 is a person's hands"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"A loaner somebody holds is custody state 0120 issued to person, never 0140. Custody state 0140 is where a loaner sits while nobody holds it. Nothing person held is ever in 0140, so an overdue loaner query written against 0140 returns zero rows forever and reads as a drained pool rather than a broken query. Overdue is read from custody state 0120 rows whose movement kind is loan, and from nowhere else."}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div style={{"flex":"1 1 340px","minWidth":"320px"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"A loan and a permanent issue are both custody state 0120"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"State alone cannot tell them apart and nothing here tries. The loan is marked by the movement kind on the movement row that moved the asset into 0120, and the return by date lives on that same movement row, because one asset can be loaned many times with different return dates."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)"}}>
                          {"A loaner is overdue the day after its return by date. Due 21 August and not back means overdue from 22 August, counted as 1 day over. Due today is not overdue."}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div style={{"flex":"1 1 300px","minWidth":"290px"}}>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Where the pool comes from"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"The pool is filled from wiped healthy recovered machines, not from new purchases. A city short of target is covered by the next grade A return, so a shortfall is a fact about recovery, not a purchase request. Purchasing belongs to the request and procurement flow."}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                          {"Book value of units at custody state 0140 across these four cities, actual: "}
                          {T(v," poolBookValue ")}
                          {". Committed replacements for units still out at custody state 0120, 2 approved orders: "}
                          {T(v," poolCommitted ")}
                          {". The two are never summed, and neither is a purchase cost. "}
                          <a href={"#"}>
                            {"Evidence: 9 purchase records, 2 approved orders"}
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
                  <__DS.Card title={"Maximum loan period, a policy dial"} subtitle={R(v," policySub ")}>
                    {"\n        "}
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(300px, 0.9fr) minmax(420px, 1.4fr)","gap":"var(--space-xl)","alignItems":"start"}}>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Today's working value"}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","marginTop":"var(--space-3xs)"}}>
                          {"\n              "}
                          <div style={{"font":"var(--font-weight-bold) var(--text-3xl)/var(--leading-tight) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," policy.maxDays ")}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-body)","color":"var(--text-body)"}}>
                            {"days maximum loan period"}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)"}}>
                          {T(v," policy.sourceLine ")}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                          {"A dial, not a number in the code. Changing it is a new policy record, and every derived return by on this screen is capped against the value in force on the day the loan was issued. "}
                          <a href={"#"}>
                            {"Evidence: policy record POL-LOAN-02 and its 3 versions"}
                          </a>
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div>
                        {"\n            "}
                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"This one dial still conflates three rules"}
                        </div>
                        {"\n            "}
                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                          {"The pack records that this single number is doing the work of three separate rules. It is shown as one working value with the split shown as pending against it, so nobody reads it as three settled rules."}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","marginTop":"var(--space-md)"}}>
                          {"\n              "}
                          {Arr(R(v," policySplit ")).map((__it, __i) => { const v14 = { ...v, "s": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)"}}>
                                {"\n                  "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={"neutral"} dot={R(v14," true ")}>
                                    {T(v14," s.word ")}
                                  </__DS.Badge>
                                </div>
                                {"\n                  "}
                                <div style={{"minWidth":"0"}}>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v14," s.label ")}
                                  </div>
                                  {"\n                    "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," s.note ")}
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
                          {"Pending is waiting, not a breach, so all three carry a grey word alias. Until the split is recorded, the single working value is what this screen caps against, and it says so on every derivation. The policy record has its own lifecycle and the pack has not numbered it, so no integer is shown for it. "}
                          {T(v," nlw ")}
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
                  <__DS.Card title={R(v," loanTitle ")} subtitle={R(v," loanSub ")} flush={R(v," true ")}>
                    {"\n        "}
                    <div style={{"overflowX":"auto","padding":"0 var(--space-xl) var(--space-xl)"}}>
                      {"\n          "}
                      <div style={S(R(v," loanHeadStyle "))}>
                        {"\n            "}
                        {Arr(R(v," loanColumns ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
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
                      {Arr(R(v," loanRows ")).map((__it, __i) => { const v12 = { ...v, "r": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div onClick={R(v12," r.onClick ")} style={S(R(v12," r.rowStyle "))}>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                                {T(v12," r.tag ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                {T(v12," r.model ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.idLine ")}
                              </div>
                              {"\n                "}
                              {R(v12," r.belowSpec ") ? (<>
                                {"\n                  "}
                                <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)","marginTop":"2px"}}>
                                  {T(v12," r.belowSpecWord ")}
                                </div>
                                {"\n                "}
                              </>) : null}
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {T(v12," r.holder ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," r.holderMeta ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={"neutral"}>
                                  {T(v12," r.reasonWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                {T(v12," r.reasonNote ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," r.dueInForce ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," r.dueDerivation ")}
                              </div>
                              {"\n                "}
                              {R(v12," r.extended ") ? (<>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                  {"Superseded: "}
                                  {T(v12," r.dueOriginal ")}
                                  {". Authorised by "}
                                  {T(v12," r.extensionRef ")}
                                  {"."}
                                </div>
                                {"\n                "}
                              </>) : null}
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div style={S(R(v12," r.overStyle "))}>
                                {T(v12," r.over ")}
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," r.overNote ")}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={"neutral"} dot={R(v12," true ")}>
                                  {"Custody state 0120, issued to person"}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                {T(v12," r.movementLine ")}
                              </div>
                              {"\n                "}
                              {R(v12," r.hasMarker ") ? (<>
                                {"\n                  "}
                                <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                  {T(v12," r.markerWord ")}
                                </div>
                                {"\n                "}
                              </>) : null}
                              {"\n                "}
                              {R(v12," r.hasIssue ") ? (<>
                                {"\n                  "}
                                <div style={{"font":"var(--font-weight-semibold) var(--text-xs)/var(--leading-snug) var(--font-brand)","color":"var(--text-danger)","marginTop":"2px"}}>
                                  {T(v12," r.issue ")}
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
                        {T(v," loanFoot ")}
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
                        {R(v," isIssue ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Step one, who it is for, read from the approved request"}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","marginTop":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," requests ")).map((__it, __i) => { const v17 = { ...v, "q": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <button onClick={R(v17," q.onClick ")} style={S(R(v17," q.style "))}>
                                      {"\n                        "}
                                      <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," q.ref ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"marginLeft":"auto","font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                                          {T(v17," q.reasonWord ")}
                                        </span>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","marginTop":"2px"}}>
                                        {T(v17," q.person ")}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v17," q.meta ")}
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
                                {"Name, role, team, manager, site, the approval chain and the reason are all already on the request. None of them is asked again here. The request has its own lifecycle and the pack has not numbered it, so no integer is shown against it. "}
                                {T(v," nlw ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Step two, which unit, from the "}
                                {T(v," cityName ")}
                                {" pool at custody state 0140"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," poolPick ")).map((__it, __i) => { const v17 = { ...v, "u": __it, $index: __i }; return (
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
                                      <div style={{"minWidth":"0"}}>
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
                                      <div style={{"marginLeft":"auto","flex":"none","textAlign":"right"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," u.badgeTone ")}>
                                            {T(v17," u.badgeWord ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","fontVariantNumeric":"tabular-nums","marginTop":"2px"}}>
                                          {"Custody state 0140"}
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
                                {T(v," poolPickNote ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Step three, return by, derived from the reason"}
                              </div>
                              {"\n                  "}
                              <div style={S(R(v," boxStyle "))}>
                                {"\n                    "}
                                {R(v," hasDerivation ") ? (<>
                                  {"\n                      "}
                                  <div>
                                    {"\n                        "}
                                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                      {"\n                          "}
                                      {Arr(R(v," derivation ")).map((__it, __i) => { const v20 = { ...v, "d": __it, $index: __i }; return (
                                        <React.Fragment key={__i}>
                                          {"\n                            "}
                                          <div style={{"display":"grid","gridTemplateColumns":"10px minmax(0, 1fr)","gap":"var(--space-sm)"}}>
                                            {"\n                              "}
                                            <div style={S(R(v20," d.dotStyle "))} />
                                            {"\n                              "}
                                            <div>
                                              {"\n                                "}
                                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                                {T(v20," d.label ")}
                                              </div>
                                              {"\n                                "}
                                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                                {T(v20," d.note ")}
                                              </div>
                                              {"\n                              "}
                                            </div>
                                            {"\n                            "}
                                          </div>
                                          {"\n                          "}
                                        </React.Fragment>
                                      ) })}
                                      {"\n                        "}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                                      {"\n                          "}
                                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {"Return by, written on the movement row"}
                                      </span>
                                      {"\n                          "}
                                      <span style={{"marginLeft":"auto","font":"var(--font-weight-bold) var(--text-lg)/var(--leading-snug) var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v," derivedDate ")}
                                      </span>
                                      {"\n                        "}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                                      {T(v," derivedNote ")}
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </>) : null}
                                {"\n                    "}
                                {R(v," noDerivation ") ? (<>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                    {"No date is shown yet and none is asked for. Pick the approved request above: its reason names the record the date is read from, and the policy dial caps it. There is no date field in this flow, because a typed date is a date somebody guessed."}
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
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"Step four, one sentence for the movement row"} hint={"Optional. Anything the request and the records do not already say."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," issueNote ")} onChange={R(v," onIssueNote ")} placeholder={"Anything worth knowing at handover"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," issueBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," issueBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {T(v," issueHint ")}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        {R(v," isExtend ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Alert tone={"info"} title={"An extension is a request, not a control on this screen"}>
                                {"The holder or their manager raises the extension on the request tracker, where it is approved. This screen only executes an approved extension, by writing a new movement row that supersedes the previous return by. There is no self serve extend here and no snooze, because a date a holder can move quietly is not a date."}
                              </__DS.Alert>
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Approved extension waiting to be executed"}
                              </div>
                              {"\n                  "}
                              <div style={S(R(v," boxStyle "))}>
                                {"\n                    "}
                                {R(v," hasApproval ") ? (<>
                                  {"\n                      "}
                                  <div>
                                    {"\n                        "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                      {"\n                          "}
                                      <span style={{"font":"var(--type-body-sm)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v," approval.ref ")}
                                      </span>
                                      {"\n                          "}
                                      <div className="sc-host-x" style={{ display: "contents" }}>
                                        <__DS.Badge tone={"success"} dot={R(v," true ")}>
                                          {"Approved"}
                                        </__DS.Badge>
                                      </div>
                                      {"\n                          "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v," approval.approvedLine ")}
                                      </span>
                                      {"\n                        "}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-sm)"}}>
                                      {T(v," approval.grounds ")}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-md)","marginTop":"var(--space-md)","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                                      {"\n                          "}
                                      <div>
                                        {"\n                            "}
                                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {"Return by in force now"}
                                        </div>
                                        {"\n                            "}
                                        <div style={{"font":"var(--type-body)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v," approval.currentDate ")}
                                        </div>
                                        {"\n                            "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {"Stays on the record as a superseded movement row"}
                                        </div>
                                        {"\n                          "}
                                      </div>
                                      {"\n                          "}
                                      <div>
                                        {"\n                            "}
                                        <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {"Superseding return by, derived"}
                                        </div>
                                        {"\n                            "}
                                        <div style={{"font":"var(--type-body)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v," approval.newDate ")}
                                        </div>
                                        {"\n                            "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v," approval.newDerivation ")}
                                        </div>
                                        {"\n                          "}
                                      </div>
                                      {"\n                        "}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-md)"}}>
                                      {T(v," approval.capNote ")}
                                    </div>
                                    {"\n                        "}
                                    <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                      {T(v," approval.recordNote ")}
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                    "}
                                </>) : null}
                                {"\n                    "}
                                {R(v," noApproval ") ? (<>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                    {"No approved extension exists against "}
                                    {T(v," sel.tag ")}
                                    {". Nothing on this screen can create one, and nothing here can move the date without one. If the holder needs longer, they raise it on the request tracker."}
                                  </div>
                                  {"\n                    "}
                                </>) : null}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            {R(v," hasApproval ") ? (<>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Input label={"One sentence for the movement row"} hint={"What you are executing, in your words. The approval and both dates are already carried."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," extendNote ")} onChange={R(v," onExtendNote ")} placeholder={"What you are recording"} />
                                </div>
                                {"\n                    "}
                                <div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," extendBlocked ")} onClick={R(v," noop ")}>
                                      {T(v," extendBtnLabel ")}
                                    </__DS.Button>
                                  </div>
                                  {"\n                      "}
                                  <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                    {"Custody does not change: the unit stays at custody state 0120 issued to person. Only the return by on the movement row is superseded. The loaner stays in out on loan, labelled extended, with the original and the new date side by side, and the earlier date can never be overwritten."}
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
                        {R(v," isReturn ") ? (<>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Take the unit back and close the loan"}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)"}}>
                                {T(v," returnLead ")}
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {"Inspection and grading are not on this screen. The returns screen owns the inspection outcome and writes the grade, and this screen reads it. There is no grading control here by design."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"One sentence for the movement row"} hint={"Handover only. The condition judgement belongs to the returns screen."} multiline={R(v," true ")} rows={R(v," 2 ")} value={R(v," returnNote ")} onChange={R(v," onReturnNote ")} placeholder={"Who handed it back, and where it is now"} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," returnBlocked ")} onClick={R(v," noop ")}>
                                  {T(v," returnBtnLabel ")}
                                </__DS.Button>
                              </div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"var(--space-sm)"}}>
                                {"Closing the loan moves the unit from custody state 0120 issued to person to custody state 0190 pending inspection. It does not return to custody state 0140: only a grade A written by the returns screen does that."}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div>
                              {"\n                  "}
                              <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Back from loan in "}
                                {T(v," cityName ")}
                                {", and what the returns screen has written"}
                              </div>
                              {"\n                  "}
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","marginTop":"var(--space-sm)","overflow":"hidden"}}>
                                {"\n                    "}
                                {Arr(R(v," awaiting ")).map((__it, __i) => { const v17 = { ...v, "w": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <div style={{"minWidth":"0","flex":"1"}}>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                          {T(v17," w.tag ")}
                                          {", "}
                                          {T(v17," w.model ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v17," w.idLine ")}
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                          {T(v17," w.note ")}
                                        </div>
                                        {"\n                        "}
                                      </div>
                                      {"\n                        "}
                                      <div style={{"flex":"none","textAlign":"right","maxWidth":"210px"}}>
                                        {"\n                          "}
                                        <div className="sc-host-x" style={{ display: "contents" }}>
                                          <__DS.Badge tone={R(v17," w.tone ")} dot={R(v17," true ")}>
                                            {T(v17," w.word ")}
                                          </__DS.Badge>
                                        </div>
                                        {"\n                          "}
                                        <div style={{"font":"var(--type-caption)","color":"var(--text-faint)","marginTop":"2px"}}>
                                          {T(v17," w.stateLine ")}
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
                                {"Only grade A is admitted back into the loaner pool at custody state 0140. Grade B goes to parts and grade C goes to certified e-waste, and neither re-enters this pool. Waiting on a grade is waiting, so it is grey with its word alias. The grade itself is not a custody state and carries no integer. "}
                                {T(v," nlw ")}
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
                            <div style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {T(v," sel.tag ")}
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"Custody state 0120, issued to person"}
                              </__DS.Badge>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"2px"}}>
                            {T(v," sel.model ")}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," sel.idLine ")}
                          </div>
                          {"\n              "}
                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                            {T(v," sel.movementLine ")}
                          </div>
                          {"\n              "}
                          {R(v," sel.belowSpec ") ? (<>
                            {"\n                "}
                            <div style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)","marginTop":"var(--space-3xs)"}}>
                              {T(v," sel.belowSpecWord ")}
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
                          <div style={{"font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                            {T(v," sel.tag ")}
                            {", held by "}
                            {T(v," sel.holder ")}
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

  state = { city: null, mode: null, sel: {}, req: '', unit: '', issueNote: '', extendNote: '', returnNote: '', search: '' };

  get city() {
    const k = this.state.city || this.props.defaultCity || 'BLR';
    return CITIES.find(c => c.key === k) || CITIES[0];
  }
  get mode() { return this.state.mode || this.props.defaultMode || 'issue'; }
  selId() {
    const c = this.city;
    return this.state.sel[c.key] || LOANS[c.key][0].id;
  }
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
  dot(tone) {
    const c = tone === 'red' ? 'var(--text-danger)' : (tone === 'green' ? 'var(--text-success)' : 'var(--border-strong)');
    return { width: '10px', height: '10px', marginTop: '5px', borderRadius: 'var(--radius-circle)', background: c, flex: '0 0 auto' };
  }

  renderVals() {
    const city = this.city;
    const mode = this.mode;
    const loans = LOANS[city.key];
    const selId = this.selId();
    const loan = loans.find(l => l.id === selId) || loans[0];
    const unit = U[loan.unit];

    const loanGrid = '182px 146px 172px 176px 112px 162px';
    const cityGrid = '196px 116px 122px 116px 112px 118px 128px';

    const overdueCount = loans.filter(l => l.overdue).length;
    const extendedCount = loans.filter(l => l.extended).length;

    const chosenReq = (REQUESTS[city.key] || []).find(q => q.ref === this.state.req);
    let derivation = [], derivedDate = '', derivedNote = '';
    if (chosenReq) {
      const cap = { label: 'Capped against the policy dial', note: 'Maximum loan period on POL-LOAN-02, from the locked PRD section 7.4, effective 01 April 2026. The derived date is checked against the value in force today, not against a number written into this screen.', tone: 'grey' };
      if (chosenReq.kind === 'repair') {
        derivation = [
          { label: 'Reason on the request: repair cover', note: 'The loan runs until the repaired machine comes back. Nobody chooses that date.', tone: 'grey' },
          { label: 'Repair record read', note: chosenReq.record, tone: 'grey' },
          { label: 'One day added for handover', note: 'The holder gets a day to swap back once the repaired machine lands.', tone: 'grey' },
          cap
        ];
        derivedDate = '29 Aug 2026';
        derivedNote = 'Inside the cap counted from today. If the repair date moved past the cap, the return by would stop at the cap and the rest would need an approved extension.';
      } else if (chosenReq.kind === 'joiner') {
        derivation = [
          { label: 'Reason on the request: new joiner', note: 'The loan runs until the unit reserved or ordered for this hire is issued.', tone: 'grey' },
          { label: 'Reserved unit read', note: chosenReq.record, tone: 'grey' },
          { label: 'One day added for handover', note: 'The joiner swaps to their own unit the day after imaging completes.', tone: 'grey' },
          cap
        ];
        derivedDate = '30 Aug 2026';
        derivedNote = 'Inside the cap counted from today. The date moves when the reserved unit\u2019s imaging date moves, not when anybody edits it.';
      } else if (chosenReq.kind === 'delivery') {
        derivation = [
          { label: 'Reason on the request: delivery delay', note: 'The loan runs until the ordered unit lands.', tone: 'grey' },
          { label: 'Order read, no carrier date on it', note: chosenReq.record, tone: 'grey' },
          { label: 'Provisional date used, the absence is stated', note: 'With no carrier date there is nothing honest to derive, so the return by runs to the review point and is labelled provisional rather than invented.', tone: 'grey' },
          cap
        ];
        derivedDate = '30 Aug 2026, provisional';
        derivedNote = 'Marked provisional on the movement row because the vendor gave no date. It is reviewed at the review point and it is still capped by the dial.';
      } else if (chosenReq.kind === 'project') {
        derivation = [
          { label: 'Reason on the request: short project', note: 'The loan runs to the stated project end date.', tone: 'grey' },
          { label: 'Project record read', note: chosenReq.record, tone: 'grey' },
          { label: 'Date stops at the cap', note: 'The project runs past the maximum loan period, so the return by stops at the cap and the remainder needs an approved extension raised on the request tracker.', tone: 'grey' },
          cap
        ];
        derivedDate = '06 Sep 2026, capped by policy';
        derivedNote = 'The project date is longer than the dial allows, so the cap wins and the movement row will record it as capped. Nothing here can grant the extra days.';
      } else {
        derivation = [
          { label: 'Reason on the request: trial before buying', note: 'The loan runs to the stated trial end date.', tone: 'grey' },
          { label: 'Trial end date read', note: chosenReq.record, tone: 'grey' },
          { label: 'No purchase action follows from this screen', note: 'A trial that ends in a purchase goes back through the request and procurement flow. The loaner pool does not buy anything.', tone: 'grey' },
          cap
        ];
        derivedDate = '30 Aug 2026';
        derivedNote = 'Inside the cap counted from today.';
      }
    }

    const pickable = (POOL[city.key] || []).map(p => Object.assign({}, U[p.unit], p));
    const issueBlocked = !this.state.req || !this.state.unit;
    const approval = APPROVALS[loan.id];
    const extendBlocked = !approval || this.state.extendNote.trim().length < 4;
    const returnBlocked = this.state.returnNote.trim().length < 4;

    return {
      noop: () => {},
      nlw: NLW,
      railGroups: RAIL_GROUPS,
      railActive: 'loaners',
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
        if (DS.Button) parts.push(React.createElement(DS.Button, { key: 'i', variant: 'primary', size: 'sm', icon: 'add_circle', onClick: () => this.setState({ mode: 'issue' }) }, 'Issue a loaner'));
        if (DS.ExportMenu) parts.push(React.createElement(DS.ExportMenu, { key: 'e', onExport: () => {}, size: 'sm', align: 'right', label: 'Export' }));
        return parts.length ? React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' } }, parts) : null;
      })(),
      searchValue: this.state.search,
      onSearch: e => this.setState({ search: e.target.value }),
      topSub: city.name + ', as at 23 August 2026',
      cityName: city.name,

      citySub: 'Slice: the loaner pool in each city, every site in that city, as at 23 August 2026, 09:40 IST. A loaner in Hyderabad cannot help someone in Bengaluru, so city is the cut and not a filter. Per city figures only: no fleet total is shown, the fleet count is unverified.',
      cityTabs: CITIES.map(c => ({ id: c.key, label: c.name, count: LOANS[c.key].length })),
      cityKey: city.key,
      onCity: k => this.setState({ city: k, req: '', unit: '', extendNote: '', returnNote: '' }),
      cityColumns: ['City', 'In pool, 0140', 'Out on loan, 0120', 'Awaiting grade, 0190', 'Mac against target', 'Windows against target', 'Headroom'],
      cityHeadStyle: { display: 'grid', gridTemplateColumns: cityGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', borderLeft: '3px solid transparent', minWidth: '940px' },
      cityRows: CITIES.map(c => {
        const macShort = c.macTarget - c.macActual;
        const winShort = c.winTarget - c.winActual;
        const short = macShort + winShort;
        return {
          city: c.name, sites: c.sites,
          inPool: String(c.inPool), onLoan: String(LOANS[c.key].length),
          awaitingGrade: String((AWAITING[c.key] || []).filter(a => a.word === 'Awaiting grade').length),
          macActual: c.macActual, macTarget: c.macTarget, winActual: c.winActual, winTarget: c.winTarget,
          macLine: c.macActual + ' of ' + c.macTarget + ' Mac',
          winLine: c.winActual + ' of ' + c.winTarget + ' Windows',
          macTone: macShort > 0 ? 'neutral' : 'success',
          winTone: winShort > 0 ? 'neutral' : 'success',
          macWord: macShort > 0 ? 'Short ' + macShort : 'At target',
          winWord: winShort > 0 ? 'Short ' + winShort : 'At target',
          macWordStyle: { font: 'var(--type-caption)', fontWeight: 'var(--font-weight-semibold)', color: macShort > 0 ? 'var(--text-body)' : 'var(--text-success)', marginTop: '2px' },
          winWordStyle: { font: 'var(--type-caption)', fontWeight: 'var(--font-weight-semibold)', color: winShort > 0 ? 'var(--text-body)' : 'var(--text-success)', marginTop: '2px' },
          headroomWord: short === 0 ? 'At target' : 'Below target',
          headroomTone: short === 0 ? 'success' : 'neutral',
          headroomNote: short === 0
            ? 'Can cover the next repair in this city today.'
            : 'Short ' + short + ' against 1 Mac plus 2 Windows. Cannot cover a ' + (macShort > 0 ? 'Mac' : 'Windows') + ' repair in this city today. Filled by the next grade A return, not by a purchase. Being below target is a fact, so it is grey.',
          onClick: () => this.setState({ city: c.key, req: '', unit: '', extendNote: '', returnNote: '' }),
          rowStyle: {
            display: 'grid', gridTemplateColumns: cityGrid, gap: 'var(--space-sm)', minWidth: '940px',
            alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', cursor: 'pointer',
            borderBottom: '1px solid var(--border-subtle)',
            background: c.key === city.key ? 'var(--surface-inset)' : 'transparent',
            borderLeft: '3px solid ' + (c.key === city.key ? 'var(--border-accent)' : 'transparent')
          }
        };
      }),
      poolBookValue: money(3720000),
      poolCommitted: money(1200000),

      policySub: 'Policy record POL-LOAN-02, read at 23 August 2026, 09:40 IST. Shown as a policy value with its source and its effective date, never as a number written into this screen.',
      policy: POLICY,
      policySplit: POLICY.split,

      loanTitle: 'Out on loan in ' + city.name,
      loanSub: loans.length + ' units at custody state 0120 in this city whose movement row carries the movement kind loan, as at 23 August 2026, 09:40 IST. Overdue is read from this bucket and nowhere else. Pick a row to work it.',
      loanColumns: ['Loaner', 'Held by, site', 'Reason, and what it covers', 'Return by, in force', 'Days over', 'Custody state, and movement row'],
      loanHeadStyle: { display: 'grid', gridTemplateColumns: loanGrid, gap: 'var(--space-sm)', padding: 'var(--space-md) var(--space-sm) var(--space-sm)', borderBottom: '1px solid var(--border-default)', borderLeft: '3px solid transparent' },
      loanRows: loans.map(l => {
        const u = U[l.unit];
        return {
          tag: u.tag, model: u.model, idLine: u.idLine, belowSpec: !!u.belowSpec, belowSpecWord: u.belowSpecWord || '',
          holder: l.holder, holderMeta: l.holderMeta,
          reasonWord: l.reasonWord, reasonNote: l.reasonNote,
          dueInForce: l.dueInForce, dueDerivation: l.dueDerivation,
          extended: !!l.extended, dueOriginal: l.dueOriginal || '', extensionRef: l.extensionRef || '',
          over: l.over, overNote: l.overNote,
          overStyle: { font: 'var(--type-body-sm)', fontWeight: l.overdue ? 'var(--font-weight-bold)' : 'var(--font-weight-regular)', color: l.overdue ? 'var(--text-danger)' : 'var(--text-body)', fontVariantNumeric: 'tabular-nums' },
          movementLine: l.movementLine,
          hasMarker: !!l.markerWord, markerWord: l.markerWord || '',
          hasIssue: !!l.issue, issue: l.issue || '',
          onClick: () => this.setState(s => ({ sel: Object.assign({}, s.sel, { [city.key]: l.id }), extendNote: '', returnNote: '' })),
          rowStyle: {
            display: 'grid', gridTemplateColumns: loanGrid, gap: 'var(--space-sm)',
            alignItems: 'start', padding: 'var(--space-md) var(--space-sm)', cursor: 'pointer',
            borderBottom: '1px solid var(--border-subtle)',
            background: l.id === selId ? 'var(--surface-inset)' : 'transparent',
            borderLeft: '3px solid ' + (l.id === selId ? 'var(--border-accent)' : 'transparent')
          }
        };
      }),
      loanFoot: (overdueCount > 0
        ? overdueCount + ' overdue in ' + city.name + ', the only rows in red on this screen. '
        : 'Nothing overdue in ' + city.name + ' today, so nothing in this table is red. ')
        + (extendedCount > 0 ? extendedCount + ' extended, still here and labelled extended, with the original and the new date side by side. ' : '')
        + 'Every row is custody state 0120 issued to person: none of them is 0140, because somebody is holding all of them. A date capped by policy and a provisional date are the system working, so both are grey with their word alias. Every date on this list was derived from a record and capped by the dial: none of them was typed.',

      paneTitle: mode === 'issue' ? 'Issue a loaner' : (mode === 'extend' ? 'Execute an approved extension' : 'Return, and what happens next'),
      paneSub: mode === 'issue'
        ? 'Name, role, team, manager, site, approval and reason are already on the request. You supply the unit and one sentence. The return by is derived and written on the movement row.'
        : (mode === 'extend'
          ? loan.holder + ', ' + unit.tag + '. This screen executes an approved extension, it does not grant one.'
          : loan.holder + ', ' + unit.tag + '. Closing the loan is all this screen does. The grade belongs to the returns screen.'),
      modes: [
        { key: 'issue', label: 'Issue a loaner' },
        { key: 'extend', label: 'Execute an approved extension' },
        { key: 'return', label: 'Return' }
      ].map(m => ({ label: m.label, onClick: () => this.setState({ mode: m.key }), style: this.tab(mode === m.key) })),
      isIssue: mode === 'issue',
      isExtend: mode === 'extend',
      isReturn: mode === 'return',

      requests: (REQUESTS[city.key] || []).map(q => Object.assign({}, q, {
        onClick: () => this.setState({ req: q.ref }),
        style: this.choice(this.state.req === q.ref)
      })),
      poolPick: pickable.map(p => {
        const on = this.state.unit === p.tag;
        return Object.assign({}, p, {
          picked: on,
          badgeWord: on ? 'Picked' : p.word,
          badgeTone: on ? 'neutral' : p.tone,
          belowSpec: !!p.belowSpec, belowSpecWord: p.belowSpecWord || '',
          onClick: () => this.setState({ unit: p.tag }),
          rowStyle: { display: 'flex', alignItems: 'flex-start', gap: 'var(--space-sm)', padding: 'var(--space-md)', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer', background: on ? 'var(--surface-inset)' : 'transparent' },
          boxStyle: { width: '16px', height: '16px', flex: 'none', marginTop: '2px', borderRadius: 'var(--radius-xs)', background: on ? 'var(--accent)' : 'transparent', border: '1px solid ' + (on ? 'var(--accent)' : 'var(--border-strong)'), display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-on-accent)' }
        });
      }),
      poolPickNote: pickable.length + ' unit' + (pickable.length === 1 ? '' : 's') + ' at custody state 0140 in the ' + city.name + ' pool. Issuing one moves it to custody state 0120 with the movement kind loan. A below spec bar unit can cover a short loan but is never a permanent loaner, which is a fact on the unit and not a fault.',
      hasDerivation: !!chosenReq,
      noDerivation: !chosenReq,
      derivation: derivation.map(d => Object.assign({}, d, { dotStyle: this.dot(d.tone) })),
      derivedDate: derivedDate,
      derivedNote: derivedNote,
      boxStyle: { border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', padding: 'var(--space-lg)', background: 'var(--surface-inset)', marginTop: 'var(--space-sm)' },
      issueNote: this.state.issueNote,
      onIssueNote: e => this.setState({ issueNote: e.target.value }),
      issueBlocked: issueBlocked,
      issueBtnLabel: !this.state.req
        ? 'Issue the loaner, pick the approved request first'
        : (!this.state.unit ? 'Issue the loaner, pick a unit from the pool' : 'Issue ' + this.state.unit + ', return by ' + derivedDate),
      issueHint: issueBlocked
        ? 'There is no date field anywhere in this flow, because a typed date is a date somebody guessed.'
        : 'The unit moves from custody state 0140 to custody state 0120, and the movement row carries the movement kind loan with the derived return by on it. From that moment it is not deployable to anyone else, and it is that row overdue is read from.',

      approval: approval || {},
      hasApproval: !!approval,
      noApproval: !approval,
      extendNote: this.state.extendNote,
      onExtendNote: e => this.setState({ extendNote: e.target.value }),
      extendBlocked: extendBlocked,
      extendBtnLabel: approval
        ? 'Write the superseding movement row, return by ' + approval.newDate + ', under ' + approval.ref
        : 'Nothing to execute, no approved extension exists',

      returnLead: 'Closing the loan on ' + unit.tag + ' records that ' + loan.holder + ' handed it back. The loan period closes with its full history, including any days over, and the unit moves from custody state 0120 to custody state 0190 pending inspection at the ' + city.name + ' pool store.',
      returnNote: this.state.returnNote,
      onReturnNote: e => this.setState({ returnNote: e.target.value }),
      returnBlocked: returnBlocked,
      returnBtnLabel: returnBlocked ? 'Close the loan, write one sentence first' : 'Close the loan on ' + unit.tag + ' and move it to custody state 0190',
      awaiting: (AWAITING[city.key] || []).map(a => Object.assign({}, U[a.unit], a)),

      sel: Object.assign({}, unit, {
        holder: loan.holder,
        movementLine: loan.movementLine,
        belowSpec: !!unit.belowSpec, belowSpecWord: unit.belowSpecWord || '',
        facts: (loan.facts || []).map(f => ({ label: f[0], value: f[1] }))
      }),
      codeNotes: [
        { label: 'Every code is four digits, xxyy', note: 'The first two digits name the place, the last two name the state in that place. 0110 is place 01 custody, state 10 available. 0250 is place 02 request, state 50 executing. Same last two digits, different place, and the code says which. A bare two digit state is never printed here.' },
        { label: 'The custody codes on this screen', note: 'A loaner nobody holds is 0140 loaner pool. A loaner somebody holds is 0120 issued to person. Back from loan and awaiting a check is 0190 pending inspection. A machine sitting in repair custody is 0150 in repair. A unit held for a hire is 0160 reserved for an upcoming hire. 0110 available central stock, 0130 issued to location, 0170 in transit between cities and 0180 pending retrieval exist in the same flow and are not used here.' },
        { label: 'A loan is not a state, it is a movement kind', note: 'A loan and a permanent issue are both custody state 0120. The movement kind on the movement row is what marks the loan, and the return by date lives on that same row, so one asset can be loaned many times with different dates.' },
        { label: 'Flows 03 to 06 carry no state numbers yet', note: 'The extension record, the repair lifecycle, the grade and the policy record all have their own lifecycles, and the individual state numbers inside those bands are not assigned by the pack. Each shows its word alias and no number. ' + NLW + ' The request is the exception: flow 02 is numbered, so a request state is written in full, for example 0260 issued.' }
      ],
      log: (loan.log || []).map(l => ({
        event: l[0], when: l[1], actor: l[2], stateLine: l[3],
        dotStyle: this.dot(/passed without return|Escalated/.test(l[0]) ? 'red' : 'grey')
      })),

      definitions: DEFINITIONS,
      definitionNotes: 'Red on this screen means an issue that needs somebody to act, and here that is exactly one thing: a loaner past the return by date in force. Waiting is grey with its word alias, whether that is awaiting a grade, a provisional date, or a policy split still pending. A rule holding somebody back is grey too: a date capped by the policy dial is the system working, not a breach. A unit below the spec bar is grey, because being old is a fact and not a fault. A city below target is grey, because a shortfall in recovery is a fact and not a breach. No state is carried by colour alone, and only custody states carry integers.',
      definitionSources: 'Movement log, append only, read at 23 August 2026, 09:40 IST. Locked PRD section 7.4 and policy record POL-LOAN-02 for the maximum loan period and the per city target. Policy POL-SPEC-01 for the spec bar. Repair records, project records, purchase orders PO-2026-0341, PO-2026-0349, PO-2026-0352, PO-2026-0357 and PO-2026-0361, and the request tracker for every approval cited. Grades are read from the returns screen and are never written here. Per city figures only: no fleet total is printed, the fleet count is unverified.'
    };
  }
}

export default S19LoanerPool
