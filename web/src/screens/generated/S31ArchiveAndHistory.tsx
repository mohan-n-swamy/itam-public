// GENERATED from "S31 Archive And History.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S31 Archive And History"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Accordion, Alert, BarRow, Button, ChartFrame, ExportMenu, Input, Logo, NavRail, Select, ThemeToggle, TopBar
import './S31ArchiveAndHistory.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAt": "23 August 2026, 14:20 IST",
  "zebraRows": true
}

const TONE = {
  neutral: { color: "var(--text-muted)", background: "var(--surface-inset)" },
  success: { color: "var(--text-success)", background: "var(--surface-success-soft)" },
  danger: { color: "var(--text-danger)", background: "var(--surface-danger-soft)" },
  outline: { color: "var(--text-heading)", background: "transparent", border: "1px solid var(--border-strong)" }
};

// archiveState: "archived" | "superseded" | "purged". decision: true renders a dark outline, never red.
// evidenceComplete is an explicit flag, never inferred from words.
const RECORDS = [
  {
    id: "ORG-LAP-04003", entity: "Asset", what: "MacBook Air 13, 2023 build",
    archiveState: "archived", archivedOn: "2 August 2026", place: "Hyderabad, Techpark lab", cc: "CC-IT-02",
    holder: "Holder at archive: Sneha Pillai, left 18 July 2026", holderKey: "sneha",
    outcome: "Disposed through ITAD", lastState: "Disposed, flow 05 disposal and data gate, code NEEDS_LIVE_WIRE",
    evidenceComplete: false, evidenceGap: true,
    note: "ITAD certificate linked. Wipe evidence is missing, so the data-gate claim cannot be shown.",
    retention: "Retain to 31 March 2033", retNote: "Data gate, 7 years",
    linkLabel: "Asset detail", money: "Purchase cost, actual Rs 92,400", locKey: "hyd"
  },
  {
    id: "ORG-DSK-00612", entity: "Asset", what: "Dell OptiPlex 3000, lab bench unit",
    archiveState: "archived", archivedOn: "28 July 2026", place: "Bengaluru, Westside lab", cc: "CC-LAB-04",
    holder: "Holder at archive: the Westside lab, 0130 Issued to location", holderKey: "location",
    outcome: "Disposed through ITAD", lastState: "Disposed, flow 05 disposal and data gate, code NEEDS_LIVE_WIRE",
    evidenceComplete: false, evidenceGap: true,
    note: "No wipe evidence and no ITAD certificate linked.",
    retention: "Retain to 31 March 2033", retNote: "Data gate, 7 years",
    linkLabel: "Asset detail", money: "Purchase cost, actual Rs 54,200", locKey: "blr"
  },
  {
    id: "ORG-LAP-03887", entity: "Asset", what: "MacBook Pro 14, 2022 build",
    archiveState: "archived", archivedOn: "12 June 2026", place: "Bengaluru, Westside lab", cc: "CC-IT-01",
    holder: "Holder at archive: Rohit Verma, left 30 May 2026", holderKey: "rohit",
    outcome: "Disposed through ITAD", lastState: "0190 Pending inspection before the data gate, then flow 05, code NEEDS_LIVE_WIRE",
    evidenceComplete: true,
    note: "Wipe evidence WIPE-2026-0119 and certificate ITAD-2026-0042 both linked.",
    retention: "Retain to 31 March 2033", retNote: "Data gate, 7 years",
    linkLabel: "Asset detail", money: "Purchase cost, actual Rs 1,84,900", locKey: "blr"
  },
  {
    id: "CONTRACT-VEN-0018", entity: "Contract", what: "Annual maintenance, Zenith Systems",
    archiveState: "archived", archivedOn: "8 April 2026", place: "Bengaluru, all sites", cc: "CC-IT-01",
    holder: "Signed by Deepa Menon, Finance", holderKey: "deepa",
    outcome: "Cancelled by NorthstarOps, 60 days notice served", lastState: "Cancelled, flow band not applicable to contracts, code NEEDS_LIVE_WIRE",
    decision: true, evidenceComplete: false,
    note: "Cancellation letter and the vendor acknowledgement are both linked.",
    retention: "Retain to 31 March 2032", retNote: "Contract term plus 3 years",
    linkLabel: "Contracts", money: "Committed value at cancellation Rs 4,20,000, shown apart from actual", locKey: "blr"
  },
  {
    id: "ENT-2026-0114", entity: "Entitlement", what: "Adobe Creative Cloud, single seat entitlement",
    archiveState: "archived", archivedOn: "30 May 2026", place: "Delhi, Westgate office", cc: "CC-MKT-03",
    holder: "Holder at archive: Rohit Verma, left 30 May 2026", holderKey: "rohit",
    outcome: "Ended on the last working day", lastState: "Ended, entitlement period record closed, code NEEDS_LIVE_WIRE",
    evidenceComplete: false,
    note: "Renewals were new period records, so every earlier period stays readable.",
    retention: "Retain to 31 March 2032", retNote: "Contract term plus 3 years",
    linkLabel: "Contracts", money: "", locKey: "del"
  },
  {
    id: "SEAT-MSFT-0221", entity: "Licence seat", what: "Microsoft 365 E3 seat",
    archiveState: "archived", archivedOn: "31 May 2026", place: "Delhi, Westgate office", cc: "CC-MKT-03",
    holder: "Holder at archive: Rohit Verma, left 30 May 2026", holderKey: "rohit",
    outcome: "Reclaimed to the pool", lastState: "Reclaimed, seat assignment closed, code NEEDS_LIVE_WIRE",
    evidenceComplete: false, note: "",
    retention: "Retain to 31 March 2029", retNote: "Licence records, 3 years",
    linkLabel: "Licence pools", money: "", locKey: "del"
  },
  {
    id: "PROD-LAP-014", entity: "Product", what: "Dell Latitude 5440, standard analyst build",
    archiveState: "superseded", archivedOn: "1 May 2026", place: "All sites", cc: "CC-IT-01",
    holder: "Retired by Arun Sethi, IT ops", holderKey: "arun",
    outcome: "Retired from the register, superseded by PROD-LAP-021", lastState: "Retired, product register record closed, code NEEDS_LIVE_WIRE",
    evidenceComplete: false,
    note: "Assets already built to this product keep pointing at it, which is why it stays readable.",
    retention: "Retain while any asset references it", retNote: "Register record",
    linkLabel: "Product register", money: "", locKey: "all"
  },
  {
    id: "VEN-0031", entity: "Vendor", what: "Zenith Systems, repair and AMC vendor",
    archiveState: "archived", archivedOn: "10 April 2026", place: "Bengaluru, registered office", cc: "CC-IT-01",
    holder: "Removed by Priya Raghavan, IT governance", holderKey: "priya",
    outcome: "Suspended, then removed from the register", lastState: "Removed, vendor register record closed, code NEEDS_LIVE_WIRE",
    decision: true, evidenceComplete: false,
    note: "While suspended this vendor correctly blocked 2 purchase orders. That was the rule doing its job.",
    retention: "Retain to 31 March 2032", retNote: "Contract term plus 3 years",
    linkLabel: "Vendor register", money: "", locKey: "blr"
  },
  {
    id: "SKU-DSK-0042", entity: "Model", what: "Dell OptiPlex 3000 micro, 8 GB",
    archiveState: "superseded", archivedOn: "20 April 2026", place: "All sites", cc: "CC-IT-01",
    holder: "Withdrawn by the manufacturer", holderKey: "system",
    outcome: "Withdrawn, superseded by SKU-DSK-0057", lastState: "Withdrawn, SKU catalogue record closed, code NEEDS_LIVE_WIRE",
    decision: true, evidenceComplete: false, note: "",
    retention: "Retain while any asset references it", retNote: "Catalogue record",
    linkLabel: "SKU catalogue", money: "", locKey: "all"
  },
  {
    id: "P-2118", entity: "Person", what: "Rohit Verma, Marketing",
    archiveState: "archived", archivedOn: "30 May 2026", place: "Delhi, Westgate office", cc: "CC-MKT-03",
    holder: "Left on 30 May 2026", holderKey: "rohit",
    outcome: "Left, all custody closed and all derived access ended", lastState: "Left, people record closed, code NEEDS_LIVE_WIRE",
    evidenceComplete: false,
    note: "The last asset held by this person sat in 0180 Pending retrieval until 29 May 2026, when custody closed. That code belongs to the asset, not to this record. Derived access ended with the people record, so nothing needed revoking by hand.",
    retention: "Retain while employed, then 3 years", retNote: "People record",
    linkLabel: "People register", money: "", locKey: "del"
  },
  {
    id: "LOC-BLR-07", entity: "Location", what: "Bengaluru, Metro Central collection centre",
    archiveState: "archived", archivedOn: "30 April 2026", place: "Bengaluru, Metro Central", cc: "CC-OPS-06",
    holder: "Closed by Meera Iyer, IT ops", holderKey: "meera",
    outcome: "Closed, 14 assets transferred to Westside", lastState: "Closed, flow 04 transfer moved the assets, code NEEDS_LIVE_WIRE",
    evidenceComplete: false,
    note: "The transfer records stay linked, so each asset's history still names this site.",
    retention: "Retain to 31 March 2033", retNote: "Site records, 7 years",
    linkLabel: "Locations", money: "", locKey: "blr"
  },
  {
    id: "INT-0009", entity: "Integration", what: "Legacy asset CSV importer",
    archiveState: "archived", archivedOn: "15 April 2026", place: "All sites", cc: "CC-IT-01",
    holder: "Decommissioned by Arun Sethi, IT ops", holderKey: "arun",
    outcome: "Decommissioned, replaced by the people record sync", lastState: "Decommissioned, integration record closed, code NEEDS_LIVE_WIRE",
    evidenceComplete: false,
    note: "Its service identity keeps its own audit entries, which is why the record is not purged.",
    retention: "Retain to 31 March 2033", retNote: "Integration records, 7 years",
    linkLabel: "Integrations", money: "", locKey: "all"
  },
  {
    id: "REQ-2026-00118", entity: "Request", what: "Laptop request, Marketing",
    archiveState: "archived", archivedOn: "12 April 2026", place: "Delhi, Westgate office", cc: "CC-MKT-03",
    holder: "Raised by Kavya Nair, Marketing", holderKey: "kavya",
    outcome: "Expired before finance approval", lastState: "0290 Expired, from 0240 Finance approval pending",
    decision: true, evidenceComplete: false, note: "",
    retention: "Retain to 31 March 2030", retNote: "Request records, 4 years",
    linkLabel: "Requests", money: "", locKey: "del"
  },
  {
    id: "REQ-2026-00097", entity: "Request", what: "Monitor request, Lab operations",
    archiveState: "archived", archivedOn: "3 April 2026", place: "Hyderabad, Techpark lab", cc: "CC-LAB-04",
    holder: "Raised by Sneha Pillai, left 18 July 2026", holderKey: "sneha",
    outcome: "Cancelled by the requester", lastState: "0285 Cancelled, from 0210 Submitted",
    decision: true, evidenceComplete: false, note: "",
    retention: "Retain to 31 March 2030", retNote: "Request records, 4 years",
    linkLabel: "Requests", money: "", locKey: "hyd"
  }
];

const TOMBSTONES = [
  {
    id: "P-1904", entity: "Person", purgedOn: "1 April 2026",
    rule: "People record, 3 years after leaving",
    actor: "retention-job, authorised by the data protection owner",
    entry: "Entry E-2026-19042",
    line: "A person record existed and was purged. Name, contact details and every field are gone and cannot be recovered from here or anywhere else in this system.",
    fields: "What survives: the identifier, the entity kind, the purge date, the rule applied, the authorising actor and the audit trail entry. Custody history that referenced this person now reads as a purged holder, so no asset loses its trail."
  },
  {
    id: "CONSENT-2022-0311", entity: "Consent record", purgedOn: "1 April 2026",
    rule: "Consent records, 3 years after the entitlement ended",
    actor: "retention-job, authorised by the data protection owner",
    entry: "Entry E-2026-19051",
    line: "A consent record existed and was purged. The consent text and the signature are gone.",
    fields: "What survives: the identifier, the entity kind, the purge date, the rule applied, the authorising actor and the audit trail entry."
  },
  {
    id: "ORG-LAP-01772", entity: "Asset", purgedOn: "1 April 2026",
    rule: "Asset records, 7 years after disposal",
    actor: "retention-job, authorised by the data protection owner",
    entry: "Entry E-2026-19066",
    line: "An asset record existed and was purged. Serial, configuration, cost and movement detail are gone, so no purchase cost or book value is shown for it.",
    fields: "What survives: the identifier, the entity kind, the purge date, the rule applied, the authorising actor and the audit trail entry."
  }
];

// Outcome group is an explicit key per record, never inferred from the words in the outcome line.
const GROUP = {
  "ORG-LAP-04003": "disposed", "ORG-DSK-00612": "disposed", "ORG-LAP-03887": "disposed",
  "CONTRACT-VEN-0018": "decision", "VEN-0031": "decision", "REQ-2026-00118": "decision", "REQ-2026-00097": "decision",
  "ENT-2026-0114": "ended", "SEAT-MSFT-0221": "ended", "P-2118": "ended", "LOC-BLR-07": "ended", "INT-0009": "ended",
  "PROD-LAP-014": "replaced", "SKU-DSK-0042": "replaced"
};

const GROUP_LABEL = [
  { id: "disposed", label: "Disposed through ITAD", tone: "var(--chart-1)" },
  { id: "decision", label: "Cancelled, expired or removed by decision", tone: "var(--chart-2)" },
  { id: "ended", label: "Ended, reclaimed or closed", tone: "var(--chart-1)" },
  { id: "replaced", label: "Retired, superseded or withdrawn", tone: "var(--chart-2)" },
  { id: "purged", label: "Purged, tombstone only", tone: "var(--chart-1)" }
];

const STATE_CHIPS = [
  { id: "all", label: "All" },
  { id: "archived", label: "Archived" },
  { id: "superseded", label: "Superseded" },
  { id: "purged", label: "Purged, tombstone only" }
];

const ENTITIES = ["Any entity", "Asset", "Contract", "Entitlement", "Licence seat", "Product", "Vendor", "Model", "Person", "Location", "Integration", "Request", "Consent record"];

const DATES = [
  { value: "apr", label: "1 April 2026, financial year to date" },
  { value: "jul", label: "1 July 2026" },
  { value: "aug", label: "1 August 2026" }
];

const LOCATIONS = [
  { value: "any", label: "Any location" },
  { value: "blr", label: "Bengaluru, all sites" },
  { value: "hyd", label: "Hyderabad, Techpark lab" },
  { value: "del", label: "Delhi, Westgate office" },
  { value: "noi", label: "Noida, Central office" }
];

const COST_CENTRES = ["Any cost centre", "CC-IT-01", "CC-IT-02", "CC-LAB-04", "CC-MKT-03", "CC-OPS-06"];

const HOLDERS = [
  { value: "any", label: "Any holder at archive" },
  { value: "rohit", label: "Rohit Verma, left 30 May 2026" },
  { value: "sneha", label: "Sneha Pillai, left 18 July 2026" },
  { value: "location", label: "Held by a location, 0130" },
  { value: "system", label: "No holder, register record" }
];

const CUTOFF = { apr: "2026-04-01", jul: "2026-07-01", aug: "2026-08-01" };

// Desktop shell rail. Main rail first, governance second, visually separated. The active
// item is set per screen: on this one it is assets.
const RAIL_MAIN = [
  { label: "Today", items: [
    { id: "today", icon: "warning", label: "Exception queues" },
    { id: "mywork", icon: "assignment_turned_in", label: "My work" }
  ] },
  { label: "Assets", items: [
    { id: "register", icon: "list_alt", label: "Register" },
    { id: "intake", icon: "qr_code_scanner", label: "Intake and capture" },
    { id: "procurement", icon: "receipt_long", label: "Procurement and POs" },
    { id: "transfers", icon: "swap_horiz", label: "Transfers" },
    { id: "loaner", icon: "schedule", label: "Loaner pool" },
    { id: "returns", icon: "assignment_return", label: "Returns and disposal" },
    { id: "recon", icon: "balance", label: "Reconciliation" }
  ] },
  { label: "Software", items: [
    { id: "licences", icon: "vpn_key", label: "Licence pools" },
    { id: "products", icon: "apps", label: "Products" },
    { id: "onboarding", icon: "login", label: "Onboarding" }
  ] },
  { label: "People", items: [
    { id: "holdings", icon: "person", label: "Holdings by person" },
    { id: "sponsored", icon: "person_add", label: "Sponsored people" }
  ] },
  { label: "Places", items: [{ id: "locations", icon: "location_on", label: "Locations and cities" }] },
  { label: "Services", items: [{ id: "connections", icon: "hub", label: "Connections and services" }] },
  { label: "Money", items: [
    { id: "finance", icon: "currency_rupee", label: "Finance" },
    { id: "contracts", icon: "description", label: "Contracts and renewals" },
    { id: "vendors", icon: "store", label: "Vendors" }
  ] },
  { label: "Insight", items: [
    { id: "reports", icon: "bar_chart", label: "Reports" },
    { id: "portfolio", icon: "pie_chart", label: "Portfolio" },
    { id: "archive", icon: "inventory_2", label: "Archive" }
  ] },
  { label: "Requests", items: [{ id: "requests", icon: "fact_check", label: "Request register" }] }
];

const RAIL_GOVERNANCE = [
  { id: "security", icon: "shield", label: "Security console" },
  { id: "rbac", icon: "lock", label: "RBAC and roles" },
  { id: "admin", icon: "settings", label: "Admin configuration" },
  { id: "sync", icon: "sync", label: "Sync health" },
  { id: "audit", icon: "history", label: "Audit log" },
  { id: "bulk", icon: "layers", label: "Bulk jobs" },
  { id: "policy", icon: "policy", label: "IT policy" }
];

const RAIL_STYLE = { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" };
const GOV_STYLE  = { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" };

const MONTHS = { January: "01", February: "02", March: "03", April: "04", May: "05", June: "06", July: "07", August: "08", September: "09", October: "10", November: "11", December: "12" };

function iso(dateWords) {
  const bits = dateWords.split(" ");
  const d = bits[0].padStart(2, "0");
  return bits[2] + "-" + (MONTHS[bits[1]] || "01") + "-" + d;
}

class S31ArchiveAndHistory extends DCLogic {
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
          <div style={{"minHeight":"100vh","overflowX":"auto","background":"var(--surface-sunken)","font":"var(--type-body)","color":"var(--text-body)"}}>
            <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","overflowX":"auto","overflowY":"hidden","background":"var(--surface-card)","boxShadow":"var(--shadow-sm)"}}>
              {"\n\n  "}
              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-lg)","height":"var(--header-height)","padding":"0 var(--space-xl)","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-card)","minWidth":"1280px"}}>
                {"\n    "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flex":"0 0 auto"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo height={"22"} assetPath={"assets"} />
                  </div>
                  {"\n      "}
                  <span style={{"width":"1px","height":"24px","background":"var(--border-subtle)"}} />
                  {"\n      "}
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"IT assets"}
                  </span>
                  {"\n    "}
                </div>
                {"\n    "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"1 1 auto","minWidth":"0","maxWidth":"560px"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Input icon={"search"} placeholder={"Scan a tag, or type a serial, or REQ-2026-00417"} aria-label={"Search assets, serials and requests"} {...DcProps(R(v," searchProps "))} />
                  </div>
                  {"\n      "}
                  <span style={{"display":"flex","gap":"var(--space-3xs)","flex":"0 0 auto"}}>
                    {"\n        "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"Ctrl"}
                    </span>
                    {"\n        "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"K"}
                    </span>
                    {"\n      "}
                  </span>
                  {"\n    "}
                </div>
                {"\n    "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto","marginLeft":"auto","paddingLeft":"var(--space-md)","borderLeft":"1px solid var(--border-subtle)"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.ThemeToggle storageKey={"s31-theme"} compact={R(v," false ")} />
                  </div>
                  {"\n      "}
                  <span style={{"width":"32px","height":"32px","borderRadius":"var(--radius-circle)","background":"var(--surface-inset)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--type-label)","color":"var(--text-muted)","flex":"0 0 auto"}}>
                    {"RM"}
                  </span>
                  {"\n      "}
                  <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                    {"\n        "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Rohit Menon"}
                    </span>
                    {"\n        "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-faint)"}}>
                      {"IT lead, Bengaluru, signed in with SSO OAuth"}
                    </span>
                    {"\n      "}
                  </span>
                  {"\n    "}
                </div>
                {"\n  "}
              </div>
              {"\n\n  "}
              <div style={{"display":"flex","alignItems":"stretch","minWidth":"1280px"}}>
                {"\n\n    "}
                <div style={{"flex":"0 0 var(--rail-width)","display":"flex","flexDirection":"column","borderRight":"1px solid var(--border-subtle)","background":"var(--surface-card)"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.NavRail {...DcProps(R(v," navMain "))} />
                  </div>
                  {"\n      "}
                  <div style={{"marginTop":"auto","borderTop":"var(--border-width-thick) solid var(--border-default)","background":"var(--surface-inset)"}}>
                    {"\n        "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.NavRail {...DcProps(R(v," navGovernance "))} />
                    </div>
                    {"\n      "}
                  </div>
                  {"\n    "}
                </div>
                {"\n\n    "}
                <div style={{"flex":"1 1 auto","minWidth":"1044px","display":"flex","flexDirection":"column","background":"var(--surface-sunken)"}}>
                  {"\n\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.TopBar title={"Archive and history"} subtitle={Rs(v,["Slice: "," sliceLabel ",". Archived on or after "," fromLabel ",". As at "," asAt ","."])} {...DcProps(R(v," topBarProps "))} />
                  </div>
                  {"\n\n      "}
                  <div style={{"flex":"1 1 auto","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xl)"}}>
                    <main style={{"padding":"var(--space-3xl) var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px","width":"100%","boxSizing":"border-box"}}>
                      {"\n\n  "}
                      <section style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                        {"\n    "}
                        <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                          {"\n      "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Governance"}
                          </span>
                          {"\n      "}
                          <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                            {"Archive and history"}
                          </h1>
                          {"\n      "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"What did we used to hold, and what became of it. Slice: "}
                            {T(v," sliceLabel ")}
                            {". Archived on or after "}
                            {T(v," fromLabel ")}
                            {". As at "}
                            {T(v," asAt ")}
                            {"."}
                          </p>
                          {"\n    "}
                        </div>
                        {"\n    "}
                        <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto"}}>
                          {"\n      "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Export cohort for audit"} size={"md"} onExport={R(v," onExport ")} />
                          </div>
                          {"\n    "}
                        </div>
                        {"\n  "}
                      </section>
                      {"\n\n  "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Alert tone={"info"} title={"This screen reads. It writes nothing at all."}>
                          {"Nothing here can be edited, archived, restored or purged from this screen: it has no write path. An archived record keeps answering questions after it stops being active, so it stays readable. A superseded record stays visible next to the record that replaced it. A purged record leaves a tombstone, because the record is gone but the fact that it existed and was purged is not."}
                        </__DS.Alert>
                      </div>
                      {"\n\n  "}
                      <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                        {"\n    "}
                        <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                          {"\n      "}
                          <div className={"ui-card__head"}>
                            {"\n        "}
                            <div style={{"minWidth":"0"}}>
                              {"\n          "}
                              <h2 className={"ui-card__title"}>
                                {"Archive filter"}
                              </h2>
                              {"\n          "}
                              <p className={"ui-card__sub"}>
                                {"One filter across every entity that can be archived. Cut by entity, date, location, cost centre and holder at archive."}
                              </p>
                              {"\n        "}
                            </div>
                            {"\n      "}
                          </div>
                          {"\n      "}
                          <div style={{"display":"flex","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                            {"\n        "}
                            <div className="sc-host-x" style={{"width":"236px"}}>
                              <__DS.Select label={"Entity"} options={R(v," entityOptions ")} value={R(v," entity ")} onChange={R(v," onEntity ")} />
                            </div>
                            {"\n        "}
                            <div className="sc-host-x" style={{"width":"236px"}}>
                              <__DS.Select label={"Archived on or after"} options={R(v," dateOptions ")} value={R(v," from ")} onChange={R(v," onFrom ")} />
                            </div>
                            {"\n        "}
                            <div className="sc-host-x" style={{"width":"258px"}}>
                              <__DS.Select label={"Location at archive"} options={R(v," locationOptions ")} value={R(v," location ")} onChange={R(v," onLocation ")} />
                            </div>
                            {"\n        "}
                            <div className="sc-host-x" style={{"width":"214px"}}>
                              <__DS.Select label={"Cost centre"} options={R(v," costCentreOptions ")} value={R(v," costCentre ")} onChange={R(v," onCostCentre ")} />
                            </div>
                            {"\n        "}
                            <div className="sc-host-x" style={{"width":"236px"}}>
                              <__DS.Select label={"Holder at archive"} options={R(v," holderOptions ")} value={R(v," holder ")} onChange={R(v," onHolder ")} />
                            </div>
                            {"\n      "}
                          </div>
                          {"\n      "}
                          <div style={{"display":"flex","gap":"var(--space-2xs)","flexWrap":"wrap","alignItems":"center"}}>
                            {"\n        "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)","marginRight":"var(--space-2xs)"}}>
                              {"Archive state"}
                            </span>
                            {"\n        "}
                            {Arr(R(v," stateChips ")).map((__it, __i) => { const v15 = { ...v, "c": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n          "}
                                <button type={"button"} className={"ui-btn ui-btn--sm"} aria-pressed={R(v15," c.pressed ")} onClick={R(v15," c.onClick ")} style={S(R(v15," c.style "))}>
                                  {T(v15," c.label ")}
                                  {" "}
                                  <span className={"s31-num"} style={{"fontWeight":"400","opacity":".75"}}>
                                    {T(v15," c.count ")}
                                  </span>
                                </button>
                                {"\n        "}
                              </React.Fragment>
                            ) })}
                            {"\n      "}
                          </div>
                          {"\n      "}
                          <p className={"ui-card__foot"}>
                            {T(v," filterSummary ")}
                          </p>
                          {"\n    "}
                        </div>
                        {"\n\n    "}
                        {R(v," evidenceGapOpen ") ? (<>
                          {"\n      "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Alert tone={"danger"} title={"2 archived disposal records carry no wipe evidence"}>
                              {"\n        "}
                              <span>
                                {"ORG-LAP-04003 and ORG-DSK-00612 were archived as disposed with no wipe evidence document linked, so their data-gate claim cannot be shown to an auditor. Somebody has to act: evidence is attached on the data gate and disposal screen, never here."}
                              </span>
                              {"\n        "}
                              <span style={{"display":"flex","gap":"var(--space-sm)","marginTop":"var(--space-sm)","flexWrap":"wrap"}}>
                                {"\n          "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Button variant={"primary"} size={"sm"} icon={"filter_alt"} onClick={R(v," showGap ")}>
                                    {"Show these 2 records"}
                                  </__DS.Button>
                                </div>
                                {"\n          "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Button variant={"ghost"} size={"sm"} iconAfter={"open_in_new"}>
                                    {"Open data gate and disposal"}
                                  </__DS.Button>
                                </div>
                                {"\n        "}
                              </span>
                              {"\n      "}
                            </__DS.Alert>
                          </div>
                          {"\n    "}
                        </>) : null}
                        {"\n\n    "}
                        <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                          {"\n      "}
                          <div className={"ui-card__head"}>
                            {"\n        "}
                            <div style={{"minWidth":"0"}}>
                              {"\n          "}
                              <h2 className={"ui-card__title"}>
                                {"What became of it"}
                              </h2>
                              {"\n          "}
                              <p className={"ui-card__sub"}>
                                {"Outcomes recorded on the records this screen is showing, cut by the filters above. "}
                                {T(v," sliceLabel ")}
                                {", archived on or after "}
                                {T(v," fromLabel ")}
                                {", as at "}
                                {T(v," asAt ")}
                                {"."}
                              </p>
                              {"\n        "}
                            </div>
                            {"\n      "}
                          </div>
                          {"\n      "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ChartFrame title={"Cohort by recorded outcome"} subtitle={"Counts of the archived, superseded and purged records listed below, not a fleet figure. Outcome group is a stored key on each record."} series={R(v," chartSeries ")} source={R(v," chartSource ")}>
                              {"\n        "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","paddingTop":"var(--space-sm)"}}>
                                {"\n          "}
                                {Arr(R(v," outcomeBars ")).map((__it, __i) => { const v17 = { ...v, "b": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n            "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.BarRow label={R(v17," b.label ")} value={R(v17," b.value ")} max={R(v17," b.max ")} display={R(v17," b.display ")} share={R(v17," b.share ")} tone={R(v17," b.tone ")} />
                                    </div>
                                    {"\n          "}
                                  </React.Fragment>
                                ) })}
                                {"\n          "}
                                {R(v," barsEmpty ") ? (<>
                                  {"\n            "}
                                  <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                                    {"No records match these filters, so there are no outcomes to count."}
                                  </p>
                                  {"\n          "}
                                </>) : null}
                                {"\n        "}
                              </div>
                              {"\n      "}
                            </__DS.ChartFrame>
                          </div>
                          {"\n    "}
                        </div>
                        {"\n\n    "}
                        <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                          {"\n      "}
                          <div className={"ui-card__head"}>
                            {"\n        "}
                            <div style={{"minWidth":"0"}}>
                              {"\n          "}
                              <h2 className={"ui-card__title"}>
                                {"Archived and superseded records"}
                              </h2>
                              {"\n          "}
                              <p className={"ui-card__sub"}>
                                {T(v," cohortShowing ")}
                                {" Each row opens its owning screen in include-archived mode."}
                              </p>
                              {"\n        "}
                            </div>
                            {"\n        "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.ExportMenu label={"Export this cohort"} onExport={R(v," onExport ")} />
                            </div>
                            {"\n      "}
                          </div>
                          {"\n      "}
                          <div className={"ui-table__scroll"}>
                            {"\n        "}
                            <div className={"ui-table"} role={"table"}>
                              {"\n          "}
                              <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"210px 150px minmax(250px, 1fr) 186px 176px 210px"}}>
                                {"\n            "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Record"}
                                </span>
                                {"\n            "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Archive state"}
                                </span>
                                {"\n            "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"What became of it"}
                                </span>
                                {"\n            "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Where and whose"}
                                </span>
                                {"\n            "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Retention label"}
                                </span>
                                {"\n            "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Detail"}
                                </span>
                                {"\n          "}
                              </div>
                              {"\n          "}
                              {Arr(R(v," rows ")).map((__it, __i) => { const v16 = { ...v, "r": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n            "}
                                  <div className={Rs(v16,["ui-table__row "," zebraClass ",""])} role={"row"} style={{"gridTemplateColumns":"210px 150px minmax(250px, 1fr) 186px 176px 210px","alignItems":"start"}}>
                                    {"\n              "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"2px"}}>
                                      {"\n                "}
                                      <span className={"s31-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                        {T(v16," r.id ")}
                                      </span>
                                      {"\n                "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                        {T(v16," r.what ")}
                                      </span>
                                      {"\n                "}
                                      <span className={"ui-badge"} style={S(R(v16," r.entityStyle "))}>
                                        {T(v16," r.entity ")}
                                      </span>
                                      {"\n              "}
                                    </span>
                                    {"\n              "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                      {"\n                "}
                                      <span className={"ui-badge"} style={S(R(v16," r.stateStyle "))}>
                                        {T(v16," r.state ")}
                                      </span>
                                      {"\n                "}
                                      <span className={"s31-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," r.archivedOn ")}
                                      </span>
                                      {"\n              "}
                                    </span>
                                    {"\n              "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                      {"\n                "}
                                      <span style={{"color":"var(--text-heading)","fontWeight":"600","textWrap":"pretty"}}>
                                        {T(v16," r.outcome ")}
                                      </span>
                                      {"\n                "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                        {"Last state in its own flow: "}
                                        <span className={"s31-num"}>
                                          {T(v16," r.lastState ")}
                                        </span>
                                      </span>
                                      {"\n                "}
                                      {R(v16," r.hasIssue ") ? (<>
                                        {"\n                  "}
                                        <span className={"ui-badge"} style={S(R(v16," r.issueStyle "))}>
                                          {T(v16," r.issueWord ")}
                                        </span>
                                        {"\n                "}
                                      </>) : null}
                                      {"\n                "}
                                      {R(v16," r.hasNote ") ? (<>
                                        {"\n                  "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                          {T(v16," r.note ")}
                                        </span>
                                        {"\n                "}
                                      </>) : null}
                                      {"\n              "}
                                    </span>
                                    {"\n              "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      {"\n                "}
                                      <span>
                                        {T(v16," r.place ")}
                                      </span>
                                      {"\n                "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {"Cost centre "}
                                        <span className={"s31-num"}>
                                          {T(v16," r.cc ")}
                                        </span>
                                      </span>
                                      {"\n                "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                        {T(v16," r.holder ")}
                                      </span>
                                      {"\n              "}
                                    </span>
                                    {"\n              "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                      {"\n                "}
                                      <span className={"ui-badge"} style={S(R(v16," r.retStyle "))}>
                                        {T(v16," r.retention ")}
                                      </span>
                                      {"\n                "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                        {T(v16," r.retNote ")}
                                      </span>
                                      {"\n              "}
                                    </span>
                                    {"\n              "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                      {"\n                "}
                                      <a href={"#"} style={{"display":"inline-flex","alignItems":"baseline","gap":"var(--space-3xs)"}}>
                                        {T(v16," r.linkLabel ")}
                                        <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                          {"open_in_new"}
                                        </span>
                                      </a>
                                      {"\n                "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                        {"Opens with include archived on."}
                                      </span>
                                      {"\n                "}
                                      {R(v16," r.hasMoney ") ? (<>
                                        {"\n                  "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                          {T(v16," r.money ")}
                                        </span>
                                        {"\n                "}
                                      </>) : null}
                                      {"\n              "}
                                    </span>
                                    {"\n            "}
                                  </div>
                                  {"\n          "}
                                </React.Fragment>
                              ) })}
                              {"\n        "}
                            </div>
                            {"\n      "}
                          </div>
                          {"\n      "}
                          {R(v," rowsEmpty ") ? (<>
                            {"\n        "}
                            <div className={"ui-empty"}>
                              {"\n          "}
                              <p className={"ui-empty__title"}>
                                {"No archived records match these filters"}
                              </p>
                              {"\n          "}
                              <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                                {T(v," emptyLine ")}
                              </p>
                              {"\n        "}
                            </div>
                            {"\n      "}
                          </>) : null}
                          {"\n      "}
                          <p className={"ui-card__foot"}>
                            {"Sorted by archive date, newest first. Retention is a label read from the record. This screen displays it and never acts on it."}
                          </p>
                          {"\n    "}
                        </div>
                        {"\n\n    "}
                        <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                          {"\n      "}
                          <div className={"ui-card__head"}>
                            {"\n        "}
                            <div style={{"minWidth":"0"}}>
                              {"\n          "}
                              <h2 className={"ui-card__title"}>
                                {"Tombstones, records purged under a retention rule"}
                              </h2>
                              {"\n          "}
                              <p className={"ui-card__sub"}>
                                {"The record is gone. The fact that it existed and was purged is not. Cut by entity and purge date only, as at "}
                                {T(v," asAt ")}
                                {"."}
                              </p>
                              {"\n        "}
                            </div>
                            {"\n        "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.ExportMenu label={"Export tombstones"} onExport={R(v," onExport ")} />
                            </div>
                            {"\n      "}
                          </div>
                          {"\n      "}
                          {R(v," tombsHidden ") ? (<>
                            {"\n        "}
                            <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                              {"A purged record keeps no location, no cost centre and no holder, and no evidence document, because those fields are gone. Tombstones cannot be matched against those filters, so none are listed while one of them is set. Clear location, cost centre and holder to list them again."}
                            </p>
                            {"\n      "}
                          </>) : null}
                          {"\n      "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n        "}
                            {Arr(R(v," tombstones ")).map((__it, __i) => { const v15 = { ...v, "t": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n          "}
                                <div style={{"border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-sm)","background":"var(--surface-inset)"}}>
                                  {"\n            "}
                                  <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                    {"\n              "}
                                    <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)"}}>
                                      {"block"}
                                    </span>
                                    {"\n              "}
                                    <span className={"s31-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                      {T(v15," t.id ")}
                                    </span>
                                    {"\n              "}
                                    <span className={"ui-badge"} style={S(R(v15," t.stateStyle "))}>
                                      {"Purged"}
                                    </span>
                                    {"\n              "}
                                    <span className={"ui-badge"} style={S(R(v15," t.entityStyle "))}>
                                      {T(v15," t.entity ")}
                                    </span>
                                    {"\n            "}
                                  </div>
                                  {"\n            "}
                                  <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                                    {T(v15," t.line ")}
                                  </p>
                                  {"\n            "}
                                  <div style={{"display":"grid","gridTemplateColumns":"repeat(4, minmax(0, 1fr))","gap":"var(--space-md)"}}>
                                    {"\n              "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {"Purged on"}
                                      </span>
                                      <span className={"s31-num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                        {T(v15," t.purgedOn ")}
                                      </span>
                                    </span>
                                    {"\n              "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {"Rule applied"}
                                      </span>
                                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                        {T(v15," t.rule ")}
                                      </span>
                                    </span>
                                    {"\n              "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {"Authorised by"}
                                      </span>
                                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                        {T(v15," t.actor ")}
                                      </span>
                                    </span>
                                    {"\n              "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                        {"Trail entry"}
                                      </span>
                                      <a href={"#"} className={"s31-num"} style={{"font":"var(--type-body-sm)"}}>
                                        {T(v15," t.entry ")}
                                      </a>
                                    </span>
                                    {"\n            "}
                                  </div>
                                  {"\n            "}
                                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                                    {T(v15," t.fields ")}
                                  </p>
                                  {"\n          "}
                                </div>
                                {"\n        "}
                              </React.Fragment>
                            ) })}
                            {"\n      "}
                          </div>
                          {"\n      "}
                          <p className={"ui-card__foot"}>
                            {"Tombstones are read only and cannot be removed. A purge is executed by the retention job and recorded in the audit log: no purge of any kind runs from this screen."}
                          </p>
                          {"\n    "}
                        </div>
                        {"\n  "}
                      </section>
                      {"\n\n  "}
                      <section>
                        {"\n    "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Accordion title={"Definitions, terms and colour rules used on this screen"} subtitle={"Every term, code and rule this screen relies on"}>
                            {"\n      "}
                            <dl className={"ui-defs"}>
                              {"\n        "}
                              <dt>
                                {"Archive obligation"}
                              </dt>
                              <dd>
                                {"Records keep answering questions after they stop being active. Disposed assets, cancelled contracts, retired products, departed people, closed locations, decommissioned integrations, ended entitlements and reclaimed seats all stay readable."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Archived"}
                              </dt>
                              <dd>
                                {"The record is inactive and retained in full. Every field remains readable."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Superseded"}
                              </dt>
                              <dd>
                                {"The record was replaced by a newer one. Nothing is edited in place, so both the superseded record and the record that replaced it stay visible, and each names the other."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Purged"}
                              </dt>
                              <dd>
                                {"The record was removed by the retention job once its rule expired. The tombstone remains: identifier, entity, purge date, rule applied, authorising actor and the audit trail entry. Field values are gone."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Tombstone"}
                              </dt>
                              <dd>
                                {"The proof that a record existed and was purged. It is read only, cannot be removed, and carries no field values from the purged record."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Retention label"}
                              </dt>
                              <dd>
                                {"The retention rule recorded against the record. It is a label on this screen only: no purge, no expiry job and no deletion runs from here. Where no rule is set the label says so instead of showing a date."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Include archived mode"}
                              </dt>
                              <dd>
                                {"Every detail link opens the owning screen with archived records included: assets to asset detail, contracts and entitlements to contracts, seats to licence pools, products to the product register, vendors to the vendor register, models to the SKU catalogue, people to the people register, locations to locations, integrations to integrations."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Cohort"}
                              </dt>
                              <dd>
                                {"The set of records matching the current filter. The CSV export carries exactly the rows shown, with the slice and the as-at stamped in the file."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Slice and as-at"}
                              </dt>
                              <dd>
                                {"Slice is which records are being shown, as-at is the moment they were read. Both are printed on every card on this screen."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Holder at archive"}
                              </dt>
                              <dd>
                                {"Who or what held the record at the moment it was archived, read from the movement log. It is not the current holder, because an archived record has none."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"State code, xxyy"}
                              </dt>
                              <dd>
                                {"Four digits, always. The first pair is the place, the second the state in that place: 01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Custody codes shown here"}
                              </dt>
                              <dd>
                                {"0130 Issued to location. 0180 Pending retrieval, offboarding and not yet recovered. 0190 Pending inspection, returned and awaiting check and wipe. A custody code always describes an asset, never a person, a contract or a request."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Request codes shown here"}
                              </dt>
                              <dd>
                                {"0210 Submitted. 0240 Finance approval pending. 0285 Cancelled. 0290 Expired."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"NEEDS_LIVE_WIRE"}
                              </dt>
                              <dd>
                                {"Written where a code would naturally appear for flows 03 repair, 04 transfer, 05 disposal and data gate, and 06 reconciliation drive. The word alias is shown instead, because the state integers for those flows are set in the LLD, not by this pack."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Movement kind"}
                              </dt>
                              <dd>
                                {"A loan and a permanent issue both land in 0120 Issued to person, so the state cannot tell them apart. The movement row carries the kind, and a loan's return-by date lives on that same row."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Purchase cost, actual"}
                              </dt>
                              <dd>
                                {"Money is stored as an integer in paise and rendered in rupees, for example 18490000 paise as Rs 1,84,900. Purchase cost is never conflated with book value, and actual is never summed with committed."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Committed value"}
                              </dt>
                              <dd>
                                {"Money contracted but not yet spent, shown separately from actual and never added to it."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Red on this screen"}
                              </dt>
                              <dd>
                                {"Red marks an issue somebody has to act on. The only red here is the 2 archived disposal records with no wipe evidence linked, and the action is taken on the data gate and disposal screen."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Grey on this screen"}
                              </dt>
                              <dd>
                                {"A fact is not a fault. Archived, superseded, purged, retired, closed, ended, reclaimed, decommissioned and a person having left are all grey with their word."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Dark outline on this screen"}
                              </dt>
                              <dd>
                                {"A decision is not a breach. A cancelled contract, an expired request, a vendor removed from the register and a withdrawn model carry a dark outline and the word Decision, never red."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Green on this screen"}
                              </dt>
                              <dd>
                                {"Confirmed. A disposal with wipe evidence and an ITAD certificate both linked reads Evidence complete in green."}
                              </dd>
                              {"\n        "}
                              <dt>
                                {"Export"}
                              </dt>
                              <dd>
                                {"Every export offers PNG and CSV together. CSV is the format an auditor takes; PNG captures the active theme with its full background."}
                              </dd>
                              {"\n      "}
                            </dl>
                            {"\n      "}
                            <p style={{"margin":"var(--space-lg) 0 0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                              {"Sources: the append-only movement and audit log, the asset, contract, entitlement, licence, product, vendor, SKU, people, location and integration registers, and the document store. No fleet total is printed anywhere on this screen: that count is unverified, and an archive cohort is not a fleet figure."}
                            </p>
                            {"\n    "}
                          </__DS.Accordion>
                        </div>
                        {"\n  "}
                      </section>
                    </main>
                    {"\n\n      "}
                  </div>
                  {"\n    "}
                </div>
                {"\n  "}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  constructor(props) {
    super(props);
    this.state = {
      entity: "Any entity",
      from: "apr",
      location: "any",
      costCentre: "Any cost centre",
      holder: "any",
      archiveState: "all",
      onlyGap: false
    };
  }

  chipStyle(active) {
    return active
      ? { background: "var(--surface-accent-soft)", color: "var(--text-accent)", borderColor: "var(--border-accent)" }
      : { background: "transparent", color: "var(--text-body)", borderColor: "var(--border-default)" };
  }

  renderVals() {
    const s = this.state;
    const set = patch => this.setState(patch);
    const cut = CUTOFF[s.from];

    // Everything except the archive state chip. This is the denominator the chip counts and the
    // table caption are read from, so no printed total can drift from the rows on screen.
    const inSlice = r =>
      (s.entity === "Any entity" || r.entity === s.entity) &&
      (s.location === "any" || r.locKey === s.location || r.locKey === "all") &&
      (s.costCentre === "Any cost centre" || r.cc === s.costCentre) &&
      (s.holder === "any" || r.holderKey === s.holder) &&
      (!s.onlyGap || r.evidenceGap === true) &&
      iso(r.archivedOn) >= cut;

    const sliceRecords = RECORDS.filter(inSlice);
    const picked = s.archiveState === "purged"
      ? []
      : sliceRecords.filter(r => s.archiveState === "all" || r.archiveState === s.archiveState);

    const rows = picked.map(r => {
      let stateWord = "Archived";
      if (r.archiveState === "superseded") stateWord = "Superseded";
      const decision = r.decision === true;
      return {
        id: r.id, what: r.what, entity: r.entity, archivedOn: "Archived " + r.archivedOn,
        outcome: r.outcome, lastState: r.lastState, place: r.place, cc: r.cc, holder: r.holder,
        retention: r.retention, retNote: r.retNote, linkLabel: r.linkLabel,
        entityStyle: TONE.neutral,
        stateStyle: TONE.neutral,
        state: stateWord,
        retStyle: TONE.neutral,
        hasIssue: r.evidenceGap === true || r.evidenceComplete === true || decision,
        issueWord: r.evidenceGap === true ? "Wipe evidence missing" : (r.evidenceComplete === true ? "Evidence complete" : "Decision"),
        issueStyle: r.evidenceGap === true ? TONE.danger : (r.evidenceComplete === true ? TONE.success : TONE.outline),
        hasNote: !!r.note,
        note: r.note,
        hasMoney: !!r.money,
        money: r.money
      };
    });

    // A purged record keeps no location, cost centre or holder, so those three filters cannot be
    // matched against a tombstone. Rather than pretend a match, the card says so and lists none.
    const fieldFilterOn = s.location !== "any" || s.costCentre !== "Any cost centre" || s.holder !== "any" || s.onlyGap;
    const tombInSlice = t =>
      (s.entity === "Any entity" || t.entity === s.entity) && iso(t.purgedOn) >= cut;
    const sliceTombs = fieldFilterOn ? [] : TOMBSTONES.filter(tombInSlice);
    const tombs = (s.archiveState === "all" || s.archiveState === "purged") ? sliceTombs : [];

    const chipCount = {
      all: sliceRecords.length + sliceTombs.length,
      archived: sliceRecords.filter(r => r.archiveState === "archived").length,
      superseded: sliceRecords.filter(r => r.archiveState === "superseded").length,
      purged: sliceTombs.length
    };

    const shown = picked.concat(tombs.map(t => ({ id: t.id })));
    const groupTotal = shown.length;
    const outcomeBars = GROUP_LABEL.map(g => ({
      id: g.id, label: g.label, tone: g.tone,
      value: g.id === "purged" ? tombs.length : picked.filter(r => GROUP[r.id] === g.id).length
    })).filter(g => g.value > 0);
    const barMax = outcomeBars.reduce((m, g) => Math.max(m, g.value), 1);
    const bars = outcomeBars.map(g => ({
      label: g.label, value: g.value, max: barMax, tone: g.tone,
      display: String(g.value),
      share: ((g.value / groupTotal) * 100).toFixed(1) + " percent of " + groupTotal
    }));

    const locLabel = (LOCATIONS.find(l => l.value === s.location) || {}).label;
    const sliceParts = [
      s.entity === "Any entity" ? "every archivable entity" : s.entity + " records",
      s.location === "any" ? "all locations" : locLabel,
      s.costCentre === "Any cost centre" ? "all cost centres" : s.costCentre
    ];

    return {
      asAt: this.props.asAt || "23 August 2026, 14:20 IST",
      sliceLabel: sliceParts.join(", "),
      fromLabel: (DATES.find(d => d.value === s.from) || {}).label,
      zebraClass: (this.props.zebraRows ?? true) ? "ui-table__row--zebra" : "",

      entityOptions: ENTITIES, dateOptions: DATES, locationOptions: LOCATIONS,
      costCentreOptions: COST_CENTRES, holderOptions: HOLDERS,
      entity: s.entity, from: s.from, location: s.location, costCentre: s.costCentre, holder: s.holder,
      onEntity: e => set({ entity: e.target.value, onlyGap: false }),
      onFrom: e => set({ from: e.target.value, onlyGap: false }),
      onLocation: e => set({ location: e.target.value, onlyGap: false }),
      onCostCentre: e => set({ costCentre: e.target.value, onlyGap: false }),
      onHolder: e => set({ holder: e.target.value, onlyGap: false }),

      stateChips: STATE_CHIPS.map(c => ({
        label: c.label, count: chipCount[c.id],
        pressed: String(s.archiveState === c.id),
        style: this.chipStyle(s.archiveState === c.id),
        onClick: () => set({ archiveState: c.id, onlyGap: false })
      })),
      filterSummary: s.onlyGap
        ? "Filtered to the 2 archived disposal records with no wipe evidence linked. Change any filter above to leave this view."
        : "Records are matched on stored values, never on a word inside a word. Archive state, decision and evidence complete are each an explicit flag on the record.",

      evidenceGapOpen: !s.onlyGap,
      showGap: () => set({ onlyGap: true, entity: "Asset", archiveState: "all", location: "any", costCentre: "Any cost centre", holder: "any", from: "apr" }),

      rows,
      rowsEmpty: rows.length === 0 && tombs.length === 0,
      emptyLine: "This slice holds " + chipCount.archived + " archived and " + chipCount.superseded
        + " superseded records, and " + chipCount.purged + " purged records that survive as tombstones. Widen the entity or the date filter, or set location, cost centre and holder back to any.",
      cohortShowing: "Showing " + rows.length + " of " + (chipCount.archived + chipCount.superseded)
        + " archived and superseded records in this slice. Purged records are not in this table: they are tombstones, listed below.",

      chartSeries: [
        { label: "Assets and registers", colour: "var(--chart-1)" },
        { label: "Decisions and replacements", colour: "var(--chart-2)" }
      ],
      chartSource: "Source: the " + groupTotal + " records listed below on this screen, cut by the filters above, as at "
        + (this.props.asAt || "23 August 2026, 14:20 IST")
        + ". Counts are of archived, superseded and purged records only and are not a fleet figure.",
      outcomeBars: bars,
      barsEmpty: bars.length === 0,
      chartCount: groupTotal,
      tombsHidden: fieldFilterOn && (s.archiveState === "all" || s.archiveState === "purged"),

      tombstones: tombs.map(t => ({
        id: t.id, entity: t.entity, purgedOn: t.purgedOn, rule: t.rule, actor: t.actor,
        entry: t.entry, line: t.line, fields: t.fields,
        stateStyle: TONE.neutral, entityStyle: TONE.neutral
      })),

      navMain: { groups: RAIL_MAIN, active: "archive", style: RAIL_STYLE },
      navGovernance: { groups: [{ label: "Governance", items: RAIL_GOVERNANCE }], style: GOV_STYLE },
      topBarProps: {},
      searchProps: { value: "", onChange: () => {} },

      onExport: () => {}
    };
  }
}

export default S31ArchiveAndHistory
