// GENERATED from "S30 Locations And Bulk Operations.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S30 Locations And Bulk Operations"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, BarRow, Breadcrumbs, Button, Card, ChartFrame, DataTable, DefinitionsPanel, ExportMenu, Input, NavRail, Tabs, ThemeToggle
import './S30LocationsAndBulkOperations.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "showFeedQueue": true,
  "feedLastReadLabel": "23 August 2026, 08:55 IST",
  "showBulkOperations": true,
  "asAtLabel": "23 August 2026, 09:40 IST"
}

const DS = () => window.NorthstarOpsDesignSystem_7cbced;
const h = (...a) => React.createElement(...a);
const OUTLINE = { border: "1px solid var(--border-strong)", background: "transparent", color: "var(--text-heading)" };
const rupee = paise => "\u20B9" + Math.round(paise / 100).toLocaleString("en-IN");

const SITES = [
  {
    id: "central-lab", name: "Bengaluru central lab", type: "Lab", city: "Bengaluru",
    active: "Live since 4 March 2021", stateKind: "active", stateWord: "Active",
    accountable: "Manjunath Shetty, facilities lead, Bengaluru",
    accountableNote: "Location-issued kit at this site has no holder. CCTV, NVRs and network printers sit in 0130 Issued to location, and this is the person who answers for them.",
    walk: { done: true, when: "18 August 2026", notFound: 0 },
    issuedHere: 34, costActual: 91400000, costCommitted: 18600000,
    costNote: "Connections, AMCs and location-issued hardware bills for this site.",
    facts: [
      { label: "Site type", value: "Lab. Processing and reporting, with a hub function for Bengaluru collection centres." },
      { label: "Feed source", value: "Facilities register. Labs are not rows in the ServiceHub master sheet." },
      { label: "Reconciliation", value: "Last walked 18 August 2026. Every item was found." }
    ]
  },
  {
    id: "Metro Central", name: "Metro Central ServiceHub", type: "ServiceHub", city: "Bengaluru",
    active: "Live since 12 January 2024", stateKind: "issue_missing", stateWord: "2 items not found at the last walk",
    accountable: "Divya Suresh, centre manager, Metro Central",
    accountableNote: "Location-issued kit at this site has no holder. It has somebody who answers for it, which is a different field and a different question from custody.",
    walk: { done: true, when: "14 August 2026", notFound: 2 },
    issuedHere: 9, costActual: 48620000, costCommitted: 11200000,
    costNote: "Connections and AMC bills booked to this site. Actual is closed bills only.",
    facts: [
      { label: "Site type", value: "ServiceHub. Home collection dispatch point with a small loaner pool." },
      { label: "Feed source", value: "ServiceHub master sheet, row confirmed 12 January 2024 by Priya Menon." },
      { label: "Reconciliation", value: "Last walked 14 August 2026 by Divya Suresh. 2 items were not found and are still open." }
    ]
  },
  {
    id: "southgate", name: "Southgate ServiceHub", type: "ServiceHub", city: "Bengaluru",
    active: "Live since 2 September 2025", stateKind: "active", stateWord: "Active",
    accountable: "Not on record",
    accountableNote: "No accountable person has been named yet. No asset sits in 0130 Issued to location at this site, so nothing is currently unaccounted for, which is why this is a fact and not an issue. It has to be named before any location-issued kit is delivered.",
    walk: { done: true, when: "9 August 2026", notFound: 0 },
    issuedHere: 0, costActual: 12400000, costCommitted: 0,
    costNote: "Broadband and a toll-free extension only. No location-issued hardware yet.",
    facts: [
      { label: "Site type", value: "ServiceHub. Collection only, no loaner pool yet." },
      { label: "Feed source", value: "ServiceHub master sheet, row confirmed 2 September 2025 by Priya Menon." },
      { label: "Reconciliation", value: "Last walked 9 August 2026. Nothing was held here to find." }
    ]
  },
  {
    id: "crestview", name: "Crestview ServiceHub", type: "ServiceHub", city: "Hyderabad",
    active: "Live since 8 April 2026", stateKind: "active", stateWord: "Active",
    accountable: "Sridhar Rao, centre manager, Crestview",
    accountableNote: "Location-issued kit here has no holder, it has somebody who answers for it.",
    walk: { done: true, when: "11 August 2026", notFound: 0 },
    issuedHere: 6, costActual: 21800000, costCommitted: 0,
    costNote: "Broadband and printer AMC booked to this site.",
    facts: [
      { label: "Site type", value: "ServiceHub. Collection and courier handover point." },
      { label: "Feed source", value: "ServiceHub master sheet, row confirmed 8 April 2026 by Arvind Rao." },
      { label: "Reconciliation", value: "Last walked 11 August 2026. Every item was found." }
    ]
  },
  {
    id: "Hillcrest", name: "Hillcrest hub", type: "Hub", city: "Hyderabad",
    active: "Live since 1 June 2023", stateKind: "active", stateWord: "Active",
    accountable: "Arvind Rao, service manager, Hyderabad",
    accountableNote: "The hub holds stock and a loaner pool for the Hyderabad collection centres. None of it has a holder.",
    walk: { done: true, when: "16 August 2026", notFound: 0 },
    issuedHere: 11, costActual: 36700000, costCommitted: 4500000,
    costNote: "Leased line, AMCs and location-issued hardware bills for this site.",
    facts: [
      { label: "Site type", value: "Hub. Stock and loaner distribution for Hyderabad." },
      { label: "Feed source", value: "Facilities register. Hubs are not rows in the ServiceHub master sheet." },
      { label: "Reconciliation", value: "Last walked 16 August 2026. Every item was found." }
    ]
  },
  {
    id: "Northpark", name: "Northpark ServiceHub", type: "ServiceHub", city: "Delhi",
    active: "Live since 20 May 2022. Closure requested 12 August 2026",
    stateKind: "closure_refused", stateWord: "Closure refused, 6 assets still held",
    accountable: "Harpreet Singh, centre manager, Northpark",
    accountableNote: "Still accountable until the closure gate opens and every item has a recorded destination.",
    walk: { done: true, when: "12 August 2026", notFound: 0 },
    issuedHere: 5, costActual: 18900000, costCommitted: 0,
    costNote: "Broadband and AMC bills continue until the site closes.",
    facts: [
      { label: "Site type", value: "ServiceHub. Collection only." },
      { label: "Feed source", value: "ServiceHub master sheet. The row is still live in the sheet, so the site is still live here." },
      { label: "Closure gate", value: "A site cannot close while it holds assets. Closure needs a recorded destination for every held item, one per item." }
    ]
  },
  {
    id: "noida-office", name: "Central office", type: "Office", city: "Noida",
    active: "Live since 15 July 2022", stateKind: "active", stateWord: "Active",
    accountable: "Ritu Saxena, office manager, Noida",
    accountableNote: "Meeting-room kit, printers and the leased-line router sit in 0130 Issued to location under her name.",
    walk: { done: true, when: "20 August 2026", notFound: 0 },
    issuedHere: 14, costActual: 42300000, costCommitted: 0,
    costNote: "Leased line, broadband and AMC bills booked to this site.",
    facts: [
      { label: "Site type", value: "Office. Commercial and support teams." },
      { label: "Feed source", value: "Facilities register. Offices are not rows in the ServiceHub master sheet." },
      { label: "Reconciliation", value: "Last walked 20 August 2026. Every item was found." }
    ]
  },
  {
    id: "Westside", name: "Westside ServiceHub", type: "ServiceHub", city: "Bengaluru",
    active: "In dispute. ServiceHub master sheet says live since 1 August 2026, facilities register says commissioning to 15 September 2026",
    stateKind: "issue_disagreement", stateWord: "Sources disagree, exception to resolve",
    accountable: "Not on record",
    accountableNote: "No accountable person is named because the active dates are in dispute. Nothing can be issued to a site whose dates are not agreed.",
    walk: { done: false },
    issuedHere: 0, costActual: 0, costCommitted: 0,
    costNote: "No bill has been booked to this site yet.",
    facts: [
      { label: "Site type", value: "ServiceHub. Collection only, per both sources." },
      { label: "Feed source", value: "Both. The ServiceHub master sheet and the facilities register disagree, and neither is merged over the other." },
      { label: "Reconciliation", value: "Not walked yet, so there is no missing count." }
    ]
  },
  {
    id: "Westgate", name: "Westgate East ServiceHub", type: "ServiceHub", city: "Mumbai",
    active: "ServiceHub master sheet says live from 24 August 2026", stateKind: "awaiting", stateWord: "Awaiting confirmation",
    accountable: "Named on the feed row, not yet confirmed",
    accountableNote: "The ServiceHub master sheet row names Sunil Kadam as centre manager. It becomes the accountable person on this record when a human confirms the row.",
    walk: { done: false },
    issuedHere: 0, costActual: 0, costCommitted: 0,
    costNote: "No bill has been booked to this site yet.",
    facts: [
      { label: "Site type", value: "ServiceHub. Collection only, per the feed row." },
      { label: "Feed source", value: "ServiceHub master sheet, row read 23 August 2026, 08:55 IST. Nobody re-keyed it." },
      { label: "Reconciliation", value: "Not walked yet, so there is no missing count." }
    ]
  }
];

const BUCKETS = {
  Oakridge: [
    { bucket: "Store new", count: 4, code: "0110", codeWord: "Available, central stock", note: "Unopened stock held at this site. Store new and store ready read the same custody code and are told apart by the readiness flag on the row, never by a different state." },
    { bucket: "Store ready", count: 3, code: "0110", codeWord: "Available, central stock", note: "Checked and wiped, ready to issue. Same code as store new, readiness flag set." },
    { bucket: "Loaner pool", count: 2, code: "0140", codeWord: "Loaner pool", note: "Sitting at this site with nobody holding them, time bound to this pool. Anything in somebody's hands has left this bucket." },
    { bucket: "In transit out", count: 1, code: "0170", codeWord: "In transit between cities", note: "This site is the origin on the movement row. Destination Hillcrest hub, dispatched 21 August 2026." },
    { bucket: "In transit in", count: 2, code: "0170", codeWord: "In transit between cities", note: "This site is the destination on the movement row. Origin Bengaluru central lab, dispatched 22 August 2026." },
    { bucket: "Pending inspection", count: 3, code: "0190", codeWord: "Pending inspection", note: "Returned and awaiting check and wipe. Waiting is not an issue." },
    { bucket: "Awaiting disposal", count: 2, code: null, codeWord: "Awaiting disposal", note: "This is the disposal and data-gate lifecycle, flow band 05, not a custody state. The state integers for flow 05 are NEEDS_LIVE_WIRE and are set in the LLD, so the word alias is shown and no number is invented." },
    { bucket: "Issued here", count: 9, code: "0130", codeWord: "Issued to location", note: "CCTV, an NVR and two network printers among them. No holder, one accountable person." }
  ]
};

const LOANS = {
  Oakridge: [
    { asset: "Dell Latitude 5450", serial: "8QF7ZK3", year: "2023", ram: "16 GB", storage: "512 GB", belowBar: false, holder: "Ananya Deshpande, Diagnostics platform, Bengaluru", returnBy: "5 September 2026", overdue: false },
    { asset: "Lenovo ThinkPad E14, gen 4", serial: "PF3RT8LM", year: "2022", ram: "16 GB", storage: "256 GB", belowBar: false, holder: "Vinod Kamath, Lab operations, Bengaluru", returnBy: "12 September 2026", overdue: false },
    { asset: "HP ProBook 440 G8", serial: "5CD9021AB", year: "2021", ram: "8 GB", storage: "256 GB", belowBar: true, holder: "Lakshmi Devi, Collections, Bengaluru", returnBy: "9 August 2026", overdue: true },
    { asset: "Samsung Galaxy Tab A8", serial: "R58W20MKQ1", year: "2022", ram: "4 GB", storage: "64 GB", belowBar: true, holder: "Suresh Babu, Collections, Bengaluru", returnBy: "30 September 2026", overdue: false },
    { asset: "Acer TravelMate P2", serial: "NXVQ1S2003", year: "2023", ram: "16 GB", storage: "512 GB", belowBar: false, holder: "Kavya Iyer, Diagnostics platform, Bengaluru", returnBy: "18 September 2026", overdue: false }
  ]
};

class S30LocationsAndBulkOperations extends DCLogic {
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
          <div style={{"minHeight":"100vh","background":"var(--surface-sunken)","overflowX":"auto","font":"var(--type-body)","color":"var(--text-body)"}}>
            {"\n  "}
            <div style={{"minWidth":"1280px","display":"flex","flexDirection":"column","minHeight":"100vh"}}>
              {"\n\n    "}
              <header style={{"display":"flex","alignItems":"center","gap":"var(--space-xl)","height":"64px","padding":"0 var(--space-xl)","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)","position":"sticky","top":"0","zIndex":"4"}}>
                {"\n      "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto"}}>
                  {"\n        "}
                  <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.12 var(--font-brand)","color":"var(--text-heading)"}}>
                    {"Northstar"}
                  </span>
                  {"\n        "}
                  <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.12 var(--font-brand)","color":"var(--text-accent)"}}>
                    {"Ops"}
                  </span>
                  {"\n        "}
                  <span style={{"width":"1px","height":"21px","background":"var(--border-subtle)"}} />
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                    {"IT asset management"}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div className="sc-host-x" style={{"width":"420px"}}>
                  <__DS.Input icon={"search"} placeholder={"Scan a tag, or type a serial or REQ-2026-00417"} aria-label={"Search a scanned tag, a serial or a request reference"} />
                </div>
                {"\n      "}
                <div style={{"marginLeft":"auto","display":"flex","alignItems":"center","gap":"var(--space-lg)","flex":"0 0 auto"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.ThemeToggle compact={R(v," true ")} />
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                    {"\n          "}
                    <span style={{"width":"34px","height":"34px","borderRadius":"50%","background":"var(--surface-inset)","color":"var(--text-heading)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--font-weight-semibold) var(--text-xs)/1 var(--font-brand)"}}>
                      {"MR"}
                    </span>
                    {"\n          "}
                    <span style={{"display":"flex","flexDirection":"column"}}>
                      {"\n            "}
                      <span style={{"font":"var(--font-weight-semibold) var(--text-xs)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                        {"Mohan Raghavan"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"IT operations, signed in with SSO OAuth"}
                      </span>
                      {"\n          "}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </header>
              {"\n\n    "}
              <div style={{"display":"flex","flex":"1 1 auto","alignItems":"stretch","minHeight":"0"}}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","width":"236px","minWidth":"236px","flex":"0 0 236px","background":"var(--surface-card)","borderRight":"1px solid var(--border-subtle)"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{"width":"100%"}}>
                    <__DS.NavRail groups={R(v," railGroups ")} active={"places"} onSelect={R(v," onRailSelect ")} />
                  </div>
                  {"\n        "}
                  <div className="sc-host-x" style={{"width":"100%"}}>
                    <__DS.NavRail groups={R(v," govGroups ")} onSelect={R(v," onRailSelect ")} />
                  </div>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <main data-screen-label={"Locations, projects and bulk operations"} style={{"flex":"1 1 auto","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
                  {"\n\n        "}
                  <section style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                    {"\n          "}
                    <div style={{"minWidth":"0","flex":"1 1 520px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Breadcrumbs items={R(v," crumbs ")} />
                      </div>
                      {"\n            "}
                      <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                        {"Locations, projects and bulk operations"}
                      </h1>
                      {"\n            "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                        {T(v," sliceLine ")}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto","paddingTop":"var(--space-lg)"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export PNG and CSV"} />
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} icon={"sync"}>
                          {"Read the ServiceHub master sheet now"}
                        </__DS.Button>
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"grid","gridTemplateColumns":"1.35fr 1fr","gap":"var(--space-xl)","alignItems":"stretch"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{"height":"100%"}}>
                      <__DS.Alert tone={"danger"} title={"The ServiceHub master sheet and the facilities register disagree about Westside ServiceHub"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <span style={{"textWrap":"pretty"}}>
                            {"The ServiceHub master sheet says Westside ServiceHub has been live since 1 August 2026. The facilities register says it is still in commissioning until 15 September 2026. The two are not merged and neither wins automatically, so the site sits as an exception until a human records which source is right and why. Assets cannot be issued to a site whose active dates are in dispute."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"} icon={"rule"}>
                                {"Resolve the disagreement"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"difference"}>
                                {"Compare the two sources"}
                              </__DS.Button>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Alert>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{"height":"100%"}}>
                      <__DS.Card title={"Site feed, ServiceHub master sheet"} subtitle={R(v," feedSubtitle ")}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                          {"\n              "}
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"success"}>
                                {"Feed read cleanly"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {T(v," feedQueueWord ")}
                              </__DS.Badge>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                            {"A new row in the ServiceHub master sheet is a new site. It appears here on the next read, and nobody re-keys it. Confirming a row is the only human step, and waiting for that step is not an issue."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {T(v," feedSourceLine ")}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  {R(v," showFeedQueue ") ? (<>
                    {"\n          "}
                    <section>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"Feed rows awaiting confirmation"} subtitle={"Read from the ServiceHub master sheet, not typed. A row waits for a human to confirm the site exists and is ready to receive assets."}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.DataTable columns={R(v," feedColumns ")} rows={R(v," feedRows ")} caption={R(v," feedCaption ")} />
                          </div>
                          {"\n            "}
                        </__DS.Card>
                      </div>
                      {"\n          "}
                    </section>
                    {"\n        "}
                  </>) : null}
                  {"\n\n        "}
                  <section>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Collection network, from the ServiceHub master sheet"} subtitle={"The sheet's own live count, as read. Labs, offices and hubs come from the facilities register and are not in this chart."}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ChartFrame title={"Live collection centres by city"} subtitle={"Where the collection network sits, by city."} series={R(v," chartSeries ")} source={R(v," chartSource ")}>
                            {"\n              "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                              {"\n                "}
                              {Arr(R(v," cityBars ")).map((__it, __i) => { const v16 = { ...v, "bar": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                  "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.BarRow label={R(v16," bar.label ")} value={R(v16," bar.value ")} max={R(v16," bar.max ")} display={R(v16," bar.display ")} share={R(v16," bar.share ")} tone={"var(--chart-5)"} />
                                  </div>
                                  {"\n                "}
                                </React.Fragment>
                              ) })}
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </__DS.ChartFrame>
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card flush={R(v," true ")}>
                        {"\n            "}
                        <div style={{"padding":"var(--space-xl) var(--space-xl) 0","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div style={{"minWidth":"0"}}>
                              {"\n                  "}
                              <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                                {"Location list"}
                              </h3>
                              {"\n                  "}
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0","textWrap":"pretty"}}>
                                {T(v," listCaption ")}
                              </p>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export PNG and CSV"} />
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Tabs tabs={R(v," typeTabs ")} active={R(v," activeTab ")} onSelect={R(v," onTabSelect ")} />
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"padding":"var(--space-md) var(--space-xl) var(--space-xl)"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.DataTable columns={R(v," listColumns ")} rows={R(v," listRows ")} zebra={R(v," true ")} />
                          </div>
                          {"\n              "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"var(--space-md) 0 0","maxWidth":"90ch","textWrap":"pretty"}}>
                            {"A location record is not one of the six numbered places, 01 custody to 06 reconciliation drive, so a site state has no four-digit code: NEEDS_LIVE_WIRE, the integers for this lifecycle are set in the LLD. Custody codes on buckets are printed in full, for example 0130 Issued to location. Awaiting confirmation and closure refused are waiting and a decision, so they are grey or dark outlined with their words. A site nobody has walked carries no missing count, because that work has not happened."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap","paddingBottom":"var(--space-lg)","borderBottom":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"SELECTED LOCATION"}
                            </span>
                            {"\n                "}
                            <h3 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                              {T(v," sel.name ")}
                            </h3>
                            {"\n                "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {T(v," sel.identityLine ")}
                            </span>
                            {"\n                "}
                            <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap","paddingTop":"var(--space-3xs)"}}>
                              {"\n                  "}
                              <div className="sc-host-x" style={HostStyle(R(v," sel.stateStyle "))}>
                                <__DS.Badge tone={R(v," sel.stateTone ")}>
                                  {T(v," sel.stateWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v," sel.walkTone ")}>
                                  {T(v," sel.walkWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v," sel.codeNote ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","flex":"0 0 auto"}}>
                            {"\n                "}
                            {R(v," sel.showFindMissing ") ? (<>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"search"}>
                                  {"Work the 2 not-found items"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n                "}
                            {R(v," sel.showResolveSources ") ? (<>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"rule"}>
                                  {"Resolve the disagreement"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} icon={"person_pin"}>
                                {T(v," sel.accountableAction ")}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"history"}>
                                {"Open the movement log"}
                              </__DS.Button>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xl)","minWidth":"0"}}>
                          {"\n\n              "}
                          <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-xl)","alignItems":"start"}}>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"ACCOUNTABILITY, NOT CUSTODY"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.25 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                {T(v," sel.accountable ")}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {T(v," sel.accountableNote ")}
                              </span>
                              {"\n                  "}
                              {Arr(R(v," sel.facts ")).map((__it, __i) => { const v16 = { ...v, "fact": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <div style={{"display":"grid","gridTemplateColumns":"140px 1fr","gap":"var(--space-md)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v16," fact.label ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","minWidth":"0","textWrap":"pretty"}}>
                                      {T(v16," fact.value ")}
                                    </span>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"WHAT THIS SITE COSTS TO RUN"}
                              </span>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v," sel.cost.actualLabel ")}
                                </span>
                                {"\n                    "}
                                <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v," sel.cost.actual ")}
                                </span>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v," sel.cost.committedLabel ")}
                                </span>
                                {"\n                    "}
                                <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v," sel.cost.committed ")}
                                </span>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v," sel.cost.note ")}
                              </span>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"secondary"} size={"sm"} icon={"receipt_long"}>
                                  {"Open the bill rows"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"BUCKETS AT THIS SITE"}
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.DataTable columns={R(v," bucketColumns ")} rows={R(v," sel.buckets ")} caption={R(v," sel.bucketCaption ")} />
                            </div>
                            {"\n                "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                              {"Transit out and transit in are two buckets and never one, because this site is the origin of some moves and the destination of others at the same time. Both read the same custody code, 0170 In transit between cities, and the direction comes from the origin and destination on the movement row, not from the state."}
                            </p>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"LOANED OUT FROM THIS POOL, IN PEOPLE'S HANDS"}
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.DataTable columns={R(v," loanColumns ")} rows={R(v," sel.loans ")} caption={R(v," sel.loanCaption ")} />
                            </div>
                            {"\n                "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                              {"These rows are read from 0120 Issued to person with the movement kind Loan on the movement row that put the asset there, and the return-by date is read from that same row. They are not read from 0140 Loaner pool, because 0140 is where a loaner sits while nobody holds it, so a query on 0140 would return no rows forever and would look like a drained pool instead of a broken query. A loan and a permanent issue both land in 0120, so the state alone cannot tell them apart and nothing here tries."}
                            </p>
                            {"\n              "}
                          </div>
                          {"\n\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Closure gate, Northpark ServiceHub, Delhi"} subtitle={"A closure request is refused until every held item has a recorded destination. The refusal is a rule working, so it is not drawn as an issue."}>
                        {"\n                "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                          {"\n                  "}
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                    "}
                            <div className="sc-host-x" style={HostStyle(R(v," outlineBadge "))}>
                              <__DS.Badge tone={"neutral"}>
                                {"CLOSURE REFUSED, PRECONDITION NOT MET"}
                              </__DS.Badge>
                            </div>
                            {"\n                    "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Northpark ServiceHub, Delhi. Closure requested 12 August 2026 by Anil Mathur."}
                            </span>
                            {"\n                  "}
                          </div>
                          {"\n                  "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                            {"A site cannot close while it still holds assets. Six items are still held here, and closure needs a recorded destination for every one of them, per item, before the gate opens. The refusal is the rule doing its job, so it is not drawn as an issue."}
                          </span>
                          {"\n                  "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.DataTable columns={R(v," closureColumns ")} rows={R(v," closureRows ")} caption={R(v," closureCaption ")} />
                          </div>
                          {"\n                  "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                    "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"} icon={"alt_route"}>
                                {"Record the 2 remaining destinations"}
                              </__DS.Button>
                            </div>
                            {"\n                    "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"description"}>
                                {"Open the closure request"}
                              </__DS.Button>
                            </div>
                            {"\n                  "}
                          </div>
                          {"\n                "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  {R(v," showBulk ") ? (<>
                    {"\n          "}
                    <section>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"Bulk operations reached from here"} subtitle={"A bulk operation is a wave with a scope, an owner and its own record. Nothing runs from this screen without opening it first."}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.DataTable columns={R(v," bulkColumns ")} rows={R(v," bulkRows ")} caption={R(v," bulkCaption ")} />
                          </div>
                          {"\n              "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                            {"A wave that has not started carries no completed count, no failure count and no age, because that work has not happened. Below the minimum spec bar is a fact about a machine and not a fault, so it is grey with its word."}
                          </p>
                          {"\n            "}
                        </__DS.Card>
                      </div>
                      {"\n          "}
                    </section>
                    {"\n        "}
                  </>) : null}
                  {"\n\n        "}
                  <section>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.DefinitionsPanel items={R(v," definitions ")} notes={R(v," definitionNotes ")} sources={R(v," definitionSources ")} />
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n      "}
                </main>
                {"\n    "}
              </div>
              {"\n  "}
            </div>
          </div>
        </div>
      </div>
    )
  }

  state = { tab: "all", selectedId: "Metro Central" };

  isIssue(kind) { return kind === "issue_missing" || kind === "issue_disagreement"; }
  stateTone(kind) {
    if (this.isIssue(kind)) return "danger";
    if (kind === "active") return "success";
    return "neutral";
  }
  stateStyle(kind) { return kind === "closure_refused" ? OUTLINE : null; }

  walkBadge(site) {
    if (site.walk.done !== true) {
      return { word: "Not walked yet, no missing count", tone: "neutral" };
    }
    if (site.walk.notFound > 0) {
      return { word: site.walk.notFound + " not found at the walk of " + site.walk.when, tone: "danger" };
    }
    return { word: "Walked " + site.walk.when + ", every item found", tone: "success" };
  }

  renderVals() {
    const D = DS();
    const asAt = this.props.asAtLabel || "23 August 2026, 09:40 IST";
    const feedRead = this.props.feedLastReadLabel || "23 August 2026, 08:55 IST";
    const tab = this.state.tab;
    const rows = tab === "all" ? SITES : SITES.filter(s => s.type === tab);
    const sel = SITES.find(s => s.id === this.state.selectedId) || SITES[0];
    const walk = this.walkBadge(sel);
    const buckets = BUCKETS[sel.id] || [];
    const loans = LOANS[sel.id] || [];

    const identity = row => h("span", {
      style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums", textWrap: "pretty" }
    }, "Serial " + row.serial + " \u00B7 purchased " + row.year + " \u00B7 " + row.ram + " RAM \u00B7 " + row.storage + " storage" + (row.belowBar ? " \u00B7 below the minimum spec bar" : ""));

    const cityData = [
      { label: "Bengaluru", value: 51 },
      { label: "Hyderabad", value: 15 },
      { label: "Delhi", value: 13 },
      { label: "Noida", value: 7 },
      { label: "Mumbai", value: 1 }
    ];
    const cityTotal = cityData.reduce((a, b) => a + b.value, 0);
    const cityBars = cityData.map(c => ({
      label: c.label,
      value: c.value,
      max: 51,
      display: ((c.value / cityTotal) * 100).toFixed(1) + " percent",
      share: c.value + " of " + cityTotal
    }));

    const listColumns = [
      {
        key: "name", label: "Site", min: 200, flex: 1.3,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.name),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, row.type + ", " + row.city),
          row.id === sel.id ? h(D.Tag, { icon: "arrow_downward" }, "Shown below") : null)
      },
      {
        key: "active", label: "Active dates", min: 190, flex: 1.2,
        render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
      },
      {
        key: "accountable", label: "Accountable for location-issued assets", min: 190, flex: 1.2,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          v === "Not on record"
            ? h(D.Badge, { tone: "neutral" }, "Not on record")
            : h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", textWrap: "pretty" } }, v),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } },
            row.issuedHere === 0 ? "Nothing in 0130 Issued to location" : row.issuedHere + " in 0130 Issued to location"))
      },
      {
        key: "stateWord", label: "State and last walk", min: 200, flex: 1.3,
        render: (v, row) => {
          const w = this.walkBadge(row);
          return h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
            h(D.Badge, { tone: this.stateTone(row.stateKind), style: this.stateStyle(row.stateKind) }, row.stateWord),
            h(D.Badge, { tone: w.tone }, w.word));
        }
      },
      {
        key: "id", label: "Open", min: 56, flex: 0.4, align: "right",
        render: (v, row) => h(D.IconButton, {
          icon: "read_more", size: "sm", outline: true,
          label: "Show " + row.name + " below",
          onClick: () => this.setState({ selectedId: row.id })
        })
      }
    ];

    const feedRows = [
      {
        row: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Westgate East ServiceHub"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "New row in the ServiceHub master sheet. Centre manager on the row: Sunil Kadam.")),
        where: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)" } }, "Mumbai, ServiceHub"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "Live from 24 August 2026 per the sheet")),
        state: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Awaiting confirmation"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Read " + feedRead + ". Waiting on a human is not an issue.")),
        act: h("span", { style: { display: "flex", gap: "var(--space-sm)", flexWrap: "wrap", justifyContent: "flex-end" } },
          h(D.Button, { variant: "primary", size: "sm", icon: "check" }, "Confirm the site"),
          h(D.Button, { variant: "ghost", size: "sm" }, "Open the row"))
      },
      {
        row: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Westside ServiceHub"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Row present in the ServiceHub master sheet and contradicted by the facilities register.")),
        where: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)" } }, "Bengaluru, ServiceHub"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Sheet: live from 1 August 2026. Register: commissioning to 15 September 2026.")),
        state: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "danger" }, "Sources disagree, exception to resolve"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Never merged silently. Somebody records which source is right and why.")),
        act: h("span", { style: { display: "flex", justifyContent: "flex-end" } },
          h(D.Button, { variant: "primary", size: "sm", icon: "rule" }, "Resolve the disagreement"))
      }
    ];

    const closureRows = [
      {
        item: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Hikvision NVR, 8 channel"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } }, "Serial DS7608N04 \u00B7 purchased 2022 \u00B7 tag ORG-HW-01977")),
        bucket: h(D.Badge, { tone: "neutral" }, "0130 Issued to location"),
        dest: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h(D.Badge, { tone: "success" }, "Destination recorded"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "Transfer to Central office, Noida. Recorded 18 August 2026 by Anil Mathur.")),
        act: h(D.IconButton, { icon: "more_horiz", size: "sm", outline: true, label: "Actions for the Hikvision NVR" })
      },
      {
        item: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Canon imageCLASS printer"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } }, "Serial CN2K88041 \u00B7 purchased 2019 \u00B7 tag ORG-HW-00611 \u00B7 below the minimum spec bar")),
        bucket: h(D.Badge, { tone: "neutral" }, "0130 Issued to location"),
        dest: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h(D.Badge, { tone: "success" }, "Destination recorded"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "Disposal, flow band 05 disposal and data gate. Recorded 18 August 2026 by Anil Mathur. The state integers for flow 05 are NEEDS_LIVE_WIRE, set in the LLD.")),
        act: h(D.IconButton, { icon: "more_horiz", size: "sm", outline: true, label: "Actions for the Canon printer" })
      },
      {
        item: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "2 Zebra label printers"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } }, "Tags ORG-HW-02201 and ORG-HW-02202 \u00B7 purchased 2023")),
        bucket: h(D.Badge, { tone: "neutral" }, "0130 Issued to location"),
        dest: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h(D.Badge, { tone: "success" }, "Destination recorded"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "Transfer to Bengaluru central lab. Recorded 19 August 2026 by Anil Mathur.")),
        act: h(D.IconButton, { icon: "more_horiz", size: "sm", outline: true, label: "Actions for the Zebra label printers" })
      },
      {
        item: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "TP-Link 8 port switch"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } }, "Serial 2196KQ7712 \u00B7 purchased 2021 \u00B7 tag ORG-HW-01402")),
        bucket: h(D.Badge, { tone: "neutral" }, "0130 Issued to location"),
        dest: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "No destination recorded yet"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "The gate stays shut until this item has one. Nothing is chosen for it automatically.")),
        act: h(D.Button, { variant: "primary", size: "sm", icon: "alt_route" }, "Record a destination")
      },
      {
        item: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Samsung Galaxy Tab A8"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } }, "Serial R58W20MJX9 \u00B7 purchased 2022 \u00B7 tag ORG-HW-02640 \u00B7 below the minimum spec bar")),
        bucket: h(D.Badge, { tone: "neutral" }, "0190 Pending inspection"),
        dest: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "No destination recorded yet"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "Awaiting check and wipe here. A destination can be recorded now and executed after inspection.")),
        act: h(D.Button, { variant: "primary", size: "sm", icon: "alt_route" }, "Record a destination")
      }
    ];

    const bulkRows = [
      {
        op: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Refresh wave, Bengaluru below-bar units"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Owner: Priya Menon, IT operations lead.")),
        scope: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, "12 units in scope across 4 Bengaluru sites"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Every one is below the minimum spec bar, which is a fact about the machine and not a fault.")),
        state: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Draft, not started"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "No completed count, no failure count and no age, because the wave has not run.")),
        act: h(D.Button, { variant: "primary", size: "sm", icon: "playlist_add_check" }, "Open the wave")
      },
      {
        op: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Site opening, Westgate East ServiceHub"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Owner: Sunil Kadam, named on the feed row.")),
        scope: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", textWrap: "pretty" } }, "Opening kit list read from the ServiceHub opening standard"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Nobody types the kit list. It comes from the standard for this site type and city.")),
        state: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Held, site not confirmed"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "The feed row is confirmed first. A held wave is waiting, not an issue.")),
        act: h(D.Button, { variant: "secondary", size: "sm", icon: "check" }, "Confirm the site first")
      },
      {
        op: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Reorg, Lab operations into Diagnostics platform"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Owner: Rajeev Nair. Effective 1 September 2026.")),
        scope: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, "14 people move, 3 sites affected"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "Person-side consequence: cost follows each person from 1 September 2026 onward. Cost already booked to Lab operations stays booked there and nothing is re-attributed backwards. Holdings and access grants do not move on their own.")),
        state: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Preview only, nothing applied"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Read from the hrms effective date. Nothing is captured on this screen.")),
        act: h(D.Button, { variant: "primary", size: "sm", icon: "diversity_3" }, "Preview the consequences")
      }
    ];

    return {
      railGroups: [
        { label: "TODAY", items: [{ id: "today", label: "Today", icon: "wb_sunny" }] },
        { label: "ASSETS", items: [
          { id: "hardware", label: "Hardware", icon: "laptop_windows" },
          { id: "stock", label: "Stock and pools", icon: "inventory_2" },
          { id: "repairs", label: "Repairs", icon: "build_circle" }
        ] },
        { label: "SOFTWARE", items: [{ id: "software", label: "Software seats", icon: "apps" }] },
        { label: "PEOPLE", items: [{ id: "people", label: "People", icon: "group" }] },
        { label: "PLACES", items: [{ id: "places", label: "Locations", icon: "location_on" }] },
        { label: "SERVICES", items: [{ id: "connections", label: "Connections and services", icon: "cell_tower" }] },
        { label: "MONEY", items: [
          { id: "spend", label: "Bills and spend", icon: "payments" },
          { id: "po", label: "Purchase orders", icon: "receipt_long" },
          { id: "vendors", label: "Vendors", icon: "handshake" }
        ] },
        { label: "INSIGHT", items: [{ id: "reports", label: "Reports", icon: "insights" }] },
        { label: "REQUESTS", items: [{ id: "requests", label: "Requests", icon: "assignment" }] }
      ],
      govGroups: [
        { label: "GOVERNANCE", items: [
          { id: "policies", label: "Policies", icon: "policy" },
          { id: "audit", label: "Audit trail", icon: "verified_user" }
        ] }
      ],
      onRailSelect: () => {},
      onExport: () => {},
      crumbs: [{ label: "Home", href: "#home" }, { label: "Places", href: "#places" }, { label: "Locations" }],
      outlineBadge: OUTLINE,

      sliceLine: "Slice: labs, collection centres, offices and hubs in this register, all cities. " + SITES.length + " site records shown here. Money figures cover closed bills for July 2026. As at " + asAt + ".",

      feedSubtitle: "Last read " + feedRead + ". Sites arrive by feed, never by typing.",
      feedQueueWord: "1 row awaiting confirmation",
      feedSourceLine: "Source: ServiceHub master sheet, read " + feedRead + ". The sheet's own live collection centre count at that read was " + 87 + ". Labs, offices and hubs come from the facilities register instead.",

      showFeedQueue: this.props.showFeedQueue !== false,
      feedColumns: [
        { key: "row", label: "Feed row", min: 240, flex: 1.3 },
        { key: "where", label: "City and type", min: 180, flex: 1 },
        { key: "state", label: "State", min: 200, flex: 1.1 },
        { key: "act", label: "Decision", min: 200, flex: 1, align: "right" }
      ],
      feedRows: feedRows,
      feedCaption: "2 feed rows are open as at " + asAt + ". One is waiting on a human, one is an exception because two sources disagree.",

      chartSeries: [{ label: "Live collection centres", colour: "var(--chart-5)" }],
      chartSource: "Source: ServiceHub master sheet, read " + feedRead + ", live rows only. Total in the sheet at that read: " + cityTotal + " collection centres. The 1 row awaiting confirmation is counted in the sheet and is not yet a site in this register. Labs, offices and hubs are not collection centres and are excluded from this chart.",
      cityBars: cityBars,

      typeTabs: [
        { id: "all", label: "All site types", count: SITES.length },
        { id: "ServiceHub", label: "ServiceHub", count: SITES.filter(s => s.type === "ServiceHub").length },
        { id: "Lab", label: "Lab", count: SITES.filter(s => s.type === "Lab").length },
        { id: "Office", label: "Office", count: SITES.filter(s => s.type === "Office").length },
        { id: "Hub", label: "Hub", count: SITES.filter(s => s.type === "Hub").length }
      ],
      activeTab: tab,
      onTabSelect: id => this.setState({ tab: id }),
      listCaption: "Showing " + rows.length + " of " + SITES.length + " site records in this slice, as at " + asAt + ".",
      listColumns: listColumns,
      listRows: rows,

      bucketColumns: [
        {
          key: "bucket", label: "Bucket", min: 160, flex: 0.9,
          render: v => h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, v)
        },
        {
          key: "code", label: "Stored state", min: 200, flex: 1.1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
            h(D.Badge, { tone: "neutral" }, row.code ? row.code + " " + row.codeWord : row.codeWord),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } },
              row.code ? "Custody, flow band 01" : "Disposal and data gate, flow band 05. NEEDS_LIVE_WIRE."))
        },
        {
          key: "count", label: "Items", min: 84, flex: 0.4, align: "right",
          render: v => h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, v)
        },
        {
          key: "note", label: "What sits here", min: 300, flex: 1.6,
          render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
        }
      ],

      loanColumns: [
        {
          key: "asset", label: "Asset", min: 250, flex: 1.3,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.asset),
            identity(row))
        },
        {
          key: "holder", label: "Held by, state 0120", min: 220, flex: 1.2,
          render: v => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", textWrap: "pretty" } }, v),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "Movement kind: Loan"))
        },
        {
          key: "returnBy", label: "Return by, from the movement row", min: 210, flex: 1.1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
            h(D.Badge, { tone: row.overdue === true ? "danger" : "neutral" }, row.overdue === true ? "Overdue since " + v : "Due " + v),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } },
              row.overdue === true ? "The clock has run out, so somebody has to chase it." : "Inside its window."))
        },
        {
          key: "serial", label: "Act", min: 88, flex: 0.4, align: "right",
          render: (v, row) => h(D.IconButton, { icon: "more_horiz", size: "sm", outline: true, label: "Actions for " + row.asset })
        }
      ],

      sel: {
        name: sel.name,
        identityLine: sel.type + ", " + sel.city + ". " + sel.active + ".",
        stateWord: sel.stateWord,
        stateTone: this.stateTone(sel.stateKind),
        stateStyle: this.stateStyle(sel.stateKind),
        walkWord: walk.word,
        walkTone: walk.tone,
        codeNote: "Site state is a word alias. No four-digit code: NEEDS_LIVE_WIRE, set in the LLD. Bucket codes below are printed in full.",
        showFindMissing: sel.stateKind === "issue_missing",
        showResolveSources: sel.stateKind === "issue_disagreement",
        accountable: sel.accountable,
        accountableNote: sel.accountableNote,
        accountableAction: sel.accountable === "Not on record" ? "Name the accountable person" : "Change the accountable person",
        facts: sel.facts,
        cost: {
          actualLabel: "Actual, closed bills for July 2026",
          actual: sel.costActual === 0 ? "No closed bill" : rupee(sel.costActual),
          committedLabel: "Committed on open purchase orders",
          committed: sel.costCommitted === 0 ? "Nothing committed" : rupee(sel.costCommitted),
          note: sel.costNote + " Actual and committed are two figures and are never summed. Every figure drills to the bill or purchase order rows behind it."
        },
        buckets: buckets,
        bucketCaption: buckets.length === 0
          ? "No bucket holds anything at this site as at " + asAt + "."
          : "Buckets at " + sel.name + " as at " + asAt + ". Every count is items physically accounted to this site.",
        loans: loans,
        loanCaption: loans.length === 0
          ? "Nothing is on loan from this site as at " + asAt + "."
          : loans.length + " assets are on loan from this site's pool as at " + asAt + ", of which " + loans.filter(l => l.overdue === true).length + " is past its return-by date."
      },

      closureColumns: [
        { key: "item", label: "Item still held", min: 250, flex: 1.3 },
        { key: "bucket", label: "Current bucket", min: 170, flex: 0.9 },
        { key: "dest", label: "Destination record required for closure", min: 260, flex: 1.4 },
        { key: "act", label: "Act", min: 96, flex: 0.4, align: "right" }
      ],
      closureRows: closureRows,
      closureCaption: "6 items across 5 rows are still held at Northpark ServiceHub as at " + asAt + ". 4 have a recorded destination, 2 do not. The gate opens when every item has one.",

      showBulk: this.props.showBulkOperations !== false,
      bulkColumns: [
        { key: "op", label: "Operation", min: 220, flex: 1.1 },
        { key: "scope", label: "Scope in this slice", min: 280, flex: 1.5 },
        { key: "state", label: "State", min: 190, flex: 1 },
        { key: "act", label: "Act", min: 170, flex: 0.8, align: "right" }
      ],
      bulkRows: bulkRows,
      bulkCaption: "3 bulk operations are open against this slice as at " + asAt + ".",

      definitions: [
        { term: "Site type", definition: "Lab, ServiceHub, Office or Hub. An ServiceHub is a collection centre. Type decides which feed owns the record: the ServiceHub master sheet for collection centres, the facilities register for labs, offices and hubs." },
        { term: "Accountable person for location-issued assets", definition: "Location-bound kit like CCTV, NVRs and printers has no holder, it has somebody who answers for it. That is a different field from custody and a different question. Where nobody is named the field says so rather than showing a blank." },
        { term: "Sites arrive by feed", definition: "A new row in the ServiceHub master sheet is a new site and appears here on the next read without anybody re-keying it. The only human step is confirming the row, and waiting for that step is not an issue." },
        { term: "Source disagreement", definition: "The ServiceHub master sheet and the facilities register saying different things about the same site. It is an exception to resolve, never a silent merge, and neither source wins automatically. A person records which one is right and why." },
        { term: "The bucket set", definition: "Store new, store ready, loaner pool, in transit out, in transit in, pending inspection, awaiting disposal, and what is issued here. Store new and store ready both read 0110 Available, central stock and are told apart by a readiness flag, not by a different state." },
        { term: "Transit out and transit in", definition: "Two buckets, never one, because a site is the origin of some moves and the destination of others at the same time. Both read 0170 In transit between cities, and direction comes from the origin and destination on the movement row." },
        { term: "Awaiting disposal", definition: "The disposal and data-gate lifecycle, flow band 05, not a custody state. The state integers for flow 05 are NEEDS_LIVE_WIRE and are set in the LLD, so the word alias is shown and no number is invented." },
        { term: "Loan versus permanent issue", definition: "Both land in 0120 Issued to person, so the state alone cannot tell them apart. The movement kind on the movement row that moved the asset into 0120 says which, and the return-by date lives on that same row, because one asset can be loaned many times with different dates. 0140 Loaner pool is where a loaner sits while nobody holds it, so no overdue-loaner view reads 0140." },
        { term: "Custody state codes used here", definition: "Four digits, xxyy, where xx is the place. The places are 01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. This screen prints 0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0170 In transit between cities. 0190 Pending inspection." },
        { term: "Site state", definition: "A word alias with no four-digit code, because a location record is not one of the six numbered places. NEEDS_LIVE_WIRE, the integers for this lifecycle are set in the LLD." },
        { term: "Closure precondition gate", definition: "A site cannot close while it still holds assets. Closure needs a recorded destination for every held item, one per item, and the gate stays shut until the last one is recorded. A refusal is the rule working, so it is dark outlined and never red." },
        { term: "Last walk and not-found items", definition: "A reconciliation walk of the site. An item recorded as not found is an issue and somebody has to work it. A site nobody has walked has no missing count at all, because deriving one would invent the work." },
        { term: "Below the minimum spec bar", definition: "A machine under the current spec floor. It is a fact and not a breach, so it is grey with its word and never red." },
        { term: "Cost to run a site", definition: "Actual is closed bills booked to the site for the stated month. Committed is value on open purchase orders. Stored as integers in paise, rendered in rupees with the symbol on every figure, shown separately and never summed." },
        { term: "Refresh wave", definition: "A bulk operation with a scope, an owner and its own record. A wave that has not started carries no completed count, no failure count and no age." },
        { term: "Site opening", definition: "A bulk operation that provisions a confirmed site from the opening standard for its type and city. The kit list is read from the standard, never typed." },
        { term: "Reorg, person-side consequence", definition: "Cost follows each person from the effective date onward. Cost already booked to the old team stays booked there and nothing is re-attributed backwards. Holdings and access grants do not move on their own." },
        { term: "Slice and as-at date", definition: "Which records a count, a cost or a list covers, and the moment the figures were read. Every number on this screen carries both." }
      ],
      definitionNotes: "No fleet total appears anywhere on this screen: the fleet count is unverified, and printing one would invent a fact. The collection centre figures are the ServiceHub master sheet's own live rows at the stated read, and every other count is items or rows in the stated slice. A site that has not been walked has no missing count, and a wave that has not run has no failure count.",
      definitionSources: "ServiceHub master sheet, facilities register, custody movement log, closure requests, closed bills and open purchase orders. Read " + asAt + "."
    };
  }
}

export default S30LocationsAndBulkOperations
