// GENERATED from "S38 Location And City View.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S38 Location And City View"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Badge, BarRow, Breadcrumbs, Card, ChartFrame, DataTable, DefinitionsPanel, ExportMenu, Input, NavRail, StatTile, Tabs, ThemeToggle
import './S38LocationAndCityView.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAtLabel": "23 August 2026, 09:40 IST",
  "billMonthLabel": "July 2026"
}

const DS = () => window.NorthstarOpsDesignSystem_7cbced;
const h = (...a) => React.createElement(...a);
const OUTLINE = { border: "1px solid var(--border-strong)", background: "transparent", color: "var(--text-heading)" };
const rupee = p => "\u20B9" + Math.round(p / 100).toLocaleString("en-IN");

const SITES = [
  {
    id: "central-lab", name: "Bengaluru central lab", type: "Lab", city: "Bengaluru",
    storeReady: 6, storeNew: 4, loanerHealthy: 3, loanerNotHealthy: 1,
    pendingInspection: 5, inRepair: 2, pendingRetrieval: 1, awaitingDisposal: 3, transitIn: 2, transitOut: 1,
    issuedLocation: 21, issuedPerson: 34,
    recurring: 91400000, committed: 18600000, purchase: 412600000, book: 214800000, storeNewPurchase: 31200000
  },
  {
    id: "Metro Central", name: "Metro Central ServiceHub", type: "ServiceHub", city: "Bengaluru",
    storeReady: 3, storeNew: 2, loanerHealthy: 1, loanerNotHealthy: 1,
    pendingInspection: 3, inRepair: 1, pendingRetrieval: 0, awaitingDisposal: 2, transitIn: 2, transitOut: 1,
    issuedLocation: 9, issuedPerson: 11,
    recurring: 48620000, committed: 11200000, purchase: 96400000, book: 41300000, storeNewPurchase: 15400000
  },
  {
    id: "southgate", name: "Southgate ServiceHub", type: "ServiceHub", city: "Bengaluru",
    storeReady: 1, storeNew: 0, loanerHealthy: 0, loanerNotHealthy: 0,
    pendingInspection: 1, inRepair: 0, pendingRetrieval: 0, awaitingDisposal: 0, transitIn: 1, transitOut: 0,
    issuedLocation: 0, issuedPerson: 4,
    recurring: 12400000, committed: 0, purchase: 8200000, book: 3100000, storeNewPurchase: 0
  },
  {
    id: "Greenwood", name: "Greenwood ServiceHub", type: "ServiceHub", city: "Bengaluru",
    storeReady: 2, storeNew: 1, loanerHealthy: 1, loanerNotHealthy: 0,
    pendingInspection: 0, inRepair: 1, pendingRetrieval: 1, awaitingDisposal: 1, transitIn: 0, transitOut: 2,
    issuedLocation: 6, issuedPerson: 7,
    recurring: 19700000, committed: 0, purchase: 42100000, book: 18900000, storeNewPurchase: 7600000
  }
];

const CLASS_ROWS = {
  city: [
    { klass: "Laptops", ready: 8, fresh: 5, loaner: 5, other: 12, issued: 74 },
    { klass: "Tablets", ready: 3, fresh: 1, loaner: 1, other: 5, issued: 23 },
    { klass: "Printers and label printers", ready: 1, fresh: 1, loaner: 0, other: 3, issued: 18 },
    { klass: "Network hardware", ready: 0, fresh: 0, loaner: 0, other: 1, issued: 9 },
    { klass: "CCTV and NVRs", ready: 0, fresh: 0, loaner: 0, other: 2, issued: 12 }
  ],
  Oakridge: [
    { klass: "Laptops", ready: 2, fresh: 1, loaner: 2, other: 3, issued: 12 },
    { klass: "Tablets", ready: 1, fresh: 1, loaner: 0, other: 2, issued: 4 },
    { klass: "Printers and label printers", ready: 0, fresh: 0, loaner: 0, other: 2, issued: 2 },
    { klass: "Network hardware", ready: 0, fresh: 0, loaner: 0, other: 0, issued: 1 },
    { klass: "CCTV and NVRs", ready: 0, fresh: 0, loaner: 0, other: 1, issued: 1 }
  ]
};

const TRANSIT = {
  city: [
    { what: "2 MacBook Air 13, M2", from: "Hillcrest hub, Hyderabad", to: "Bengaluru central lab", dispatched: "22 August 2026", eta: "26 August 2026", overdue: false, ref: "MOV-2026-01188" },
    { what: "1 Dell Latitude 5450", from: "Central office, Noida", to: "Metro Central ServiceHub", dispatched: "19 August 2026", eta: "24 August 2026", overdue: false, ref: "MOV-2026-01171" },
    { what: "2 Zebra label printers", from: "Northpark ServiceHub, Delhi", to: "Bengaluru central lab", dispatched: "12 August 2026", eta: "18 August 2026", overdue: true, ref: "MOV-2026-01102" },
    { what: "1 Samsung Galaxy Tab A9", from: "Hillcrest hub, Hyderabad", to: "Southgate ServiceHub", dispatched: "20 August 2026", eta: "25 August 2026", overdue: false, ref: "MOV-2026-01176" },
    { what: "1 HP ProBook 450 G9", from: "Central office, Noida", to: "Metro Central ServiceHub", dispatched: "9 August 2026", eta: "15 August 2026", overdue: true, ref: "MOV-2026-01079" }
  ],
  Oakridge: [
    { what: "1 Dell Latitude 5450", from: "Central office, Noida", to: "Metro Central ServiceHub", dispatched: "19 August 2026", eta: "24 August 2026", overdue: false, ref: "MOV-2026-01171" },
    { what: "1 HP ProBook 450 G9", from: "Central office, Noida", to: "Metro Central ServiceHub", dispatched: "9 August 2026", eta: "15 August 2026", overdue: true, ref: "MOV-2026-01079" }
  ]
};

const EXCEPTIONS = {
  city: [
    { kind: "issue", what: "2 items not found at the last walk", where: "Metro Central ServiceHub", detail: "Walked 14 August 2026 by Divya Suresh. Both items are still open and somebody has to work them.", owner: "Reconciliation drive, flow band 06. NEEDS_LIVE_WIRE, the integers for this flow are set in the LLD.", link: "Open the reconciliation drive" },
    { kind: "issue", what: "1 consignment overdue", where: "Metro Central ServiceHub", detail: "MOV-2026-01079 was expected 15 August 2026 and has not arrived. The clock has run out.", owner: "Transfers, flow band 04. NEEDS_LIVE_WIRE, the integers for this flow are set in the LLD.", link: "Open the transfer record" },
    { kind: "issue", what: "1 consignment overdue", where: "Bengaluru central lab", detail: "MOV-2026-01102 was expected 18 August 2026 and has not arrived.", owner: "Transfers, flow band 04. NEEDS_LIVE_WIRE, set in the LLD.", link: "Open the transfer record" },
    { kind: "waiting", what: "5 units pending inspection for more than 10 days", where: "Bengaluru central lab", detail: "Returned and awaiting check and wipe in 0190 Pending inspection. The inspection queue is worked in order, so this is waiting rather than a fault.", owner: "Stock and pools owns the inspection queue.", link: "Open the inspection queue" },
    { kind: "decision", what: "1 purchase order refused, vendor suspended", where: "Bengaluru central lab", detail: "No purchase order could be raised against Sathya Infotech Solutions for REQ-2026-00417: the vendor is suspended. The request stays at 0250 Executing until a different vendor is chosen. The rule is doing its job.", owner: "Requests owns REQ-2026-00417. Vendors owns the suspension.", link: "Open REQ-2026-00417" },
    { kind: "absent", what: "No missing count for Greenwood ServiceHub", where: "Greenwood ServiceHub", detail: "The site has not been walked, so it has no missing count. A figure here would invent the work.", owner: "Reconciliation drive owns the walk schedule.", link: "Open the walk schedule" }
  ],
  Oakridge: [
    { kind: "issue", what: "2 items not found at the last walk", where: "Metro Central ServiceHub", detail: "Walked 14 August 2026 by Divya Suresh. Both items are still open and somebody has to work them.", owner: "Reconciliation drive, flow band 06. NEEDS_LIVE_WIRE, the integers for this flow are set in the LLD.", link: "Open the reconciliation drive" },
    { kind: "issue", what: "1 consignment overdue", where: "Metro Central ServiceHub", detail: "MOV-2026-01079 was expected 15 August 2026 and has not arrived. The clock has run out.", owner: "Transfers, flow band 04. NEEDS_LIVE_WIRE, set in the LLD.", link: "Open the transfer record" },
    { kind: "waiting", what: "3 units pending inspection", where: "Metro Central ServiceHub", detail: "Returned and awaiting check and wipe in 0190 Pending inspection. Oldest entered the queue 19 August 2026.", owner: "Stock and pools owns the inspection queue.", link: "Open the inspection queue" }
  ]
};

const LINES = {
  city: [
    { provider: "ACT Fibernet", klass: "ISP leased line", ident: "ACT-LL-4471", holder: "Bengaluru central lab", state: "Active", monthly: 1850000, renewal: "31 March 2027" },
    { provider: "Airtel", klass: "Broadband", ident: "BLR-BB-99231", holder: "Metro Central ServiceHub", state: "Active", monthly: 219900, renewal: "14 January 2027" },
    { provider: "Airtel", klass: "Broadband", ident: "BLR-BB-99274", holder: "Southgate ServiceHub", state: "Active", monthly: 219900, renewal: "2 September 2027" },
    { provider: "Deccan Labcare Services", klass: "AMC, lab printers", ident: "AMC-BLR-0117", holder: "Bengaluru central lab", state: "Expiring", monthly: 940000, renewal: "22 September 2026" },
    { provider: "Airtel", klass: "Broadband", ident: "BLR-BB-99310", holder: "Greenwood ServiceHub", state: "Suspended", monthly: 219900, renewal: "8 May 2027" }
  ],
  Oakridge: [
    { provider: "Airtel", klass: "Broadband", ident: "BLR-BB-99231", holder: "Metro Central ServiceHub", state: "Active", monthly: 219900, renewal: "14 January 2027" },
    { provider: "AuditorNorth Couriers", klass: "AMC, label printers", ident: "AMC-BLR-0142", holder: "Metro Central ServiceHub", state: "Active", monthly: 148000, renewal: "31 July 2027" }
  ]
};

class S38LocationAndCityView extends DCLogic {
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
                <main data-screen-label={"Location and city view"} style={{"flex":"1 1 auto","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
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
                        {"Location and city view"}
                      </h1>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={HostStyle(R(v," outlineBadge "))}>
                          <__DS.Badge tone={"neutral"}>
                            {"READ ONLY, THIS SCREEN WRITES NOTHING"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                          {"Every row links out to the screen that owns it, and that is where anything is changed."}
                        </span>
                        {"\n            "}
                      </div>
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
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card flush={R(v," true ")}>
                        {"\n            "}
                        <div style={{"padding":"var(--space-xl) var(--space-xl) var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                            {"SCOPE"}
                          </span>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Tabs tabs={R(v," scopeTabs ")} active={R(v," activeScope ")} onSelect={R(v," onScopeSelect ")} />
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                            {T(v," scopeNote ")}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"grid","gridTemplateColumns":"1.2fr 1fr","gap":"var(--space-xl)","alignItems":"stretch"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{"height":"100%"}}>
                      <__DS.Card title={"What this scope can deploy today"} subtitle={R(v," deployableSubtitle ")}>
                        {"\n            "}
                        <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-xl)"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Store ready, recovered value"} value={R(v," storeReadyValue ")} sub={R(v," storeReadySub ")} />
                          </div>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Store new, undeployed capex"} value={R(v," storeNewValue ")} sub={R(v," storeNewSub ")} />
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","paddingTop":"var(--space-lg)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                            {T(v," deployableLine ")}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"Store ready and store new are two figures and are never merged into one stock number: one is value recovered from a returned machine, the other is capex that has not been deployed yet. Both sit in 0110 Available, central stock and are told apart by the readiness flag on the row, never by a different state."}
                          </span>
                          {"\n              "}
                          <a href={"#stock"} style={{"font":"var(--font-weight-semibold) var(--text-xs)/1.4 var(--font-brand)"}}>
                            {"Open stock and pools, which owns these rows"}
                          </a>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{"height":"100%"}}>
                      <__DS.Card title={"What is not deployable, counted separately"} subtitle={R(v," notDeployableSubtitle ")}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                          {"\n              "}
                          {Arr(R(v," notDeployable ")).map((__it, __i) => { const v14 = { ...v, "row": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"grid","gridTemplateColumns":"1fr auto","gap":"var(--space-md)","alignItems":"start","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                                {"\n                  "}
                                <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","minWidth":"0"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                    {T(v14," row.bucket ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," row.why ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," row.count ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"None of these is an issue by itself. Waiting for an inspection, a repair or a courier is waiting, so it is grey with its word. Only an overdue clock further down this screen is drawn as an issue."}
                          </span>
                          {"\n            "}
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
                      <__DS.Card title={"Loaner pool, its own bucket with its own rules"} subtitle={R(v," loanerSubtitle ")}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                            {"\n                "}
                            <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v," loanerCheck.tone ")}>
                                  {T(v," loanerCheck.word ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"City loaner check"}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                              {T(v," loanerCheck.line ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"The loaner pool never counts toward the deployable-today figure. A loaner is time bound to its pool and is lent, not issued, so promising it as deployable stock would double-book it."}
                            </span>
                            {"\n                "}
                            <a href={"#loaners"} style={{"font":"var(--font-weight-semibold) var(--text-xs)/1.4 var(--font-brand)"}}>
                              {"Open the loaner pool, which owns these rows"}
                            </a>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.DataTable columns={R(v," loanerColumns ")} rows={R(v," loanerRows ")} caption={R(v," loanerCaption ")} />
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Read from 0140 Loaner pool, which is where a loaner sits while nobody holds it. Anything in a person's hands has left this bucket for 0120 Issued to person, so it is not counted here and no loaner-pool figure on this screen includes it."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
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
                      <__DS.Card title={"What this scope holds"} subtitle={R(v," holdingsSubtitle ")}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)","minWidth":"0"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ChartFrame title={"Assets accounted here by readiness bucket"} subtitle={"Where the machines actually sit, not what they are."} series={R(v," bucketSeries ")} source={R(v," bucketSource ")}>
                              {"\n                "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                                {"\n                  "}
                                {Arr(R(v," bucketBars ")).map((__it, __i) => { const v17 = { ...v, "bar": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                    "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.BarRow label={R(v17," bar.label ")} value={R(v17," bar.value ")} max={R(v17," bar.max ")} display={R(v17," bar.display ")} share={R(v17," bar.share ")} tone={R(v17," bar.tone ")} />
                                    </div>
                                    {"\n                  "}
                                  </React.Fragment>
                                ) })}
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </__DS.ChartFrame>
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"BY CLASS"}
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.DataTable columns={R(v," classColumns ")} rows={R(v," classRows ")} caption={R(v," classCaption ")} />
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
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
                      <__DS.Card title={"What this scope costs to run, and what capital sits here"} subtitle={R(v," costSubtitle ")}>
                        {"\n            "}
                        <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr 1fr","gap":"var(--space-xl)","alignItems":"start"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"RECURRING"}
                            </span>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v," cost.recurringLabel ")}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v," cost.recurringActual ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {"Committed on open purchase orders"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--font-weight-bold) var(--text-md)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v," cost.recurringCommitted ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <a href={"#bills"} style={{"font":"var(--font-weight-semibold) var(--text-xs)/1.4 var(--font-brand)"}}>
                              {"Open bills and spend, which owns these figures"}
                            </a>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"CAPITAL HELD HERE"}
                            </span>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {"Purchase cost of the assets accounted here"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v," cost.purchase ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {"Book value of the same assets, after depreciation"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--font-weight-bold) var(--text-md)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v," cost.book ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Purchase cost and book value are two different facts about the same machines and are never conflated or summed."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"CAPITAL SITTING UNDEPLOYED"}
                            </span>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {"Purchase cost of the store-new units above"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v," cost.storeNewPurchase ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {T(v," cost.storeNewNote ")}
                            </span>
                            {"\n                "}
                            <a href={"#hardware"} style={{"font":"var(--font-weight-semibold) var(--text-xs)/1.4 var(--font-brand)"}}>
                              {"Open hardware, which owns every asset figure"}
                            </a>
                            {"\n              "}
                          </div>
                          {"\n            "}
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
                      <__DS.Card title={"In transit to this scope"} subtitle={R(v," transitSubtitle ")}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.DataTable columns={R(v," transitColumns ")} rows={R(v," transitRows ")} caption={R(v," transitCaption ")} />
                        </div>
                        {"\n            "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                          {"Every row here reads 0170 In transit between cities, and the direction comes from the origin and destination on the movement row, not from the state. In transit is not deployable at either end: it has left the origin's stock and has not arrived here. The transfer lifecycle has its own states in flow band 04, and those integers are NEEDS_LIVE_WIRE, set in the LLD, so only the custody code and the word alias are printed. A consignment past its expected arrival is an overdue clock, so it is the one thing in this table drawn as an issue."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Open exceptions in this scope"} subtitle={R(v," exceptionSubtitle ")}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.DataTable columns={R(v," exceptionColumns ")} rows={R(v," exceptionRows ")} caption={R(v," exceptionCaption ")} />
                        </div>
                        {"\n            "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                          {"An exception is a row somebody has to work. A refusal held correctly by a rule is not an exception, and a site nobody has walked has no missing count at all, because deriving one would invent the work. Both cases appear in this table with their words and without a number, and neither is red."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Service lines terminating in this scope"} subtitle={R(v," lineSubtitle ")}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.DataTable columns={R(v," lineColumns ")} rows={R(v," lineRows ")} caption={R(v," lineCaption ")} />
                        </div>
                        {"\n            "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                          {"These are location-held lines only: a leased line terminating at a site, broadband at a centre, an AMC covering one lab's printers. Person-held numbers are not in this table, because they follow the person and not the site. Connections and services owns every one of these rows."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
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

  state = { scope: "city" };

  bengaluru() { return SITES.filter(s => s.city === "Bengaluru"); }

  agg() {
    const sites = this.bengaluru();
    const sum = k => sites.reduce((a, s) => a + s[k], 0);
    return {
      isCity: true,
      label: "Bengaluru, city rollup",
      siteCount: sites.length,
      storeReady: sum("storeReady"), storeNew: sum("storeNew"),
      loanerHealthy: sum("loanerHealthy"), loanerNotHealthy: sum("loanerNotHealthy"),
      pendingInspection: sum("pendingInspection"), inRepair: sum("inRepair"),
      pendingRetrieval: sum("pendingRetrieval"), awaitingDisposal: sum("awaitingDisposal"),
      transitIn: sum("transitIn"), transitOut: sum("transitOut"),
      issuedLocation: sum("issuedLocation"), issuedPerson: sum("issuedPerson"),
      recurring: sum("recurring"), committed: sum("committed"),
      purchase: sum("purchase"), book: sum("book"), storeNewPurchase: sum("storeNewPurchase")
    };
  }

  scopeData() {
    if (this.state.scope === "city") return this.agg();
    const s = SITES.find(x => x.id === "Metro Central");
    return Object.assign({}, s, { isCity: false, label: s.name + ", " + s.city, siteCount: 1 });
  }

  renderVals() {
    const D = DS();
    const asAt = this.props.asAtLabel || "23 August 2026, 09:40 IST";
    const month = this.props.billMonthLabel || "July 2026";
    const d = this.scopeData();
    const key = this.state.scope === "city" ? "city" : "Metro Central";
    const deployable = d.storeReady + d.storeNew;
    const loanerTotal = d.loanerHealthy + d.loanerNotHealthy;

    const bucketData = [
      { label: "Issued to person, 0120", value: d.issuedPerson, tone: "var(--chart-2)" },
      { label: "Issued to location, 0130", value: d.issuedLocation, tone: "var(--chart-2)" },
      { label: "Store ready, 0110 with the readiness flag set", value: d.storeReady, tone: "var(--chart-5)" },
      { label: "Store new, 0110 with the readiness flag unset", value: d.storeNew, tone: "var(--chart-5)" },
      { label: "Loaner pool, 0140", value: loanerTotal, tone: "var(--chart-3)" },
      { label: "Pending inspection, 0190", value: d.pendingInspection, tone: "var(--chart-4)" },
      { label: "In repair custody, 0150", value: d.inRepair, tone: "var(--chart-4)" },
      { label: "Pending retrieval, 0180", value: d.pendingRetrieval, tone: "var(--chart-4)" },
      { label: "In transit, 0170, inbound and outbound", value: d.transitIn + d.transitOut, tone: "var(--chart-4)" },
      { label: "Awaiting disposal, flow band 05, NEEDS_LIVE_WIRE", value: d.awaitingDisposal, tone: "var(--chart-4)" }
    ];
    const bucketTotal = bucketData.reduce((a, b) => a + b.value, 0);
    const bucketMax = bucketData.reduce((a, b) => Math.max(a, b.value), 1);
    const bucketBars = bucketData.map(b => ({
      label: b.label, value: b.value, max: bucketMax, tone: b.tone,
      display: ((b.value / bucketTotal) * 100).toFixed(1) + " percent",
      share: b.value + " of " + bucketTotal
    }));

    const loanerRows = [
      { unit: "Dell Latitude 5450", where: "Metro Central ServiceHub", health: "Healthy, checked and wiped", healthy: true, bound: "Pool bound to Bengaluru until 31 March 2027" },
      { unit: "Lenovo ThinkPad E14, gen 4", where: "Metro Central ServiceHub", health: "Below the minimum spec bar", healthy: false, bound: "Pool bound to Bengaluru until 31 March 2027" },
      { unit: "MacBook Air 13, M2", where: "Bengaluru central lab", health: "Healthy, checked and wiped", healthy: true, bound: "Pool bound to Bengaluru until 30 June 2027" },
      { unit: "HP ProBook 440 G8", where: "Bengaluru central lab", health: "Healthy, checked and wiped", healthy: true, bound: "Pool bound to Bengaluru until 30 June 2027" },
      { unit: "Acer TravelMate P2", where: "Bengaluru central lab", health: "Healthy, checked and wiped", healthy: true, bound: "Pool bound to Bengaluru until 30 June 2027" },
      { unit: "Samsung Galaxy Tab A8", where: "Greenwood ServiceHub", health: "Healthy, checked and wiped", healthy: true, bound: "Pool bound to Bengaluru until 31 December 2026" }
    ].filter(r => this.state.scope === "city" ? true : r.where === "Metro Central ServiceHub");

    const healthyShown = loanerRows.filter(r => r.healthy === true).length;

    const loanerCheck = healthyShown > 0
      ? {
          tone: "success",
          word: "Healthy loaner available in Bengaluru",
          line: healthyShown + " of " + loanerRows.length + " loaners in this scope are healthy and sitting in 0140 Loaner pool with nobody holding them. A hire or a repair swap in this city can be covered today without a purchase."
        }
      : {
          tone: "neutral",
          word: "No healthy loaner in this scope",
          line: "Every loaner in this scope is below the minimum spec bar, which is a fact about the machines and not a fault. The city check is answered from the city pool, so the rollup above is the figure to act on."
        };

    const notDeployable = [
      { bucket: "Pending inspection, 0190", count: d.pendingInspection, why: "Returned and awaiting check and wipe. It looks like stock on a shelf and cannot be issued, and counting it as deployable is how a register promises a machine that is not wipeable yet." },
      { bucket: "In repair custody, 0150", count: d.inRepair, why: "The asset sits in repair custody. The repair lifecycle has its own states in flow band 03, and those integers are NEEDS_LIVE_WIRE, set in the LLD." },
      { bucket: "Pending retrieval, 0180", count: d.pendingRetrieval, why: "Offboarding and not yet recovered. It is not in hand, so it cannot be given to anybody." },
      { bucket: "Awaiting disposal, flow band 05", count: d.awaitingDisposal, why: "The disposal and data-gate lifecycle owns these. Their state integers are NEEDS_LIVE_WIRE, set in the LLD, so the word alias is shown and no number is invented." },
      { bucket: "In transit, 0170, inbound", count: d.transitIn, why: "On its way here and not arrived. Not deployable at this end." },
      { bucket: "In transit, 0170, outbound", count: d.transitOut, why: "Left this scope's stock and not yet received. Not deployable at this end either, which is why transit is counted at both ends and never once." },
      { bucket: "Loaner pool, 0140", count: loanerTotal, why: "Lent, not issued, and time bound to its pool. It answers the city loaner check and never the deployable-today figure." }
    ];

    const transitRows = TRANSIT[key];
    const exceptionRows = EXCEPTIONS[key];
    const lineRows = LINES[key];

    const exTone = kind => kind === "issue" ? "danger" : "neutral";
    const exStyle = kind => kind === "decision" ? OUTLINE : null;
    const exWord = kind => kind === "issue" ? "Issue, somebody has to act"
      : kind === "waiting" ? "Waiting, not an issue"
      : kind === "decision" ? "Decision, rule held correctly"
      : "Absent, work not done yet";

    const lineTone = state => state === "Active" ? "success" : "neutral";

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
      crumbs: [{ label: "Home", href: "#home" }, { label: "Places", href: "#places" }, { label: "Location and city view" }],
      outlineBadge: OUTLINE,

      sliceLine: "Slice: " + d.label + ", " + (d.isCity ? d.siteCount + " Bengaluru sites that hold at least one asset in a readiness bucket" : "one site") + ". Asset counts are items accounted to this scope. Recurring money covers closed bills for " + month + ". As at " + asAt + ".",

      scopeTabs: [
        { id: "city", label: "Bengaluru, city rollup", count: this.bengaluru().length },
        { id: "site", label: "Metro Central ServiceHub, single site" }
      ],
      activeScope: this.state.scope,
      onScopeSelect: id => this.setState({ scope: id }),
      scopeNote: this.state.scope === "city"
        ? "The city rollup is the sum of the same buckets at the " + this.bengaluru().length + " sites in this slice, and nothing else. Switch to a single site to see one of the four on its own, and the site figures add back up to these."
        : "One site on its own. Its buckets are four of the numbers that make up the Bengaluru rollup, so switching back adds this site's figures into that total rather than replacing them.",

      deployableSubtitle: d.label + ". As at " + asAt + ".",
      storeReadyValue: String(d.storeReady),
      storeReadySub: "Checked and wiped, ready to issue today. This is value recovered from returned machines, in 0110 Available, central stock with the readiness flag set.",
      storeNewValue: String(d.storeNew),
      storeNewSub: "Never deployed, still boxed. This is undeployed capex, in 0110 Available, central stock with the readiness flag unset.",
      deployableLine: "Deployable today: " + deployable + " units, being " + d.storeReady + " store ready plus " + d.storeNew + " store new. Nothing else counts toward this figure, which is why it can be trusted against a purchase that did not need to happen.",

      notDeployableSubtitle: "Each bucket counted on its own, " + d.label + ", as at " + asAt + ".",
      notDeployable: notDeployable,

      loanerSubtitle: d.label + ". " + loanerRows.length + " loaners in 0140 Loaner pool, as at " + asAt + ".",
      loanerCheck: loanerCheck,
      loanerColumns: [
        {
          key: "unit", label: "Loaner", min: 200, flex: 1.1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.unit),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, row.where))
        },
        {
          key: "health", label: "Health", min: 180, flex: 1,
          render: (v, row) => h(D.Badge, { tone: row.healthy === true ? "success" : "neutral" }, row.health)
        },
        {
          key: "bound", label: "Pool binding", min: 190, flex: 1,
          render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
        }
      ],
      loanerRows: loanerRows,
      loanerCaption: healthyShown + " of " + loanerRows.length + " loaners in this scope are healthy, as at " + asAt + ". Below the minimum spec bar is a fact about a machine, so it is grey with its word and never red.",

      holdingsSubtitle: d.label + ". " + bucketTotal + " assets are accounted to this scope, as at " + asAt + ".",
      bucketSeries: [
        { label: "In somebody's or somewhere's hands", colour: "var(--chart-2)" },
        { label: "Deployable stock, 0110", colour: "var(--chart-5)" },
        { label: "Loaner pool, 0140", colour: "var(--chart-3)" },
        { label: "Not deployable, other buckets", colour: "var(--chart-4)" }
      ],
      bucketSource: "Source: custody records accounted to " + d.label + ", read " + asAt + ". Shares are of the " + bucketTotal + " assets in this scope and of nothing wider. No fleet total is printed anywhere on this screen, because the fleet count is unverified. Awaiting disposal is the disposal and data-gate lifecycle, flow band 05, and its state integers are NEEDS_LIVE_WIRE, set in the LLD.",
      bucketBars: bucketBars,

      classColumns: [
        {
          key: "klass", label: "Class", min: 200, flex: 1.1,
          render: v => h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, v)
        },
        {
          key: "ready", label: "Store ready", unit: "0110, flag set", min: 110, flex: 0.6, align: "right",
          render: v => h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, v)
        },
        {
          key: "fresh", label: "Store new", unit: "0110, flag unset", min: 110, flex: 0.6, align: "right",
          render: v => h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, v)
        },
        {
          key: "loaner", label: "Loaner pool", unit: "0140", min: 105, flex: 0.6, align: "right",
          render: v => h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, v)
        },
        {
          key: "other", label: "Not deployable", unit: "other buckets", min: 120, flex: 0.6, align: "right",
          render: v => h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, v)
        },
        {
          key: "issued", label: "In hands", unit: "0120 and 0130", min: 105, flex: 0.6, align: "right",
          render: v => h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, v)
        }
      ],
      classRows: CLASS_ROWS[key],
      classCaption: "By class, " + d.label + ", as at " + asAt + ". Store ready and store new stay in separate columns here for the same reason they are two figures above. Hardware owns every row.",

      costSubtitle: d.label + ". Recurring covers closed bills for " + month + ". Capital figures are as at " + asAt + ".",
      cost: {
        recurringLabel: "Actual, closed bills for " + month,
        recurringActual: rupee(d.recurring),
        recurringCommitted: d.committed === 0 ? "Nothing committed" : rupee(d.committed),
        purchase: rupee(d.purchase),
        book: rupee(d.book),
        storeNewPurchase: d.storeNewPurchase === 0 ? "No store-new unit here" : rupee(d.storeNewPurchase),
        storeNewNote: d.storeNew === 0
          ? "No store-new unit sits in this scope, so there is no undeployed capex figure to show."
          : "Purchase cost of the " + d.storeNew + " store-new units. This is the figure a purchase request should be checked against before another one is bought."
      },

      transitSubtitle: "Inbound to " + d.label + ". " + transitRows.length + " consignments open, as at " + asAt + ".",
      transitColumns: [
        {
          key: "what", label: "Consignment", min: 190, flex: 1.1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.what),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } }, row.ref))
        },
        {
          key: "from", label: "From and to", min: 200, flex: 1.1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "From " + row.from),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "To " + row.to))
        },
        {
          key: "eta", label: "Expected arrival", min: 190, flex: 1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
            h(D.Badge, { tone: row.overdue === true ? "danger" : "neutral" }, row.overdue === true ? "Overdue since " + row.eta : "Expected " + row.eta),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "Dispatched " + row.dispatched))
        },
        {
          key: "ref", label: "Owned by", min: 160, flex: 0.9,
          render: () => h("a", { href: "#transfers", style: { font: "var(--font-weight-semibold) var(--text-xs)/1.4 var(--font-brand)" } }, "Open the transfer record")
        }
      ],
      transitRows: transitRows,
      transitCaption: transitRows.filter(r => r.overdue === true).length + " of " + transitRows.length + " inbound consignments are past their expected arrival, as at " + asAt + ".",

      exceptionSubtitle: d.label + ". " + exceptionRows.filter(r => r.kind === "issue").length + " of " + exceptionRows.length + " rows are issues somebody has to act on, as at " + asAt + ".",
      exceptionColumns: [
        {
          key: "what", label: "Exception", min: 200, flex: 1.1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.what),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, row.where))
        },
        {
          key: "kind", label: "Kind", min: 170, flex: 0.9,
          render: (v, row) => h(D.Badge, { tone: exTone(row.kind), style: exStyle(row.kind) }, exWord(row.kind))
        },
        {
          key: "detail", label: "Detail", min: 260, flex: 1.5,
          render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
        },
        {
          key: "owner", label: "Owned by", min: 190, flex: 1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, row.owner),
            h("a", { href: "#owner", style: { font: "var(--font-weight-semibold) var(--text-xs)/1.4 var(--font-brand)" } }, row.link))
        }
      ],
      exceptionRows: exceptionRows,
      exceptionCaption: "Open exceptions in " + d.label + " as at " + asAt + ". A waiting row, a refusal and a stated absence are listed here so the scope reads honestly, and none of them is drawn as an issue.",

      lineSubtitle: "Location-held lines only, " + d.label + ". " + lineRows.length + " lines, as at " + asAt + ".",
      lineColumns: [
        {
          key: "provider", label: "Provider and class", min: 190, flex: 1.1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.provider),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, row.klass))
        },
        {
          key: "ident", label: "Provider identifier", min: 160, flex: 0.9,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, row.ident),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Terminates at " + row.holder))
        },
        {
          key: "state", label: "State", min: 130, flex: 0.7,
          render: (v, row) => h(D.Badge, { tone: lineTone(row.state) }, row.state)
        },
        {
          key: "monthly", label: "Monthly cost", min: 130, flex: 0.7, align: "right",
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, rupee(row.monthly)),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "Renews " + row.renewal))
        },
        {
          key: "holder", label: "Owned by", min: 150, flex: 0.8,
          render: () => h("a", { href: "#connections", style: { font: "var(--font-weight-semibold) var(--text-xs)/1.4 var(--font-brand)" } }, "Open the line")
        }
      ],
      lineRows: lineRows,
      lineCaption: lineRows.length + " location-held lines terminate in this scope as at " + asAt + ". A suspended line and an expiring line are facts read from the contract, so they are grey with their words.",

      definitions: [
        { term: "This screen writes nothing", definition: "The location and city view answers the fleet's question from the site's point of view. Every row links out to the screen that owns it, and nothing is created, changed or approved here." },
        { term: "Slice and as-at date", definition: "Which records a count, a cost or a list covers, and the moment the figures were read. Every number on this screen carries both, because a count without where-and-when is how the old spreadsheet lied." },
        { term: "City rollup", definition: "The sum of the same buckets at the sites in the stated slice, and nothing else. A single site's figures add back into the rollup rather than replacing it." },
        { term: "Deployable today", definition: "Store ready plus store new, at this scope, today, and nothing else. It is the figure that prevents a purchase that did not need to happen, so nothing that cannot be handed over today is allowed into it." },
        { term: "Store ready", definition: "Checked and wiped, ready to issue. Value recovered from a returned machine. Held in 0110 Available, central stock with the readiness flag set." },
        { term: "Store new", definition: "Never deployed, still boxed. Undeployed capex. Held in 0110 Available, central stock with the readiness flag unset. Store new and store ready are two figures and are never merged, because they answer different questions about money." },
        { term: "Pending inspection", definition: "0190 Pending inspection: returned and awaiting check and wipe. It looks like stock and cannot be issued, and counting it as deployable is how a register promises a machine that is not wipeable yet. Waiting for the queue is not an issue." },
        { term: "In repair custody", definition: "0150 In repair, a custody state meaning the asset sits in repair custody. The repair lifecycle has its own states in flow band 03, and those integers are NEEDS_LIVE_WIRE, set in the LLD, so no repair state number is printed here." },
        { term: "Pending retrieval", definition: "0180 Pending retrieval: offboarding and not yet recovered. Not in hand, so not deployable." },
        { term: "Awaiting disposal", definition: "The disposal and data-gate lifecycle, flow band 05, not a custody state. Its state integers are NEEDS_LIVE_WIRE, set in the LLD, so only the word alias is shown." },
        { term: "In transit, counted at both ends", definition: "0170 In transit between cities. Direction comes from the origin and destination on the movement row, not from the state. A consignment has left the origin's deployable stock and has not arrived at the destination, so it is deployable at neither end. The transfer lifecycle's own states are in flow band 04 and are NEEDS_LIVE_WIRE, set in the LLD." },
        { term: "Loaner pool", definition: "0140 Loaner pool: where a loaner sits at a location while nobody holds it, time bound to that pool. It never counts toward deployable today. Anything in a person's hands has left this bucket for 0120 Issued to person, so a loaner-pool figure never includes a person-held machine and no view of overdue loans is read from 0140." },
        { term: "City loaner check", definition: "Whether a healthy loaner exists in this city's pool today. Answered from 0140 rows at the sites in the scope, counted with their share." },
        { term: "Below the minimum spec bar", definition: "A machine under the current spec floor. It is a fact and not a breach, so it is grey with its word and never red." },
        { term: "Recurring cost", definition: "Closed bills booked to this scope for the stated month: connections, broadband, leased lines and AMCs. Committed value on open purchase orders is shown separately and is never added to it." },
        { term: "Capital held here", definition: "Purchase cost of the assets accounted to this scope, and book value of the same assets after depreciation. Two different facts about the same machines, never conflated and never summed." },
        { term: "Open exception", definition: "A row somebody has to work. A row that is merely waiting, a refusal a rule held correctly, and a stated absence are listed alongside exceptions for honesty and are not exceptions themselves." },
        { term: "A count of work not yet done", definition: "Absent, with the reason stated. A site that has not been walked has no missing count, because deriving one would invent the work." },
        { term: "Custody state codes", definition: "Four digits, xxyy, where xx is the place. The places are 01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. This screen prints 0110 Available, central stock. 0120 Issued to person. 0130 Issued to location. 0140 Loaner pool. 0150 In repair. 0170 In transit between cities. 0180 Pending retrieval. 0190 Pending inspection. The one request state it names is printed in full: 0250 Executing." },
        { term: "Money", definition: "Stored as integers in paise and rendered in rupees with the symbol on every figure. Actual and committed are shown separately. Every figure drills to its evidence on the screen that owns it." }
      ],
      definitionNotes: "No fleet total appears anywhere on this screen: the fleet count is unverified, and printing one would invent a fact. Every share on this screen is a share of the assets in the stated scope and carries its counts. Greenwood ServiceHub has not been walked, so it carries no missing count.",
      definitionSources: "Custody records, movement log, transfer records, reconciliation drive, closed bills and open purchase orders, connections and services. Read " + asAt + "."
    };
  }
}

export default S38LocationAndCityView
