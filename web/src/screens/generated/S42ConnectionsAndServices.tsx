// GENERATED from "S42 Connections And Services.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S42 Connections And Services"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, BarRow, Breadcrumbs, Button, Card, ChartFrame, DataTable, DefinitionsPanel, EmptyState, ExportMenu, Input, NavRail, StatTile, Tabs, ThemeToggle
import './S42ConnectionsAndServices.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAtLabel": "23 August 2026, 09:40 IST",
  "reminderWindowDays": 30
}

const DS = () => window.NorthstarOpsDesignSystem_7cbced;
const h = (...a) => React.createElement(...a);
const OUTLINE = { border: "1px solid var(--border-strong)", background: "transparent", color: "var(--text-heading)" };
const rupee = paise => "\u20B9" + Math.round(paise / 100).toLocaleString("en-IN");

const LINES = [
  {
    id: "c0041", ref: "CONN-0041", provider: "Airtel", cls: "Cellular postpaid",
    identifier: "+91 90000 00104", plan: "Corporate postpaid 649, 75 GB with unlimited voice",
    holderKind: "person", holderName: "Ananya Deshpande", holderWhere: "Diagnostics platform, Bengaluru",
    hardware: "Samsung Galaxy A34, tag ORG-HW-02988, 0120 Issued to person",
    bill: "BILL-AIR-0012, open", contract: "CTR-2025-0061", renewal: "2 March 2027",
    monthly: 64900, billedJuly: 64900, stateKind: "active", stateWord: "Active", orphan: false,
    sim: {
      current: "8991 0001 2345 6789 012",
      since: "In service since 9 June 2026",
      history: [
        { when: "9 June 2026", card: "8991 0001 2345 6789 012", why: "Card physically damaged. New card issued against the same number, so this is the same connection.", actor: "Priya Menon" },
        { when: "14 February 2026", card: "8991 0001 2233 4455 987", why: "First card issued with the number at provisioning.", actor: "Priya Menon" }
      ]
    }
  },
  {
    id: "c0058", ref: "CONN-0058", provider: "Jio", cls: "Cellular postpaid",
    identifier: "+91 90000 00105", plan: "Business postpaid 399, 50 GB",
    holderKind: "person", holderName: "Priya Menon", holderWhere: "IT operations, Bengaluru",
    hardware: "Redmi Note 13, tag ORG-HW-03145, 0120 Issued to person",
    bill: "BILL-JIO-0003, open", contract: "CTR-2026-0009", renewal: "14 November 2026",
    monthly: 39900, billedJuly: 39900, stateKind: "active", stateWord: "Active", orphan: false,
    sim: {
      current: "8991 0400 5566 7788 210",
      since: "In service since 15 January 2026",
      history: [
        { when: "15 January 2026", card: "8991 0400 5566 7788 210", why: "First card issued with the number at provisioning.", actor: "Priya Menon" }
      ]
    }
  },
  {
    id: "c0072", ref: "CONN-0072", provider: "Vi", cls: "Data SIM",
    identifier: "+91 90000 00106", plan: "Data only, 100 GB a month",
    holderKind: "location", holderName: "Metro Central ServiceHub", holderWhere: "Bengaluru, accountable person Divya Suresh",
    hardware: "Samsung Galaxy Tab A9, tag ORG-HW-03301, 0130 Issued to location",
    bill: "BILL-VI-0008, open", contract: "CTR-2025-0094", renewal: "31 July 2027",
    monthly: 29900, billedJuly: 29900, stateKind: "active", stateWord: "Active", orphan: false,
    sim: {
      current: "8991 9100 3344 5566 778",
      since: "In service since 4 August 2025",
      history: [
        { when: "4 August 2025", card: "8991 9100 3344 5566 778", why: "First card issued with the number at provisioning.", actor: "Priya Menon" }
      ]
    }
  },
  {
    id: "c0016", ref: "CONN-0016", provider: "ACT Fibernet", cls: "ISP leased line",
    identifier: "Circuit ACT-BLR-44192", plan: "100 Mbps dedicated, 1 to 1 contention",
    holderKind: "location", holderName: "Bengaluru central lab", holderWhere: "Bengaluru, accountable person Manjunath Shetty",
    hardware: "Cisco RV340 router, tag ORG-HW-01902, 0130 Issued to location",
    bill: "BILL-ACT-0001, open", contract: "CTR-2024-0033", renewal: "18 September 2026",
    monthly: 1180000, billedJuly: 1180000, stateKind: "expiring", stateWord: "Expiring", orphan: false, sim: null
  },
  {
    id: "c0064", ref: "CONN-0064", provider: "Hathway", cls: "Broadband",
    identifier: "Account HW-NOI-77120", plan: "200 Mbps, 3.3 TB a month",
    holderKind: "location", holderName: "Central office", holderWhere: "Noida, accountable person Ritu Saxena",
    hardware: "Hathway ONT, tag ORG-HW-02870, 0130 Issued to location",
    bill: "BILL-HAT-0005, on hold from 8 August 2026", contract: "CTR-2025-0072", renewal: "30 April 2027",
    monthly: 149900, billedJuly: 149900, stateKind: "suspended", stateWord: "Suspended", orphan: false, sim: null,
    stateNote: "Suspended at our own request on 8 August 2026 while the floor is rewired. Recorded by Ritu Saxena. A suspension is a decision, so it is not an issue."
  },
  {
    id: "c0029", ref: "CONN-0029", provider: "Deccan Labcare Services", cls: "Printer AMC",
    identifier: "AMC-DLC-2025-14", plan: "Quarterly preventive visit, 8 working hour response",
    holderKind: "location", holderName: "Bengaluru central lab", holderWhere: "Bengaluru, accountable person Manjunath Shetty",
    hardware: null,
    bill: "BILL-DLC-0002, open", contract: "CTR-2025-0117", renewal: "30 June 2027",
    monthly: 420000, billedJuly: 420000, stateKind: "active", stateWord: "Active", orphan: false, sim: null
  },
  {
    id: "c0007", ref: "CONN-0007", provider: "GoDaddy", cls: "Domain",
    identifier: "ops.example.org", plan: "Annual registration with privacy",
    holderKind: "org", holderName: "Org-held, nobody holds it", holderWhere: "Accountable person Sandeep Verma, director of IT, Delhi",
    hardware: null,
    bill: "BILL-GOD-0004, open", contract: "CTR-2025-0088", renewal: "12 September 2026",
    monthly: null, billedJuly: null, annual: 149900,
    stateKind: "expiring", stateWord: "Expiring", orphan: false, sim: null
  },
  {
    id: "c0034", ref: "CONN-0034", provider: "Tata Teleservices", cls: "Toll-free line",
    identifier: "1800 123 4455", plan: "Toll-free inbound, 2000 minutes a month",
    holderKind: "org", holderName: "Org-held, nobody holds it", holderWhere: "Accountable person Deepa Krishnan, head of collections, Hyderabad",
    hardware: null,
    bill: "BILL-TTL-0006, open", contract: "CTR-2024-0051", renewal: "31 March 2027",
    monthly: 350000, billedJuly: 350000, stateKind: "active", stateWord: "Active", orphan: false, sim: null
  },
  {
    id: "c0081", ref: "CONN-0081", provider: "Airtel", cls: "Cellular postpaid",
    identifier: "Number allotted on activation", plan: "Corporate postpaid 649, 75 GB with unlimited voice",
    holderKind: "person", holderName: "Aditya Menon", holderWhere: "Lab technician II, Hyderabad, starts 1 September 2026",
    hardware: "No handset linked yet",
    bill: "No bill stream yet, nothing has billed", contract: "CTR-2025-0061, same master agreement", renewal: "Set on activation",
    monthly: 64900, billedJuly: null, stateKind: "ordered", stateWord: "Ordered", orphan: false,
    sim: {
      current: "No card yet",
      since: "The provider issues the card with the number on activation",
      history: []
    },
    stateNote: "Ordered on REQ-2026-00417, request state 0250 Executing. Waiting on the provider is not an issue."
  },
  {
    id: "c0052", ref: "CONN-0052", provider: "Airtel", cls: "Cellular postpaid",
    identifier: "+91 90000 00107", plan: "Corporate postpaid 649, 75 GB with unlimited voice",
    holderKind: "none", holderName: "No live holder", holderWhere: "Held by Manish Tiwari, sponsored contractor, until his engagement ended on 31 July 2026",
    hardware: "Dell Latitude 7440 is a separate asset and is not linked to this line",
    bill: "BILL-AIR-0012, open", contract: "CTR-2025-0061", renewal: "2 March 2027",
    monthly: 64900, billedJuly: 64900, stateKind: "active", stateWord: "Active", orphan: true,
    orphanWhy: "The sponsored engagement ended on 31 July 2026 and no new holder was recorded. The port out to a personal account was recorded on 14 August 2026 and the line still bills.",
    sim: {
      current: "8991 0001 7788 9900 334",
      since: "In service since 2 February 2026",
      history: [
        { when: "2 February 2026", card: "8991 0001 7788 9900 334", why: "First card issued with the number at provisioning.", actor: "Priya Menon" }
      ]
    }
  },
  {
    id: "c0067", ref: "CONN-0067", provider: "Vi", cls: "Data SIM",
    identifier: "+91 90000 00108", plan: "Data only, 50 GB a month",
    holderKind: "none", holderName: "No live holder", holderWhere: "Held by Karthik Subramanian, vendor field engineer, until his engagement ended on 12 August 2026",
    hardware: "No handset linked",
    bill: "BILL-VI-0008, open", contract: "CTR-2025-0094", renewal: "31 July 2027",
    monthly: 29900, billedJuly: 29900, stateKind: "active", stateWord: "Active", orphan: true,
    orphanWhy: "The vendor engagement ended on 12 August 2026 and no new holder was recorded.",
    sim: {
      current: "8991 9100 6677 8899 002",
      since: "In service since 6 May 2026",
      history: [
        { when: "6 May 2026", card: "8991 9100 6677 8899 002", why: "First card issued with the number at provisioning.", actor: "Arvind Rao" }
      ]
    }
  },
  {
    id: "c0023", ref: "CONN-0023", provider: "Airtel", cls: "Cellular postpaid",
    identifier: "+91 90000 00109", plan: "Business postpaid 399, 50 GB",
    holderKind: "unassigned", holderName: "Unassigned, we do not know who holds it",
    holderWhere: "No holder was ever recorded against this line. Unassigned is not org-held: org-held means nobody holds it and that is correct, unassigned means the record is missing.",
    hardware: "No handset linked",
    bill: "BILL-AIR-0012, open", contract: "CTR-2025-0061", renewal: "2 March 2027",
    monthly: 39900, billedJuly: 39900, stateKind: "active", stateWord: "Active", orphan: true,
    orphanWhy: "No holder was ever recorded. This is an exception, not an org-held line.",
    sim: {
      current: "8991 0001 9911 2233 445",
      since: "In service since 18 November 2025",
      history: [
        { when: "18 November 2025", card: "8991 0001 9911 2233 445", why: "First card issued with the number at provisioning.", actor: "Priya Menon" }
      ]
    }
  },
  {
    id: "c0019", ref: "CONN-0019", provider: "Airtel", cls: "Cellular postpaid",
    identifier: "+91 90000 00110", plan: "Corporate postpaid 649, 75 GB with unlimited voice",
    holderKind: "none", holderName: "No holder, the line is closed",
    holderWhere: "Held by Sneha Kulkarni until the number was ported out to her personal account on 4 July 2026.",
    hardware: "No handset linked",
    bill: "BILL-AIR-0012, closed 31 July 2026", contract: "CTR-2025-0061", renewal: "Not applicable, the line is terminated",
    monthly: null, billedJuly: 21900, stateKind: "terminated", stateWord: "Terminated", orphan: false,
    holderWord: "No holder, the line is closed",
    sim: null,
    stateNote: "Ported out on request with a recorded reason: the number was personal in practice and moved to a personal account. The bill stream closed on 31 July 2026, so this line is not an orphan.",
    simAbsentReason: "The card history stays on the record and is not shown here, because the line is terminated and the card was surrendered with the port out."
  },
  {
    id: "c0016p", ref: "CONN-0016-P1", provider: "ACT Fibernet", cls: "ISP leased line",
    identifier: "Circuit ACT-BLR-44192, period 19 September 2022 to 18 September 2024",
    plan: "50 Mbps dedicated, 1 to 1 contention",
    holderKind: "location", holderName: "Bengaluru central lab", holderWhere: "Bengaluru, accountable person Manjunath Shetty",
    hardware: "Cisco RV340 router, tag ORG-HW-01902, 0130 Issued to location",
    bill: "BILL-ACT-0001, closed 18 September 2024", contract: "CTR-2022-0027", renewal: "Superseded on 19 September 2024",
    monthly: null, billedJuly: null, stateKind: "renewed", stateWord: "Renewed", orphan: false, sim: null,
    holderWord: "Holder: location, on the superseded period",
    stateNote: "Superseded by the current period record CONN-0016. A renewal is a new period record, never an edit, so this row stays exactly as it was."
  },
  {
    id: "c0011", ref: "CONN-0011", provider: "Hathway", cls: "Broadband",
    identifier: "Account HW-BLR-31004", plan: "100 Mbps, 1.5 TB a month",
    holderKind: "location", holderName: "Midtown ServiceHub, closed 30 April 2026", holderWhere: "Bengaluru, accountable person at closure Divya Suresh",
    hardware: "No hardware linked, the ONT was returned to the provider",
    bill: "BILL-HAT-0005, closed 30 April 2026", contract: "CTR-2023-0044, closed", renewal: "Not applicable, the record is archived",
    monthly: null, billedJuly: null, stateKind: "archived", stateWord: "Archived", orphan: false, sim: null,
    holderWord: "Holder: location, at a closed site",
    stateNote: "Archived on 12 May 2026 after the site closed, the line was terminated and the final bill closed. Archived records stay readable and are never deleted."
  }
];

const HOLDER_WORD = {
  person: "Holder: person",
  location: "Holder: location",
  org: "Org-held, accountable person named",
  none: "No live holder",
  unassigned: "Unassigned, exception"
};

const LIVE_BILLING = { active: true, expiring: true, suspended: true };

class S42ConnectionsAndServices extends DCLogic {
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
                    <__DS.NavRail groups={R(v," railGroups ")} active={"connections"} onSelect={R(v," onRailSelect ")} />
                  </div>
                  {"\n        "}
                  <div className="sc-host-x" style={{"width":"100%"}}>
                    <__DS.NavRail groups={R(v," govGroups ")} onSelect={R(v," onRailSelect ")} />
                  </div>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <main data-screen-label={"Connections and services"} style={{"flex":"1 1 auto","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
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
                        {"Connections and services"}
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
                        <__DS.Button variant={"secondary"} icon={"add_link"}>
                          {"Provision a connection"}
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
                      <__DS.Alert tone={"danger"} title={R(v," orphanTitle ")}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <span style={{"textWrap":"pretty"}}>
                            {"Three connections are billing every month with nobody live holding them: two holders left and one was never recorded. The money keeps leaving whether or not anybody notices, so this queue is stated in monthly money rather than as a headline count. Each line is either assigned to a live holder or terminated with a reason."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"} icon={"person_pin"}>
                                {"Work the orphan queue"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"receipt_long"}>
                                {"Open the bill streams"}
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
                      <__DS.Card>
                        {"\n            "}
                        <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                          {"THE HOLDER IS ONE OF THREE KINDS, AND EXACTLY ONE IS POPULATED"}
                        </span>
                        {"\n            "}
                        {Arr(R(v," holderKinds ")).map((__it, __i) => { const v13 = { ...v, "kind": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n              "}
                            <div style={{"display":"grid","gridTemplateColumns":"26px 1fr auto","gap":"var(--space-md)","alignItems":"start","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                              {"\n                "}
                              <span style={S(R(v13," kind.markerStyle "))} />
                              {"\n                "}
                              <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                                  {T(v13," kind.name ")}
                                </span>
                                {"\n                  "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                  {T(v13," kind.detail ")}
                                </span>
                                {"\n                "}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v13," kind.count ")}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </React.Fragment>
                        ) })}
                        {"\n            "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                          {"Counts are connection records in this slice. A connection is never held by a person and a location at once."}
                        </span>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Orphan queue, connections billing with no live holder"} subtitle={"Stated as monthly money, because money is what makes somebody act."}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.DataTable columns={R(v," orphanColumns ")} rows={R(v," orphanRows ")} caption={R(v," orphanCaption ")} />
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
                      <__DS.Card title={"What the estate costs a month"} subtitle={"Committed per the contracts and actually billed are two figures and are never summed."}>
                        {"\n            "}
                        <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-xl)","paddingBottom":"var(--space-lg)","borderBottom":"1px solid var(--border-subtle)"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Committed monthly cost, per the contracts"} value={R(v," committedText ")} sub={R(v," committedSub ")} />
                          </div>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Actual, closed bills for July 2026"} value={R(v," actualText ")} sub={R(v," actualSub ")} />
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ChartFrame title={"Committed monthly cost by service class"} subtitle={"Where the recurring money goes, per the contracts in force."} series={R(v," chartSeries ")} source={R(v," chartSource ")}>
                            {"\n              "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                              {"\n                "}
                              {Arr(R(v," classBars ")).map((__it, __i) => { const v16 = { ...v, "bar": __it, $index: __i }; return (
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
                        {"\n            "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                          {T(v," domainAbsenceNote ")}
                        </span>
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
                                {"Connections and services"}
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
                            <__DS.Tabs tabs={R(v," stateTabs ")} active={R(v," activeTab ")} onSelect={R(v," onTabSelect ")} />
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
                          {R(v," listEmpty ") ? (<>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.EmptyState icon={"cell_tower"} title={"No connections and services match this filter"}>
                                {T(v," emptyBody ")}
                              </__DS.EmptyState>
                            </div>
                            {"\n              "}
                          </>) : null}
                          {"\n              "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"var(--space-md) 0 0","maxWidth":"90ch","textWrap":"pretty"}}>
                            {"A connection is not one of the six numbered places, 01 custody to 06 reconciliation drive, so a connection state has no four-digit code: NEEDS_LIVE_WIRE, the integers for this lifecycle are set in the LLD. Custody codes on linked hardware are printed in full, for example 0120 Issued to person, and request states in full, for example 0250 Executing. Ordered is waiting, and suspended, renewed, terminated and archived are decisions, so all of them are grey or dark outlined with their words. The only red on this screen is money billing with no live holder."}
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
                              {"SELECTED CONNECTION"}
                            </span>
                            {"\n                "}
                            <h3 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                              {T(v," sel.identifier ")}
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
                              <div className="sc-host-x" style={HostStyle(R(v," sel.holderStyle "))}>
                                <__DS.Badge tone={R(v," sel.holderTone ")}>
                                  {T(v," sel.holderKindWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              {R(v," sel.isOrphan ") ? (<>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={"danger"}>
                                    {T(v," sel.orphanWord ")}
                                  </__DS.Badge>
                                </div>
                                {"\n                  "}
                              </>) : null}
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
                            {R(v," sel.isOrphan ") ? (<>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"person_pin"}>
                                  {"Assign a holder"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n                "}
                            {R(v," sel.isOrdered ") ? (<>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"task_alt"}>
                                  {"Mark provisioned"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} icon={"swap_horiz"}>
                                {"Reassign"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} icon={"pause_circle"}>
                                {"Suspend"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"call_missed_outgoing"}>
                                {"Port out"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"link_off"}>
                                {"Terminate"}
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
                                {"THE RECORD"}
                              </span>
                              {"\n                  "}
                              {Arr(R(v," sel.facts ")).map((__it, __i) => { const v16 = { ...v, "fact": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <div style={{"display":"grid","gridTemplateColumns":"150px 1fr","gap":"var(--space-md)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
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
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)","minWidth":"0"}}>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                  {"WHO HOLDS IT"}
                                </span>
                                {"\n                    "}
                                <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.25 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                  {T(v," sel.holderName ")}
                                </span>
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                  {T(v," sel.holderNote ")}
                                </span>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                  {"WHAT IT COSTS"}
                                </span>
                                {"\n                    "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v," sel.cost.committedLabel ")}
                                  </span>
                                  {"\n                      "}
                                  <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v," sel.cost.committed ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v," sel.cost.actualLabel ")}
                                  </span>
                                  {"\n                      "}
                                  <span style={{"font":"var(--font-weight-bold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v," sel.cost.actual ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v," sel.cost.note ")}
                                </span>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Button variant={"secondary"} size={"sm"} icon={"receipt_long"}>
                                    {"Open the bill stream"}
                                  </__DS.Button>
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          {R(v," sel.isCellular ") ? (<>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"THE SIM, AN ATTRIBUTE OF THIS LINE"}
                              </span>
                              {"\n                  "}
                              <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-md)","flexWrap":"wrap"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v," sel.sim.current ")}
                                </span>
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v," sel.sim.since ")}
                                </span>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                                {"The number is the identity. A number ported to a new card is the same connection with a new card, so the card is an attribute of this line and not a holding of its own. It has no custody chain, no readiness state and no wipe obligation. Each swap below is a new row superseding the previous card, and nothing is edited in place. The handset is a separate asset, linked to this line and not part of it."}
                              </p>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.DataTable columns={R(v," simColumns ")} rows={R(v," sel.sim.history ")} caption={R(v," sel.sim.caption ")} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </>) : null}
                          {"\n              "}
                          {R(v," sel.simAbsent ") ? (<>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {T(v," sel.simAbsentReason ")}
                            </span>
                            {"\n              "}
                          </>) : null}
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
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                          {"\n              "}
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={HostStyle(R(v," outlineBadge "))}>
                              <__DS.Badge tone={"neutral"}>
                                {"TERMINATION REFUSED, RULE HELD"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"+91 90000 00107, Airtel corporate postpaid. Termination attempted 20 August 2026 by Priya Menon."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                            {"A connection with an open bill stream is not terminated until a reason is recorded"}
                          </h3>
                          {"\n              "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                            {"The port out to a personal account was recorded on 14 August 2026, and bill stream BILL-AIR-0012 is still open at the provider. Closing the record here would leave a ported-out number quietly billing, which is exactly what this gate catches. The refusal is the rule doing its job, not a fault, so nothing here is drawn in red. The money that is still leaving is in the orphan queue above, and that is the part somebody has to act on."}
                          </p>
                          {"\n              "}
                          {Arr(R(v," refusalFacts ")).map((__it, __i) => { const v14 = { ...v, "fact": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"grid","gridTemplateColumns":"190px 1fr","gap":"var(--space-md)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v14," fact.label ")}
                                </span>
                                {"\n                  "}
                                <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","minWidth":"0","textWrap":"pretty"}}>
                                  {T(v14," fact.value ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"} icon={"edit_note"}>
                                {"Record a reason and terminate"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"receipt_long"}>
                                {"Open BILL-AIR-0012"}
                              </__DS.Button>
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
                      <__DS.Card title={"Renewal reminders, firing 30 days ahead"} subtitle={"The renewal decision is a fact read from the contract. It is never captured on this screen."}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.DataTable columns={R(v," renewalColumns ")} rows={R(v," renewalRows ")} caption={R(v," renewalCaption ")} />
                        </div>
                        {"\n            "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                          {"A reminder is a clock counting down to a known date, not a breach, so it is grey with its word. There is no control here to renew or to let a contract lapse: that decision belongs to the contract record, and this screen only links out to it. A renewal creates a new period record and supersedes the old one, which then reads renewed. Nothing is edited in place."}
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

  state = { tab: "all", selectedId: "c0041" };

  stateTone(kind) {
    if (kind === "active" || kind === "expiring") return "success";
    return "neutral";
  }
  stateStyle(kind) {
    if (kind === "suspended" || kind === "terminated" || kind === "renewed" || kind === "archived") return OUTLINE;
    return null;
  }
  holderTone(row) {
    if (row.orphan === true) return "danger";
    const live = row.stateKind === "active" || row.stateKind === "expiring" || row.stateKind === "suspended" || row.stateKind === "ordered";
    if (live !== true) return "neutral";
    if (row.holderKind === "person" || row.holderKind === "location") return "success";
    return "neutral";
  }
  holderStyle(row) { return row.holderKind === "org" ? OUTLINE : null; }

  marker(kind) {
    const base = { width: "26px", height: "26px", display: "block" };
    if (kind === "person") return Object.assign({}, base, { borderRadius: "50%", background: "var(--text-success)" });
    if (kind === "location") return Object.assign({}, base, { borderRadius: "var(--radius-sm)", border: "2px solid var(--border-strong)", background: "var(--surface-inset)" });
    return Object.assign({}, base, { borderRadius: "var(--radius-pill)", border: "2px solid var(--border-strong)" });
  }

  factsFor(l) {
    const facts = [
      { label: "Provider and class", value: l.provider + ", " + l.cls },
      { label: "Provider identifier", value: l.identifier },
      { label: "Plan", value: l.plan },
      { label: "Linked hardware", value: l.hardware || "None. This class terminates on no device we own." },
      { label: "Bill stream", value: l.bill },
      { label: "Contract", value: l.contract },
      { label: "Renewal date", value: l.renewal }
    ];
    if (l.stateNote) facts.push({ label: "State note", value: l.stateNote });
    if (l.orphan === true) facts.push({ label: "Why it is an orphan", value: l.orphanWhy });
    return facts;
  }

  renderVals() {
    const D = DS();
    const asAt = this.props.asAtLabel || "23 August 2026, 09:40 IST";
    const window = this.props.reminderWindowDays != null ? this.props.reminderWindowDays : 30;
    const tab = this.state.tab;
    const filters = {
      all: () => true,
      ordered: l => l.stateKind === "ordered",
      active: l => l.stateKind === "active",
      expiring: l => l.stateKind === "expiring",
      suspended: l => l.stateKind === "suspended",
      closed: l => l.stateKind === "renewed" || l.stateKind === "terminated" || l.stateKind === "archived"
    };
    const rows = LINES.filter(filters[tab] || filters.all);
    const sel = LINES.find(l => l.id === this.state.selectedId) || LINES[0];

    const orphans = LINES.filter(l => l.orphan === true);
    const orphanMoney = orphans.reduce((a, b) => a + (b.monthly || 0), 0);

    const billing = LINES.filter(l => LIVE_BILLING[l.stateKind] === true);
    const byClass = {};
    billing.forEach(l => {
      if (l.monthly == null) return;
      byClass[l.cls] = (byClass[l.cls] || 0) + l.monthly;
    });
    const classRows = Object.keys(byClass).map(k => ({ cls: k, paise: byClass[k] })).sort((a, b) => b.paise - a.paise);
    const committedTotal = classRows.reduce((a, b) => a + b.paise, 0);
    const maxClass = classRows.length ? classRows[0].paise : 1;
    const classBars = classRows.map(c => ({
      label: c.cls,
      value: c.paise,
      max: maxClass,
      display: rupee(c.paise) + " a month",
      share: ((c.paise / committedTotal) * 100).toFixed(1) + " percent (" + rupee(c.paise) + " of " + rupee(committedTotal) + ")"
    }));

    const orderedCommitted = LINES.filter(l => l.stateKind === "ordered").reduce((a, b) => a + (b.monthly || 0), 0);
    const actualJuly = LINES.reduce((a, b) => a + (b.billedJuly || 0), 0);

    const listColumns = [
      {
        key: "identifier", label: "Connection", min: 200, flex: 1.3,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums", textWrap: "pretty" } }, row.identifier),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, row.provider + ", " + row.cls + ", " + row.ref),
          row.id === sel.id ? h(D.Tag, { icon: "arrow_downward" }, "Shown below") : null)
      },
      {
        key: "holderName", label: "Holder", min: 170, flex: 1.1,
        render: (v, row) => h("span", { style: { display: "flex", gap: "var(--space-sm)", alignItems: "flex-start", minWidth: 0 } },
          h("span", { style: this.marker(row.holderKind) }),
          h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", textWrap: "pretty" } }, row.holderName),
            h(D.Badge, { tone: this.holderTone(row), style: this.holderStyle(row) }, row.holderWord || HOLDER_WORD[row.holderKind])))
      },
      {
        key: "bill", label: "Linked hardware and bill stream", min: 150, flex: 1,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, row.hardware || "No hardware, this class needs none"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, row.bill))
      },
      {
        key: "stateWord", label: "State", min: 160, flex: 1,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: this.stateTone(row.stateKind), style: this.stateStyle(row.stateKind) }, row.stateWord),
          row.orphan === true ? h(D.Badge, { tone: "danger" }, "Billing with no live holder") : null,
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Renewal " + row.renewal))
      },
      {
        key: "monthly", label: "Monthly cost", unit: "committed", min: 110, flex: 0.6, align: "right",
        render: (v, row) => row.monthly == null
          ? h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } },
              row.annual ? "Billed annually, " + rupee(row.annual) + " a year. No monthly figure is stored." : "No monthly cost, the record is closed.")
          : h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, rupee(row.monthly))
      },
      {
        key: "ref", label: "Act", min: 56, flex: 0.3, align: "right",
        render: (v, row) => h(D.IconButton, {
          icon: "more_horiz", size: "sm", outline: true,
          label: "Actions for " + row.identifier + ", including assign, reassign, suspend, port out and terminate",
          onClick: () => this.setState({ selectedId: row.id })
        })
      }
    ];

    const orphanRows = orphans.map(l => ({
      line: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
        h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, l.identifier),
        h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, l.provider + ", " + l.cls + ", " + l.ref)),
      why: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
        h(D.Badge, { tone: "danger" }, l.holderKind === "unassigned" ? "Unassigned, exception" : "Holder left, nothing recorded since"),
        h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, l.orphanWhy)),
      money: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
        h("span", { style: { font: "var(--font-weight-bold) var(--text-md)/1.25 var(--font-brand)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, rupee(l.monthly) + " a month"),
        h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Bill stream " + l.bill)),
      act: h("span", { style: { display: "flex", gap: "var(--space-sm)", flexWrap: "wrap", justifyContent: "flex-end" } },
        h(D.Button, { variant: "primary", size: "sm", icon: "person_pin" }, "Assign a holder"),
        h(D.Button, { variant: "ghost", size: "sm", onClick: () => this.setState({ selectedId: l.id }) }, "Open the line"))
    }));

    const renewalRows = [
      {
        line: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Circuit ACT-BLR-44192"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "ACT Fibernet, ISP leased line, CONN-0016")),
        when: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Renews 18 September 2026"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "Reminder fired 19 August 2026, 30 days ahead")),
        decision: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h(D.Badge, { tone: "success" }, "Renew, decided on the contract"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "Read from CTR-2024-0033: renew at the same speed for 24 months, decided 6 August 2026 by Sandeep Verma. This screen only reads it.")),
        act: h(D.Button, { variant: "ghost", size: "sm", icon: "description" }, "Open CTR-2024-0033")
      },
      {
        line: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "ops.example.org"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "GoDaddy, domain, CONN-0007")),
        when: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Renews 12 September 2026"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, "Reminder fired 13 August 2026, 30 days ahead")),
        decision: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "No decision recorded yet"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, "CTR-2025-0088 carries no decision. Waiting on the contract owner is not an issue, and the decision cannot be captured here.")),
        act: h(D.Button, { variant: "secondary", size: "sm", icon: "description" }, "Open CTR-2025-0088")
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
      crumbs: [{ label: "Home", href: "#home" }, { label: "Services", href: "#services" }, { label: "Connections and services" }],
      outlineBadge: OUTLINE,

      sliceLine: "Slice: every recurring, billed service entitlement in this register, all providers, all cities. " + LINES.length + " connection records, including superseded period records and archived ones. Money figures are committed monthly cost per the contracts in force, with actual closed bills for July 2026 shown separately. As at " + asAt + ". Software seats are a different master list on a different screen, because a seat pools between people and a connection does not.",

      orphanTitle: rupee(orphanMoney) + " a month is billing with no live holder",
      holderKinds: [
        { name: "Person", detail: "A postpaid number issued to an employee. The handset is a separate asset, linked to the line.", count: LINES.filter(l => l.holderKind === "person").length, markerStyle: this.marker("person") },
        { name: "Location", detail: "A leased line terminating at a lab, a broadband account at an office, an AMC covering one lab's printers. No holder, one accountable person.", count: LINES.filter(l => l.holderKind === "location").length, markerStyle: this.marker("location") },
        { name: "Org-held", detail: "A domain or a toll-free line. Nobody holds it and that is correct. It carries an accountable person instead of a holder.", count: LINES.filter(l => l.holderKind === "org").length, markerStyle: this.marker("org") }
      ],

      orphanColumns: [
        { key: "line", label: "Connection", min: 220, flex: 1.1 },
        { key: "why", label: "Why there is no live holder", min: 240, flex: 1.3 },
        { key: "money", label: "Monthly money still leaving", min: 140, flex: 0.9 },
        { key: "act", label: "Act", min: 140, flex: 0.8, align: "right" }
      ],
      orphanRows: orphanRows,
      orphanCaption: rupee(orphanMoney) + " a month across the rows below, as at " + asAt + ". Two holders left and one was never recorded. A terminated line with a closed bill stream is not an orphan and is not counted here.",

      committedText: rupee(committedTotal) + " a month",
      committedSub: "Per the contracts in force on lines that are active, expiring or suspended. The ordered line adds " + rupee(orderedCommitted) + " a month once it activates, and nothing has billed on it yet.",
      actualText: rupee(actualJuly),
      actualSub: "Closed bills for July 2026 only. Never added to the committed figure, and every figure drills to its bill rows.",
      chartSeries: [{ label: "Committed monthly cost", colour: "var(--chart-5)" }],
      chartSource: "Source: connection records and the contracts in force, read " + asAt + ". Includes lines that are active, expiring or suspended. Excludes the ordered line, which has not activated, and the renewed, terminated and archived records, which carry no current monthly cost. Total charted: " + rupee(committedTotal) + " a month.",
      classBars: classBars,
      domainAbsenceNote: "The domain class carries no monthly figure: ops.example.org bills annually at " + rupee(149900) + " a year, and no monthly amount is stored on the record. It is absent from the chart rather than drawn as zero, because zero would be wrong.",

      stateTabs: [
        { id: "all", label: "All states", count: LINES.length },
        { id: "ordered", label: "Ordered", count: LINES.filter(filters.ordered).length },
        { id: "active", label: "Active", count: LINES.filter(filters.active).length },
        { id: "expiring", label: "Expiring", count: LINES.filter(filters.expiring).length },
        { id: "suspended", label: "Suspended", count: LINES.filter(filters.suspended).length },
        { id: "closed", label: "Renewed, terminated and archived", count: LINES.filter(filters.closed).length }
      ],
      activeTab: tab,
      onTabSelect: id => this.setState({ tab: id }),
      listCaption: "Showing " + rows.length + " of " + LINES.length + " connection records in this slice, as at " + asAt + ". Every state carries its word alias.",
      listColumns: listColumns,
      listRows: rows,
      listEmpty: rows.length === 0,
      emptyBody: "No connections and services carry this state in the current slice. Widen the filter to all states, or provision a connection.",

      simColumns: [
        { key: "when", label: "When", min: 120, flex: 0.6 },
        {
          key: "card", label: "Card identifier", min: 200, flex: 1,
          render: v => h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums", textWrap: "pretty" } }, v)
        },
        {
          key: "why", label: "Why the card changed", min: 250, flex: 1.4,
          render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
        },
        { key: "actor", label: "Recorded by", min: 140, flex: 0.7 }
      ],

      sel: {
        identifier: sel.identifier,
        identityLine: sel.provider + ", " + sel.cls + ". " + sel.ref + ". Plan: " + sel.plan + ".",
        stateWord: sel.stateWord,
        stateTone: this.stateTone(sel.stateKind),
        stateStyle: this.stateStyle(sel.stateKind),
        holderKindWord: sel.holderWord || HOLDER_WORD[sel.holderKind],
        holderTone: this.holderTone(sel),
        holderStyle: this.holderStyle(sel),
        isOrphan: sel.orphan === true,
        orphanWord: "Billing with no live holder, " + (sel.monthly == null ? "no monthly figure" : rupee(sel.monthly) + " a month"),
        isOrdered: sel.stateKind === "ordered",
        codeNote: "Connection state is a word alias. No four-digit code: NEEDS_LIVE_WIRE, set in the LLD. Custody and request codes on this record are printed in full.",
        facts: this.factsFor(sel),
        holderName: sel.holderName,
        holderNote: sel.holderWhere,
        cost: {
          committedLabel: "Committed monthly cost, per the contract",
          committed: sel.monthly == null
            ? (sel.annual ? "Billed annually, " + rupee(sel.annual) + " a year" : "No monthly cost, the record is closed")
            : rupee(sel.monthly),
          actualLabel: "Actual, closed bills for July 2026",
          actual: sel.billedJuly == null ? "Nothing billed in July 2026" : rupee(sel.billedJuly),
          note: "Two figures, never one. Committed comes from the contract, actual comes from closed bills, and both drill to their evidence."
        },
        isCellular: (sel.cls === "Cellular postpaid" || sel.cls === "Data SIM") && !!sel.sim,
        sim: sel.sim
          ? {
              current: sel.sim.current,
              since: sel.sim.since,
              history: sel.sim.history,
              caption: sel.sim.history.length === 0
                ? "No card swap has happened yet, so there is no history to show. The provider issues the first card with the number."
                : sel.sim.history.length + (sel.sim.history.length === 1 ? " card row" : " card rows") + " on this line, newest first. Each row supersedes the one below it and nothing is edited or deleted."
            }
          : { current: "", since: "", history: [], caption: "" },
        simAbsent: !((sel.cls === "Cellular postpaid" || sel.cls === "Data SIM") && !!sel.sim),
        simAbsentReason: sel.simAbsentReason
          || ("No SIM applies to a " + sel.cls.toLowerCase() + ", so the field is absent on this record rather than shown empty.")
      },

      refusalFacts: [
        { label: "Connection", value: "+91 90000 00107, Airtel corporate postpaid, CONN-0052. Held by Manish Tiwari, sponsored contractor, until his engagement ended on 31 July 2026." },
        { label: "Port out recorded", value: "14 August 2026. The number moved to a personal account, and the same number on a new card at the new provider is a different account, not this connection." },
        { label: "Why it was refused", value: "Bill stream BILL-AIR-0012 is still open and no reason was recorded with the termination. A connection with an open bill stream is only terminated when somebody records why." },
        { label: "What it still costs", value: rupee(64900) + " a month, counted once in the orphan queue above and not added to it twice." },
        { label: "What opens the gate", value: "One recorded reason, in one sentence, from the person terminating it. Nothing else is asked: the holder, the contract, the bill stream and the port-out date are already on the record." }
      ],

      renewalColumns: [
        { key: "line", label: "Connection", min: 200, flex: 1 },
        { key: "when", label: "Renewal date and reminder", min: 160, flex: 0.9 },
        { key: "decision", label: "Decision, read from the contract", min: 300, flex: 1.6 },
        { key: "act", label: "Act", min: 150, flex: 0.7, align: "right" }
      ],
      renewalRows: renewalRows,
      renewalCaption: "2 connections renew within " + window + " days of " + asAt + ". Both reminders have fired. One decision is recorded on its contract, one is not.",

      definitions: [
        { term: "Connections and services", definition: "The fifth master list, alongside people, locations, hardware and software. It holds recurring, billed, non-physical entitlements to a service: mobile numbers, data SIMs, ISP leased lines, broadband, AMCs, domains and toll-free lines. It is not software seats, which pool between people and live on their own master list." },
        { term: "Provider identifier", definition: "Whatever the provider identifies the entitlement by: a number, a circuit reference, an account reference, an AMC reference or a domain name. Where the provider has not allotted one yet, the record says so rather than showing a blank." },
        { term: "Service class", definition: "Cellular postpaid, data SIM, ISP leased line, broadband, printer AMC, domain, toll-free line. The class decides which fields apply, which is why the SIM field is absent on a class that has no card." },
        { term: "Holder, three kinds", definition: "Person, location or org-held, and exactly one is populated. A connection is never held by a person and a location at once." },
        { term: "Org-held", definition: "A domain, a toll-free line or a corporate billing account. Nobody holds it and that is correct. It carries an accountable person instead of a holder: nobody holds the domain, somebody answers for it." },
        { term: "Unassigned", definition: "No holder was ever recorded. That is an exception, not an org-held line, because unassigned means we do not know. It bills with no live holder, so it sits in the orphan queue." },
        { term: "The SIM", definition: "The physical representation of a connection and an attribute of the line, not an asset of its own. It has no custody chain, no readiness state and no wipe obligation. A SIM without a connection is a piece of plastic and a connection without a SIM cannot work." },
        { term: "The number is the identity", definition: "A number ported to a new card is the same connection with a new card. A card swap is a new row superseding the previous card, never an edit, so one line can carry many cards over time." },
        { term: "Linked hardware", definition: "Optional, and a separate asset: the handset a number sits in, the router a circuit terminates on. It carries its own custody state, for example 0120 Issued to person or 0130 Issued to location, and it is linked to the line rather than part of it." },
        { term: "Bill stream", definition: "The provider-side billing account this connection bills on. Open means money is still leaving. Several connections can share one bill stream, which is why a shared stream is never treated as evidence that one line has stopped billing." },
        { term: "Connection states", definition: "Ordered, active, suspended, renewed, expiring, terminated, archived. Each is an integer with a mutable word alias, and the alias is what a human reads. Ordered is waiting, and suspended, renewed, terminated and archived are decisions, so none of them is red." },
        { term: "Renewed", definition: "A period record superseded by the next period record. A renewal is a new record, never an edit, so the old row stays exactly as it was and still explains what was billed then." },
        { term: "Termination gate", definition: "Terminating a connection that still has an open bill stream is refused unless an explicit reason is recorded. A ported-out number that still bills is the failure this catches. The refusal is the rule working, so it is dark outlined and never red." },
        { term: "Orphan queue", definition: "Connections that are billing with no live holder, whether the holder left or was never recorded. Stated as monthly money rather than as a headline count, because money is what makes somebody act. A terminated line with a closed bill stream is not an orphan." },
        { term: "Renewal reminder", definition: "Fires 30 days ahead of the renewal date. The decision itself is a fact read from the contract and is never captured here: this screen links out to the contract record where the decision is made." },
        { term: "Committed monthly cost", definition: "The recurring amount the contract commits, per month, on connections that are active, expiring or suspended. Stored as integers in paise and rendered in rupees with the symbol on every figure." },
        { term: "Actual, closed bills", definition: "What actually billed in the stated month. Shown separately from committed and never summed with it." },
        { term: "State codes", definition: "Codes are four digits, xxyy, where xx is the place. The places are 01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. A connection is not one of those places, so connection states show word aliases only and their integers are NEEDS_LIVE_WIRE, set in the LLD. Codes printed in full on this screen: 0120 Issued to person, 0130 Issued to location, and the request state 0250 Executing." },
        { term: "Slice and as-at date", definition: "Which records a count, a cost or a list covers, and the moment the figures were read. Every number on this screen carries both." }
      ],
      definitionNotes: "No fleet total appears anywhere on this screen: the fleet count is unverified, and printing one would invent a fact. Every count here is a count of connection records in the stated slice. The ordered connection carries no billed figure, because nothing has billed on it yet.",
      definitionSources: "Connection records, provider bill streams, contracts, the request register and the custody movement log for linked hardware. Read " + asAt + "."
    };
  }
}

export default S42ConnectionsAndServices
