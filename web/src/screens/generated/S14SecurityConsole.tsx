// GENERATED from "S14 Security Console.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S14 Security Console"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Breadcrumbs, Button, Card, DefinitionsPanel, ExportMenu, Icon, Input, Logo, NavRail, Radio, StatTile, Tag, ThemeToggle
import './S14SecurityConsole.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultBarReason": "incident"
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1280,"height":1200}

const REASONS = [
  { key: "incident", label: "Data incident under investigation", hint: "A suspected exposure on this unit. The bar holds until wipe evidence is accepted." },
  { key: "baseline", label: "Security baseline cannot be applied", hint: "The unit cannot take the current baseline. A fact about the machine, recorded as a verdict event." },
  { key: "legalhold", label: "Legal or audit hold", hint: "The unit is preserved as evidence. Nothing may be written to it and nothing may be issued from it." },
  { key: "disposal", label: "Held for disposal, evidence outstanding", hint: "The unit is leaving the estate. It cannot re-enter stock while the data gate is open." }
];

const HOLDS = [
  { kind: "BAR", subject: "ORG-BLR-LT-04277", record: "Custody 0190 Pending inspection, returned and awaiting check and wipe", reason: "Data incident under investigation. Laptop was used for a report export that is under review. Wipe evidence not yet accepted.", since: "18 August 2026", stateWord: "In force, re-issue refused", liftLabel: "Lift the bar" },
  { kind: "BAR", subject: "ORG-HYD-LT-03918", record: "Custody 0120 Issued to person, held by Priyanka Nair", reason: "Security baseline cannot be applied. Disk encryption cannot be enabled on this unit, so it may not be re-issued when it comes back.", since: "14 August 2026", stateWord: "In force, re-issue refused", liftLabel: "Lift the bar" },
  { kind: "BAR", subject: "ORG-DEL-LT-02884", record: "Custody 0110 Available, central stock", reason: "Legal or audit hold. Preserved for an internal audit of a 2025 report release.", since: "4 August 2026", stateWord: "In force, re-issue refused", liftLabel: "Lift the bar" },
  { kind: "BAR", subject: "ORG-NOI-DT-00913", record: "Custody 0190 Pending inspection, returned and awaiting check and wipe", reason: "Held for disposal, evidence outstanding. Desktop is beyond economic repair and is going to the data gate.", since: "21 August 2026", stateWord: "In force, re-issue refused", liftLabel: "Lift the bar" },
  { kind: "SUSPENSION", subject: "ORG-BLR-LT-04102", record: "Custody 0150 In repair", reason: "Suspected tampering found at the repair bench. No assignment of this unit while the suspension holds.", since: "20 August 2026", stateWord: "In force, assignment refused", liftLabel: "Lift the suspension" },
  { kind: "SUSPENSION", subject: "ORG-HYD-LT-03760", record: "Custody 0110 Available, central stock", reason: "Serial mismatch against the intake record. Held until the reconciliation drive confirms the unit.", since: "19 August 2026", stateWord: "In force, assignment refused", liftLabel: "Lift the suspension" },
  { kind: "SUSPENSION", subject: "Arjun Kulkarni, person record", record: "People feed: active, Bengaluru, Field operations", reason: "Access under review after a reported credential share. No asset may be issued to this person while the suspension holds.", since: "22 August 2026", stateWord: "In force, issue refused", liftLabel: "Lift the suspension" }
];

const EXCEPTIONS = [
  {
    ref: "REQ-2026-00417", riskClass: "Risk class: below bar issued deliberately",
    body: "Pool check found no in-bar unit in Bengaluru. The engine offers ORG-BLR-LT-03551, 8 GB memory, below the 16 GB minimum spec. Issuing it is a risk decision, so it comes to security rather than to the department head.",
    chain: "Raised by the pool check at 0230 Pool check, now at 0225 Security approval pending. Beneficiary: Aarav Menon, analyst, Lab operations, Bengaluru, Metro Central. Manager: Divya Rangan. Company email: issued on day one."
  },
  {
    ref: "REQ-2026-00431", riskClass: "Risk class: barred asset re-issue",
    body: "The requested unit ORG-DEL-LT-02884 carries a bar for a legal or audit hold. Re-issue needs a security exception. Nothing is issued while this sits here, because the bar is checked inside the custody transaction and not by this queue.",
    chain: "Raised by the custody check at 0250 Executing, held at 0225 Security approval pending. Requester: Meera Krishnan, manager, Reporting, Delhi. Asset custody: 0110 Available, central stock, barred."
  },
  {
    ref: "REQ-2026-00438", riskClass: "Risk class: below bar issued deliberately",
    body: "A loaner is being asked for a 6 week contract role in Hyderabad. The only free loaner is a 2019 unit below the minimum spec. Being old is a fact rather than a fault, and issuing it anyway is still a risk decision that security owns.",
    chain: "Raised by the pool check at 0230 Pool check, now at 0225 Security approval pending. Beneficiary: Sneha Pillai, contract analyst, Hyderabad, Techpark. Manager: Rahul Varma."
  }
];

const VERDICTS = [
  { asset: "ORG-BLR-LT-04277", key: "compatible", word: "Compatible", recorded: "Recorded 11 August 2026 by Sanjana Iyer", basis: "Agent report of 11 August 2026: disk encryption on, patch level current, no unmanaged admin account.", staleness: "Reading is 12 days old. Point in time, not current.", history: "2 superseded events, 3 March 2026 and 2 December 2025. Both kept, neither editable." },
  { asset: "ORG-HYD-LT-03918", key: "not_compatible", word: "Not compatible", recorded: "Recorded 14 August 2026 by Sanjana Iyer", basis: "Agent report of 13 August 2026: disk encryption cannot be enabled, the trusted platform module is absent.", staleness: "Reading is 10 days old. Point in time, not current.", history: "1 superseded event, 9 January 2026, verdict compatible. Kept for ever." },
  { asset: "ORG-DEL-LT-02884", key: "not_compatible", word: "Not compatible", recorded: "Recorded 2 July 2026 by Vikram Shetty", basis: "Manual inspection at the Delhi bench: the operating system is out of vendor support.", staleness: "Reading is 52 days old. Older than the 45 day review interval, so treat it as stale and re-read before relying on it.", history: "No superseded event. This is the first verdict on this asset." },
  { asset: "ORG-NOI-DT-00913", key: "not_assessed", word: "Not assessed", recorded: "No verdict event exists", basis: "No reading has been taken, so there is no basis to show and nothing has been judged.", staleness: "No age, because no reading exists.", history: "No events. The asset appears here only because it entered the data gate." }
];

const GATES = [
  { n: "1", rule: "No wipe before backup is confirmed", note: "The wipe transaction refuses unless a backup confirmation event exists for the holder's data. A missing confirmation is waiting, not a fault." },
  { n: "2", rule: "No re-issue before the wipe is verified", note: "The custody transaction that would move the asset to 0110 Available, central stock refuses while wipe evidence is absent or rejected. There is no admin path around it." },
  { n: "3", rule: "No disposal before the evidence exists", note: "The disposal transaction refuses without accepted wipe evidence and a certificate reference. Disposal is flow 05, and its state integers are NEEDS_LIVE_WIRE, set in the LLD." }
];

const EVIDENCE = [
  { asset: "ORG-BLR-LT-04277", key: "rejected", word: "Verification rejected, needs action", detail: "The certificate names serial 5CG2M4LZ9K, the asset carries 5CG2M4LZ7B. The evidence does not belong to this unit, so it cannot be accepted. Somebody has to obtain the right certificate.", meta: "Submitted 21 August 2026 by Nikhil Raghavan. Rejected 22 August 2026 by Sanjana Iyer." },
  { asset: "ORG-NOI-DT-00913", key: "awaiting", word: "Awaiting verification", detail: "Wipe run completed at the Noida bench. Certificate uploaded and queued for a security read.", meta: "Submitted 22 August 2026. In the queue 1 day. Nothing is owed until it is read." },
  { asset: "ORG-DEL-LT-02702", key: "awaiting", word: "Awaiting backup confirmation", detail: "The wipe has not been run and cannot be run yet, so there is no wipe result and no failure to report.", meta: "Backup requested 20 August 2026 from the holder's manager." },
  { asset: "ORG-HYD-LT-03760", key: "verified", word: "Verified, evidence accepted", detail: "Certificate matches the serial and the run date. The asset may now be re-issued or disposed.", meta: "Accepted 19 August 2026 by Sanjana Iyer." },
  { asset: "ORG-BLR-LT-04188", key: "verified", word: "Verified, evidence accepted", detail: "Certificate matches the serial and the run date. Disposal evidence is attached to the disposal record.", meta: "Accepted 15 August 2026 by Vikram Shetty." }
];

const INCIDENTS = [
  {
    asset: "ORG-BLR-LT-04012", kind: "Reported stolen from a cab, Bengaluru",
    recordKey: "overdue_evidence", recordWord: "Asset record open, evidence overdue",
    investigationWord: "Investigation closed 12 August 2026",
    body: "Remote wipe was commanded on 27 July 2026 and the device has not checked in since, so no wipe evidence exists. The evidence deadline of 15 August 2026 has passed and somebody has to act: chase the mobile device management console or record the loss as unevidenced with a named sign off.",
    meta: "Reported 26 July 2026 by Kavya Reddy. Police report filed 27 July 2026. Record cannot be closed."
  },
  {
    asset: "ORG-DEL-LT-02951", kind: "Reported lost in transit, Delhi to Noida",
    recordKey: "open", recordWord: "Asset record open, awaiting evidence",
    investigationWord: "Investigation open",
    body: "The courier is tracing the consignment. Remote wipe is armed and will report if the device connects. Evidence deadline 30 August 2026, inside the window, so nothing is overdue and no overdue age is shown.",
    meta: "Reported 17 August 2026 by Rohit Desai. Custody 0170 In transit between cities at the time of the report."
  },
  {
    asset: "ORG-HYD-LT-03844", kind: "Reported missing at a lab, Hyderabad",
    recordKey: "open", recordWord: "Asset record open, awaiting evidence",
    investigationWord: "Investigation open",
    body: "A floor walk of the Techpark lab is scheduled for 26 August 2026. No walk has happened yet, so this incident has no missing count and no search result to report.",
    meta: "Reported 20 August 2026 by Anjali Bhat. Evidence deadline 3 September 2026."
  }
];

const WATCH = [
  { person: "Suresh Balan", role: "Field executive, Bengaluru", asset: "ORG-BLR-LT-04355", exit: "31 July 2026", days: "23", deadline: "7 August 2026, passed", wipe: "Outstanding. No wipe can run until the unit is recovered.", key: "overdue", clockWord: "Overdue by 16 days" },
  { person: "Suresh Balan", role: "Field executive, Bengaluru", asset: "ORG-BLR-PH-01207", exit: "31 July 2026", days: "23", deadline: "7 August 2026, passed", wipe: "Outstanding. Phone has not checked in since 29 July 2026.", key: "overdue", clockWord: "Overdue by 16 days" },
  { person: "Deepa Menon", role: "Lab technician, Hyderabad", asset: "ORG-HYD-LT-03601", exit: "14 August 2026", days: "9", deadline: "28 August 2026", wipe: "Outstanding. Wipe runs after the unit reaches the Hyderabad bench.", key: "within", clockWord: "Within the deadline" },
  { person: "Imran Sheikh", role: "Logistics coordinator, Noida", asset: "ORG-NOI-LT-01488", exit: "18 August 2026", days: "5", deadline: "1 September 2026", wipe: "Outstanding. Collection booked for 26 August 2026.", key: "within", clockWord: "Within the deadline" },
  { person: "Imran Sheikh", role: "Logistics coordinator, Noida", asset: "ORG-NOI-MN-00742", exit: "18 August 2026", days: "5", deadline: "1 September 2026", wipe: "Not applicable. A monitor holds no data.", key: "within", clockWord: "Within the deadline" },
  { person: "SystemsOwner", role: "Report analyst, Delhi", asset: "ORG-DEL-LT-02766", exit: "21 August 2026", days: "2", deadline: "4 September 2026", wipe: "Outstanding. Courier pickup requested 22 August 2026.", key: "within", clockWord: "Within the deadline" }
];

const VERDICT_TONE = { compatible: "success", not_compatible: "neutral", not_assessed: "neutral" };
const EVIDENCE_TONE = { verified: "success", awaiting: "neutral", rejected: "danger" };
const WATCH_TONE = { overdue: "danger", within: "neutral" };
const INCIDENT_TONE = { overdue_evidence: "danger", open: "neutral" };

class S14SecurityConsole extends DCLogic {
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
          <div style={{"minWidth":"1280px","background":"var(--surface-inset)","color":"var(--text-body)","font":"var(--type-body)","minHeight":"100vh"}}>
            {"\n\n  "}
            <header style={{"display":"flex","alignItems":"center","gap":"var(--space-xl)","height":"64px","padding":"0 var(--space-xl)","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)","position":"sticky","top":"0","zIndex":"6"}}>
              {"\n    "}
              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flex":"0 0 auto"}}>
                {"\n      "}
                <span className={"ui-lockup-colour"}>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo variant={"horizontal"} tone={"colour"} height={"24"} assetPath={"assets"} />
                  </div>
                </span>
                {"\n      "}
                <span className={"ui-lockup-white"}>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo variant={"horizontal"} tone={"white"} height={"24"} assetPath={"assets"} />
                  </div>
                </span>
                {"\n      "}
                <span style={{"width":"1px","height":"26px","background":"var(--border-subtle)"}} />
                {"\n      "}
                <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                  {"IT asset management"}
                </span>
                {"\n    "}
              </div>
              {"\n    "}
              <div style={{"width":"430px","flex":"0 0 auto"}}>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Input icon={"search"} type={"search"} placeholder={"Scan a tag, or type a serial or REQ-2026-00417"} aria-label={"Global search: scanned tag, serial or request reference"} />
                </div>
                {"\n    "}
              </div>
              {"\n    "}
              <div style={{"marginLeft":"auto","display":"flex","alignItems":"center","gap":"var(--space-md)","flex":"0 0 auto"}}>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.ThemeToggle compact={R(v," true ")} />
                </div>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"1px","textAlign":"right"}}>
                  {"\n        "}
                  <span style={{"font":"var(--font-weight-semibold) var(--text-xs)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                    {"Sanjana Iyer, information security"}
                  </span>
                  {"\n        "}
                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Bengaluru. Signed in with SSO OAuth"}
                  </span>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n  "}
            </header>
            {"\n\n  "}
            <div style={{"display":"flex","alignItems":"flex-start","minWidth":"1280px"}}>
              {"\n\n    "}
              <div style={{"position":"sticky","top":"64px","flex":"0 0 236px","height":"calc(100vh - 64px)","overflowY":"auto","background":"var(--surface-card)","borderRight":"1px solid var(--border-subtle)"}}>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.NavRail groups={R(v," railGroups ")} active={"security"} />
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <main style={{"flex":"1 1 auto","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                {"\n\n      "}
                <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","borderTop":"3px solid var(--border-default)","paddingTop":"var(--space-lg)"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Breadcrumbs items={R(v," crumbs ")} />
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                    {"\n          "}
                    <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Governance"}
                      </span>
                      {"\n            "}
                      <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"0"}}>
                        {"Security console"}
                      </h1>
                      {"\n            "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"74ch","textWrap":"pretty"}}>
                        {"Slice: all cities, all classes, security records only. As at 23 August 2026, 09:40 IST. Every decision on this screen is written as an event with the latest one winning. Nothing here is edited in place, and nothing here writes custody: the custody move belongs to the IT asset desk."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"marginLeft":"auto","display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} size={"sm"} icon={"history"}>
                          {"Open the security event log"}
                        </__DS.Button>
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu label={"Export this console"} />
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"What security is holding right now"} subtitle={"Slice: all cities, security records only. As at 23 August 2026, 09:40 IST. Counts are of records that exist, not of the fleet."}>
                      {"\n          "}
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(4, minmax(0, 1fr))","gap":"var(--space-xl)","alignItems":"start"}}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.StatTile label={"Bars in force"} value={"4"} sub={"Assets barred from re-issue. Checked inside the custody transaction, so no path can route around one."} />
                        </div>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.StatTile label={"Suspensions in force"} value={"3"} sub={"2 assets and 1 person. Nothing can be issued or assigned while a suspension holds."} />
                        </div>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.StatTile label={"Exceptions with security"} value={"3"} sub={"Request state 0225 Security approval pending. Risk decisions, raised by the engine."} />
                        </div>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.StatTile label={"Overdue recovery clocks"} value={"2"} sub={"Of 6 holdings on the exit recovery watchlist, 33.3 percent (2 of 6). The one thing on this screen that earns red."} />
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"100ch","textWrap":"pretty"}}>
                        {"No fleet total appears anywhere on this screen. The fleet count is unverified until a reconciliation drive closes, so every count here names its own denominator. No money figure appears either: security raises questions and never commits spend, so there is nothing to cost on this surface."}
                      </p>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"minmax(0, 1fr) minmax(0, 1.15fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"Bar an asset from re-issue"} subtitle={"You supply one reason and one sentence. Everything else about the asset is already known."}>
                      {"\n          "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Input label={"Scan the tag or type the serial"} icon={"qr_code_scanner"} value={R(v," scanValue ")} onChange={R(v," onScanChange ")} onKeyDown={R(v," onScanKey ")} placeholder={"ORG-BLR-LT-04277"} hint={"The scan identifies the asset. The system fills the rest."} />
                      </div>
                      {"\n          "}
                      {R(v," scanNote ") ? (<>
                        {"\n            "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","background":"var(--surface-inset)","borderRadius":"var(--radius-xs)","padding":"var(--space-sm) var(--space-md)","textWrap":"pretty"}}>
                          {T(v," scanNote ")}
                        </p>
                        {"\n          "}
                      </>) : null}
                      {"\n          "}
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"var(--space-md) var(--space-lg)","background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                        {"\n            "}
                        {Arr(R(v," barTargetFields ")).map((__it, __i) => { const v13 = { ...v, "f": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n              "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                              {"\n                "}
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {T(v13," f.label ")}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                {T(v13," f.value ")}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </React.Fragment>
                        ) })}
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                        {"\n            "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Reason for the bar, choose one"}
                        </span>
                        {"\n            "}
                        {Arr(R(v," barReasons ")).map((__it, __i) => { const v13 = { ...v, "r": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n              "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Radio name={"bar-reason"} label={R(v13," r.label ")} hint={R(v13," r.hint ")} checked={R(v13," r.checked ")} onChange={R(v13," r.onChange ")} />
                            </div>
                            {"\n            "}
                          </React.Fragment>
                        ) })}
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Input label={"One sentence for the record"} value={R(v," barNote ")} onChange={R(v," onBarNote ")} placeholder={"What a colleague reading this in six months needs to know"} hint={"This sentence is shown to anyone whose issue attempt is refused."} />
                      </div>
                      {"\n          "}
                      <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"auto"}}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"primary"} icon={"block"} onClick={R(v," onBar ")}>
                            {"Bar this asset from re-issue"}
                          </__DS.Button>
                        </div>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"ghost"} size={"sm"} icon={"close"} onClick={R(v," onClearBar ")}>
                            {"Clear the form"}
                          </__DS.Button>
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      {R(v," barResult ") ? (<>
                        {"\n            "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","background":"var(--surface-inset)","borderRadius":"var(--radius-xs)","padding":"var(--space-md)","textWrap":"pretty"}}>
                          {T(v," barResult ")}
                        </p>
                        {"\n          "}
                      </>) : null}
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"Where the bar is enforced"} subtitle={"Inside the custody transaction, not in the screen that offers the button. A refused write is the rule working, so it is never drawn in red."}>
                      {"\n          "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                        {"\n            "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Every path arrives at the same check"}
                        </span>
                        {"\n            "}
                        {Arr(R(v," enforcementPaths ")).map((__it, __i) => { const v13 = { ...v, "p": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n              "}
                            <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","padding":"var(--space-sm) 0","borderBottom":"1px solid var(--border-subtle)"}}>
                              {"\n                "}
                              <span style={{"color":"var(--text-muted)","display":"flex","paddingTop":"2px"}}>
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Icon name={R(v13," p.icon ")} size={"18"} />
                                </div>
                              </span>
                              {"\n                "}
                              <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"1px"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                  {T(v13," p.name ")}
                                </span>
                                {"\n                  "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," p.note ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </React.Fragment>
                        ) })}
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                        {"The check runs inside the custody transaction that writes the movement row. A workflow, an admin action, a scan at the desk and a bulk import all fail the same way, because the write itself fails rather than the button being hidden. There is no path that routes around a bar."}
                      </p>
                      {"\n          "}
                      <div style={{"height":"1px","background":"var(--border-subtle)"}} />
                      {"\n          "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                        {"\n            "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"What a refused attempt looks like"}
                        </span>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xs)","border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"Refused by a bar, no custody row written"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                              {"22 August 2026, 16:12 IST"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Issue of ORG-BLR-LT-04277 to Rohit Desai was refused. Asset stays in custody state 0190 Pending inspection, returned and awaiting check and wipe. Reason shown to the requester: data incident under investigation, wipe evidence not yet accepted. To proceed, security must lift the bar or approve a policy exception."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"1fr","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                    {"\n          "}
                    <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Bars and suspensions in force"}
                      </h2>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Slice: all cities, records in force. As at 23 August 2026, 09:40 IST. 4 bars and 3 suspensions. A lift is a superseding event, never an edit of the row below."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"marginLeft":"auto"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu label={"Export the holds"} />
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div style={{"overflowX":"auto","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","background":"var(--surface-card)"}}>
                    {"\n          "}
                    <div style={{"minWidth":"1180px"}}>
                      {"\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"132px 150px minmax(190px, 1.2fr) minmax(240px, 1.6fr) 132px minmax(190px, 1fr)","gap":"var(--space-md)","padding":"var(--space-sm) var(--space-md)","background":"var(--surface-sunken)","borderBottom":"1px solid var(--border-default)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Hold"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Subject"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Custody or people record"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Reason on the record"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"In force since"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"State and lift"}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      {Arr(R(v," holds ")).map((__it, __i) => { const v12 = { ...v, "h": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n              "}
                          <div style={{"display":"grid","gridTemplateColumns":"132px 150px minmax(190px, 1.2fr) minmax(240px, 1.6fr) 132px minmax(190px, 1fr)","gap":"var(--space-md)","padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)","alignItems":"start"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","letterSpacing":"var(--tracking-caps)"}}>
                              {T(v12," h.kind ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","overflowWrap":"anywhere"}}>
                              {T(v12," h.subject ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                              {T(v12," h.record ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {T(v12," h.reason ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                              {T(v12," h.since ")}
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-xs)","alignItems":"flex-start","minWidth":"0"}}>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={"neutral"} dot={R(v12," true ")}>
                                  {T(v12," h.stateWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"secondary"} size={"sm"} icon={"lock_open"}>
                                  {T(v12," h.liftLabel ")}
                                </__DS.Button>
                              </div>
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
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"100ch","textWrap":"pretty"}}>
                    {"A bar and a suspension are decisions, not breaches, so every row above is grey with its word and none is drawn in red. Lifting a hold writes a new event that supersedes the one shown. The event that created the hold stays in the log for ever."}
                  </p>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"minmax(0, 1.15fr) minmax(0, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"Force a replacement"} subtitle={"Security compels the question, never the purchase. This raises a request through the normal door and stops there."}>
                      {"\n          "}
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"var(--space-md) var(--space-lg)","background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Asset"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                            {"ORG-HYD-LT-03918, serial 5CG1J8QP4T"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"HP EliteBook 640 G9. Custody state 0120 Issued to person."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Holder, already known"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                            {"Priyanka Nair"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"Senior analyst, Lab operations. Manager: Divya Rangan. Hyderabad, Techpark."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Security ground"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                            {"Latest compatibility verdict: not compatible"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"Recorded 14 August 2026 by Sanjana Iyer. Basis: agent report, disk encryption cannot be enabled on this unit."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"What this action writes"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                            {"One request at 0210 Submitted"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"No custody row, no purchase order, no committed spend. The request then walks its own chain: 0220 Manager approval pending, 0225 Security approval pending, 0230 Pool check, 0240 Finance approval pending."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Alert tone={"info"} title={"The trigger mapping is not yet decided"}>
                          {"\n            "}
                          <p style={{"margin":"0","font":"var(--type-body-sm)","textWrap":"pretty"}}>
                            {"The request trigger vocabulary is closed at five values, held by the request flow, flow 02. Which of those five a security-forced replacement maps to has not been decided, and inventing a sixth value would break the closed vocabulary. This screen therefore shows the mapping as open: the raised request carries the trigger field unset, marked NEEDS_LIVE_WIRE, and the chosen value is set in the LLD. No value is named here, because naming one would look like the decision had been made."}
                          </p>
                          {"\n          "}
                        </__DS.Alert>
                      </div>
                      {"\n          "}
                      <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"auto"}}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"primary"} icon={"assignment_turned_in"} onClick={R(v," onForce ")}>
                            {"Raise the replacement question"}
                          </__DS.Button>
                        </div>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"ghost"} size={"sm"} icon={"open_in_new"}>
                            {"Open the verdict history"}
                          </__DS.Button>
                        </div>
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {T(v," forceResult ")}
                      </p>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"Policy exception approvals, security decides"} subtitle={"Risk decisions, not budget decisions. The engine raises them at 0225 Security approval pending. A manager never declares one."}>
                      {"\n          "}
                      {Arr(R(v," exceptions ")).map((__it, __i) => { const v12 = { ...v, "e": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xs)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-sunken)"}}>
                            {"\n              "}
                            <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                              {"\n                "}
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v12," e.ref ")}
                              </span>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," e.tone ")} dot={R(v12," true ")}>
                                  {T(v12," e.stateWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Tag icon={"policy"}>
                                  {T(v12," e.riskClass ")}
                                </__DS.Tag>
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {T(v12," e.body ")}
                            </p>
                            {"\n              "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                              {T(v12," e.chain ")}
                            </p>
                            {"\n              "}
                            <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"secondary"} size={"sm"} icon={"verified_user"} onClick={R(v12," e.onAllow ")}>
                                  {"Allow with a reason"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"secondary"} size={"sm"} icon={"gavel"} onClick={R(v12," e.onRefuse ")}>
                                  {"Refuse with a reason"}
                                </__DS.Button>
                              </div>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n          "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"A refusal here moves the request to 0280 Rejected. That is the system working, so a refused request is grey with its word and never red, and the refuse control is a plain secondary button rather than a red one."}
                      </p>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"1fr","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                    {"\n          "}
                    <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Security compatibility verdicts"}
                      </h2>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"108ch","textWrap":"pretty"}}>
                        {"Slice: assets carrying a verdict event, plus assets at the data gate that carry none. All cities. As at 23 August 2026, 09:40 IST. 14 assets carry a verdict, 3 of them shown here, and 1 further row is shown with no verdict event because it entered the data gate. A verdict is an append-only event and the latest one wins. It is never a column on the asset row, because a config reading is point in time and showing it as current is the lie this table exists to avoid."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"marginLeft":"auto"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu label={"Export the verdicts"} />
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div style={{"overflowX":"auto","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","background":"var(--surface-card)"}}>
                    {"\n          "}
                    <div style={{"minWidth":"1180px"}}>
                      {"\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"150px minmax(200px, 1.1fr) minmax(210px, 1.3fr) minmax(180px, 1fr) minmax(230px, 1.4fr)","gap":"var(--space-md)","padding":"var(--space-sm) var(--space-md)","background":"var(--surface-sunken)","borderBottom":"1px solid var(--border-default)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Asset"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Latest verdict event"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Basis recorded with it"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Staleness of the reading"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Superseded events"}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      {Arr(R(v," verdicts ")).map((__it, __i) => { const v12 = { ...v, "v": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n              "}
                          <div style={{"display":"grid","gridTemplateColumns":"150px minmax(200px, 1.1fr) minmax(210px, 1.3fr) minmax(180px, 1fr) minmax(230px, 1.4fr)","gap":"var(--space-md)","padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)","alignItems":"start"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","overflowWrap":"anywhere"}}>
                              {T(v12," v.asset ")}
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," v.tone ")} dot={R(v12," true ")}>
                                  {T(v12," v.word ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                {T(v12," v.recorded ")}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {T(v12," v.basis ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                              {T(v12," v.staleness ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {T(v12," v.history ")}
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
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Alert tone={"info"} title={"The rule that decides compatible is not yet defined"}>
                      {"\n          "}
                      <p style={{"margin":"0","font":"var(--type-body-sm)","textWrap":"pretty"}}>
                        {"Compatible is a security-team judgement, recorded by a named person with a basis and a date. There is no engine behind this table, no score and no threshold, and this surface deliberately shows none, so nobody reads a computed answer into it. A row with no verdict event carries no verdict and no age, because a reading that has not been taken has nothing to be stale."}
                      </p>
                      {"\n        "}
                    </__DS.Alert>
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"minmax(0, 1fr) minmax(0, 1.2fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"Wipe evidence and the disposal gate"} subtitle={"Three gates, in this order. Each one is checked inside the transaction that would otherwise write the next step."}>
                      {"\n          "}
                      <div style={{"display":"flex","flexDirection":"column"}}>
                        {"\n            "}
                        {Arr(R(v," gates ")).map((__it, __i) => { const v13 = { ...v, "g": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n              "}
                            <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-md)","padding":"var(--space-md) 0","borderBottom":"1px solid var(--border-subtle)"}}>
                              {"\n                "}
                              <span style={{"font":"var(--font-weight-bold) var(--text-md)/1.2 var(--font-brand)","color":"var(--text-faint)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v13," g.n ")}
                              </span>
                              {"\n                "}
                              <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                  {T(v13," g.rule ")}
                                </span>
                                {"\n                  "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," g.note ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </React.Fragment>
                        ) })}
                        {"\n          "}
                      </div>
                      {"\n          "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                        {"Disposal and the data gate are flow 05. The state integers inside flow 05 are not assigned by the pack, so the words are shown and the code reads NEEDS_LIVE_WIRE, set in the LLD. Custody, which does have numbers, is written in full: an asset awaiting check and wipe sits at 0190 Pending inspection, returned and awaiting check and wipe."}
                      </p>
                      {"\n          "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Slice: assets at the data gate, all cities. As at 23 August 2026, 09:40 IST. 5 assets are at the gate: 2 verified, 1 awaiting verification, 1 awaiting backup confirmation at gate 1 with no wipe run yet, 1 rejected."}
                      </p>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"Evidence at the gate"} subtitle={"Slice: assets at the data gate, all cities. As at 23 August 2026, 09:40 IST. A rejected verification is the one thing here that needs somebody to act."}>
                      {"\n          "}
                      {Arr(R(v," evidence ")).map((__it, __i) => { const v12 = { ...v, "ev": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div style={{"display":"grid","gridTemplateColumns":"150px minmax(0, 1fr) minmax(0, 210px)","gap":"var(--space-md)","padding":"var(--space-md) 0","borderBottom":"1px solid var(--border-subtle)","alignItems":"start"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","overflowWrap":"anywhere"}}>
                              {T(v12," ev.asset ")}
                            </span>
                            {"\n              "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," ev.tone ")} dot={R(v12," true ")}>
                                  {T(v12," ev.word ")}
                                </__DS.Badge>
                              </div>
                              {"\n                "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {T(v12," ev.detail ")}
                              </span>
                              {"\n              "}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                              {T(v12," ev.meta ")}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n          "}
                      <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"secondary"} size={"sm"} icon={"fact_check"}>
                            {"Open the rejected verification"}
                          </__DS.Button>
                        </div>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"ghost"} size={"sm"} icon={"upload_file"}>
                            {"Attach fresh evidence"}
                          </__DS.Button>
                        </div>
                        {"\n          "}
                      </div>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"1fr","gap":"var(--space-xl)"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"Lost and stolen, security owns the incident"} subtitle={"Slice: open loss and theft incidents, all cities. As at 23 August 2026, 09:40 IST. 3 open incidents. Closing the investigation is not closing the record."}>
                      {"\n          "}
                      {Arr(R(v," incidents ")).map((__it, __i) => { const v12 = { ...v, "i": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n            "}
                          <div style={{"display":"grid","gridTemplateColumns":"170px minmax(0, 1.4fr) minmax(0, 260px)","gap":"var(--space-lg)","padding":"var(--space-md) 0","borderBottom":"1px solid var(--border-subtle)","alignItems":"start"}}>
                            {"\n              "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                              {"\n                "}
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","overflowWrap":"anywhere"}}>
                                {T(v12," i.asset ")}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v12," i.kind ")}
                              </span>
                              {"\n              "}
                            </span>
                            {"\n              "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-xs)","minWidth":"0"}}>
                              {"\n                "}
                              <span style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                {"\n                  "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={R(v12," i.recordTone ")} dot={R(v12," true ")}>
                                    {T(v12," i.recordWord ")}
                                  </__DS.Badge>
                                </div>
                                {"\n                  "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={"neutral"} dot={R(v12," true ")}>
                                    {T(v12," i.investigationWord ")}
                                  </__DS.Badge>
                                </div>
                                {"\n                "}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {T(v12," i.body ")}
                              </span>
                              {"\n              "}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                              {T(v12," i.meta ")}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </React.Fragment>
                      ) })}
                      {"\n          "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"104ch","textWrap":"pretty"}}>
                        {"Missing is never closeable. The investigation can be closed by security, and the record stays open until wipe evidence and disposal evidence both exist. These are patient samples and patient reports, so an asset that cannot be evidenced as wiped stays visible for ever rather than being tidied away. The close control on a missing record does not exist on this screen, and no path offers it."}
                      </p>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"1fr","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                    {"\n          "}
                    <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Exit recovery watchlist"}
                      </h2>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"108ch","textWrap":"pretty"}}>
                        {"Slice: holdings in custody state 0180 Pending retrieval, for people the people feed marks as leavers. All cities. As at 23 August 2026, 09:40 IST. 6 holdings across 4 leavers. Overdue against the recovery deadline: 33.3 percent (2 of 6). Security watches this list. The custody write belongs to the IT asset desk."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"marginLeft":"auto"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu label={"Export the watchlist"} />
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div style={{"overflowX":"auto","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","background":"var(--surface-card)"}}>
                    {"\n          "}
                    <div style={{"minWidth":"1180px"}}>
                      {"\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"minmax(160px, 1fr) 150px minmax(150px, 0.9fr) 106px minmax(150px, 1fr) minmax(190px, 1.2fr) 150px","gap":"var(--space-md)","padding":"var(--space-sm) var(--space-md)","background":"var(--surface-sunken)","borderBottom":"1px solid var(--border-default)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Leaver"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Holding"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Exit date"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Days open"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Recovery deadline"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Wipe evidence outstanding"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Clock"}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      {Arr(R(v," watchlist ")).map((__it, __i) => { const v12 = { ...v, "w": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n              "}
                          <div style={{"display":"grid","gridTemplateColumns":"minmax(160px, 1fr) 150px minmax(150px, 0.9fr) 106px minmax(150px, 1fr) minmax(190px, 1.2fr) 150px","gap":"var(--space-md)","padding":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)","alignItems":"start"}}>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                {T(v12," w.person ")}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v12," w.role ")}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","overflowWrap":"anywhere"}}>
                              {T(v12," w.asset ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                              {T(v12," w.exit ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {T(v12," w.days ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                              {T(v12," w.deadline ")}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {T(v12," w.wipe ")}
                            </span>
                            {"\n                "}
                            <span style={{"minWidth":"0"}}>
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v12," w.tone ")} dot={R(v12," true ")}>
                                  {T(v12," w.clockWord ")}
                                </__DS.Badge>
                              </div>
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
                  <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Button variant={"secondary"} size={"sm"} icon={"forward_to_inbox"}>
                        {"Escalate the 2 overdue clocks to the IT asset desk"}
                      </__DS.Button>
                    </div>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Button variant={"ghost"} size={"sm"} icon={"block"}>
                        {"Suspend the person record"}
                      </__DS.Button>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","maxWidth":"108ch","textWrap":"pretty"}}>
                    {"Every holding above is in custody state 0180 Pending retrieval, offboarding and not yet recovered, and none of them is in 0140 Loaner pool: nothing a person is holding is ever in 0140. Two rows are red because their recovery deadline has passed and somebody has to act. The other four are grey with their words: waiting inside the deadline is not a fault, and a holding whose deadline has not arrived has no overdue age to show."}
                  </p>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card title={"What is red on this screen, and why"} subtitle={"Stated so it can be checked against the rows above."}>
                      {"\n          "}
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"var(--space-lg)"}}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xs)","minWidth":"0"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Red, four rows in three kinds"}
                          </span>
                          {"\n              "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Two overdue recovery clocks on the watchlist, one rejected wipe verification at the data gate, and one loss incident past its evidence deadline. Four red rows, three kinds of issue, and each one needs a named person to do something today."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xs)","minWidth":"0"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Never red here"}
                          </span>
                          {"\n              "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Bars, suspensions, refusals and rejected requests: decisions, so grey or a dark outline with the word. Pending, in review and awaiting evidence inside the deadline: waiting, so grey with the word. A below-bar or not compatible machine: a fact, so grey with the word. Nothing on this screen carries a danger tone for sounding severe."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </div>
                      {"\n        "}
                    </__DS.Card>
                  </div>
                  {"\n      "}
                </section>
                {"\n\n      "}
                <section style={{"display":"grid","gridTemplateColumns":"1fr","gap":"var(--space-xl)"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.DefinitionsPanel items={R(v," definitions ")} notes={R(v," definitionsNotes ")} sources={R(v," definitionsSources ")} />
                  </div>
                  {"\n      "}
                </section>
                {"\n\n    "}
              </main>
              {"\n  "}
            </div>
          </div>
        </div>
      </div>
    )
  }

  state = { scanValue: "ORG-BLR-LT-04277", scanNote: "", reason: "incident", note: "", barResult: "", forceResult: "", decided: {} };

  renderVals() {
    const reasonKey = this.state.reason || this.props.defaultBarReason || "incident";
    const chosen = REASONS.filter(r => r.key === reasonKey)[0];

    return {
      railGroups: [
        { label: "Today", items: [ { id: "today", label: "Today at the desk", icon: "today" }, { id: "approvals", label: "Approvals waiting", icon: "task_alt", badge: 4 } ] },
        { label: "Assets", items: [ { id: "register", label: "Asset register", icon: "inventory_2" }, { id: "intake", label: "Intake and scan capture", icon: "qr_code_scanner" }, { id: "movements", label: "Movement log", icon: "swap_horiz" }, { id: "repairs", label: "Repairs", icon: "build_circle" }, { id: "transfers", label: "Transfers", icon: "local_shipping" }, { id: "disposal", label: "Disposal and data gate", icon: "delete_sweep" } ] },
        { label: "Software", items: [ { id: "licences", label: "Licences", icon: "apps" }, { id: "installs", label: "Installs", icon: "download" } ] },
        { label: "People", items: [ { id: "people", label: "Employees", icon: "group" }, { id: "onboarding", label: "Onboarding", icon: "person_add" }, { id: "offboarding", label: "Offboarding", icon: "person_remove" } ] },
        { label: "Places", items: [ { id: "sites", label: "Sites and labs", icon: "store" }, { id: "pools", label: "Loaner pools", icon: "devices_other" } ] },
        { label: "Services", items: [ { id: "vendors", label: "Vendors", icon: "storefront" }, { id: "contracts", label: "Contracts and coverage", icon: "description" } ] },
        { label: "Money", items: [ { id: "po", label: "Purchase orders", icon: "receipt_long" }, { id: "invoices", label: "Invoices", icon: "request_quote" }, { id: "depreciation", label: "Depreciation", icon: "trending_down" } ] },
        { label: "Insight", items: [ { id: "readiness", label: "Readiness and ageing", icon: "monitoring" }, { id: "recon", label: "Reconciliation drives", icon: "fact_check" } ] },
        { label: "Requests", items: [ { id: "newreq", label: "Raise a request", icon: "add_circle" }, { id: "queue", label: "Request queue", icon: "list_alt" } ] },
        { label: "Governance", items: [ { id: "security", label: "Security console", icon: "shield" }, { id: "policies", label: "Policies and rules", icon: "policy" }, { id: "audit", label: "Audit trail", icon: "history" }, { id: "access", label: "Access and roles", icon: "admin_panel_settings" } ] }
      ],
      crumbs: [ { label: "Governance", href: "#" }, { label: "Security console" } ],

      scanValue: this.state.scanValue,
      scanNote: this.state.scanNote,
      onScanChange: e => this.setState({ scanValue: e.target.value, scanNote: "" }),
      onScanKey: e => { if (e.key === "Enter") this.setState({ scanNote: "ORG-BLR-LT-04277 is the only asset loaded in this form. A tag that matches no asset cannot be barred, because there would be no record to attach the event to." }); },

      barTargetFields: [
        { label: "Asset tag", value: "ORG-BLR-LT-04277" },
        { label: "Serial", value: "5CG2M4LZ7B" },
        { label: "Model and configuration", value: "HP EliteBook 645 G10. Ryzen 5 7530U, 8 GB, 512 GB SSD" },
        { label: "Custody state", value: "0190 Pending inspection, returned and awaiting check and wipe" },
        { label: "Last holder", value: "Kavya Reddy, analyst, Bengaluru, Metro Central. Returned 17 August 2026." },
        { label: "Latest compatibility verdict", value: "Compatible, recorded 11 August 2026. Reading is 12 days old." }
      ],
      barReasons: REASONS.map(r => ({
        label: r.label,
        hint: r.hint,
        checked: r.key === reasonKey,
        onChange: () => this.setState({ reason: r.key, barResult: "" })
      })),
      barNote: this.state.note,
      onBarNote: e => this.setState({ note: e.target.value, barResult: "" }),
      onClearBar: () => this.setState({ note: "", barResult: "", scanNote: "" }),
      onBar: () => this.setState({
        barResult: "Bar event written on ORG-BLR-LT-04277. Reason: " + chosen.label + "."
          + (this.state.note.trim() ? " Your sentence: " + this.state.note.trim() : " No sentence was entered, so the reason stands alone on the record.")
          + " The bar takes effect inside the custody transaction immediately. This wrote no custody row: the asset stays at 0190 Pending inspection, returned and awaiting check and wipe."
      }),
      barResult: this.state.barResult,

      enforcementPaths: [
        { icon: "list_alt", name: "Request workflow", note: "0250 Executing calls the same custody transaction, so the request stops rather than the asset moving." },
        { icon: "admin_panel_settings", name: "Admin console", note: "An administrator override calls the same transaction. There is no privileged bypass to grant." },
        { icon: "qr_code_scanner", name: "Scan at the desk", note: "A scan-to-issue at the counter fails at the write, and the desk sees the reason on the record." },
        { icon: "upload", name: "Bulk import and API", note: "A bulk issue skips the barred rows and reports each skip with its reason. Nothing is written quietly." }
      ],

      holds: HOLDS,

      exceptions: EXCEPTIONS.map(e => ({
        ref: e.ref,
        stateWord: this.state.decided[e.ref] || "0225 Security approval pending",
        tone: "neutral",
        riskClass: e.riskClass,
        body: e.body,
        chain: e.chain,
        onAllow: () => this.setState(s => ({ decided: Object.assign({}, s.decided, { [e.ref]: "Exception allowed, request returns to 0250 Executing" }) })),
        onRefuse: () => this.setState(s => ({ decided: Object.assign({}, s.decided, { [e.ref]: "0280 Rejected by security" }) }))
      })),

      verdicts: VERDICTS.map(v => ({
        asset: v.asset,
        word: v.word,
        tone: VERDICT_TONE[v.key],
        recorded: v.recorded,
        basis: v.basis,
        staleness: v.staleness,
        history: v.history
      })),

      gates: GATES,

      evidence: EVIDENCE.map(e => ({
        asset: e.asset,
        word: e.word,
        tone: EVIDENCE_TONE[e.key],
        detail: e.detail,
        meta: e.meta
      })),

      incidents: INCIDENTS.map(i => ({
        asset: i.asset,
        kind: i.kind,
        recordWord: i.recordWord,
        recordTone: INCIDENT_TONE[i.recordKey],
        investigationWord: i.investigationWord,
        body: i.body,
        meta: i.meta
      })),

      watchlist: WATCH.map(w => ({
        person: w.person,
        role: w.role,
        asset: w.asset,
        exit: w.exit,
        days: w.days,
        deadline: w.deadline,
        wipe: w.wipe,
        clockWord: w.clockWord,
        tone: WATCH_TONE[w.key]
      })),

      onForce: () => this.setState({ forceResult: "Request raised at 0210 Submitted against ORG-HYD-LT-03918, holder Priyanka Nair. Trigger field unset, NEEDS_LIVE_WIRE. No custody row, no purchase order and no committed spend were written by this action." }),
      forceResult: this.state.forceResult || "This action writes one request at 0210 Submitted and nothing else. Security never issues a machine and never commits spend.",

      definitions: [
        { term: "Bar from re-issue", definition: "A security event that refuses any custody write which would put the asset into somebody's hands again. Checked inside the custody transaction, so the request workflow, the admin console, a scan at the desk and a bulk import all fail identically. A bar is a decision, so it is grey with its word and never red." },
        { term: "Suspension", definition: "A security event on an asset or on a person record. Nothing can be issued to a suspended person and nothing can be assigned from a suspended asset while the suspension holds. Also a decision, so also grey." },
        { term: "Lift", definition: "A superseding event that ends a bar or a suspension. The original event stays in the log for ever and is never edited or deleted." },
        { term: "Forced replacement", definition: "Security compels the question, never the purchase. The action raises one request at 0210 Submitted and writes nothing else: no custody row, no purchase order, no committed spend. The request then walks the normal chain, 0220 Manager approval pending, 0225 Security approval pending, 0230 Pool check, 0240 Finance approval pending." },
        { term: "Trigger mapping, open", definition: "The request trigger vocabulary is closed at five values held by flow 02. Which of the five a security-forced replacement maps to is not decided, so the raised request carries the trigger field unset and marked NEEDS_LIVE_WIRE, set in the LLD. Naming a value here, or adding a sixth, would break the closed vocabulary." },
        { term: "Policy exception", definition: "A risk decision that security owns rather than a budget decision a manager owns: a below-bar machine issued deliberately, or a barred asset being re-issued. The engine raises the exception at 0225 Security approval pending. A manager never declares one." },
        { term: "Below bar", definition: "A machine under the minimum specification. Being old or low spec is a fact and not a fault, so it is grey with its word. Issuing one deliberately is still a risk decision and needs a security exception." },
        { term: "Security compatibility verdict", definition: "An append-only event recorded by a named person with a basis and a date, latest event winning. Never a column on the asset row. The verdict table also lists assets at the data gate that carry no verdict event, marked not assessed with no basis and no age, so an unassessed asset is visible rather than silently absent. The rule that decides compatible is not yet defined: it is a security-team judgement, not a computation, so no score, threshold or engine is shown." },
        { term: "Staleness", definition: "The age of the reading the verdict was based on. A config reading is point in time, and presenting it as current is the lie this surface exists to avoid. A reading older than the 45 day review interval is called stale in words. An asset with no verdict event has no reading and therefore no age." },
        { term: "Wipe evidence verification", definition: "A security read of the wipe certificate against the asset serial and the run date. Accepted, awaiting verification, or rejected. Rejected is red, because somebody has to obtain correct evidence. Awaiting is grey, because waiting is not a fault." },
        { term: "The disposal gate, three rules", definition: "No wipe before backup is confirmed. No re-issue before the wipe is verified. No disposal before the evidence exists. Each rule is enforced inside the transaction that would write the next step, not by hiding a button. Disposal is flow 05 and its state integers are NEEDS_LIVE_WIRE, set in the LLD." },
        { term: "Missing is never closeable", definition: "Closing the investigation is not closing the record. A lost or stolen asset record stays open until wipe evidence and disposal evidence both exist. No close control for a missing record exists on this screen or on any path from it." },
        { term: "Evidence deadline", definition: "The date by which wipe evidence must exist on a loss or theft incident. Past the deadline the record is red, because somebody has to act. Inside the deadline it is grey, and an incident whose search has not happened carries no missing count." },
        { term: "Exit recovery watchlist", definition: "Every holding still in custody state 0180 Pending retrieval, offboarding and not yet recovered, for a person the people feed marks as a leaver, with the exit date, the days open and the wipe evidence still outstanding. Security watches this list. The custody write that recovers the asset belongs to the IT asset desk." },
        { term: "Recovery deadline", definition: "Exit date plus the recovery window for the holding class. Past it, the clock is overdue and red. Inside it, the row is grey with its word and carries no overdue age." },
        { term: "Custody state 0180 Pending retrieval", definition: "Four digits always: 01 is the custody flow, 80 is Pending retrieval. Nothing on the watchlist is in 0140 Loaner pool, because 0140 is where a loaner sits while nobody holds it and every row here is person held. A loan and a permanent issue both land in 0120 Issued to person, so state alone never tells them apart: the movement kind on the movement row does." },
        { term: "Append-only event", definition: "Every decision on this screen is a new row. Corrections are superseding rows, renewals are new period records, and the movement log is never deleted." },
        { term: "Tone by explicit key", definition: "Colour on this screen comes from an explicit key on the row, mapped in one table. No colour is decided by matching part of a word, because a negated word contains the word it negates: not compatible contains compatible, unverified contains verified." },
        { term: "Slice and as-at date", definition: "The filter a view shows and the moment it was read. Every count on this screen names its own denominator, and no fleet total is printed, because the fleet count is unverified until a reconciliation drive closes." }
      ],
      definitionsNotes: "Red appears on four rows in three kinds on this screen and nowhere else: two overdue recovery clocks on the exit recovery watchlist, one rejected wipe verification at the data gate, and one loss incident past its evidence deadline. Bars, suspensions, refusals and rejected requests are decisions, so they are grey with their words. Pending, in review and awaiting evidence inside the deadline are waiting, so they are grey too. Below bar and not compatible are facts, so they are grey as well. Orange appears only on the two actions this screen asks of you.",
      definitionsSources: "Security event log, custody movement log, people feed, mobile device management console, wipe certificate store, request flow 02 queue. As at 23 August 2026, 09:40 IST."
    };
  }
}

export default S14SecurityConsole
