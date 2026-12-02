// GENERATED from "S24 Audit Log.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S24 Audit Log"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Accordion, Alert, Button, Checkbox, ExportMenu, Input, Logo, NavRail, Select
import './S24AuditLog.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAt": "23 August 2026, 14:20 IST",
  "windowLabel": "17 to 23 August 2026",
  "defaultTab": "trail",
  "zebraRows": true
}

const TONE = {
  neutral: { color: "var(--text-muted)", background: "var(--surface-inset)" },
  success: { color: "var(--text-success)", background: "var(--surface-success-soft)" },
  danger: { color: "var(--text-danger)", background: "var(--surface-danger-soft)" },
  outline: { color: "var(--text-heading)", background: "transparent", border: "1px solid var(--border-strong)" }
};

const TRAIL = [
  { when: "23 Aug 2026, 13:58", actor: "Priya Raghavan", role: "IT governance, Bengaluru", kind: "person", entity: "Request REQ-2026-00417", ekind: "Request", action: "State change", before: "0220 Manager approval pending", after: "0225 Security approval pending", marker: "Waiting", tone: "neutral", note: "Waiting on someone else is not an issue, so it carries grey and its word.", ev: "Approval card A-2026-00417" },
  { when: "23 Aug 2026, 13:41", actor: "Arun Sethi", role: "IT ops, Bengaluru", kind: "person", entity: "Asset ORG-LAP-04821", ekind: "Asset", action: "State change", before: "0110 Available, central stock", after: "0120 Issued to person", marker: "Permanent issue", tone: "neutral", note: "The movement kind sits on the movement row, not on the state.", ev: "Movement row M-2026-11884" },
  { when: "23 Aug 2026, 12:40", actor: "hr-sync-worker", role: "People record sync, hourly", kind: "service", entity: "Sync run 2026-08-23-12", ekind: "Sync run", action: "Sync run", before: "Last good run 23 August 2026, 11:02", after: "Run failed, 0 records applied", marker: "Failed run", tone: "danger", note: "People record changes have not reached this system since 11:02. Somebody has to act.", ev: "Run log 2026-08-23-12" },
  { when: "23 Aug 2026, 12:16", actor: "Arun Sethi", role: "IT ops, Bengaluru", kind: "person", entity: "Asset ORG-LAP-03119", ekind: "Asset", action: "State change", before: "0110 Available, central stock", after: "0120 Issued to person", marker: "Loan, return by 6 September 2026", tone: "neutral", note: "A loan and a permanent issue both land in 0120. This movement row carries the kind and the return-by date.", ev: "Movement row M-2026-11871" },
  { when: "23 Aug 2026, 11:02", actor: "hr-sync-worker", role: "People record sync, hourly", kind: "service", entity: "Person P-2291", ekind: "Person", action: "Field edit", before: "Site: Bengaluru, Westside", after: "Site: Bengaluru, Midtown", marker: "Read from the HR record", tone: "neutral", note: "", ev: "Run log 2026-08-23-11" },
  { when: "23 Aug 2026, 10:47", actor: "invoice-ingest-worker", role: "Invoice ingest", kind: "service", entity: "Document INV-2026-0884", ekind: "Document", action: "Attach document", before: "No invoice on the asset", after: "Invoice attached, purchase cost Rs 1,04,900 actual", marker: "Purchase cost, actual", tone: "neutral", note: "Stored as 10490000 paise. Book value is a separate field and is never this figure.", ev: "Invoice INV-2026-0884" },
  { when: "23 Aug 2026, 09:35", actor: "Deepa Menon", role: "Finance, Bengaluru", kind: "person", entity: "Request REQ-2026-00391", ekind: "Request", action: "State change", before: "0240 Finance approval pending", after: "0280 Rejected", marker: "Decision", tone: "outline", note: "A refusal is the rule working. Reason recorded: budget line closed for this quarter.", ev: "Request REQ-2026-00391" },
  { when: "23 Aug 2026, 08:12", actor: "Meera Iyer", role: "IT ops, Hyderabad", kind: "person", entity: "Repair R-2026-0142", ekind: "Repair", action: "State change", before: "Awaiting vendor quote", after: "With vendor", marker: "Flow 03 repair", tone: "neutral", note: "Code NEEDS_LIVE_WIRE. The state integers for flow 03 are set in the LLD, so the word alias is shown.", ev: "Repair R-2026-0142" },
  { when: "22 Aug 2026, 18:30", actor: "Meera Iyer", role: "IT ops, Hyderabad", kind: "person", entity: "Asset ORG-DSK-00714", ekind: "Asset", action: "Correction", before: "Serial SN-4471K", after: "Serial SN-4471R", marker: "Supersedes the entry at 18:22", tone: "neutral", note: "Nothing was edited in place. The entry it supersedes is the next row and stays visible.", ev: "Entry E-2026-44119" },
  { when: "22 Aug 2026, 18:22", actor: "Arun Sethi", role: "IT ops, Bengaluru", kind: "person", entity: "Asset ORG-DSK-00714", ekind: "Asset", action: "Field edit", before: "Serial not recorded", after: "Serial SN-4471K", marker: "Superseded at 18:30 on 22 August 2026", tone: "neutral", note: "", ev: "Entry E-2026-44102" },
  { when: "22 Aug 2026, 16:05", actor: "Kavya Nair", role: "Marketing, Delhi", kind: "person", entity: "Request REQ-2026-00363", ekind: "Request", action: "State change", before: "0210 Submitted", after: "0285 Cancelled", marker: "Decision", tone: "outline", note: "Cancelled by the requester before approval.", ev: "Request REQ-2026-00363" },
  { when: "22 Aug 2026, 14:48", actor: "mdm-agent-collector", role: "Device config collector", kind: "service", entity: "Asset ORG-LAP-04102", ekind: "Asset", action: "Field edit", before: "Disk encryption not reported", after: "Disk encryption on", marker: "Read from the device", tone: "neutral", note: "", ev: "Run log 2026-08-22-14" }
];

const DOCS = [
  { doc: "INV-2026-0884", type: "Invoice", linked: "Asset ORG-LAP-04821", by: "invoice-ingest-worker", kind: "service", at: "23 Aug 2026, 10:47", ret: "Retain to 31 March 2034", retNote: "Statutory, 8 years" },
  { doc: "PO-2026-0231", type: "Purchase order", linked: "Request REQ-2026-00402", by: "Priya Raghavan", kind: "person", at: "22 Aug 2026, 15:20", ret: "Retain to 31 March 2034", retNote: "Statutory, 8 years" },
  { doc: "WIPE-2026-0119", type: "Wipe evidence", linked: "Asset ORG-LAP-03887", by: "Arun Sethi", kind: "person", at: "21 Aug 2026, 17:05", ret: "Retain to 31 March 2033", retNote: "Data gate, 7 years" },
  { doc: "ITAD-2026-0042", type: "ITAD certificate", linked: "Disposal batch D-2026-07", by: "Meera Iyer", kind: "person", at: "20 Aug 2026, 12:11", ret: "Retain to 31 March 2033", retNote: "Data gate, 7 years" },
  { doc: "CONSENT-2026-0067", type: "Consent record", linked: "Person P-2118", by: "Fatima Khan", kind: "person", at: "19 Aug 2026, 09:52", ret: "Retain while employed, then 3 years", retNote: "People record" },
  { doc: "CONTRACT-VEN-0031", type: "Contract", linked: "Vendor Hexa IT Services", by: "Deepa Menon", kind: "person", at: "18 Aug 2026, 16:40", ret: "Retain to 31 March 2032", retNote: "Contract term plus 3 years" },
  { doc: "CERT-AMC-0288", type: "Certificate", linked: "Vendor Hexa IT Services, 14 assets", by: "Deepa Menon", kind: "person", at: "18 Aug 2026, 16:32", ret: "Retain to 31 March 2032", retNote: "AMC coverage to 31 March 2027" },
  { doc: "WIPE-2026-0121", type: "Wipe evidence", linked: "Asset ORG-LAP-04003", by: "Arun Sethi", kind: "person", at: "17 Aug 2026, 11:26", ret: "Retention rule not set", retNote: "Referred to the policy owner, so no date is shown" }
];

const DOC_CHIPS = [
  { id: "all", label: "All types", count: 128 },
  { id: "Invoice", label: "Invoices", count: 34 },
  { id: "Purchase order", label: "Purchase orders", count: 22 },
  { id: "Certificate", label: "Certificates", count: 18 },
  { id: "Contract", label: "Contracts", count: 11 },
  { id: "Wipe evidence", label: "Wipe evidence", count: 26 },
  { id: "ITAD certificate", label: "ITAD certificates", count: 9 },
  { id: "Consent record", label: "Consent records", count: 8 }
];

const FACETS = [
  { id: "all", label: "All actors, 486" },
  { id: "person", label: "People, 312" },
  { id: "service", label: "Service identities, 174" }
];

const PERIODS = [
  { value: "p1", label: "1 April 2026 to 23 August 2026" },
  { value: "p2", label: "1 July 2026 to 23 August 2026" },
  { value: "p3", label: "17 to 23 August 2026" },
  { value: "p4", label: "Custom period" }
];

const SCOPES = [
  { value: "Westside", label: "Site: Bengaluru, Westside lab" },
  { value: "Techpark", label: "Site: Hyderabad, Techpark lab" },
  { value: "disposal", label: "Flow: disposal and data gate" },
  { value: "vendor", label: "Vendor: Hexa IT Services" },
  { value: "asset", label: "Single asset by tag or serial" }
];

const SCOPE_DATA = {
  Westside: { p1: [214, 46], p2: [118, 24], p3: [26, 5] },
  Techpark: { p1: [168, 39], p2: [91, 20], p3: [19, 4] },
  disposal: { p1: [92, 31], p2: [44, 15], p3: [11, 4] },
  vendor: { p1: [74, 18], p2: [38, 9], p3: [8, 2] },
  asset: {}
};

class S24AuditLog extends DCLogic {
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
                          {"Audit log, document library and evidence"}
                        </h1>
                        {"\n      "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"Slice: every entity, every site, no exclusions. Window "}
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
                          <__DS.ExportMenu label={"Export this view"} size={"md"} onExport={R(v," onExport ")} />
                        </div>
                        {"\n      "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"primary"} icon={"folder_zip"} onClick={R(v," goPack ")}>
                            {"Build evidence pack"}
                          </__DS.Button>
                        </div>
                        {"\n    "}
                      </div>
                      {"\n  "}
                    </section>
                    {"\n\n  "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"info"} title={"This screen reads. It writes nothing."}>
                        {"The trail is append-only: no entry here can be edited, deleted or purged, and no purge of any kind runs from this screen. A correction is a new superseding entry that names the entry it corrects, and the entry it corrects stays visible. Retention appears as a label only."}
                      </__DS.Alert>
                    </div>
                    {"\n\n  "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                      {"\n    "}
                      <div className={"ui-tabs"} role={"tablist"} aria-label={"Audit views"}>
                        {"\n      "}
                        <button type={"button"} className={"ui-tabs__tab"} role={"tab"} aria-selected={R(v," trailSelected ")} onClick={R(v," goTrail ")}>
                          {"Write trail "}
                          <span className={"s24-num"} style={{"color":"var(--text-faint)","fontWeight":"400"}}>
                            {"486"}
                          </span>
                        </button>
                        {"\n      "}
                        <button type={"button"} className={"ui-tabs__tab"} role={"tab"} aria-selected={R(v," docsSelected ")} onClick={R(v," goDocs ")}>
                          {"Document library "}
                          <span className={"s24-num"} style={{"color":"var(--text-faint)","fontWeight":"400"}}>
                            {"128"}
                          </span>
                        </button>
                        {"\n      "}
                        <button type={"button"} className={"ui-tabs__tab"} role={"tab"} aria-selected={R(v," packSelected ")} onClick={R(v," goPack ")}>
                          {"Evidence pack builder "}
                          <span className={"s24-num"} style={{"color":"var(--text-faint)","fontWeight":"400"}}>
                            {"3"}
                          </span>
                        </button>
                        {"\n    "}
                      </div>
                      {"\n\n    "}
                      {R(v," isTrail ") ? (<>
                        {"\n      "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                          {"\n\n        "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Alert tone={"danger"} title={"The hourly people record sync failed and has not run since"}>
                              {"Run 2026-08-23-12 failed at 12:40 on 23 August 2026 with 0 records applied. The last good run was 11:02. People record changes are not reaching this system until it runs, so somebody has to act."}
                            </__DS.Alert>
                          </div>
                          {"\n\n        "}
                          <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                            {"\n          "}
                            <div className={"ui-card__head"}>
                              {"\n            "}
                              <div style={{"minWidth":"0"}}>
                                {"\n              "}
                                <h2 className={"ui-card__title"}>
                                  {"Who wrote in this window"}
                                </h2>
                                {"\n              "}
                                <p className={"ui-card__sub"}>
                                  {"People and service identities are counted apart. Window "}
                                  {T(v," windowLabel ")}
                                  {", as at "}
                                  {T(v," asAt ")}
                                  {"."}
                                </p>
                                {"\n            "}
                              </div>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-xl)"}}>
                              {"\n            "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","paddingRight":"var(--space-xl)","borderRight":"1px solid var(--border-subtle)"}}>
                                {"\n              "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                "}
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)"}}>
                                    {"person"}
                                  </span>
                                  {"\n                "}
                                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                    {"People, 14 actors, 312 writes"}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n              "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"Priya Raghavan, IT governance, Bengaluru"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"62"}
                                    </span>
                                  </div>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"Arun Sethi, IT ops, Bengaluru"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"48"}
                                    </span>
                                  </div>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"Meera Iyer, IT ops, Hyderabad"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"39"}
                                    </span>
                                  </div>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"Deepa Menon, Finance, Bengaluru"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"12"}
                                    </span>
                                  </div>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"Kavya Nair, Marketing, Delhi"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"6"}
                                    </span>
                                  </div>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    <span>
                                      {"9 more people"}
                                    </span>
                                    <span className={"s24-num"}>
                                      {"145"}
                                    </span>
                                  </div>
                                  {"\n              "}
                                </div>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                                {"\n              "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                  {"\n                "}
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)"}}>
                                    {"smart_toy"}
                                  </span>
                                  {"\n                "}
                                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                    {"Service identities, 3 actors, 174 writes"}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n              "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"hr-sync-worker, people record sync, hourly"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"96"}
                                    </span>
                                  </div>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"mdm-agent-collector, device config collector"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"54"}
                                    </span>
                                  </div>
                                  {"\n                "}
                                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                                    <span>
                                      {"invoice-ingest-worker, invoice ingest"}
                                    </span>
                                    <span className={"s24-num"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                      {"24"}
                                    </span>
                                  </div>
                                  {"\n              "}
                                </div>
                                {"\n              "}
                                <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                                  {"A service identity is an actor with a name, an owner and a schedule. It is never folded into a person's writes."}
                                </p>
                                {"\n            "}
                              </div>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n\n        "}
                          <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                            {"\n          "}
                            <div className={"ui-card__head"}>
                              {"\n            "}
                              <div style={{"minWidth":"0"}}>
                                {"\n              "}
                                <h2 className={"ui-card__title"}>
                                  {"Write trail"}
                                </h2>
                                {"\n              "}
                                <p className={"ui-card__sub"}>
                                  {"Every write across every entity, newest first. Window "}
                                  {T(v," windowLabel ")}
                                  {", as at "}
                                  {T(v," asAt ")}
                                  {"."}
                                </p>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.ExportMenu label={"Export trail"} onExport={R(v," onExport ")} />
                              </div>
                              {"\n          "}
                            </div>
                            {"\n\n          "}
                            <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                              {"\n            "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                {"\n              "}
                                <span className={"ui-field__label"}>
                                  {"Actor kind"}
                                </span>
                                {"\n              "}
                                <div style={{"display":"flex","gap":"var(--space-2xs)"}}>
                                  {"\n                "}
                                  {Arr(R(v," facets ")).map((__it, __i) => { const v18 = { ...v, "f": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                  "}
                                      <button type={"button"} className={"ui-btn ui-btn--sm"} aria-pressed={R(v18," f.pressed ")} onClick={R(v18," f.onClick ")} style={S(R(v18," f.style "))}>
                                        {T(v18," f.label ")}
                                      </button>
                                      {"\n                "}
                                    </React.Fragment>
                                  ) })}
                                  {"\n              "}
                                </div>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <div className="sc-host-x" style={{"width":"190px"}}>
                                <__DS.Select label={"Entity"} options={R(v," entityOptions ")} value={R(v," entity ")} onChange={R(v," onEntity ")} />
                              </div>
                              {"\n            "}
                              <div className="sc-host-x" style={{"width":"190px"}}>
                                <__DS.Select label={"Action"} options={R(v," actionOptions ")} value={R(v," action ")} onChange={R(v," onAction ")} />
                              </div>
                              {"\n          "}
                            </div>
                            {"\n\n          "}
                            <div className={"ui-table__scroll"}>
                              {"\n            "}
                              <div className={"ui-table"} role={"table"}>
                                {"\n              "}
                                <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"132px 190px 176px 122px minmax(320px, 1fr) 168px"}}>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"When, IST"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Actor"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Entity"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Action"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Before and after"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Evidence"}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n              "}
                                {Arr(R(v," trailRows ")).map((__it, __i) => { const v17 = { ...v, "r": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                "}
                                    <div className={Rs(v17,["ui-table__row "," zebraClass ",""])} role={"row"} style={{"gridTemplateColumns":"132px 190px 176px 122px minmax(320px, 1fr) 168px","alignItems":"start"}}>
                                      {"\n                  "}
                                      <span className={"ui-table__cell s24-num"} role={"cell"}>
                                        {T(v17," r.when ")}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"2px"}}>
                                        {"\n                    "}
                                        <span style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                          {T(v17," r.actor ")}
                                        </span>
                                        {"\n                    "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v17," r.role ")}
                                        </span>
                                        {"\n                    "}
                                        <span className={"ui-badge"} style={S(R(v17," r.kindStyle "))}>
                                          {T(v17," r.kindWord ")}
                                        </span>
                                        {"\n                  "}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-table__cell s24-num"} role={"cell"}>
                                        {T(v17," r.entity ")}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-table__cell"} role={"cell"}>
                                        {T(v17," r.action ")}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                        {"\n                    "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {"Before: "}
                                          <span className={"s24-num"}>
                                            {T(v17," r.before ")}
                                          </span>
                                        </span>
                                        {"\n                    "}
                                        <span style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                          {"After: "}
                                          <span className={"s24-num"}>
                                            {T(v17," r.after ")}
                                          </span>
                                        </span>
                                        {"\n                    "}
                                        <span style={{"display":"flex","alignItems":"baseline","gap":"var(--space-xs)","flexWrap":"wrap"}}>
                                          {"\n                      "}
                                          <span className={"ui-badge"} style={S(R(v17," r.markerStyle "))}>
                                            {T(v17," r.marker ")}
                                          </span>
                                          {"\n                      "}
                                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                            {T(v17," r.note ")}
                                          </span>
                                          {"\n                    "}
                                        </span>
                                        {"\n                  "}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-table__cell"} role={"cell"}>
                                        <a href={"#"} className={"s24-num"}>
                                          {T(v17," r.ev ")}
                                        </a>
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
                            {R(v," trailEmpty ") ? (<>
                              {"\n            "}
                              <div className={"ui-empty"}>
                                {"\n              "}
                                <p className={"ui-empty__title"}>
                                  {"No entries match these filters"}
                                </p>
                                {"\n              "}
                                <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch"}}>
                                  {"This window holds 486 entries. Widen the entity or the action filter, or set actor kind back to all actors."}
                                </p>
                                {"\n            "}
                              </div>
                              {"\n          "}
                            </>) : null}
                            {"\n          "}
                            <p className={"ui-card__foot"}>
                              {T(v," trailShowing ")}
                              {" Sorted newest first. Nothing in this table can be edited or removed: entry E-2026-44119 supersedes entry E-2026-44102 and both stay in the trail."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n    "}
                      </>) : null}
                      {"\n\n    "}
                      {R(v," isDocs ") ? (<>
                        {"\n      "}
                        <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                          {"\n        "}
                          <div className={"ui-card__head"}>
                            {"\n          "}
                            <div style={{"minWidth":"0"}}>
                              {"\n            "}
                              <h2 className={"ui-card__title"}>
                                {"Document library"}
                              </h2>
                              {"\n            "}
                              <p className={"ui-card__sub"}>
                                {"Slice: every document linked to any entity, every site. As at "}
                                {T(v," asAt ")}
                                {"."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.ExportMenu label={"Export list"} onExport={R(v," onExport ")} />
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div style={{"display":"flex","gap":"var(--space-2xs)","flexWrap":"wrap"}}>
                            {"\n          "}
                            {Arr(R(v," docChips ")).map((__it, __i) => { const v15 = { ...v, "c": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n            "}
                                <button type={"button"} className={"ui-btn ui-btn--sm"} aria-pressed={R(v15," c.pressed ")} onClick={R(v15," c.onClick ")} style={S(R(v15," c.style "))}>
                                  {T(v15," c.label ")}
                                  {" "}
                                  <span className={"s24-num"} style={{"fontWeight":"400","opacity":".75"}}>
                                    {T(v15," c.count ")}
                                  </span>
                                </button>
                                {"\n          "}
                              </React.Fragment>
                            ) })}
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div className={"ui-table__scroll"}>
                            {"\n          "}
                            <div className={"ui-table"} role={"table"}>
                              {"\n            "}
                              <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"178px 152px 200px 186px 146px minmax(220px, 1fr)"}}>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Document"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Type"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Linked to"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Added by"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Added at, IST"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Retention label"}
                                </span>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              {Arr(R(v," docRows ")).map((__it, __i) => { const v16 = { ...v, "d": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n              "}
                                  <div className={Rs(v16,["ui-table__row "," zebraClass ",""])} role={"row"} style={{"gridTemplateColumns":"178px 152px 200px 186px 146px minmax(220px, 1fr)","alignItems":"start"}}>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"}>
                                      <a href={"#"} className={"s24-num"}>
                                        {T(v16," d.doc ")}
                                      </a>
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"}>
                                      {T(v16," d.type ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell s24-num"} role={"cell"}>
                                      {T(v16," d.linked ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"2px"}}>
                                      {"\n                  "}
                                      <span>
                                        {T(v16," d.by ")}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v16," d.kindStyle "))}>
                                        {T(v16," d.kindWord ")}
                                      </span>
                                      {"\n                "}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell s24-num"} role={"cell"}>
                                      {T(v16," d.at ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v16," d.retStyle "))}>
                                        {T(v16," d.ret ")}
                                      </span>
                                      {"\n                  "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                        {T(v16," d.retNote ")}
                                      </span>
                                      {"\n                "}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n            "}
                                </React.Fragment>
                              ) })}
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          {R(v," docsEmpty ") ? (<>
                            {"\n          "}
                            <div className={"ui-empty"}>
                              {"\n            "}
                              <p className={"ui-empty__title"}>
                                {"No documents of this type in the slice"}
                              </p>
                              {"\n            "}
                              <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch"}}>
                                {"This slice holds 128 documents. Pick all types to see them."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </>) : null}
                          {"\n        "}
                          <p className={"ui-card__foot"}>
                            {T(v," docsShowing ")}
                            {" Retention is a label on the record. This screen displays it and never acts on it: no purge, no expiry job and no deletion runs from here."}
                          </p>
                          {"\n      "}
                        </div>
                        {"\n    "}
                      </>) : null}
                      {"\n\n    "}
                      {R(v," isPack ") ? (<>
                        {"\n      "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                          {"\n        "}
                          <div style={{"display":"grid","gridTemplateColumns":"1.618fr 1fr","gap":"var(--space-xl)","alignItems":"stretch"}}>
                            {"\n          "}
                            <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                              {"\n            "}
                              <div className={"ui-card__head"}>
                                {"\n              "}
                                <div style={{"minWidth":"0"}}>
                                  {"\n                "}
                                  <h2 className={"ui-card__title"}>
                                    {"Build an evidence pack"}
                                  </h2>
                                  {"\n                "}
                                  <p className={"ui-card__sub"}>
                                    {"For an auditor or a compliance review: the documents and the trail for one period and one scope, together."}
                                  </p>
                                  {"\n              "}
                                </div>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <div style={{"display":"flex","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                                {"\n              "}
                                <div className="sc-host-x" style={{"width":"280px"}}>
                                  <__DS.Select label={"Period"} options={R(v," periodOptions ")} value={R(v," period ")} onChange={R(v," onPeriod ")} />
                                </div>
                                {"\n              "}
                                <div className="sc-host-x" style={{"width":"300px"}}>
                                  <__DS.Select label={"Scope"} options={R(v," scopeOptions ")} value={R(v," scope ")} onChange={R(v," onScope ")} />
                                </div>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                {"\n              "}
                                <span className={"ui-field__label"}>
                                  {"Include in the pack"}
                                </span>
                                {"\n              "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Checkbox label={"Write trail entries in scope"} defaultChecked={R(v," true ")} />
                                </div>
                                {"\n              "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Checkbox label={"Documents linked to entities in scope"} defaultChecked={R(v," true ")} />
                                </div>
                                {"\n              "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Checkbox label={"State code legend, so a reader can decode 0110 and 0250"} defaultChecked={R(v," true ")} />
                                </div>
                                {"\n              "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Checkbox label={"Actor list, people and service identities named apart"} defaultChecked={R(v," true ")} />
                                </div>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Input label={"Why this pack is needed"} multiline={R(v," true ")} rows={R(v," 2 ")} placeholder={"One sentence, recorded on the pack"} />
                              </div>
                              {"\n            "}
                              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flexWrap":"wrap"}}>
                                {"\n              "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Button variant={"primary"} icon={"folder_zip"}>
                                    {"Build evidence pack"}
                                  </__DS.Button>
                                </div>
                                {"\n              "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {"Two choices and one sentence. Everything else is already known."}
                                </span>
                                {"\n            "}
                              </div>
                              {"\n          "}
                            </div>
                            {"\n\n          "}
                            <div className={"ui-card"} tone={"sunken"} style={{"gap":"var(--space-lg)","background":"var(--surface-sunken)","boxShadow":"none"}}>
                              {"\n            "}
                              <div className={"ui-card__head"}>
                                {"\n              "}
                                <div style={{"minWidth":"0"}}>
                                  {"\n                "}
                                  <h2 className={"ui-card__title"}>
                                    {"In scope now"}
                                  </h2>
                                  {"\n                "}
                                  <p className={"ui-card__sub"}>
                                    {T(v," scopeLabel ")}
                                    {". "}
                                    {T(v," periodLabel ")}
                                    {". As at "}
                                    {T(v," asAt ")}
                                    {"."}
                                  </p>
                                  {"\n              "}
                                </div>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              {R(v," scopeKnown ") ? (<>
                                {"\n              "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                                  {"\n                "}
                                  <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                                    {"\n                  "}
                                    <span style={{"font":"var(--type-body-sm)"}}>
                                      {"Trail entries"}
                                    </span>
                                    {"\n                  "}
                                    <span className={"s24-num"} style={{"font":"var(--font-weight-bold) var(--text-xl)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                                      {T(v," scopeEntries ")}
                                    </span>
                                    {"\n                "}
                                  </div>
                                  {"\n                "}
                                  <div style={{"height":"1px","background":"var(--border-subtle)"}} />
                                  {"\n                "}
                                  <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                                    {"\n                  "}
                                    <span style={{"font":"var(--type-body-sm)"}}>
                                      {"Documents"}
                                    </span>
                                    {"\n                  "}
                                    <span className={"s24-num"} style={{"font":"var(--font-weight-bold) var(--text-xl)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                                      {T(v," scopeDocuments ")}
                                    </span>
                                    {"\n                "}
                                  </div>
                                  {"\n              "}
                                </div>
                                {"\n            "}
                              </>) : null}
                              {"\n            "}
                              {R(v," scopeUnknown ") ? (<>
                                {"\n              "}
                                <p style={{"margin":"0","font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                  {T(v," scopeUnknownReason ")}
                                </p>
                                {"\n            "}
                              </>) : null}
                              {"\n            "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                {"\n              "}
                                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                  {"Already known, not asked"}
                                </span>
                                {"\n              "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                  {"Requested by Priya Raghavan, IT governance, signed in with SSO OAuth. The entity list, the linked documents and the actor list are resolved from the asset, people and document records."}
                                </span>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              <p className={"ui-card__foot"}>
                                {"Pack size and checksum are known once the build finishes, so neither is shown before then."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n\n        "}
                          <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                            {"\n          "}
                            <div className={"ui-card__head"}>
                              {"\n            "}
                              <div style={{"minWidth":"0"}}>
                                {"\n              "}
                                <h2 className={"ui-card__title"}>
                                  {"Packs built from this screen"}
                                </h2>
                                {"\n              "}
                                <p className={"ui-card__sub"}>
                                  {"Financial year to date, 1 April 2026 to 23 August 2026. As at "}
                                  {T(v," asAt ")}
                                  {"."}
                                </p>
                                {"\n            "}
                              </div>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            <div className={"ui-table__scroll"}>
                              {"\n            "}
                              <div className={"ui-table"} role={"table"}>
                                {"\n              "}
                                <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"168px 196px minmax(280px, 1fr) 132px 210px"}}>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Pack"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Requested by"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Scope and period"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"State"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                    {"Contents"}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n              "}
                                <div className={"ui-table__row"} role={"row"} style={{"gridTemplateColumns":"168px 196px minmax(280px, 1fr) 132px 210px","alignItems":"start"}}>
                                  {"\n                "}
                                  <span className={"ui-table__cell s24-num"} role={"cell"}>
                                    {"PACK-2026-0009"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    {"Priya Raghavan, 23 August 2026, 14:02"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    {"Flow: disposal and data gate. 1 April 2026 to 23 August 2026."}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                      {"Building"}
                                    </span>
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"color":"var(--text-muted)"}}>
                                    {"Known when the build finishes."}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n              "}
                                <div className={"ui-table__row"} role={"row"} style={{"gridTemplateColumns":"168px 196px minmax(280px, 1fr) 132px 210px","alignItems":"start"}}>
                                  {"\n                "}
                                  <span className={"ui-table__cell s24-num"} role={"cell"}>
                                    {"PACK-2026-0007"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    {"Meera Iyer, 12 August 2026, 10:18"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    {"Site: Hyderabad, Techpark lab. 1 April 2026 to 11 August 2026."}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    <span className={"ui-badge"} style={{"color":"var(--text-success)","background":"var(--surface-success-soft)"}}>
                                      {"Built"}
                                    </span>
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                    {"\n                  "}
                                    <span className={"s24-num"}>
                                      {"312 trail entries, 58 documents"}
                                    </span>
                                    {"\n                  "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.ExportMenu label={"Download"} onExport={R(v," onExport ")} align={"left"} />
                                    </div>
                                    {"\n                "}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n              "}
                                <div className={"ui-table__row"} role={"row"} style={{"gridTemplateColumns":"168px 196px minmax(280px, 1fr) 132px 210px","alignItems":"start"}}>
                                  {"\n                "}
                                  <span className={"ui-table__cell s24-num"} role={"cell"}>
                                    {"PACK-2026-0004"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    {"Priya Raghavan, 30 June 2026, 17:44"}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    {"Vendor: Hexa IT Services. 1 April 2026 to 30 June 2026."}
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"}>
                                    <span className={"ui-badge"} style={{"color":"var(--text-success)","background":"var(--surface-success-soft)"}}>
                                      {"Built"}
                                    </span>
                                  </span>
                                  {"\n                "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                    {"\n                  "}
                                    <span className={"s24-num"}>
                                      {"148 trail entries, 22 documents"}
                                    </span>
                                    {"\n                  "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.ExportMenu label={"Download"} onExport={R(v," onExport ")} align={"left"} />
                                    </div>
                                    {"\n                "}
                                  </span>
                                  {"\n              "}
                                </div>
                                {"\n            "}
                              </div>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            <p className={"ui-card__foot"}>
                              {"A pack is a read. Building one adds an entry to the trail and changes nothing else."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n    "}
                      </>) : null}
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
                              {"Write entry"}
                            </dt>
                            <dd>
                              {"One append-only row recording a change: actor, entity, action, timestamp in IST, and the before and after values of the field or state that changed."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Actor"}
                            </dt>
                            <dd>
                              {"Whoever made the write. Either a person signed in with SSO OAuth or a named service identity. The two are counted and filtered apart."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Service identity"}
                            </dt>
                            <dd>
                              {"A named non-human actor with an owner and a schedule, for example hr-sync-worker. It is never folded into a person's writes."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Superseding entry"}
                            </dt>
                            <dd>
                              {"A correction. Nothing is edited in place: the correction is a new entry naming the entry it supersedes, and the superseded entry stays visible in the trail."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Append-only"}
                            </dt>
                            <dd>
                              {"No entry can be edited, deleted or purged, by anyone, from here or elsewhere. This screen has no write path at all."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Slice and as-at"}
                            </dt>
                            <dd>
                              {"Slice is which rows are being shown, as-at is the moment the figures were read. Both are printed on every table on this screen."}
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
                              {"0110 Available, central stock. 0120 Issued to person."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Request codes shown here"}
                            </dt>
                            <dd>
                              {"0210 Submitted. 0220 Manager approval pending. 0225 Security approval pending. 0240 Finance approval pending. 0280 Rejected. 0285 Cancelled."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"NEEDS_LIVE_WIRE"}
                            </dt>
                            <dd>
                              {"Written where a code would naturally appear for flows 03 to 06. The word alias is shown instead, because the state integers for those flows are set in the LLD, not by this pack."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Movement kind"}
                            </dt>
                            <dd>
                              {"A loan and a permanent issue both land in 0120, so the state cannot tell them apart. The movement row carries the kind, and a loan's return-by date lives on that same row."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Retention label"}
                            </dt>
                            <dd>
                              {"The retention rule recorded against a document. It is a label on this screen only. Where no rule is set the label says so instead of showing a date."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Evidence pack"}
                            </dt>
                            <dd>
                              {"The documents and the trail entries for one period and one scope, exported together. Size and checksum exist only after the build, so neither is shown before it."}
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
                              {"Red on this screen"}
                            </dt>
                            <dd>
                              {"Red marks an issue somebody has to act on. The only red here is the failed sync run: run 2026-08-23-12, 0 records applied, no run since."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Grey on this screen"}
                            </dt>
                            <dd>
                              {"Waiting is not an issue, so 0220 and 0225 are grey with their word alias. A fact is not a fault, so a retention label and a superseded entry are grey too."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Dark outline on this screen"}
                            </dt>
                            <dd>
                              {"A decision is not a breach. 0280 Rejected and 0285 Cancelled carry a dark outline and the word Decision, never red."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Green on this screen"}
                            </dt>
                            <dd>
                              {"Confirmed. A pack that finished building reads Built in green."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Export"}
                            </dt>
                            <dd>
                              {"Every export offers PNG and CSV together. PNG captures the active theme with its full background."}
                            </dd>
                            {"\n      "}
                          </dl>
                          {"\n      "}
                          <p style={{"margin":"var(--space-lg) 0 0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"Sources: the append-only audit and movement log, the document store, the request records, and the people record read through the hourly people record sync. Counts in this window are 486 write entries, 312 by people and 174 by service identities. No fleet total is printed anywhere on this screen: that count is unverified."}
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
      tab: props.defaultTab || "trail",
      facet: "all",
      entity: "All entities",
      action: "All actions",
      docType: "all",
      period: "p1",
      scope: "Westside"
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
        { id: "recon", icon: "balance", label: "Reconciliation" }]},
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

    const trailRows = TRAIL.filter(r =>
      (s.facet === "all" || r.kind === s.facet) &&
      (s.entity === "All entities" || r.ekind === s.entity) &&
      (s.action === "All actions" || r.action === s.action)
    ).map(r => ({
      when: r.when, actor: r.actor, role: r.role, entity: r.entity, action: r.action,
      before: r.before, after: r.after, marker: r.marker, note: r.note, ev: r.ev,
      markerStyle: TONE[r.tone] || TONE.neutral,
      kindWord: r.kind === "service" ? "Service identity" : "Person",
      kindStyle: TONE.neutral
    }));

    const facetTotals = { all: 486, person: 312, service: 174 };
    const facetWord = { all: "entries", person: "entries by people", service: "entries by service identities" };

    const docRows = DOCS.filter(d => s.docType === "all" || d.type === s.docType).map(d => ({
      doc: d.doc, type: d.type, linked: d.linked, by: d.by, at: d.at, ret: d.ret, retNote: d.retNote,
      kindWord: d.kind === "service" ? "Service identity" : "Person",
      kindStyle: TONE.neutral,
      retStyle: TONE.neutral
    }));
    const docChipRow = DOC_CHIPS.find(c => c.id === s.docType);

    const scopeRow = SCOPE_DATA[s.scope] || {};
    const pair = scopeRow[s.period];
    const scopeLabel = (SCOPES.find(o => o.value === s.scope) || {}).label;
    const periodLabel = (PERIODS.find(o => o.value === s.period) || {}).label;
    let unknownReason = "";
    if (!pair) {
      unknownReason = s.scope === "asset"
        ? "No asset picked yet, so there is nothing in scope to count. Scan a tag or type a serial in the search above and the counts appear."
        : "The custom period has no dates yet, so there is nothing in scope to count. Set both dates and the counts appear.";
    }

    return {
      asAt: this.props.asAt || "23 August 2026, 14:20 IST",
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },
      navMain: { groups: this.groups(), active: "audit", style: { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" } },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" } },

      windowLabel: this.props.windowLabel || "17 to 23 August 2026",
      zebraClass: (this.props.zebraRows ?? true) ? "ui-table__row--zebra" : "",

      isTrail: s.tab === "trail",
      isDocs: s.tab === "documents",
      isPack: s.tab === "pack",
      trailSelected: String(s.tab === "trail"),
      docsSelected: String(s.tab === "documents"),
      packSelected: String(s.tab === "pack"),
      goTrail: () => set({ tab: "trail" }),
      goDocs: () => set({ tab: "documents" }),
      goPack: () => set({ tab: "pack" }),

      facets: FACETS.map(f => ({
        label: f.label,
        pressed: String(s.facet === f.id),
        style: this.chipStyle(s.facet === f.id),
        onClick: () => set({ facet: f.id })
      })),
      entityOptions: ["All entities", "Asset", "Request", "Person", "Document", "Repair", "Sync run"],
      actionOptions: ["All actions", "State change", "Field edit", "Attach document", "Correction", "Sync run"],
      entity: s.entity,
      action: s.action,
      onEntity: e => set({ entity: e.target.value }),
      onAction: e => set({ action: e.target.value }),

      trailRows,
      trailEmpty: trailRows.length === 0,
      trailShowing: "Showing " + trailRows.length + " of " + facetTotals[s.facet] + " " + facetWord[s.facet] + " in this window.",

      docChips: DOC_CHIPS.map(c => ({
        label: c.label,
        count: c.count,
        pressed: String(s.docType === c.id),
        style: this.chipStyle(s.docType === c.id),
        onClick: () => set({ docType: c.id })
      })),
      docRows,
      docsEmpty: docRows.length === 0,
      docsShowing: "Showing " + docRows.length + " of " + (docChipRow ? docChipRow.count : 128) + " documents in this slice.",

      periodOptions: PERIODS,
      scopeOptions: SCOPES,
      period: s.period,
      scope: s.scope,
      onPeriod: e => set({ period: e.target.value }),
      onScope: e => set({ scope: e.target.value }),
      scopeLabel,
      periodLabel,
      scopeKnown: !!pair,
      scopeUnknown: !pair,
      scopeUnknownReason: unknownReason,
      scopeEntries: pair ? pair[0] : "",
      scopeDocuments: pair ? pair[1] : "",

      onExport: () => {}
    };
  }
}

export default S24AuditLog
