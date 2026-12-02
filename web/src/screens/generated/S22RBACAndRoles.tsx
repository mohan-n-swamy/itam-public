// GENERATED from "S22 RBAC And Roles.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S22 RBAC And Roles"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Accordion, Alert, Button, ExportMenu, Input, Logo, Meter, NavRail, Select
import './S22RBACAndRoles.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAt": "23 August 2026, 14:20 IST",
  "defaultPerson": "kavya"
}

const TONE = {
  neutral: { color: "var(--text-muted)", background: "var(--surface-inset)" },
  success: { color: "var(--text-success)", background: "var(--surface-success-soft)" },
  danger: { color: "var(--text-danger)", background: "var(--surface-danger-soft)" },
  outline: { color: "var(--text-heading)", background: "transparent", border: "1px solid var(--border-strong)" }
};

const ROLES = [
  {
    key: "ROLE-01", name: "Asset viewer",
    grants: "Read the asset register, custody history and the movement log. No write path at all.",
    kind: "derived", kindNote: "Every person with a live people record holds it.",
    holders: 214, who: "Everyone with a live people record, all sites."
  },
  {
    key: "ROLE-02", name: "Asset custodian",
    grants: "Issue, return, move and inspect assets inside a scope. Writes movement rows, cannot change a product or a cost.",
    kind: "explicit", kindNote: "Granted per site, with an expiry.",
    holders: 9, who: "Arun Sethi and 3 others, Bengaluru. Meera Iyer and 2 others, Hyderabad. 2 in Delhi."
  },
  {
    key: "ROLE-03", name: "Fleet administrator",
    grants: "Maintain the product register, the SKU catalogue and the loaner pool. Cannot approve a request or a purchase.",
    kind: "explicit", kindNote: "Granted system wide, with an expiry.",
    holders: 3, who: "Arun Sethi, Meera Iyer and Vikram Rao."
  },
  {
    key: "ROLE-04", name: "Manager approver",
    grants: "Approve requests raised by direct reports at 0220 Manager approval pending, and attest their grants in a review campaign.",
    kind: "derived", kindNote: "Held by anybody with at least one direct report.",
    holders: 38, who: "Resolved live from the reporting line in the people record."
  },
  {
    key: "ROLE-05", name: "Finance approver",
    grants: "Approve spend at 0240 Finance approval pending and raise a purchase order at 0270 PO raised.",
    kind: "explicit", kindNote: "Granted per cost centre, with an expiry.",
    holders: 4, who: "Deepa Menon and 1 other, CC-IT-01 and CC-IT-02. 2 others across CC-LAB-04 and CC-MKT-03."
  },
  {
    key: "ROLE-06", name: "Security reviewer",
    grants: "Decide at 0225 Security approval pending, and sign off the data gate before a disposal.",
    kind: "explicit", kindNote: "Granted system wide, with an expiry.",
    holders: 2, who: "Fatima Khan and Nikhil Joshi."
  },
  {
    key: "ROLE-07", name: "Governance administrator",
    grants: "Run review campaigns, execute revocations, and read the audit log and the archive. Cannot approve a request or attest a grant.",
    kind: "explicit", kindNote: "Granted system wide, with an expiry.",
    holders: 2, who: "Priya Raghavan and Sanjay Kulkarni."
  }
];

// overdue is an explicit flag on the row, never inferred from a word.
const FLAGGED = [
  {
    person: "Kavya Nair, Marketing, Delhi", role: "Asset custodian, ROLE-02",
    meta: "Scope: Delhi, Westgate office. Granted by Arun Sethi on 4 February 2026. Expires 31 March 2027.",
    flaggedBy: "Ritu Bansal, resolved manager", flaggedOn: "Flagged 12 August 2026",
    reason: "Moved off collection operations in June 2026 and no longer handles devices.",
    overdue: true, sameActor: false
  },
  {
    person: "Nikhil Joshi, Security, Bengaluru", role: "Finance approver, ROLE-05",
    meta: "Scope: cost centre CC-IT-02. Granted by Deepa Menon on 1 April 2026. Expires 31 March 2027.",
    flaggedBy: "Deepa Menon, resolved approver", flaggedOn: "Flagged 20 August 2026",
    reason: "Holds Security reviewer as well, so this pair breaches rule SoD-03.",
    overdue: false, sameActor: false
  },
  {
    person: "Vikram Rao, IT ops, Noida", role: "Fleet administrator, ROLE-03",
    meta: "Scope: system wide. Granted by Priya Raghavan on 15 January 2026. Expires 31 March 2027.",
    flaggedBy: "Sanjay Kulkarni, resolved manager", flaggedOn: "Flagged 21 August 2026",
    reason: "System wide scope is wider than the Noida remit needs.",
    overdue: false, sameActor: false
  },
  {
    person: "Sneha Pillai, Lab operations, Hyderabad", role: "Asset custodian, ROLE-02",
    meta: "Scope: Hyderabad, Techpark lab. Granted by Meera Iyer on 9 March 2026. Expires 31 March 2027.",
    flaggedBy: "Priya Raghavan, resolved approver", flaggedOn: "Flagged 22 August 2026",
    reason: "Long leave from 1 September 2026, so the grant should not stand through it.",
    overdue: false, sameActor: true
  }
];

const PEOPLE = [
  { value: "kavya", label: "Kavya Nair, Marketing, Delhi" },
  { value: "arun", label: "Arun Sethi, IT ops, Bengaluru" },
  { value: "nikhil", label: "Nikhil Joshi, Security, Bengaluru" }
];

const HELD = {
  kavya: {
    label: "Kavya Nair, Marketing, Delhi. Manager: Ritu Bansal. Joined 3 November 2025.",
    derived: [
      { role: "Asset viewer, ROLE-01", source: "Live people record, any employee", scope: "Read only, whole system", ends: "Ends automatically when the people record closes. Nothing to revoke here." }
    ],
    explicit: [
      { role: "Asset custodian, ROLE-02", state: "flagged", scope: "Delhi, Westgate office", grantedBy: "Arun Sethi, 4 February 2026", expires: "31 March 2027", note: "Flagged on 12 August 2026 and waiting to be revoked above." }
    ],
    history: [
      { when: "12 Aug 2026", grant: "Asset custodian, ROLE-02", event: "Flagged in campaign", tone: "neutral", actor: "Ritu Bansal, resolved manager", reason: "Moved off collection operations in June 2026 and no longer handles devices." },
      { when: "17 Aug 2026", grant: "Asset custodian, ROLE-02", event: "Under review", tone: "neutral", actor: "Campaign Q2 FY27", reason: "Moved into review with every explicit grant live on 17 August 2026." },
      { when: "31 Mar 2026", grant: "Loaner desk operator, temporary", event: "Expired", tone: "outline", actor: "Expiry rule, no actor", reason: "Reached its end date. Not renewed, so no new period record was written." },
      { when: "4 Feb 2026", grant: "Asset custodian, ROLE-02", event: "Granted", tone: "success", actor: "Arun Sethi, fleet administrator", reason: "Covering the Westgate collection desk from February 2026." }
    ]
  },
  arun: {
    label: "Arun Sethi, IT ops, Bengaluru. Manager: Sanjay Kulkarni. Joined 18 July 2023.",
    derived: [
      { role: "Asset viewer, ROLE-01", source: "Live people record, any employee", scope: "Read only, whole system", ends: "Ends automatically when the people record closes. Nothing to revoke here." },
      { role: "Manager approver, ROLE-04", source: "Reporting line, 3 direct reports", scope: "Requests raised by direct reports at 0220 Manager approval pending", ends: "Ends by itself the moment the last direct report moves away. No revoke control exists." }
    ],
    explicit: [
      { role: "Asset custodian, ROLE-02", state: "live", scope: "Bengaluru, Westside lab and Midtown office", grantedBy: "Priya Raghavan, 20 July 2023", expires: "31 March 2027", note: "Confirmed on 19 August 2026 in the Q2 FY27 campaign." },
      { role: "Fleet administrator, ROLE-03", state: "live", scope: "System wide", grantedBy: "Priya Raghavan, 1 April 2025", expires: "31 March 2027", note: "Confirmed on 19 August 2026 in the Q2 FY27 campaign." }
    ],
    history: [
      { when: "19 Aug 2026", grant: "Fleet administrator, ROLE-03", event: "Confirmed", tone: "success", actor: "Sanjay Kulkarni, resolved manager", reason: "Still required for the product register and the loaner pool." },
      { when: "19 Aug 2026", grant: "Asset custodian, ROLE-02", event: "Confirmed", tone: "success", actor: "Sanjay Kulkarni, resolved manager", reason: "Still required for Westside and Midtown." },
      { when: "31 Mar 2026", grant: "Asset custodian, ROLE-02, FY26 period", event: "Expired", tone: "outline", actor: "Expiry rule, no actor", reason: "Period ended. Renewed as a new period record the same day, so both rows stand." },
      { when: "12 Nov 2025", grant: "Finance approver, ROLE-05", event: "Revoked", tone: "outline", actor: "Priya Raghavan, governance administrator", reason: "Held Fleet administrator as well, which breaches rule SoD-01. Flagged by Deepa Menon on 6 November 2025." }
    ]
  },
  nikhil: {
    label: "Nikhil Joshi, Security, Bengaluru. Manager: Fatima Khan. Joined 2 January 2024.",
    derived: [
      { role: "Asset viewer, ROLE-01", source: "Live people record, any employee", scope: "Read only, whole system", ends: "Ends automatically when the people record closes. Nothing to revoke here." }
    ],
    explicit: [
      { role: "Security reviewer, ROLE-06", state: "live", scope: "System wide, 0225 Security approval pending and the data gate", grantedBy: "Fatima Khan, 2 January 2024", expires: "31 March 2027", note: "Confirmed on 18 August 2026 in the Q2 FY27 campaign." },
      { role: "Finance approver, ROLE-05", state: "flagged", scope: "Cost centre CC-IT-02", grantedBy: "Deepa Menon, 1 April 2026", expires: "31 March 2027", note: "Flagged on 20 August 2026 for breaching rule SoD-03 and waiting to be revoked above." }
    ],
    history: [
      { when: "20 Aug 2026", grant: "Finance approver, ROLE-05", event: "Flagged in campaign", tone: "neutral", actor: "Deepa Menon, resolved approver", reason: "Holds Security reviewer as well, so this pair breaches rule SoD-03." },
      { when: "18 Aug 2026", grant: "Security reviewer, ROLE-06", event: "Confirmed", tone: "success", actor: "Fatima Khan, resolved manager", reason: "Core to the role, still required." },
      { when: "1 Apr 2026", grant: "Finance approver, ROLE-05", event: "Granted", tone: "success", actor: "Deepa Menon, finance approver", reason: "Cover for CC-IT-02 while the cost centre owner was on leave." }
    ]
  }
};

const SOD = [
  {
    id: "SoD-01",
    forbids: "The person who approves spend on a request cannot also be the sole confirmer that the goods arrived. Approval sits at 0240 Finance approval pending, arrival at 0250 Executing and 0260 Issued.",
    instead: "The request stays at 0250 Executing until a second person, holding Asset custodian in the delivery scope, confirms the arrival and writes the movement row.",
    word: "Held back", count: "2 arrival confirmations routed to a second person"
  },
  {
    id: "SoD-02",
    forbids: "The person who flags a grant in a review campaign cannot revoke that same grant.",
    instead: "The revoke control does not render for the flagger. The grant waits on this screen for another governance administrator.",
    word: "Held back", count: "1 revoke waiting for a second pair of hands"
  },
  {
    id: "SoD-03",
    forbids: "Finance approver and Security reviewer cannot be held by the same person, because the two decisions gate each other.",
    instead: "The campaign flags the pair the moment it appears, and one of the two grants is revoked here.",
    word: "Held back", count: "1 pair flagged on 20 August 2026"
  },
  {
    id: "SoD-04",
    forbids: "Nobody approves their own request, at any step, even where the reporting line resolves to them.",
    instead: "The step is raised as an unresolved chain exception and a human routes it to another approver in the same scope.",
    word: "Held back", count: "1 request routed on 19 August 2026"
  },
  {
    id: "SoD-05",
    forbids: "The person who authorises a disposal cannot be the person who uploads its wipe evidence.",
    instead: "The disposal waits at the data gate until a second person uploads the evidence. Codes for flow 05 are NEEDS_LIVE_WIRE.",
    word: "Held back", count: "1 disposal waiting on a second uploader"
  }
];

const FALLBACKS = [
  {
    id: "FB-01", title: "A person with no manager in the chain",
    when: "A request needs 0220 Manager approval pending and the people record resolves no manager, either because the field is empty or because the named manager has left.",
    route: "The request holds at 0220 Manager approval pending and a chain exception is raised to the governance queue. A human picks an approver who holds an approving role in the same scope, records why, and the choice is written to the append-only log with the request.",
    never: "No default approver. No automatic escalation to somebody senior. No silent reassignment, and no approver identity stored on the request.",
    word: "Chain exception, unrouted", tone: "danger", open: "1 open on REQ-2026-00417, raised 21 August 2026"
  },
  {
    id: "FB-02", title: "An approver who leaves mid request",
    when: "A request is waiting at 0220, 0225 or 0240 and the resolved approver's people record closes before they decide.",
    route: "Because the approver is resolved live and never cached, the next resolution simply fails, and the same chain exception is raised. The request keeps its state and its history, and a human routes it to another holder of that role in the same scope.",
    never: "The half-finished approval is not inherited by a successor, not auto approved, and not sent to the leaver's manager by default.",
    word: "Chain exception, unrouted", tone: "danger", open: "1 open on REQ-2026-00402, raised 20 August 2026"
  }
];

class S22RBACAndRoles extends DCLogic {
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
                          {"Roles, grants and permissions"}
                        </h1>
                        {"\n      "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"Slice: every live grant in the system, all sites. As at "}
                          {T(v," asAt ")}
                          {"."}
                        </p>
                        {"\n    "}
                      </div>
                      {"\n    "}
                      <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto"}}>
                        {"\n      "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu label={"Export grant register"} size={"md"} onExport={R(v," onExport ")} />
                        </div>
                        {"\n    "}
                      </div>
                      {"\n  "}
                    </section>
                    {"\n\n  "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"info"} title={"Two kinds of grant, and only one of them can be revoked by hand"}>
                        {"A derived grant is computed from the people record: it names its derivation source, renders read only, and has no revoke control, because access dies automatically when the person leaves or the field changes. An explicit grant is given by a named person and carries its scope, its grantor and its expiry, and only an explicit grant can be revoked here."}
                      </__DS.Alert>
                    </div>
                    {"\n\n  "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"danger"} title={"2 approval chains cannot resolve and are waiting for a human to route them"}>
                        {"\n    "}
                        <span>
                          {"REQ-2026-00417 at 0220 Manager approval pending has no manager in the chain, and REQ-2026-00402 at 0240 Finance approval pending lost its finance approver on 20 August 2026. There is no default approver and no automatic escalation, so both requests are stopped until somebody routes them. Somebody has to act."}
                        </span>
                        {"\n    "}
                        <span style={{"display":"flex","gap":"var(--space-sm)","marginTop":"var(--space-sm)","flexWrap":"wrap"}}>
                          {"\n      "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"primary"} size={"sm"} icon={"alt_route"} onClick={R(v," goExceptions ")}>
                              {"Route these 2 chains"}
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
                              {"The seven role model"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {"Every grant in the system is one of these seven roles. Holder counts are live grants, all sites, as at "}
                              {T(v," asAt ")}
                              {"."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Export roles"} onExport={R(v," onExport ")} />
                          </div>
                          {"\n      "}
                        </div>
                        {"\n      "}
                        <div className={"ui-table__scroll"}>
                          {"\n        "}
                          <div className={"ui-table"} role={"table"}>
                            {"\n          "}
                            <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"210px minmax(260px, 1fr) 176px 132px 250px"}}>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Role"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"What it grants"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"How it is held"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Holders now"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Who holds it"}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            {Arr(R(v," roles ")).map((__it, __i) => { const v15 = { ...v, "r": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n            "}
                                <div className={"ui-table__row ui-table__row--zebra"} role={"row"} style={{"gridTemplateColumns":"210px minmax(260px, 1fr) 176px 132px 250px","alignItems":"start"}}>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"2px"}}>
                                    {"\n                "}
                                    <span style={{"color":"var(--text-heading)","fontWeight":"600","textWrap":"pretty"}}>
                                      {T(v15," r.name ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"s22-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v15," r.key ")}
                                    </span>
                                    {"\n              "}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," r.grants ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                    {"\n                "}
                                    <span className={"ui-badge"} style={S(R(v15," r.kindStyle "))}>
                                      {T(v15," r.kindWord ")}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v15," r.kindNote ")}
                                    </span>
                                    {"\n              "}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell s22-num"} role={"cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                    {T(v15," r.holders ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," r.who ")}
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
                        <p className={"ui-card__foot"}>
                          {"Holder counts are grants, not people: one person can hold more than one role. No fleet total appears on this screen."}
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
                                {"Access review campaign, Q2 FY27"}
                              </h2>
                              {"\n            "}
                              <p className={"ui-card__sub"}>
                                {"Window 17 to 31 August 2026. Scope: every explicit grant live on 17 August 2026. As at "}
                                {T(v," asAt ")}
                                {"."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n          "}
                            <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                              {"\n            "}
                              <span style={{"font":"var(--type-body-sm)"}}>
                                {"Attested by the resolved approver"}
                              </span>
                              {"\n            "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {T(v," attestedShare ")}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Meter value={R(v," 41 ")} max={R(v," 63 ")} tone={"success"} />
                            </div>
                            {"\n          "}
                            <div style={{"display":"flex","gap":"var(--space-lg)","flexWrap":"wrap","paddingTop":"var(--space-sm)"}}>
                              {"\n            "}
                              <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                  {"Confirmed"}
                                </span>
                                <span className={"s22-num"} style={{"font":"var(--type-h4)","color":"var(--text-success)"}}>
                                  {"37"}
                                </span>
                              </span>
                              {"\n            "}
                              <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                  {"Flagged"}
                                </span>
                                <span className={"s22-num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                  {"4"}
                                </span>
                              </span>
                              {"\n            "}
                              <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                  {"Under review"}
                                </span>
                                <span className={"s22-num"} style={{"font":"var(--type-h4)","color":"var(--text-muted)"}}>
                                  {"22"}
                                </span>
                              </span>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"The campaign moves each explicit grant into 22 under review and sends it to the approver resolved live from the people record. The attestation is not made here: the approver confirms or flags it on their approval card. A confirmed grant returns to live with a new review date. A flagged grant comes back to this screen as work."}
                          </p>
                          {"\n        "}
                          <p className={"ui-card__foot"}>
                            {"Derived grants are outside the campaign scope, because there is nothing for an approver to attest: the people record is the grant."}
                          </p>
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
                                {"Two steps, two people"}
                              </h2>
                              {"\n            "}
                              <p className={"ui-card__sub"}>
                                {"Why a flag and a revoke are never one action."}
                              </p>
                              {"\n          "}
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <ol style={{"margin":"0","paddingLeft":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n          "}
                            <li style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                              <span style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                {"Flag, elsewhere."}
                              </span>
                              {" The resolved approver flags the grant on their approval card and records why. That is a judgement, not an execution."}
                            </li>
                            {"\n          "}
                            <li style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                              <span style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                {"Revoke, here."}
                              </span>
                              {" A governance administrator who is not the flagger revokes it on this screen, and the revocation carries the actor and the recorded reason."}
                            </li>
                            {"\n        "}
                          </ol>
                          {"\n        "}
                          <p style={{"margin":"0","font":"var(--type-body-sm)","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"If the same person tries both, the rule stops them and the grant waits for a second pair of hands. That is the rule working, so it is not marked as an issue."}
                          </p>
                          {"\n        "}
                          <p className={"ui-card__foot"}>
                            {"Revocation is a new row on the append-only grant log. Nothing is edited in place, so the grant and its revocation both stay readable."}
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
                              {"Flagged grants waiting to be revoked on this screen"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {"4 grants flagged in the Q2 FY27 campaign. Slice: explicit grants only, all sites, as at "}
                              {T(v," asAt ")}
                              {"."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n      "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n        "}
                          {Arr(R(v," flagged ")).map((__it, __i) => { const v14 = { ...v, "g": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n          "}
                              <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-md)","background":"var(--surface-card)"}}>
                                {"\n            "}
                                <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                                  {"\n              "}
                                  <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                                    {"\n                "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                      {"\n                  "}
                                      <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                        {T(v14," g.person ")}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v14," g.kindStyle "))}>
                                        {"Explicit grant"}
                                      </span>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v14," g.stateStyle "))}>
                                        {T(v14," g.stateWord ")}
                                      </span>
                                      {"\n                "}
                                    </div>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                      {T(v14," g.role ")}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v14," g.meta ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"display":"flex","flexDirection":"column","alignItems":"flex-end","gap":"var(--space-3xs)","flex":"0 0 auto"}}>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Flagged by"}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textAlign":"right","textWrap":"pretty"}}>
                                      {T(v14," g.flaggedBy ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"s22-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v14," g.flaggedOn ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n            "}
                                </div>
                                {"\n            "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","padding":"var(--space-md)","background":"var(--surface-inset)","borderRadius":"var(--radius-sm)"}}>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Reason recorded at the flag"}
                                  </span>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                    {T(v14," g.reason ")}
                                  </span>
                                  {"\n            "}
                                </div>
                                {"\n            "}
                                {R(v14," g.canRevoke ") ? (<>
                                  {"\n              "}
                                  <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-md)","flexWrap":"wrap"}}>
                                    {"\n                "}
                                    <div style={{"flex":"1","minWidth":"320px"}}>
                                      {"\n                  "}
                                      <div className="sc-host-x" style={{ display: "contents" }}>
                                        <__DS.Input label={"Revocation reason, one sentence"} placeholder={"Recorded on the revocation row with your name"} />
                                      </div>
                                      {"\n                "}
                                    </div>
                                    {"\n                "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.Button variant={"primary"} icon={"do_not_disturb_on"}>
                                        {"Revoke grant"}
                                      </__DS.Button>
                                    </div>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                                    {"Revoking as Priya Raghavan, governance administrator, signed in with SSO OAuth. Actor, timestamp, the grant, the flagger and the flag reason are all already known, so the only thing asked for is the sentence."}
                                  </p>
                                  {"\n            "}
                                </>) : null}
                                {"\n            "}
                                {R(v14," g.blocked ") ? (<>
                                  {"\n              "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","padding":"var(--space-md)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-sm)"}}>
                                    {"\n                "}
                                    <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v14," g.blockStyle "))}>
                                        {"Blocked by rule SoD-02"}
                                      </span>
                                      {"\n                "}
                                    </div>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                      {T(v14," g.blockLine ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n            "}
                                </>) : null}
                                {"\n          "}
                              </div>
                              {"\n        "}
                            </React.Fragment>
                          ) })}
                          {"\n      "}
                        </div>
                        {"\n      "}
                        <p className={"ui-card__foot"}>
                          {"A grant flagged more than 5 working days ago is marked overdue, because the clock has run out and the revocation is late. A grant still inside its 5 working days is grey: it is work in hand, not a fault."}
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
                              {"Grants held, derived and explicit"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {T(v," personLabel ")}
                              {" Read from the grant register and the people record, as at "}
                              {T(v," asAt ")}
                              {"."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div style={{"flex":"0 0 auto","width":"280px"}}>
                            {"\n          "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Select label={"Person"} options={R(v," peopleOptions ")} value={R(v," person ")} onChange={R(v," onPerson ")} />
                            </div>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n\n      "}
                        <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-xl)"}}>
                          {"\n        "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n          "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n            "}
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Derived grants, read only"}
                              </span>
                              {"\n            "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {"Computed from the people record. No revoke control exists, because access ends on its own when the record changes."}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            {Arr(R(v," derived ")).map((__it, __i) => { const v15 = { ...v, "d": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n            "}
                                <div style={{"border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","padding":"var(--space-lg)","background":"var(--surface-inset)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                  {"\n              "}
                                  <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                    {"\n                "}
                                    <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)"}}>
                                      {"lock"}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                      {T(v15," d.role ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-badge"} style={S(R(v15," d.kindStyle "))}>
                                      {"Derived, read only"}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                      {"Derivation source"}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                      {T(v15," d.source ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                      {"Scope"}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                      {T(v15," d.scope ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v15," d.ends ")}
                                  </p>
                                  {"\n            "}
                                </div>
                                {"\n          "}
                              </React.Fragment>
                            ) })}
                            {"\n        "}
                          </div>
                          {"\n\n        "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n          "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n            "}
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Explicit grants"}
                              </span>
                              {"\n            "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {"Given by a named person, with a scope and an expiry. These are the only grants that can be revoked."}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            {Arr(R(v," explicit ")).map((__it, __i) => { const v15 = { ...v, "x": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n            "}
                                <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","padding":"var(--space-lg)","background":"var(--surface-card)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                  {"\n              "}
                                  <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                      {T(v15," x.role ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-badge"} style={S(R(v15," x.stateStyle "))}>
                                      {T(v15," x.stateWord ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                      {"Scope"}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                      {T(v15," x.scope ")}
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  <div style={{"display":"flex","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                                    {"\n                "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                        {"Granted by"}
                                      </span>
                                      <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                        {T(v15," x.grantedBy ")}
                                      </span>
                                    </span>
                                    {"\n                "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                        {"Expires"}
                                      </span>
                                      <span className={"s22-num"} style={{"font":"var(--type-body-sm)"}}>
                                        {T(v15," x.expires ")}
                                      </span>
                                    </span>
                                    {"\n              "}
                                  </div>
                                  {"\n              "}
                                  {R(v15," x.hasNote ") ? (<>
                                    {"\n                "}
                                    <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v15," x.note ")}
                                    </p>
                                    {"\n              "}
                                  </>) : null}
                                  {"\n            "}
                                </div>
                                {"\n          "}
                              </React.Fragment>
                            ) })}
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n\n      "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","paddingTop":"var(--space-md)","borderTop":"1px solid var(--border-subtle)"}}>
                          {"\n        "}
                          <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                            {"\n          "}
                            <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n            "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Expiry and revocation history"}
                              </span>
                              {"\n            "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v," historyLabel ")}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.ExportMenu label={"Export history"} onExport={R(v," onExport ")} />
                            </div>
                            {"\n        "}
                          </div>
                          {"\n        "}
                          <div className={"ui-table__scroll"}>
                            {"\n          "}
                            <div className={"ui-table"} role={"table"}>
                              {"\n            "}
                              <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"132px 210px 168px 190px minmax(240px, 1fr)"}}>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"When"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Grant"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"What happened"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Actor"}
                                </span>
                                {"\n              "}
                                <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                  {"Recorded reason"}
                                </span>
                                {"\n            "}
                              </div>
                              {"\n            "}
                              {Arr(R(v," history ")).map((__it, __i) => { const v16 = { ...v, "h": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n              "}
                                  <div className={"ui-table__row ui-table__row--zebra"} role={"row"} style={{"gridTemplateColumns":"132px 210px 168px 190px minmax(240px, 1fr)","alignItems":"start"}}>
                                    {"\n                "}
                                    <span className={"ui-table__cell s22-num"} role={"cell"}>
                                      {T(v16," h.when ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                      {T(v16," h.grant ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                      {"\n                  "}
                                      <span className={"ui-badge"} style={S(R(v16," h.style "))}>
                                        {T(v16," h.event ")}
                                      </span>
                                      {"\n                "}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                      {T(v16," h.actor ")}
                                    </span>
                                    {"\n                "}
                                    <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                      {T(v16," h.reason ")}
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
                          <p className={"ui-card__foot"}>
                            {"An expiry is the rule working, so it is never marked as an issue. Every row here is append only: a revoked grant keeps its grant row and gains a revocation row."}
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
                              {"Separation of duties, the visible rule set"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {"These are rules, not buried logic. Each one is evaluated live against the people record when the step is attempted."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n      "}
                        <div className={"ui-table__scroll"}>
                          {"\n        "}
                          <div className={"ui-table"} role={"table"}>
                            {"\n          "}
                            <div className={"ui-table__row ui-table__row--head"} role={"row"} style={{"gridTemplateColumns":"106px minmax(300px, 1fr) minmax(280px, 1fr) 190px"}}>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Rule"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"What it forbids"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"What happens instead"}
                              </span>
                              {"\n            "}
                              <span className={"ui-table__cell ui-table__cell--head"} role={"columnheader"}>
                                {"Held back in this window"}
                              </span>
                              {"\n          "}
                            </div>
                            {"\n          "}
                            {Arr(R(v," sod ")).map((__it, __i) => { const v15 = { ...v, "s": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n            "}
                                <div className={"ui-table__row ui-table__row--zebra"} role={"row"} style={{"gridTemplateColumns":"106px minmax(300px, 1fr) minmax(280px, 1fr) 190px","alignItems":"start"}}>
                                  {"\n              "}
                                  <span className={"ui-table__cell s22-num"} role={"cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                    {T(v15," s.id ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," s.forbids ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," s.instead ")}
                                  </span>
                                  {"\n              "}
                                  <span className={"ui-table__cell"} role={"cell"} style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"var(--space-3xs)"}}>
                                    {"\n                "}
                                    <span className={"ui-badge"} style={S(R(v15," s.style "))}>
                                      {T(v15," s.word ")}
                                    </span>
                                    {"\n                "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v15," s.count ")}
                                    </span>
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
                        <p className={"ui-card__foot"}>
                          {"A rule holding somebody back is the system working, so a held-back step is never marked as an issue. Window 17 to 23 August 2026."}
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
                              {"Fallback routes, written as rules"}
                            </h2>
                            {"\n          "}
                            <p className={"ui-card__sub"}>
                              {"This product stores no approver identities: every approver is resolved live from the people record at the moment the step runs. These two routes are where that resolution fails."}
                            </p>
                            {"\n        "}
                          </div>
                          {"\n      "}
                        </div>
                        {"\n      "}
                        <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-xl)"}}>
                          {"\n        "}
                          {Arr(R(v," fallbacks ")).map((__it, __i) => { const v14 = { ...v, "f": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n          "}
                              <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","padding":"var(--space-lg)","background":"var(--surface-card)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                                {"\n            "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                  {"\n              "}
                                  <span className={"s22-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                    {T(v14," f.id ")}
                                  </span>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                    {T(v14," f.title ")}
                                  </span>
                                  {"\n            "}
                                </div>
                                {"\n            "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                    {"When it fires"}
                                  </span>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                    {T(v14," f.when ")}
                                  </span>
                                  {"\n            "}
                                </div>
                                {"\n            "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                    {"The designed route"}
                                  </span>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                    {T(v14," f.route ")}
                                  </span>
                                  {"\n            "}
                                </div>
                                {"\n            "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-faint)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase"}}>
                                    {"What never happens"}
                                  </span>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-body-sm)","textWrap":"pretty"}}>
                                    {T(v14," f.never ")}
                                  </span>
                                  {"\n            "}
                                </div>
                                {"\n            "}
                                <div style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                                  {"\n              "}
                                  <span className={"ui-badge"} style={S(R(v14," f.style "))}>
                                    {T(v14," f.word ")}
                                  </span>
                                  {"\n              "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," f.open ")}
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
                        {"\n      "}
                        <p className={"ui-card__foot"}>
                          {"No person is named in either rule, because the product holds no approver identities to name. The request stops and waits for a human to route it, which is why an unresolved chain is the one thing on this screen marked as an issue."}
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
                              {"Grant"}
                            </dt>
                            <dd>
                              {"One role held by one person with one scope. A person can hold several grants, so the holder counts on this screen are counts of grants, not of people."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Derived grant"}
                            </dt>
                            <dd>
                              {"A grant computed from the people record, for example from being somebody's manager or from holding a named position. It names its derivation source, renders read only, and has no revoke control, because it ends by itself when the people record changes."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Explicit grant"}
                            </dt>
                            <dd>
                              {"A grant given by a named person. It carries its scope, its grantor and its expiry, and it is the only kind that can be revoked here."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Scope"}
                            </dt>
                            <dd>
                              {"The slice a grant applies to: a site, a cost centre, a flow or the whole system. A role without a scope is not a grant."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Access review campaign"}
                            </dt>
                            <dd>
                              {"A window in which every explicit grant in scope is moved to under review and sent to the approver resolved live from the people record."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Attestation"}
                            </dt>
                            <dd>
                              {"The approver's confirm or flag decision. It is made on the approver's own approval card, never on this screen."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Flag"}
                            </dt>
                            <dd>
                              {"An approver's judgement that a grant should not continue, with a reason recorded. A flag does not remove access."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Revoke"}
                            </dt>
                            <dd>
                              {"The execution, performed on this screen by a governance administrator who is not the flagger, carrying the actor, the timestamp and a recorded reason."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Overdue flag"}
                            </dt>
                            <dd>
                              {"A flagged grant not yet revoked more than 5 working days after the flag. The clock has run out, so it is marked as an issue."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Separation of duties"}
                            </dt>
                            <dd>
                              {"A named rule forbidding one person from holding both sides of a control. Evaluated live at the moment the step is attempted, never stored as a list of people."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Resolved approver"}
                            </dt>
                            <dd>
                              {"The approver computed from the people record when the step runs. This product stores no approver identities, so no approver is ever cached on a request."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Unresolved chain exception"}
                            </dt>
                            <dd>
                              {"A request whose approver cannot be resolved. It stops, and a human routes it. There is no default approver, no automatic escalation to someone senior, and no silent reassignment."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Expiry"}
                            </dt>
                            <dd>
                              {"An explicit grant reaching its end date. Renewals are new period records, so an expired grant keeps its row and a renewal adds another."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Append only"}
                            </dt>
                            <dd>
                              {"Nothing on this screen is edited in place. A revocation is a new row naming the grant it revokes, and both stay readable."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Slice and as-at"}
                            </dt>
                            <dd>
                              {"Slice is which grants are being shown, as-at is the moment they were read. Both are printed on every card on this screen."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Share with count"}
                            </dt>
                            <dd>
                              {"Every share carries its count in that order, for example 65.1 percent (41 of 63)."}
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
                              {"Request codes shown here"}
                            </dt>
                            <dd>
                              {"0220 Manager approval pending. 0225 Security approval pending. 0240 Finance approval pending. 0250 Executing. 0260 Issued. 0270 PO raised."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Custody codes shown here"}
                            </dt>
                            <dd>
                              {"0120 Issued to person. 0190 Pending inspection, returned and awaiting check and wipe. A custody code always describes an asset, never a person and never a grant."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"NEEDS_LIVE_WIRE"}
                            </dt>
                            <dd>
                              {"Written where a code would naturally appear for a grant or a campaign. Grants and campaigns are not one of the six flows, and the state integers for flows 03 to 06 are set in the LLD, not by this pack, so the word alias is shown instead."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Red on this screen"}
                            </dt>
                            <dd>
                              {"Red marks an issue somebody has to act on. Two things carry it: the 2 approval chains that cannot resolve, and 1 flag now more than 5 working days old. Nothing else is red."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Grey on this screen"}
                            </dt>
                            <dd>
                              {"Waiting is not an issue, so under review, awaiting a second pair of hands and a flag still inside its 5 working days are grey with their word. A fact is not a fault, so a derived grant is grey too."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Dark outline on this screen"}
                            </dt>
                            <dd>
                              {"A decision is not a breach. An expired grant, a revoked grant and a step a separation of duties rule correctly held back all carry a dark outline with their word, never red."}
                            </dd>
                            {"\n        "}
                            <dt>
                              {"Green on this screen"}
                            </dt>
                            <dd>
                              {"Confirmed. A grant attested by its resolved approver, and the campaign's attested share, read green."}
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
                            {"Sources: the grant register, the append-only grant log, the access review campaign records and the people record read through the hourly people record sync. No fleet total appears anywhere on this screen: that count is unverified, and a grant count is not a fleet figure."}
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
    this.state = { person: props.defaultPerson || "kavya" };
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
      { label: "Assets", items: [
        { id: "register", icon: "list_alt", label: "Register" },
        { id: "intake", icon: "qr_code_scanner", label: "Intake and capture" },
        { id: "procurement", icon: "receipt_long", label: "Procurement and POs" },
        { id: "transfers", icon: "swap_horiz", label: "Transfers" },
        { id: "loaner", icon: "schedule", label: "Loaner pool" },
        { id: "returns", icon: "assignment_return", label: "Returns and disposal" },
        { id: "recon", icon: "balance", label: "Reconciliation" }
      ]},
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

  renderVals() {
    const s = this.state;
    const held = HELD[s.person] || HELD.kavya;

    const attested = 41, inScope = 63;

    return {
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },
      navMain: { groups: this.groups(), active: "rbac", style: { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" } },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" } },

      asAt: this.props.asAt || "23 August 2026, 14:20 IST",
      attestedShare: ((attested / inScope) * 100).toFixed(1) + " percent (" + attested + " of " + inScope + ")",

      roles: ROLES.map(r => ({
        key: r.key, name: r.name, grants: r.grants, holders: r.holders, who: r.who,
        kindWord: r.kind === "derived" ? "Derived, read only" : "Explicit",
        kindNote: r.kindNote,
        kindStyle: TONE.neutral
      })),

      flagged: FLAGGED.map(g => ({
        person: g.person, role: g.role, meta: g.meta, flaggedBy: g.flaggedBy,
        flaggedOn: g.flaggedOn, reason: g.reason,
        kindStyle: TONE.neutral,
        stateWord: g.overdue === true ? "Overdue, flagged 8 working days ago" : "Flagged, revoke outstanding",
        stateStyle: g.overdue === true ? TONE.danger : TONE.neutral,
        canRevoke: g.sameActor !== true,
        blocked: g.sameActor === true,
        blockStyle: TONE.outline,
        blockLine: "You flagged this grant on 22 August 2026, so you cannot revoke it. It waits for another governance administrator. The rule is working, so this is not an issue."
      })),

      peopleOptions: PEOPLE,
      person: s.person,
      onPerson: e => this.setState({ person: e.target.value }),
      personLabel: held.label,
      historyLabel: "Every grant, expiry and revocation recorded for " + (PEOPLE.find(p => p.value === s.person) || {}).label + ", newest first.",

      derived: held.derived.map(d => ({
        role: d.role, source: d.source, scope: d.scope, ends: d.ends,
        kindStyle: TONE.neutral
      })),

      explicit: held.explicit.map(x => ({
        role: x.role, scope: x.scope, grantedBy: x.grantedBy, expires: x.expires,
        stateWord: x.state === "flagged" ? "Flagged, revoke outstanding" : "Live, confirmed in campaign",
        stateStyle: x.state === "flagged" ? TONE.neutral : TONE.success,
        hasNote: !!x.note, note: x.note
      })),

      history: held.history.map(h => ({
        when: h.when, grant: h.grant, event: h.event, actor: h.actor, reason: h.reason,
        style: TONE[h.tone] || TONE.neutral
      })),

      sod: SOD.map(r => ({
        id: r.id, forbids: r.forbids, instead: r.instead, word: r.word, count: r.count,
        style: TONE.outline
      })),

      fallbacks: FALLBACKS.map(f => ({
        id: f.id, title: f.title, when: f.when, route: f.route, never: f.never,
        word: f.word, open: f.open,
        style: TONE[f.tone] || TONE.neutral
      })),

      goExceptions: () => {},
      onExport: () => {}
    };
  }
}

export default S22RBACAndRoles
