#!/usr/bin/env node
// Zero-DB demonstration of Domain-Prefixed Integer State Codes (xxyy) & Append-Only Custody Ledger
const ASSET_STATES = {
  1010: "PROCURED_IN_STOCK",
  1020: "RESERVED_FOR_JOINER",
  1030: "ISSUED_ACTIVE_CUSTODY",
  1040: "EXIT_RECOVERY_PENDING",
  1090: "RETIRED_DISPOSED",
};

const custodyLedger = [
  { seq: 1, assetTag: "LAP-00421", ts: "2026-09-01T09:00:00Z", state: 1010, holder: "IT_STORE_HQ", costMinor: 129900 },
  { seq: 2, assetTag: "LAP-00421", ts: "2026-09-03T10:15:00Z", state: 1020, holder: "JOINER:emp_882", costMinor: 129900 },
  { seq: 3, assetTag: "LAP-00421", ts: "2026-09-05T11:00:00Z", state: 1030, holder: "EMP:emp_882", costMinor: 129900 },
];

const current = custodyLedger[custodyLedger.length - 1];
console.log(JSON.stringify({
  assetTag: current.assetTag,
  derivedStateCode: current.state,
  derivedStateAlias: ASSET_STATES[current.state],
  currentCustodian: current.holder,
  bookValueMinorUnits: current.costMinor,
  ledgerHistoryCount: custodyLedger.length,
}, null, 2));
