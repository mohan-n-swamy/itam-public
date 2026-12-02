// GENERATED from "S32 Corrections.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S32 Corrections"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Accordion, Alert, Button, ExportMenu, Input, Logo, Meter, NavRail, Select
import './S32Corrections.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAt": "23 August 2026, 14:20 IST",
  "windowLabel": "17 to 23 August 2026"
}

const TONE = {
  neutral: { color: "var(--text-muted)", background: "var(--surface-inset)" },
  success: { color: "var(--text-success)", background: "var(--surface-success-soft)" },
  danger: { color: "var(--text-danger)", background: "var(--surface-danger-soft)" },
  outline: { color: "var(--text-heading)", background: "transparent", border: "1px solid var(--border-strong)" }
};

const KINDS = [
  { id: "movement", label: "Movement on the wrong asset or person" },
  { id: "assetmerge", label: "Duplicate asset merged" },
  { id: "reinstate", label: "Retired in error, reinstated" },
  { id: "config", label: "Configuration on the wrong asset" },
  { id: "seat", label: "Seat assigned to the wrong person" },
  { id: "console", label: "Accepted vendor console difference" },
  { id: "invoice", label: "Reissued invoice" },
  { id: "doclink", label: "Wrong document link" },
  { id: "reversal", label: "Money reversal" },
  { id: "reattribution", label: "Backdated reattribution" },
  { id: "personmerge", label: "Duplicate person merged" },
  { id: "chain", label: "Retroactive reporting chain fix" },
  { id: "sitemerge", label: "Duplicate site merged" }
];

// bookingCase: "wrongWhenBooked" is the only case that can be recorded. archived is an explicit flag.
const PAIRS = [
  {
    id: "COR-2026-0119", kind: "movement", on: "23 August 2026, 14:06", actor: "Arun Sethi, IT ops, Bengaluru",
    subject: "Asset ORG-LAP-04821, custody movement recorded against the wrong person.",
    field: "Holder on the movement into 0120 Issued to person",
    oldRef: "Movement M-2026-11884", oldValue: "Sneha Pillai, Lab operations, Hyderabad",
    oldMeta: "Recorded by Arun Sethi on 23 August 2026, 13:41.",
    newRef: "Movement M-2026-11902", newValue: "Kavya Nair, Marketing, Delhi",
    newMeta: "Supersedes M-2026-11884. Movement kind: permanent issue. State stays 0120 Issued to person.",
    reason: "The tag scanned correctly but the handover sheet named a different person, so the holder was wrong the moment it was written.",
    audit: "Entry E-2026-44210"
  },
  {
    id: "COR-2026-0117", kind: "assetmerge", on: "22 August 2026, 18:34", actor: "Meera Iyer, IT ops, Hyderabad",
    subject: "Two asset records held the same physical machine, serial SN-4471R.",
    field: "Asset record for serial SN-4471R",
    oldRef: "Asset ORG-DSK-00902", oldValue: "Duplicate record, created 14 August 2026",
    oldMeta: "Kept readable so its 3 movement rows still resolve.",
    newRef: "Asset ORG-DSK-00714", newValue: "Surviving record, movement history merged in",
    newMeta: "Supersedes ORG-DSK-00902. Both records' movement rows now hang off ORG-DSK-00714.",
    reason: "The second record was created from a re-scan at the Techpark bench, so it was a duplicate from the moment it existed.",
    audit: "Entry E-2026-44186"
  },
  {
    id: "COR-2026-0114", kind: "reinstate", on: "22 August 2026, 12:10", actor: "Priya Raghavan, IT governance",
    subject: "Asset ORG-LAP-04120 was marked for disposal in error and is back in stock.",
    field: "Lifecycle record for ORG-LAP-04120",
    oldRef: "Disposal record D-2026-0071", oldValue: "Marked for disposal, flow 05, code NEEDS_LIVE_WIRE",
    oldMeta: "Still readable. The disposal record is superseded, not deleted, and no wipe was carried out.",
    newRef: "Custody row C-2026-08822", newValue: "0110 Available, central stock",
    newMeta: "Supersedes D-2026-0071. The machine never left the Westside store room.",
    reason: "The disposal batch was keyed against the wrong tag, so this asset was in the batch wrongly from the start.",
    audit: "Entry E-2026-44171"
  },
  {
    id: "COR-2026-0111", kind: "config", on: "22 August 2026, 15:02", actor: "mdm-agent-collector, corrected by Arun Sethi",
    subject: "Installed memory was captured against the wrong asset.",
    field: "Installed memory",
    oldRef: "Config row G-2026-3388, asset ORG-LAP-04102", oldValue: "32 GB on ORG-LAP-04102",
    oldMeta: "Written by the collector on 22 August 2026, 14:48.",
    newRef: "Config rows G-2026-3401 and G-2026-3402", newValue: "16 GB on ORG-LAP-04102, 32 GB on ORG-LAP-04120",
    newMeta: "Two superseding rows, one per asset, because two records held the wrong value.",
    reason: "The agent reported against a stale device identifier, so both assets carried a value that was wrong when written.",
    audit: "Entry E-2026-44158"
  },
  {
    id: "COR-2026-0108", kind: "seat", on: "21 August 2026, 11:20", actor: "Deepa Menon, Finance, Bengaluru",
    subject: "A Microsoft 365 E3 seat was assigned to the wrong person.",
    field: "Seat holder on SEAT-MSFT-0221",
    oldRef: "Assignment A-2026-0771", oldValue: "Rohit Verma, left 30 May 2026",
    oldMeta: "Recorded 1 June 2026. The seat was billed to CC-MKT-03 for 11 weeks.",
    newRef: "Assignment A-2026-0812", newValue: "Kavya Nair, Marketing, Delhi",
    newMeta: "Supersedes A-2026-0771 from 1 June 2026. The billing correction is COR-2026-0096.",
    reason: "The seat was assigned to a person who had already left, so the assignment was wrong on the day it was made.",
    audit: "Entry E-2026-44133"
  },
  {
    id: "COR-2026-0105", kind: "console", on: "20 August 2026, 16:48", actor: "Meera Iyer, IT ops, Hyderabad",
    subject: "The vendor console reported a different seat count from the licence register.",
    field: "Seats in use on the Microsoft 365 E3 pool",
    oldRef: "Register count R-2026-0219", oldValue: "209 seats in use",
    oldMeta: "Read from the licence register on 20 August 2026, 09:00.",
    newRef: "Accepted difference row R-2026-0224", newValue: "214 seats in use, vendor console accepted as the truth",
    newMeta: "Supersedes R-2026-0219. Reconciliation flow 06, code NEEDS_LIVE_WIRE.",
    reason: "Five seats were activated directly in the vendor console, so the register was short from the moment those activations happened.",
    audit: "Entry E-2026-44118", accepted: true
  },
  {
    id: "COR-2026-0102", kind: "invoice", on: "20 August 2026, 10:15", actor: "Deepa Menon, Finance, Bengaluru",
    subject: "The supplier reissued an invoice with the tax corrected.",
    field: "Purchase cost, actual, on asset ORG-LAP-04821",
    oldRef: "Invoice INV-2026-0884", oldValue: "Rs 1,04,900",
    oldMeta: "10490000 paise. Ingested 23 August 2026 and now superseded.",
    newRef: "Invoice INV-2026-0884-R1", newValue: "Rs 98,400",
    newMeta: "9840000 paise. Supersedes INV-2026-0884. Committed value is untouched and is never summed with this figure.",
    reason: "The original invoice carried the wrong GST rate, so the booked purchase cost was wrong when it was ingested.",
    audit: "Entry E-2026-44104"
  },
  {
    id: "COR-2026-0099", kind: "doclink", on: "19 August 2026, 17:32", actor: "Arun Sethi, IT ops, Bengaluru",
    subject: "Wipe evidence was linked to the wrong asset.",
    field: "Asset linked to document WIPE-2026-0121",
    oldRef: "Link L-2026-0664", oldValue: "Asset ORG-LAP-04003",
    oldMeta: "Linked 17 August 2026. ORG-LAP-04003 therefore still has no wipe evidence.",
    newRef: "Link L-2026-0679", newValue: "Asset ORG-LAP-04102",
    newMeta: "Supersedes L-2026-0664. The document itself is unchanged and was not re-uploaded.",
    reason: "The certificate names a serial that belongs to ORG-LAP-04102, so the link was wrong when it was made.",
    audit: "Entry E-2026-44091"
  },
  {
    id: "COR-2026-0096", kind: "reversal", on: "19 August 2026, 09:41", actor: "Deepa Menon, Finance, Bengaluru",
    subject: "A licence charge was booked twice against the same month.",
    field: "Actual spend on cost centre CC-MKT-03, June 2026",
    oldRef: "Booking B-2026-1188", oldValue: "Rs 54,200 booked twice",
    oldMeta: "5420000 paise each. Both bookings stay readable.",
    newRef: "Reversal B-2026-1204", newValue: "Rs 54,200 reversed once",
    newMeta: "Points at the duplicate booking. No figure was overwritten and no row was deleted.",
    reason: "The second booking came from a re-ingest of the same invoice, so it was wrong the moment it landed.",
    audit: "Entry E-2026-44077"
  },
  {
    id: "COR-2026-0093", kind: "reattribution", on: "18 August 2026, 14:26", actor: "Deepa Menon, Finance, Bengaluru",
    subject: "A June 2026 device cost was booked to the wrong cost centre.",
    field: "Cost centre on booking B-2026-1102",
    oldRef: "Booking B-2026-1102", oldValue: "CC-MKT-03, from 1 June 2026",
    oldMeta: "Rs 62,800, 6280000 paise. The figure is unchanged by this correction.",
    newRef: "Booking B-2026-1191", newValue: "CC-LAB-04, from 1 June 2026",
    newMeta: "Supersedes B-2026-1102 from the same date. Only the cost centre moved.",
    reason: "The holder was already in Lab operations on 1 June 2026, so the cost centre was wrong when the booking was made.",
    bookingCase: "wrongWhenBooked",
    audit: "Entry E-2026-44060"
  },
  {
    id: "COR-2026-0090", kind: "personmerge", on: "17 August 2026, 12:55", actor: "Priya Raghavan, IT governance",
    subject: "Two people records held the same person, so custody history was split.",
    field: "Person record for the Westside analyst",
    oldRef: "Person P-2377", oldValue: "Duplicate record, created 3 March 2026",
    oldMeta: "Kept readable so its 2 custody rows still resolve.",
    newRef: "Person P-2291", newValue: "Surviving record, custody history merged in",
    newMeta: "Supersedes P-2377. The custody rows moved with the merge, which is a wrong-when-booked reattribution.",
    reason: "One person was onboarded twice, so the second record was a duplicate from the moment it was created.",
    bookingCase: "wrongWhenBooked",
    audit: "Entry E-2026-44042"
  },
  {
    id: "COR-2026-0087", kind: "chain", on: "17 August 2026, 09:18", actor: "hr-sync-worker, corrected by Priya Raghavan",
    subject: "A reporting line was wrong from 1 April 2026, which changed who resolved as approver.",
    field: "Manager on person P-2118, from 1 April 2026",
    oldRef: "People row H-2026-0918", oldValue: "Sanjay Kulkarni",
    oldMeta: "Written by the sync on 1 April 2026. Two approvals resolved to this manager and stay recorded as they happened.",
    newRef: "People row H-2026-1204", newValue: "Ritu Bansal, from 1 April 2026",
    newMeta: "Supersedes H-2026-0918. Past approvals are not re-decided, because they were valid decisions on the day.",
    reason: "The HR record named the wrong manager from the transfer date, so the chain was wrong when it was written.",
    audit: "Entry E-2026-44029"
  },
  {
    id: "COR-2026-0084", kind: "sitemerge", on: "17 August 2026, 08:40", actor: "Meera Iyer, IT ops, Hyderabad",
    subject: "One collection centre had been created twice, so assets at 0130 Issued to location were split across both.",
    field: "Location record for Metro Central collection centre",
    oldRef: "Location LOC-BLR-11", oldValue: "Duplicate record, created 9 January 2026",
    oldMeta: "Kept readable so its 4 custody rows still resolve.",
    newRef: "Location LOC-BLR-07", newValue: "Surviving record, 4 assets moved across",
    newMeta: "Supersedes LOC-BLR-11. Both records' custody rows now point at LOC-BLR-07.",
    reason: "The second site record was created during the 2026 site import, so it was a duplicate from the moment it existed.",
    audit: "Entry E-2026-44015"
  },
  {
    id: "COR-2026-0081", kind: "invoice", on: "17 August 2026, 07:52", actor: "Deepa Menon, Finance, Bengaluru",
    subject: "A disposed and archived asset carried the wrong purchase price.",
    field: "Purchase cost, actual, on asset ORG-LAP-03887",
    oldRef: "Booking B-2026-0904", oldValue: "Rs 1,84,900",
    oldMeta: "18490000 paise, booked 12 June 2022 against the wrong line of the invoice.",
    newRef: "Booking B-2026-1177", newValue: "Rs 1,04,900",
    newMeta: "10490000 paise, matching invoice INV-2022-0311. Book value is a separate field and is not this figure.",
    reason: "The invoice line belonged to a different machine, so the price was wrong when it was booked.",
    archived: true,
    audit: "Entry E-2026-44002"
  }
];

const DIFF = [
  { asset: "ORG-LAP-04102", field: "Installed storage", wrote: "1024 GB", proposed: "512 GB", source: "Vendor console export, 22 August 2026, 19:10 IST" },
  { asset: "ORG-LAP-04120", field: "Installed storage", wrote: "1024 GB", proposed: "256 GB", source: "Vendor console export, 22 August 2026, 19:10 IST" },
  { asset: "ORG-DSK-00714", field: "Installed storage", wrote: "1024 GB", proposed: "512 GB", source: "Vendor console export, 22 August 2026, 19:10 IST" },
  { asset: "ORG-LAP-04821", field: "Installed storage", wrote: "1024 GB", proposed: "512 GB", source: "Purchase invoice INV-2026-0884-R1" }
];

const KIND_BY_ID = {};
KINDS.forEach(k => { KIND_BY_ID[k.id] = k.label; });

class S32Corrections extends DCLogic {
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
          <div style={{"minHeight":"100vh","background":"var(--surface-sunken)","font":"var(--type-body)","color":"var(--text-body)","padding":"var(--space-xl)"}}>
            <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","overflowX":"auto","overflowY":"hidden","background":"var(--surface-card)","boxShadow":"var(--shadow-sm)"}}>
              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-lg)","height":"var(--header-height)","padding":"0 var(--space-xl)","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-card)","minWidth":"1280px"}}>
                {"\n  "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flex":"0 0 auto"}}>
                  {"\n    "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo height={"22"} assetPath={"assets"} />
                  </div>
                  {"\n    "}
                  <span style={{"width":"1px","height":"24px","background":"var(--border-subtle)"}} />
                  {"\n    "}
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"IT assets"}
                  </span>
                  {"\n  "}
                </div>
                {"\n  "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"1 1 auto","minWidth":"0","maxWidth":"560px"}}>
                  {"\n    "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Input icon={"search"} placeholder={"Scan a tag, or type a serial, or REQ-2026-00417"} aria-label={"Search assets, serials and requests"} {...DcProps(R(v," searchProps "))} />
                  </div>
                  {"\n    "}
                  <span style={{"display":"flex","gap":"var(--space-3xs)","flex":"0 0 auto"}}>
                    {"\n      "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"Ctrl"}
                    </span>
                    {"\n      "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"K"}
                    </span>
                    {"\n    "}
                  </span>
                  {"\n  "}
                </div>
                {"\n  "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto","marginLeft":"auto","paddingLeft":"var(--space-md)","borderLeft":"1px solid var(--border-subtle)"}}>
                  {"\n    "}
                  <span style={{"width":"32px","height":"32px","borderRadius":"var(--radius-circle)","background":"var(--surface-inset)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--type-label)","color":"var(--text-muted)","flex":"0 0 auto"}}>
                    {"PR"}
                  </span>
                  {"\n    "}
                  <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                    {"\n      "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Priya Raghavan"}
                    </span>
                    {"\n      "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-faint)"}}>
                      {"IT governance, Bengaluru, signed in with SSO OAuth"}
                    </span>
                    {"\n    "}
                  </span>
                  {"\n  "}
                </div>
              </div>
              <div style={{"display":"flex","alignItems":"stretch","minWidth":"1280px"}}>
                <div style={{"flex":"0 0 var(--rail-width)","display":"flex","flexDirection":"column","borderRight":"1px solid var(--border-subtle)","background":"var(--surface-card)"}}>
                  {"\n  "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.NavRail {...DcProps(R(v," navMain "))} />
                  </div>
                  {"\n  "}
                  <div style={{"marginTop":"auto","borderTop":"var(--border-width-thick) solid var(--border-default)","background":"var(--surface-inset)"}}>
                    {"\n    "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.NavRail {...DcProps(R(v," navGovernance "))} />
                    </div>
                    {"\n  "}
                  </div>
                </div>
                <div style={{"flex":"1 1 auto","minWidth":"1044px","display":"flex","flexDirection":"column","background":"var(--surface-sunken)"}}>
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
                          {"Corrections"}
                        </h1>
                        {"\n      "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"Every superseding row in the system passes through here. Slice: "}
                          {T(v," sliceLabel ")}
                          {". Window "}
                          {T(v," windowLabel ")}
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
                          <__DS.ExportMenu label={"Export corrections"} size={"md"} onExport={R(v," onExport ")} />
                        </div>
                        {"\n    "}
                      </div>
                      {"\n  "}
                    </section>
                    {"\n\n  "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"info"} title={"Nothing here is edited in place, and nothing here deletes"}>
                        {"A correction is a new row pointing back at the row it supersedes, so a corrected record is always a pair: the superseded row stays readable next to the row that replaced it. Every correction states a reason, names its actor, and is itself an audit entry that can be superseded in turn. Supersede and archive are the only exits."}
                      </__DS.Alert>
                    </div>
                    {"\n\n  "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"danger"} title={"A sync run wrote a wrong storage size across 148 asset records"}>
                        {"\n    "}
                        <span>
                          {"Run 2026-08-22-19 of mdm-agent-collector read the wrong field and overwrote installed storage on 148 records. The data is wrong now, so somebody has to act. It was handed over from the integrations screen on 22 August 2026 and is queued below as one reviewed bulk correction, never as 148 quiet edits."}
                        </span>
                        {"\n    "}
                        <span style={{"display":"flex","gap":"var(--space-sm)","marginTop":"var(--space-sm)","flexWrap":"wrap"}}>
                          {"\n      "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"primary"} size={"sm"} icon={"difference"} onClick={R(v," goBulk ")}>
                              {"Open the dry run diff"}
                            </__DS.Button>
                          </div>
                          {"\n    "}
                        </span>
                        {"\n  "}
                      </__DS.Alert>
                    </div>
                    {"\n\n  "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                      {"\n    "}
                      <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                        {"\n      "}
                        <div className={"ui-card__head"}>
                          {"\n        "}
                          <div style={{"minWidth":"0"}}>
                            {"\n          "}
                            <h2 className={"ui-card__title"}>
                              {"What this screen corrects"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {"Thirteen correction kinds, each one a superseding row on the record it names. Counts are corrections recorded in "}
                              {T(v," windowLabel ")}
                              {", as at "}
                              {T(v," asAt ")}
                              {"."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n      "}
                        <div style={{"display":"flex","gap":"var(--space-2xs)","flexWrap":"wrap"}}>
                          {"\n        "}
                          {Arr(R(v," kindChips ")).map((__it, __i) => { const v14 = { ...v, "c": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n          "}
                              <button type={"button"} className={"ui-btn ui-btn--sm"} aria-pressed={R(v14," c.pressed ")} onClick={R(v14," c.onClick ")} style={S(R(v14," c.style "))}>
                                {T(v14," c.label ")}
                                {" "}
                                <span className={"s32-num"} style={{"fontWeight":"400","opacity":".75"}}>
                                  {T(v14," c.count ")}
                                </span>
                              </button>
                              {"\n        "}
                            </React.Fragment>
                          ) })}
                          {"\n      "}
                        </div>
                        {"\n      "}
                        <p className={"ui-card__foot"}>
                          {T(v," kindFoot ")}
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
                              {"Correction pairs"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {T(v," pairsShowing ")}
                              {" The superseded row is on the left, the row that replaced it on the right. Both stay readable."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Export pairs"} onExport={R(v," onExport ")} />
                          </div>
                          {"\n      "}
                        </div>
                        {"\n\n      "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                          {"\n        "}
                          {Arr(R(v," pairs ")).map((__it, __i) => { const v14 = { ...v, "p": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n          "}
                              <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","padding":"var(--space-lg)","background":"var(--surface-card)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                                {"\n            "}
                                <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                                  {"\n              "}
                                  <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                    {"\n                "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                      {"\n                  "}
                                      <span className={"s32-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                        {T(v14," p.id ")}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v14," p.kindStyle "))}>
                                        {T(v14," p.kind ")}
                                      </span>
                                      {"\n                  "}
                                      {R(v14," p.archived ") ? (<>
                                        {"\n                    "}
                                        <span className={"ui-badge"} style={S(R(v14," p.archivedStyle "))}>
                                          {T(v14," p.archivedWord ")}
                                        </span>
                                        {"\n                  "}
                                      </>) : null}
                                      {"\n                "}
                                    </div>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                      {T(v14," p.subject ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"display":"flex","flexDirection":"column","alignItems":"flex-end","gap":"2px","flex":"0 0 auto"}}>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Corrected by"}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textAlign":"right","textWrap":"pretty"}}>
                                      {T(v14," p.actor ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"s32-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v14," p.on ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n            "}
                                </div>
                                {"\n\n            "}
                                <div style={{"display":"grid","gridTemplateColumns":"1fr 26.7px 1fr","alignItems":"stretch","gap":"var(--space-2xs)"}}>
                                  {"\n              "}
                                  <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-sm)","padding":"var(--space-md)","background":"var(--surface-inset)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                                    {"\n                "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v14," p.oldStyle "))}>
                                        {"Superseded, still readable"}
                                      </span>
                                      {"\n                  "}
                                      <span className={"s32-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v14," p.oldRef ")}
                                      </span>
                                      {"\n                "}
                                    </div>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                      {T(v14," p.field ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"s32-num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                      {T(v14," p.oldValue ")}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v14," p.oldMeta ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"display":"flex","alignItems":"center","justifyContent":"center"}}>
                                    {"\n                "}
                                    <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"20px","color":"var(--text-faint)"}}>
                                      {"arrow_forward"}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-sm)","padding":"var(--space-md)","background":"var(--surface-card)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                                    {"\n                "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v14," p.newStyle "))}>
                                        {"Current value"}
                                      </span>
                                      {"\n                  "}
                                      <span className={"s32-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v14," p.newRef ")}
                                      </span>
                                      {"\n                "}
                                    </div>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                      {T(v14," p.field ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"s32-num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                      {T(v14," p.newValue ")}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v14," p.newMeta ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n            "}
                                </div>
                                {"\n\n            "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","padding":"var(--space-md)","background":"var(--surface-inset)","borderRadius":"var(--radius-sm)"}}>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Reason recorded, cannot be empty"}
                                  </span>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                    {T(v14," p.reason ")}
                                  </span>
                                  {"\n              "}
                                  {R(v14," p.hasBooking ") ? (<>
                                    {"\n                "}
                                    <span className={"ui-badge"} style={S(R(v14," p.bookingStyle "))}>
                                      {T(v14," p.bookingWord ")}
                                    </span>
                                    {"\n              "}
                                  </>) : null}
                                  {"\n            "}
                                </div>
                                {"\n\n            "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-md)","flexWrap":"wrap"}}>
                                  {"\n              "}
                                  <a href={"#"} className={"s32-num"} style={{"font":"var(--type-caption)"}}>
                                    {T(v14," p.audit ")}
                                  </a>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {"This correction is itself audited and can itself be superseded. It cannot be deleted."}
                                  </span>
                                  {"\n            "}
                                </div>
                                {"\n          "}
                              </div>
                              {"\n        "}
                            </React.Fragment>
                          ) })}
                          {"\n      "}
                        </div>
                        {"\n\n      "}
                        {R(v," pairsEmpty ") ? (<>
                          {"\n        "}
                          <div className={"ui-empty"}>
                            {"\n          "}
                            <p className={"ui-empty__title"}>
                              {"No corrections of this kind in this window"}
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
                          {"Sorted by correction date, newest first. A superseded row is a fact about the past, not a fault, so it is grey with its word."}
                        </p>
                        {"\n    "}
                      </div>
                      {"\n\n    "}
                      <div style={{"display":"grid","gridTemplateColumns":"1.618fr 1fr","gap":"var(--space-xl)","alignItems":"stretch"}}>
                        {"\n      "}
                        <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                          {"\n        "}
                          <div className={"ui-card__head"}>
                            {"\n          "}
                            <div style={{"minWidth":"0"}}>
                              {"\n            "}
                              <h2 className={"ui-card__title"}>
                                {"Record a correction"}
                              </h2>
                              {"\n            "}
                              <p className={"ui-card__sub"}>
                                {"On record "}
                                {T(v," targetRecord ")}
                                {", opened from "}
                                {T(v," targetFrom ")}
                                {". The record, its stored value and your identity are already known."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","padding":"var(--space-md)","background":"var(--surface-inset)","borderRadius":"var(--radius-sm)"}}>
                            {"\n          "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Read from the system, not asked for"}
                            </span>
                            {"\n          "}
                            <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                              {T(v," targetKnown ")}
                            </span>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div style={{"display":"flex","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                            {"\n          "}
                            <div className="sc-host-x" style={{"width":"340px"}}>
                              <__DS.Select label={"Correction kind"} options={R(v," kindOptions ")} value={R(v," formKind ")} onChange={R(v," onFormKind ")} />
                            </div>
                            {"\n        "}
                          </div>
                          {"\n\n        "}
                          {R(v," isReattribution ") ? (<>
                            {"\n          "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                              {"\n            "}
                              <span className={"ui-field__label"}>
                                {"Which of the two is this, the reason must say"}
                              </span>
                              {"\n            "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                                {"\n              "}
                                {Arr(R(v," bookingChoices ")).map((__it, __i) => { const v17 = { ...v, "b": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                "}
                                    <button type={"button"} className={"ui-btn"} aria-pressed={R(v17," b.pressed ")} onClick={R(v17," b.onClick ")} style={S(R(v17," b.style "))}>
                                      {T(v17," b.label ")}
                                    </button>
                                    {"\n              "}
                                  </React.Fragment>
                                ) })}
                                {"\n            "}
                              </div>
                              {"\n            "}
                              {R(v," reattributionRefused ") ? (<>
                                {"\n              "}
                                <div style={{"border":"1px solid var(--border-strong)","borderRadius":"var(--radius-sm)","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                  {"\n                "}
                                  <span className={"ui-badge"} style={S(R(v," refusedStyle "))}>
                                    {"Not a correction, refused by rule"}
                                  </span>
                                  {"\n                "}
                                  <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                    {"The booking was right when it was made, so nothing is superseded. Cost follows the person from the move date onward and the booked value stays booked. The rule is working, so this is not an issue and nothing is flagged."}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n            "}
                              </>) : null}
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </>) : null}
                          {"\n\n        "}
                          {R(v," formOpen ") ? (<>
                            {"\n          "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                              {"\n            "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"Reason, one sentence"} multiline={R(v," true ")} rows={R(v," 2 ")} placeholder={"Why the stored value was wrong when it was recorded"} value={R(v," reason ")} onChange={R(v," onReason ")} />
                              </div>
                              {"\n            "}
                              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flexWrap":"wrap"}}>
                                {"\n              "}
                                {R(v," canSubmit ") ? (<>
                                  {"\n                "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} icon={"playlist_add"}>
                                      {"Write superseding row"}
                                    </__DS.Button>
                                  </div>
                                  {"\n              "}
                                </>) : null}
                                {"\n              "}
                                {R(v," reasonMissing ") ? (<>
                                  {"\n                "}
                                  <span style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                    {"\n                  "}
                                    <span className={"ui-badge"} style={S(R(v," waitStyle "))}>
                                      {"Reason required"}
                                    </span>
                                    {"\n                  "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {"A correction cannot be written without a reason. Waiting on the sentence is not an issue."}
                                    </span>
                                    {"\n                "}
                                  </span>
                                  {"\n              "}
                                </>) : null}
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                                {"Recorded as Priya Raghavan, IT governance, signed in with SSO OAuth. One choice and one sentence: everything else is already known."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </>) : null}
                          {"\n      "}
                        </div>
                        {"\n\n      "}
                        <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                          {"\n        "}
                          <div className={"ui-card__head"}>
                            {"\n          "}
                            <div style={{"minWidth":"0"}}>
                              {"\n            "}
                              <h2 className={"ui-card__title"}>
                                {"Correcting an archived or disposed record"}
                              </h2>
                              {"\n            "}
                              <p className={"ui-card__sub"}>
                                {"A fact can be corrected without reopening the record."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"A disposed asset with a wrong purchase price is still wrong, and reopening it to fix that would be worse: the custody state would move, the disposal evidence would be questioned, and the archive would stop matching what happened."}
                          </p>
                          {"\n        "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n          "}
                            <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                              {"\n            "}
                              <span className={"ui-badge"} style={S(R(v," waitStyle "))}>
                                {"Record stays disposed"}
                              </span>
                              {"\n            "}
                              <span className={"ui-badge"} style={S(R(v," waitStyle "))}>
                                {"Record stays archived"}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                              {"The correction supersedes the field, not the record. Its lifecycle state, its archive state and its evidence links are untouched, and the correction row says so."}
                            </span>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <p className={"ui-card__foot"}>
                            {"One in this window: "}
                            {T(v," archivedExample ")}
                          </p>
                          {"\n      "}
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
                              {"Bulk correction, run 2026-08-22-19"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {"Handed over from the integrations screen on 22 August 2026. Scope: the 148 asset records that run touched. As at "}
                              {T(v," asAt ")}
                              {"."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Export dry run diff"} onExport={R(v," onExport ")} />
                          </div>
                          {"\n      "}
                        </div>
                        {"\n\n      "}
                        <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"This is the one bulk case, and it is its own reviewed operation. A bulk correction is otherwise how a bad theory rewrites history quietly, so it runs dry first, shows its diff, and needs a second reviewer before anything is written."}
                        </p>
                        {"\n\n      "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n        "}
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                            {"\n          "}
                            <span style={{"font":"var(--type-body-sm)"}}>
                              {"Records the dry run would supersede"}
                            </span>
                            {"\n          "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {T(v," diffShare ")}
                            </span>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Meter value={R(v," 141 ")} max={R(v," 148 ")} tone={"accent"} />
                          </div>
                          {"\n        "}
                          <div style={{"display":"flex","gap":"var(--space-xl)","flexWrap":"wrap","paddingTop":"var(--space-sm)"}}>
                            {"\n          "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"In scope"}
                              </span>
                              <span className={"s32-num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                {"148"}
                              </span>
                            </span>
                            {"\n          "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Would be superseded"}
                              </span>
                              <span className={"s32-num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                {"141"}
                              </span>
                            </span>
                            {"\n          "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Already correct, untouched"}
                              </span>
                              <span className={"s32-num"} style={{"font":"var(--type-h4)","color":"var(--text-muted)"}}>
                                {"7"}
                              </span>
                            </span>
                            {"\n          "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Rows deleted"}
                              </span>
                              <span className={"s32-num"} style={{"font":"var(--type-h4)","color":"var(--text-muted)"}}>
                                {"0"}
                              </span>
                            </span>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n\n      "}
                        <div className={"ui-table__scroll"}>
                          {"\n        "}
                          <div className={"ui-table"} role={"table"}>
                            {"\n          "}
                            <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"176px 168px 210px 210px minmax(220px, 1fr)"}}>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Asset"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Field"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Value the run wrote"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Value the dry run proposes"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Source of the proposed value"}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            {Arr(R(v," diffRows ")).map((__it, __i) => { const v15 = { ...v, "d": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n            "}
                                <div className={"ui-table__row ui-table__row--zebra"} role={"row"} style={{"gridTemplateColumns":"176px 168px 210px 210px minmax(220px, 1fr)","alignItems":"start"}}>
                                  {"\n              "}
                                  <span className={"ui-table__cell s32-num"} role={"cell"}>
                                    {T(v15," d.asset ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    {T(v15," d.field ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                    {"\n                "}
                                    <span className={"s32-num"}>
                                      {T(v15," d.wrote ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-badge"} style={S(R(v15," d.style "))}>
                                      {T(v15," d.word ")}
                                    </span>
                                    {"\n              "}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell s32-num"} role={"cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                    {T(v15," d.proposed ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," d.source ")}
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
                        <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"Showing 4 of the 141 rows the dry run would supersede, and the 7 already-correct records are listed in the CSV with no proposed change. Source: dry run of 22 August 2026, 19:40 IST, against the vendor console export of the same evening."}
                        </p>
                        {"\n\n      "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","paddingTop":"var(--space-md)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n        "}
                          <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n          "}
                            <span className={"ui-badge"} style={S(R(v," waitStyle "))}>
                              {"Dry run complete, second reviewer pending"}
                            </span>
                            {"\n          "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Raised by Arun Sethi, IT ops, on 22 August 2026. Waiting on someone else is not an issue."}
                            </span>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-md)","flexWrap":"wrap"}}>
                            {"\n          "}
                            <div style={{"flex":"1","minWidth":"340px"}}>
                              {"\n            "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"Reason for the bulk correction, one sentence"} placeholder={"Why the run's values were wrong when they were written"} value={R(v," bulkReason ")} onChange={R(v," onBulkReason ")} />
                              </div>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            {R(v," bulkReady ") ? (<>
                              {"\n            "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"playlist_add_check"}>
                                  {"Write 141 superseding rows"}
                                </__DS.Button>
                              </div>
                              {"\n          "}
                            </>) : null}
                            {"\n          "}
                            {R(v," bulkBlocked ") ? (<>
                              {"\n            "}
                              <span style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                {"\n              "}
                                <span className={"ui-badge"} style={S(R(v," waitStyle "))}>
                                  {T(v," bulkBlockWord ")}
                                </span>
                                {"\n              "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v," bulkBlockLine ")}
                                </span>
                                {"\n            "}
                              </span>
                              {"\n          "}
                            </>) : null}
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <p className={"ui-card__foot"}>
                            {"Applying writes 141 new rows, each pointing at the row it supersedes, and deletes nothing. The 7 already-correct records get no row at all, because writing one would claim work that was not needed."}
                          </p>
                          {"\n      "}
                        </div>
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
                              {"Correction"}
                            </dt>
                            <dd>
                              {"A new row that supersedes an earlier row on the same record. It carries a reason, an actor and a timestamp, and it is itself an audit entry."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Superseding row"}
                            </dt>
                            <dd>
                              {"The row that replaces an earlier one and points back at it. It becomes the current value."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Superseded row"}
                            </dt>
                            <dd>
                              {"The row that was replaced. It stays readable for good, because it is what the system believed at the time."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Correction pair"}
                            </dt>
                            <dd>
                              {"The two rows shown together. A corrected record is never shown as a single mutated value."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Reason"}
                            </dt>
                            <dd>
                              {"One sentence saying why the stored value was wrong when it was recorded. It cannot be empty, and the correction cannot be written without it."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Actor"}
                            </dt>
                            <dd>
                              {"The person signed in with SSO OAuth who wrote the correction, recorded on the row. A service identity can raise a bulk correction but cannot approve its own."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Correction on an archived or disposed record"}
                            </dt>
                            <dd>
                              {"The field is superseded and the record is not reopened. Its lifecycle state, its archive state and its evidence links are untouched."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Backdated reattribution, the wrong-when-booked case"}
                            </dt>
                            <dd>
                              {"The booking was wrong at the moment it was made: the wrong cost centre was recorded, a move date was entered incorrectly, or history moved because two person records turned out to be one. This is a correction and it supersedes the booking."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Backdated reattribution, the later-change case"}
                            </dt>
                            <dd>
                              {"The booking was right when it was made and the person later changed team. This is not a correction and is refused: cost follows the person from the move date onward and the booked value stays booked. The reason field must state which of the two cases applies."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Bulk correction"}
                            </dt>
                            <dd>
                              {"The one bulk case: a sync run that wrote a bad result across many records, handed over from the integrations screen. It is its own reviewed operation with a dry run diff and a second reviewer."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Dry run"}
                            </dt>
                            <dd>
                              {"The diff computed without writing anything. It has run, so its counts exist: 148 in scope, 141 proposed, 7 already correct, 0 deleted."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Slice and as-at"}
                            </dt>
                            <dd>
                              {"Slice is which corrections are being shown, as-at is the moment they were read. Both are printed on every card on this screen."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Share with count"}
                            </dt>
                            <dd>
                              {"Every share carries its count in that order, for example 95.3 percent (141 of 148)."}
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
                              {"0110 Available, central stock. 0120 Issued to person. 0130 Issued to location."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Movement kind"}
                            </dt>
                            <dd>
                              {"A loan and a permanent issue both land in 0120 Issued to person, so the state cannot tell them apart. The movement row carries the kind, and a loan's return-by date lives on that same row. Correcting a loan's return-by date is a correction to that movement row, not to the state."}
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
                              {"Purchase cost, actual"}
                            </dt>
                            <dd>
                              {"Money is stored as an integer in paise and rendered in rupees, for example 10490000 paise as Rs 1,04,900. Purchase cost is never conflated with book value, and actual is never summed with committed."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Money reversal"}
                            </dt>
                            <dd>
                              {"A reversing row of equal value pointing at the row it reverses. The original booking stays readable and no figure is deleted or overwritten."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Red on this screen"}
                            </dt>
                            <dd>
                              {"Red marks an issue somebody has to act on. One thing carries it: the sync run that wrote a wrong storage size to 148 records, because the data is wrong right now."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Grey on this screen"}
                            </dt>
                            <dd>
                              {"Waiting is not an issue, so a pending second reviewer and a missing reason are grey with their word. A fact is not a fault, so a superseded row, a disposed record and an archived record are grey too."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Dark outline on this screen"}
                            </dt>
                            <dd>
                              {"A decision is not a breach. A refused reattribution is the rule working, so it carries a dark outline with its word, never red."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Green on this screen"}
                            </dt>
                            <dd>
                              {"Confirmed. The current value in a correction pair, and an accepted vendor console difference, read green."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Export"}
                            </dt>
                            <dd>
                              {"Every export offers PNG and CSV together. CSV carries the slice and the as-at in the file."}
                            </dd>
                            {"\n      "}
                          </dl>
                          {"\n      "}
                          <p style={{"margin":"var(--space-lg) 0 0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"Sources: the append-only movement and audit log, the correction register, the invoice and document store, the people record read through the hourly people record sync, and the integrations handover for run 2026-08-22-19. No fleet total appears anywhere on this screen: that count is unverified, and the 148 records in the bulk scope are the records one run touched, not a fleet figure."}
                          </p>
                          {"\n    "}
                        </__DS.Accordion>
                      </div>
                      {"\n  "}
                    </section>
                  </main>
                </div>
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
      kind: "all",
      formKind: KIND_BY_ID.movement,
      bookingCase: "",
      reason: "",
      bulkReason: ""
    };
  }

  el(tag, props, ...kids) { return React.createElement(tag, props, ...kids); }
  ns() { return (typeof window !== "undefined" && window.NorthstarOpsDesignSystem_7cbced) || {}; }

  redBadge(text) {
    return this.el("span", { className: "ui-badge ui-badge--dot", style: { color: "var(--text-danger)", background: "var(--surface-danger-soft)", marginLeft: "auto", flex: "0 0 auto" } }, text);
  }

  degradedLabel() {
    return this.el("span", { style: { display: "flex", flexDirection: "column", gap: 1, minWidth: 0 } },
      this.el("span", { key: "a" }, "Integrations and sync health"),
      this.el("span", { key: "b", style: { display: "flex", alignItems: "center", gap: "var(--space-3xs)", font: "var(--type-caption)", color: "var(--text-danger)" } },
        this.el("span", { key: "d", style: { width: 9, height: 9, borderRadius: "50%", border: "2px solid var(--text-danger)", flex: "0 0 auto" } }),
        this.el("span", { key: "t" }, "Degraded: HRMS people sync, no success in 19 hours")
      )
    );
  }

  activeLabel(word, badge, sub) {
    return this.el("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0, alignItems: "flex-start", width: "100%" } },
      this.el("span", { key: "a" }, word),
      badge ? this.el("span", { key: "c", className: "ui-badge ui-badge--dot", style: { color: "var(--text-danger)", background: "var(--surface-danger-soft)", flex: "0 0 auto" } }, badge) : null,
      sub ? this.el("span", { key: "b", style: { font: "var(--type-overline)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--text-muted)" } }, sub) : null
    );
  }

  groups() {
    return [
      { label: "Today", items: [
        { id: "exceptions", icon: "warning", label: this.activeLabel("Exception queues", "6 breaching", "Default landing") },
        { id: "mywork", icon: "assignment_turned_in", label: "My work" }
      ]},
      { label: "Assets", items: [        { id: "register", icon: "list_alt", label: "Register" },
        { id: "intake", icon: "qr_code_scanner", label: "Intake and capture" },
        { id: "procurement", icon: "receipt_long", label: "Procurement and POs" },
        { id: "transfers", icon: "swap_horiz", label: "Transfers" },
        { id: "loaner", icon: "schedule", label: "Loaner pool" },
        { id: "returns", icon: "assignment_return", label: "Returns and disposal" },
        { id: "recon", icon: "balance", label: "Reconciliation" },
        { id: "corrections", icon: "edit_note", label: "Corrections" }]},
      { label: "Software", items: [
        { id: "licences", icon: "vpn_key", label: "Licence pools" },
        { id: "products", icon: "apps", label: "Products" },
        { id: "onboarding", icon: "login", label: "Onboarding" }
      ]},
      { label: "People", items: [
        { id: "holdings", icon: "person", label: "Holdings by person" },
        { id: "sponsored", icon: "person_add", label: "Sponsored people" }
      ]},
      { label: "Places", items: [{ id: "locations", icon: "location_on", label: "Locations and cities" }] },
      { label: "Services", items: [{ id: "connections", icon: "hub", label: "Connections and services" }] },
      { label: "Money", items: [
        { id: "finance", icon: "currency_rupee", label: "Finance" },
        { id: "contracts", icon: "description", label: "Contracts and renewals" },
        { id: "vendors", icon: "store", label: "Vendors" }
      ]},
      { label: "Insight", items: [
        { id: "reports", icon: "bar_chart", label: "Reports" },
        { id: "portfolio", icon: "pie_chart", label: "Portfolio" },
        { id: "archive", icon: "inventory_2", label: "Archive" }
      ]},
      { label: "Requests", items: [{ id: "requests", icon: "fact_check", label: "Request register" }] }
    ];
  }

  governance() {
    return [
      { id: "security", icon: "shield", label: "Security console" },
      { id: "rbac", icon: "lock", label: "RBAC and roles" },
      { id: "admin", icon: "settings", label: "Admin configuration" },
      { id: "sync", icon: "sync", label: this.degradedLabel(), degraded: true },
      { id: "audit", icon: "history", label: "Audit log" },
      { id: "bulk", icon: "layers", label: "Bulk jobs", badge: this.redBadge("1 failed") },
      { id: "policy", icon: "policy", label: "IT policy" }
    ];
  }

  chipStyle(active) {
    return active
      ? { background: "var(--surface-accent-soft)", color: "var(--text-accent)", borderColor: "var(--border-accent)" }
      : { background: "transparent", color: "var(--text-body)", borderColor: "var(--border-default)" };
  }

  renderVals() {
    const s = this.state;
    const set = patch => this.setState(patch);

    const counts = {};
    KINDS.forEach(k => { counts[k.id] = PAIRS.filter(p => p.kind === k.id).length; });

    const picked = s.kind === "all" ? PAIRS : PAIRS.filter(p => p.kind === s.kind);

    const pairs = picked.map(p => ({
      id: p.id, kind: KIND_BY_ID[p.kind], subject: p.subject, actor: p.actor, on: p.on,
      field: p.field, oldRef: p.oldRef, oldValue: p.oldValue, oldMeta: p.oldMeta,
      newRef: p.newRef, newValue: p.newValue, newMeta: p.newMeta,
      reason: p.reason, audit: p.audit,
      kindStyle: TONE.neutral,
      oldStyle: TONE.neutral,
      newStyle: TONE.success,
      archived: p.archived === true,
      archivedWord: "Corrected without reopening, record stays disposed and archived",
      archivedStyle: TONE.neutral,
      hasBooking: p.bookingCase === "wrongWhenBooked",
      bookingWord: "Wrong when booked, so it is a correction",
      bookingStyle: TONE.neutral
    }));

    const isReattribution = s.formKind === KIND_BY_ID.reattribution;
    const refused = isReattribution && s.bookingCase === "later";
    const caseChosen = !isReattribution || s.bookingCase === "wrong";
    const reasonFilled = s.reason.trim().length > 0;

    return {
      asAt: this.props.asAt || "23 August 2026, 14:20 IST",
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },
      navMain: { groups: this.groups(), active: "corrections", style: { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" } },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" } },

      windowLabel: this.props.windowLabel || "17 to 23 August 2026",
      sliceLabel: s.kind === "all"
        ? "every correction kind, every entity, all sites"
        : KIND_BY_ID[s.kind] + ", every entity, all sites",

      kindChips: [{ id: "all", label: "All kinds", count: PAIRS.length }]
        .concat(KINDS.map(k => ({ id: k.id, label: k.label, count: counts[k.id] })))
        .map(c => ({
          label: c.label, count: c.count,
          pressed: String(s.kind === c.id),
          style: this.chipStyle(s.kind === c.id),
          onClick: () => set({ kind: c.id })
        })),
      kindFoot: "A kind with a count of 0 has had no correction recorded in this window. Kinds are stored values on the correction row, never guessed from the wording of a reason.",

      pairs,
      pairsEmpty: pairs.length === 0,
      pairsShowing: "Showing " + pairs.length + " of " + PAIRS.length + " corrections recorded in "
        + (this.props.windowLabel || "17 to 23 August 2026") + ".",
      emptyLine: "This window holds " + PAIRS.length + " corrections across "
        + KINDS.filter(k => counts[k.id] > 0).length + " of the 13 kinds. Pick all kinds to see them.",

      targetRecord: "Asset ORG-LAP-04003",
      targetFrom: "the archive and history screen",
      targetKnown: "Serial SN-9021J. Current value: purchase cost, actual, Rs 92,400, 9240000 paise, booked 2 August 2026 by invoice-ingest-worker. Record state: disposed and archived, so it will not be reopened. Actor: Priya Raghavan, IT governance, signed in with SSO OAuth.",
      kindOptions: KINDS.map(k => k.label),
      formKind: s.formKind,
      onFormKind: e => set({ formKind: e.target.value, bookingCase: "" }),
      isReattribution,
      bookingChoices: [
        { id: "wrong", label: "The booking was wrong when it was made: wrong cost centre, wrong move date, or history moved by a merge." },
        { id: "later", label: "The booking was right and the person later changed team." }
      ].map(b => ({
        label: b.label,
        pressed: String(s.bookingCase === b.id),
        style: s.bookingCase === b.id
          ? { background: "var(--surface-accent-soft)", color: "var(--text-accent)", borderColor: "var(--border-accent)", textAlign: "left", whiteSpace: "normal", height: "auto", paddingTop: "var(--space-sm)", paddingBottom: "var(--space-sm)" }
          : { background: "transparent", color: "var(--text-body)", borderColor: "var(--border-default)", textAlign: "left", whiteSpace: "normal", height: "auto", paddingTop: "var(--space-sm)", paddingBottom: "var(--space-sm)" },
        onClick: () => set({ bookingCase: b.id })
      })),
      reattributionRefused: refused,
      refusedStyle: TONE.outline,
      formOpen: !refused,
      reason: s.reason,
      onReason: e => set({ reason: e.target.value }),
      canSubmit: caseChosen && reasonFilled,
      reasonMissing: !refused && !(caseChosen && reasonFilled),
      waitStyle: TONE.neutral,

      archivedExample: "COR-2026-0081 superseded the purchase cost on ORG-LAP-03887 from Rs 1,84,900 to Rs 1,04,900 while the asset stayed disposed and archived.",

      diffShare: ((141 / 148) * 100).toFixed(1) + " percent (141 of 148)",
      diffRows: DIFF.map(d => ({
        asset: d.asset, field: d.field, wrote: d.wrote, proposed: d.proposed, source: d.source,
        word: "Wrong now", style: TONE.danger
      })),
      bulkReason: s.bulkReason,
      onBulkReason: e => set({ bulkReason: e.target.value }),
      bulkReady: false,
      bulkBlocked: true,
      bulkBlockWord: s.bulkReason.trim().length > 0 ? "Second reviewer pending" : "Reason required",
      bulkBlockLine: s.bulkReason.trim().length > 0
        ? "The reason is recorded. A second reviewer, who is not the person who raised it, releases the write."
        : "A bulk correction cannot be written without a reason and a second reviewer.",

      goBulk: () => {},
      onExport: () => {}
    };
  }
}

export default S32Corrections
