// GENERATED from "S28 People Register.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S28 People Register"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Breadcrumbs, Button, Card, DataTable, DefinitionsPanel, ExportMenu, Input, NavRail, Tabs, ThemeToggle
import './S28PeopleRegister.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "showProvisionalPopulation": true,
  "showReconciliationQueue": true,
  "profileValidityMonths": 12,
  "movementRowsShown": 4
}

const DS = () => window.NorthstarOpsDesignSystem_7cbced;
const h = (...a) => React.createElement(...a);
const OUTLINE = { border: "1px solid var(--border-strong)", background: "transparent", color: "var(--text-heading)" };

const rupee = paise => "\u20B9" + Math.round(paise / 100).toLocaleString("en-IN");

const PEOPLE = [
  {
    id: "ananya", name: "Ananya Deshpande", origin: "hr", employeeId: "ORG-4471",
    role: "Senior lab systems analyst", team: "Diagnostics platform", location: "Bengaluru",
    manager: "Rajeev Nair", email: "staff16@ops.example.org",
    stateKind: "active", stateWord: "Active", reach: "reachable",
    reachWord: "Reachable, work email and Slack confirmed 22 August 2026",
    identityLine: "Senior lab systems analyst, Diagnostics platform, Bengaluru. Employee ID ORG-4471. Manager Rajeev Nair.",
    movedTeam: true,
    profile: {
      basisWord: "Basis: evidenced", validity: "current",
      validityWord: "Within validity window", established: "12 February 2026",
      validated: "3 June 2026", classifier: "Dr Vikram Salvi, head of diagnostics platform",
      detail: "Heavy analysis workload evidenced from 6 weeks of build and query telemetry."
    },
    holdings: [
      { model: "MacBook Pro 14, M3 Pro", serial: "C0000000000", year: "2024", ram: "18 GB", storage: "512 GB", belowBar: false, code: "0120", codeWord: "Issued to person", kind: "Permanent issue", kindNote: "Issued 14 February 2026. No return-by date, because a permanent issue has none.", tag: "ORG-HW-02914" },
      { model: "Dell Latitude 5450", serial: "8QF7ZK3", year: "2023", ram: "16 GB", storage: "512 GB", belowBar: false, code: "0120", codeWord: "Issued to person", kind: "Loan", kindNote: "Return by 5 September 2026, read from the movement row that moved it into 0120. A loaner in a person's hands is 0120, never 0140.", tag: "ORG-HW-03310" }
    ],
    access: [
      { name: "Google Workspace, business standard", kind: "Seat", state: "Active", note: "Seat pooled on the software register, counted there and not here." },
      { name: "Lab results console, analyst role", kind: "Access grant", state: "Active", note: "Granted 14 February 2026 by Rajeev Nair." },
      { name: "Zoho Desk, agent", kind: "Seat", state: "Active", note: "Reassigned from the old team's pool on 1 May 2026." }
    ],
    movements: [
      { when: "1 May 2026", what: "Team change", detail: "Lab operations to Diagnostics platform. Cost booked to Lab operations before this date stays there.", actor: "hrms sync" },
      { when: "22 April 2026", what: "Loan out", detail: "Dell Latitude 5450 moved into 0120 Issued to person, movement kind Loan, return by 5 September 2026.", actor: "Priya Menon" },
      { when: "14 February 2026", what: "Permanent issue", detail: "MacBook Pro 14 moved into 0120 Issued to person from 0110 Available, central stock.", actor: "Priya Menon" },
      { when: "12 February 2026", what: "Work profile established", detail: "Basis evidenced, classified by Dr Vikram Salvi.", actor: "Dr Vikram Salvi" }
    ],
    cost: {
      periods: [
        { label: "Booked to Lab operations, Bengaluru, 1 February 2026 to 30 April 2026", actual: 1840000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders in that period: none." },
        { label: "Booked to Diagnostics platform, Bengaluru, from 1 May 2026 to 31 July 2026", actual: 2260000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders: " + rupee(890000) + ", shown separately and never added to actual." }
      ],
      note: "Two figures, two teams, never one number. Cost already booked to Lab operations stays booked there, and nothing is re-attributed backwards on a team change."
    },
    exit: null
  },
  {
    id: "priya", name: "Priya Menon", origin: "hr", employeeId: "ORG-3082",
    role: "IT operations lead", team: "IT operations", location: "Bengaluru",
    manager: "Sandeep Verma", email: "staff17@ops.example.org",
    stateKind: "active", stateWord: "Active", reach: "reachable",
    reachWord: "Reachable, work email and Slack confirmed 23 August 2026",
    identityLine: "IT operations lead, IT operations, Bengaluru. Employee ID ORG-3082. Manager Sandeep Verma.",
    movedTeam: false,
    profile: {
      basisWord: "Basis: declared", validity: "stale",
      validityWord: "Stale, past its validity window", established: "4 April 2025",
      validated: "20 June 2025", classifier: "Sandeep Verma, director of IT",
      detail: "Declared by the classifying department head, never evidenced from telemetry."
    },
    holdings: [
      { model: "Lenovo ThinkPad E14, gen 3", serial: "PF2XR9QK", year: "2020", ram: "8 GB", storage: "256 GB", belowBar: true, code: "0120", codeWord: "Issued to person", kind: "Permanent issue", kindNote: "Issued 4 April 2025.", tag: "ORG-HW-01188" }
    ],
    access: [
      { name: "Asset management console, administrator", kind: "Access grant", state: "Active", note: "Granted 4 April 2025 by Sandeep Verma." },
      { name: "Google Workspace, business standard", kind: "Seat", state: "Active", note: "Seat pooled on the software register." }
    ],
    movements: [
      { when: "4 April 2025", what: "Permanent issue", detail: "Lenovo ThinkPad E14 moved into 0120 Issued to person from 0110 Available, central stock.", actor: "Sandeep Verma" },
      { when: "4 April 2025", what: "Work profile established", detail: "Basis declared, classified by Sandeep Verma.", actor: "Sandeep Verma" }
    ],
    cost: {
      periods: [
        { label: "Booked to IT operations, Bengaluru, 1 May 2026 to 31 July 2026", actual: 940000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders: none." }
      ],
      note: "One team for the whole window, so there is nothing to split."
    },
    exit: null
  },
  {
    id: "farhan", name: "SystemsOwner", origin: "hr", employeeId: "ORG-4109",
    role: "Field logistics coordinator", team: "Logistics", location: "Noida",
    manager: "Ritu Saxena", email: "staff18@ops.example.org",
    stateKind: "leave", stateWord: "On long leave", reach: "waiting",
    reachWord: "Reachability not confirmed, on long leave",
    identityLine: "Field logistics coordinator, Logistics, Noida. Employee ID ORG-4109. Manager Ritu Saxena.",
    movedTeam: false,
    protection: "Long leave protection until 12 October 2026. Holdings are not reclaimed and no exit proposal is raised while protection holds.",
    profile: {
      basisWord: "Basis: declared", validity: "current",
      validityWord: "Within validity window", established: "18 January 2026",
      validated: "2 July 2026", classifier: "Ritu Saxena, head of logistics",
      detail: "Declared by the classifying department head at the annual review."
    },
    holdings: [
      { model: "HP ProBook 450 G9", serial: "5CD2148XYZ", year: "2022", ram: "16 GB", storage: "512 GB", belowBar: false, code: "0120", codeWord: "Issued to person", kind: "Permanent issue", kindNote: "Issued 18 January 2026. Retained under long leave protection.", tag: "ORG-HW-02455" }
    ],
    access: [
      { name: "Logistics routing app", kind: "Access grant", state: "Suspended for the leave period", note: "Suspension is a decision recorded on 14 June 2026, reversed on return." }
    ],
    movements: [
      { when: "14 June 2026", what: "Long leave protection applied", detail: "Holdings stay in 0120 Issued to person. No retrieval is proposed until 12 October 2026.", actor: "Ritu Saxena" },
      { when: "18 January 2026", what: "Permanent issue", detail: "HP ProBook 450 G9 moved into 0120 Issued to person from 0110 Available, central stock.", actor: "Priya Menon" }
    ],
    cost: {
      periods: [
        { label: "Booked to Logistics, Noida, 1 May 2026 to 31 July 2026", actual: 720000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders: none." }
      ],
      note: "Long leave does not move the booking. The cost stays with Logistics."
    },
    exit: null
  },
  {
    id: "sneha", name: "Sneha Kulkarni", origin: "hr", employeeId: "ORG-3877",
    role: "Phlebotomy supervisor", team: "Collections", location: "Hyderabad",
    manager: "Deepa Krishnan", email: "staff19@ops.example.org",
    stateKind: "offboarding", stateWord: "Offboarding", reach: "reachable",
    reachWord: "Reachable, work email confirmed 21 August 2026",
    identityLine: "Phlebotomy supervisor, Collections, Hyderabad. Employee ID ORG-3877. Manager Deepa Krishnan. Last working day 5 September 2026.",
    movedTeam: false,
    profile: {
      basisWord: "Basis: evidenced", validity: "current",
      validityWord: "Within validity window", established: "9 March 2026",
      validated: "9 March 2026", classifier: "Deepa Krishnan, head of collections",
      detail: "Evidenced from collection route and device usage over 5 weeks."
    },
    holdings: [
      { model: "Samsung Galaxy Tab A9", serial: "R52X30KQPL", year: "2023", ram: "8 GB", storage: "128 GB", belowBar: false, code: "0180", codeWord: "Pending retrieval", kind: "Retrieval opened", kindNote: "Offboarding and not yet recovered. Waiting on the courier pickup booked for 28 August 2026.", tag: "ORG-HW-02761" },
      { model: "Acer Aspire 3", serial: "NXA1M2S001", year: "2019", ram: "8 GB", storage: "256 GB", belowBar: true, code: "0120", codeWord: "Issued to person", kind: "Permanent issue", kindNote: "Issued 9 March 2026. Still in her hands, retrieval not yet opened on this unit.", tag: "ORG-HW-00932" }
    ],
    access: [
      { name: "Collections roster", kind: "Access grant", state: "Active", note: "Proposed for revocation on the last working day, not revoked yet." },
      { name: "Google Workspace, business standard", kind: "Seat", state: "Active", note: "Seat proposed for reclaim. A reclaimed seat can be handed back." }
    ],
    movements: [
      { when: "19 August 2026", what: "Leaver signal received", detail: "hrms recorded a resignation with last working day 5 September 2026. An exit proposal was raised, nothing was executed.", actor: "hrms sync" },
      { when: "19 August 2026", what: "Retrieval opened", detail: "Samsung Galaxy Tab A9 moved into 0180 Pending retrieval from 0120 Issued to person.", actor: "Priya Menon" },
      { when: "9 March 2026", what: "Permanent issue", detail: "Acer Aspire 3 moved into 0120 Issued to person from 0110 Available, central stock.", actor: "Priya Menon" }
    ],
    cost: {
      periods: [
        { label: "Booked to Collections, Hyderabad, 1 May 2026 to 31 July 2026", actual: 610000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders: none." }
      ],
      note: "Bookings continue to Collections until the leaver event is executed."
    },
    exit: {
      signal: "Leaver signal received 19 August 2026, last working day 5 September 2026.",
      steps: [
        { what: "Reclaim the Google Workspace seat", why: "The seat returns to the pool on the software register and can be handed back if the leaving date moves.", reversibility: "Reversible" },
        { what: "Revoke the collections roster grant", why: "Access is removed on the last working day and can be re-granted by the same approver.", reversibility: "Reversible" },
        { what: "Wipe the Acer Aspire 3 after inspection", why: "Held until the unit reaches 0190 Pending inspection and the data gate signs off. A wiped laptop cannot be un-wiped, so this waits for a human.", reversibility: "Irreversible, held" }
      ],
      note: "This is a proposal, not an execution. The reversible steps can be accepted now. The irreversible step stays held until inspection is done, which is why nothing here is drawn as an issue."
    }
  },
  {
    id: "manish", name: "Manish Tiwari", origin: "sponsored", employeeId: null,
    role: "Integration contractor", team: "Diagnostics platform", location: "Bengaluru",
    manager: "Priya Menon", email: "manish.tiwari@contractor.ops.example.org",
    vendor: "Meridian Technologies India Pvt Ltd",
    sponsor: "Priya Menon, IT operations lead",
    endDate: "31 July 2026", endPassed: true, holdingsOut: true,
    stateKind: "past_end", stateWord: "Past end date, laptop still held", reach: "reachable",
    reachWord: "Reachable, contractor email confirmed 20 August 2026",
    identityLine: "Integration contractor via Meridian Technologies India Pvt Ltd, Diagnostics platform, Bengaluru. Sponsored, so there is no employee ID.",
    movedTeam: false,
    profile: {
      basisWord: "Basis: declared", validity: "current",
      validityWord: "Within validity window", established: "2 February 2026",
      validated: "2 February 2026", classifier: "Priya Menon, IT operations lead",
      detail: "Declared by the sponsor at onboarding. No telemetry basis was gathered."
    },
    holdings: [
      { model: "Dell Latitude 7440", serial: "9HKP2M4", year: "2024", ram: "16 GB", storage: "512 GB", belowBar: false, code: "0120", codeWord: "Issued to person", kind: "Permanent issue", kindNote: "Issued 2 February 2026. The end date has passed and this unit is still in 0120, which is the issue.", tag: "ORG-HW-03072" }
    ],
    access: [
      { name: "Integration sandbox", kind: "Access grant", state: "Active", note: "Still live after the end date. Somebody has to revoke it." }
    ],
    movements: [
      { when: "2 February 2026", what: "Permanent issue", detail: "Dell Latitude 7440 moved into 0120 Issued to person from 0110 Available, central stock.", actor: "Priya Menon" },
      { when: "2 February 2026", what: "Sponsored record created", detail: "Every attribute typed here by the sponsor. hrms cannot see this person, so no feed will ever update or close this record.", actor: "Priya Menon" }
    ],
    cost: {
      periods: [
        { label: "Booked to Diagnostics platform, Bengaluru, 1 May 2026 to 31 July 2026", actual: 1120000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders: none." }
      ],
      note: "Billing continues while the holding is open, which is why the money is what makes somebody act."
    },
    exit: null
  },
  {
    id: "karthik", name: "Karthik Subramanian", origin: "sponsored", employeeId: null,
    role: "Vendor field engineer", team: "Lab operations", location: "Hyderabad",
    manager: "Arvind Rao", email: "karthik.s@vendor.ops.example.org",
    vendor: "Deccan Labcare Services",
    sponsor: "Arvind Rao, service manager",
    endDate: "12 August 2026", endPassed: true, holdingsOut: false,
    stateKind: "past_end", stateWord: "Past end date, access still live", reach: "waiting",
    reachWord: "Reachability not confirmed, vendor channel not verified",
    identityLine: "Vendor field engineer via Deccan Labcare Services, Lab operations, Hyderabad. Sponsored, so there is no employee ID.",
    movedTeam: false,
    profile: {
      basisWord: "Basis: declared", validity: "current",
      validityWord: "Within validity window", established: "6 May 2026",
      validated: "6 May 2026", classifier: "Arvind Rao, service manager",
      detail: "Declared by the sponsor at onboarding."
    },
    holdings: [],
    access: [
      { name: "Lab printer maintenance console", kind: "Access grant", state: "Active", note: "Live after the end date of 12 August 2026. This is the issue on this record." }
    ],
    movements: [
      { when: "6 May 2026", what: "Sponsored record created", detail: "Attributes typed here by the sponsor, with a mandatory end date of 12 August 2026.", actor: "Arvind Rao" },
      { when: "6 May 2026", what: "Access granted", detail: "Lab printer maintenance console, granted by Arvind Rao.", actor: "Arvind Rao" }
    ],
    cost: {
      periods: [
        { label: "Booked to Lab operations, Hyderabad, 1 May 2026 to 31 July 2026", actual: 180000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders: none." }
      ],
      note: "No hardware holding, so the only cost is the access seat billed with the AMC."
    },
    exit: null
  },
  {
    id: "reshma", name: "Reshma Pillai", origin: "sponsored", employeeId: null,
    role: "Data intern", team: "Insight", location: "Bengaluru",
    manager: "Deepa Krishnan", email: "reshma.pillai@intern.ops.example.org",
    vendor: "Not applicable, direct intern",
    sponsor: "Deepa Krishnan, head of collections",
    endDate: "30 September 2026", endPassed: false, holdingsOut: true,
    stateKind: "active", stateWord: "Active, ends 30 September 2026", reach: "reachable",
    reachWord: "Reachable, intern email confirmed 22 August 2026",
    identityLine: "Data intern, Insight, Bengaluru. Sponsored, so there is no employee ID. End date 30 September 2026.",
    movedTeam: false,
    profile: {
      basisWord: "Basis: declared", validity: "current",
      validityWord: "Within validity window", established: "1 July 2026",
      validated: "1 July 2026", classifier: "Deepa Krishnan, head of collections",
      detail: "Declared by the sponsor at onboarding."
    },
    holdings: [
      { model: "Lenovo ThinkPad L14, gen 1", serial: "PC1J8KZ2", year: "2019", ram: "8 GB", storage: "256 GB", belowBar: true, code: "0120", codeWord: "Issued to person", kind: "Permanent issue", kindNote: "Issued 1 July 2026 from central stock. Below the bar is a fact, not a fault.", tag: "ORG-HW-00874" }
    ],
    access: [
      { name: "Insight read-only workspace", kind: "Access grant", state: "Active", note: "Expires with the end date, recorded at onboarding." }
    ],
    movements: [
      { when: "1 July 2026", what: "Permanent issue", detail: "Lenovo ThinkPad L14 moved into 0120 Issued to person from 0110 Available, central stock.", actor: "Priya Menon" },
      { when: "1 July 2026", what: "Sponsored record created", detail: "Attributes typed here by the sponsor, with a mandatory end date. No feed will fire the leaver event.", actor: "Deepa Krishnan" }
    ],
    cost: {
      periods: [
        { label: "Booked to Insight, Bengaluru, 1 July 2026 to 31 July 2026", actual: 240000, actualNote: "actual, closed bills", committed: "Committed on open purchase orders: none." }
      ],
      note: "One month of bookings so far, because the record starts on 1 July 2026."
    },
    exit: null
  },
  {
    id: "aditya", name: "Aditya Menon", origin: "provisional", employeeId: null,
    role: "Lab technician II", level: "L2", team: "Typed on the request, not register truth",
    location: "Hyderabad", manager: "Deepa Krishnan", email: null,
    startDate: "1 September 2026", request: "REQ-2026-00417", requestState: "0250 Executing",
    stateKind: "provisional", stateWord: "Provisional joiner", reach: "waiting",
    reachWord: "Not reachable yet, no company channel exists before day one",
    identityLine: "Lab technician II, level L2, Hyderabad. Start date 1 September 2026. Raised on REQ-2026-00417 by Deepa Krishnan.",
    movedTeam: false,
    matchPending: true,
    profile: null,
    holdings: [
      { model: "MacBook Air 13, M2", serial: "FVFXK09DQ6L4", year: "2025", ram: "16 GB", storage: "256 GB", belowBar: false, code: "0160", codeWord: "Reserved for an upcoming hire", kind: "Reservation", kindNote: "Reserved on 14 August 2026 against REQ-2026-00417. Nobody holds it, so it is not in 0120.", tag: "ORG-HW-03418" }
    ],
    access: [],
    movements: [
      { when: "14 August 2026", what: "Reservation", detail: "MacBook Air 13 moved into 0160 Reserved for an upcoming hire from 0110 Available, central stock.", actor: "Deepa Krishnan" },
      { when: "14 August 2026", what: "Provisional record created", detail: "Only what was typed on the request: name, start date, role, level, location and hiring manager. This is not register truth.", actor: "Deepa Krishnan" }
    ],
    cost: {
      periods: [],
      note: "No bill has been raised against this person, so there is no booked cost. A figure here would invent work that has not happened."
    },
    exit: null
  },
  {
    id: "nivedita", name: "Nivedita Rao", origin: "provisional", employeeId: null,
    role: "Collections executive", level: "L1", team: "Typed on the request, not register truth",
    location: "Bengaluru", manager: "Rajeev Nair", email: null,
    startDate: "15 September 2026", request: "REQ-2026-00431", requestState: "0240 Finance approval pending",
    stateKind: "provisional", stateWord: "Provisional joiner", reach: "waiting",
    reachWord: "Not reachable yet, no company channel exists before day one",
    identityLine: "Collections executive, level L1, Bengaluru. Start date 15 September 2026. Raised on REQ-2026-00431 by Rajeev Nair.",
    movedTeam: false,
    matchPending: false,
    profile: null,
    holdings: [],
    access: [],
    movements: [
      { when: "18 August 2026", what: "Provisional record created", detail: "Only what was typed on the request: name, start date, role, level, location and hiring manager.", actor: "Rajeev Nair" }
    ],
    cost: {
      periods: [],
      note: "No bill has been raised against this person, so there is no booked cost."
    },
    exit: null
  }
];

const ORIGIN_WORD = { hr: "HR origin, hrms", sponsored: "Sponsored", provisional: "Provisional joiner" };

class S28PeopleRegister extends DCLogic {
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
                    <__DS.NavRail groups={R(v," railGroups ")} active={"people"} onSelect={R(v," onRailSelect ")} />
                  </div>
                  {"\n        "}
                  <div className="sc-host-x" style={{"width":"100%"}}>
                    <__DS.NavRail groups={R(v," govGroups ")} onSelect={R(v," onRailSelect ")} />
                  </div>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <main data-screen-label={"People register and person detail"} style={{"flex":"1 1 auto","minWidth":"0","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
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
                        {"People register and person detail"}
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
                        <__DS.Button variant={"secondary"} icon={"person_add"}>
                          {"Sponsor a person"}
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
                      <__DS.Alert tone={"danger"} title={"2 sponsored people are past their end date with holdings or live access"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <span style={{"textWrap":"pretty"}}>
                            {"Manish Tiwari ended 31 July 2026 and still holds a laptop in 0120 Issued to person. Karthik Subramanian ended 12 August 2026 and still has a live access grant. No feed fires a sponsored leaver event, so nothing will happen until somebody fires it by hand."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"} icon={"logout"}>
                                {"Fire the leaver event by hand"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} icon={"filter_alt"}>
                                {"Show the 2 people"}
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
                        <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                            {"THE THREE POPULATIONS IN THIS SLICE"}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        {Arr(R(v," populationLines ")).map((__it, __i) => { const v13 = { ...v, "pop": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n              "}
                            <div style={{"display":"grid","gridTemplateColumns":"26px 1fr auto","gap":"var(--space-md)","alignItems":"start","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                              {"\n                "}
                              <span style={S(R(v13," pop.markerStyle "))} />
                              {"\n                "}
                              <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                                {"\n                  "}
                                <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                                  {T(v13," pop.name ")}
                                </span>
                                {"\n                  "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                  {T(v13," pop.detail ")}
                                </span>
                                {"\n                "}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v13," pop.count ")}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </React.Fragment>
                        ) })}
                        {"\n            "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                          {"Counts are rows in this slice, not a headcount and not a fleet total."}
                        </span>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  {R(v," showQueue ") ? (<>
                    {"\n          "}
                    <section>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"Reconciliation queue, provisional joiner to hrms record"} subtitle={"A match is made on employee ID and confirmed by a human. Nothing is ever matched automatically on a name."}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.DataTable columns={R(v," queueColumns ")} rows={R(v," queueRows ")} caption={R(v," queueCaption ")} />
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","padding":"var(--space-lg)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-card)","minWidth":"0"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                              {"WHAT HAPPENS WHEN A HUMAN CONFIRMS THE MATCH"}
                            </span>
                            {"\n                "}
                            {Arr(R(v," confirmEffects ")).map((__it, __i) => { const v15 = { ...v, "line": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                  {T(v15," line ")}
                                </span>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Confirming a match is a decision, so it is recorded with the person who made it. Declining one is also a decision, not a fault, and the provisional record simply stays provisional."}
                            </span>
                            {"\n              "}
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
                      <__DS.Card flush={R(v," true ")}>
                        {"\n            "}
                        <div style={{"padding":"var(--space-xl) var(--space-xl) 0","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                            {"\n                "}
                            <div style={{"minWidth":"0"}}>
                              {"\n                  "}
                              <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                                {"People register"}
                              </h3>
                              {"\n                  "}
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0","textWrap":"pretty"}}>
                                {T(v," registerCaption ")}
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
                            <__DS.Tabs tabs={R(v," popTabs ")} active={R(v," activeTab ")} onSelect={R(v," onTabSelect ")} />
                          </div>
                          {"\n            "}
                        </div>
                        {"\n            "}
                        <div style={{"padding":"var(--space-md) var(--space-xl) var(--space-xl)"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.DataTable columns={R(v," registerColumns ")} rows={R(v," registerRows ")} zebra={R(v," true ")} />
                          </div>
                          {"\n              "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"var(--space-md) 0 0","maxWidth":"90ch","textWrap":"pretty"}}>
                            {"A person record is not one of the six numbered places, 01 custody to 06 reconciliation drive, so a person state has no four-digit code: NEEDS_LIVE_WIRE, the integers for this lifecycle are set in the LLD. Custody codes on holdings are printed in full, for example 0120 Issued to person. On long leave, offboarding and provisional are waiting, so they are grey with their word. Red appears only where a sponsored end date has passed and holdings or access are still live."}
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
                              {"SELECTED PERSON"}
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
                              <div className="sc-host-x" style={HostStyle(R(v," sel.originStyle "))}>
                                <__DS.Badge tone={R(v," sel.originTone ")}>
                                  {T(v," sel.originWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <div className="sc-host-x" style={HostStyle(R(v," sel.stateStyle "))}>
                                <__DS.Badge tone={R(v," sel.stateTone ")}>
                                  {T(v," sel.stateWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={R(v," sel.reachTone ")}>
                                  {T(v," sel.reachWord ")}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v," sel.stateCodeNote ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","flex":"0 0 auto"}}>
                            {"\n                "}
                            {R(v," sel.showManualLeaver ") ? (<>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"logout"}>
                                  {"Fire the leaver event by hand"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n                "}
                            {R(v," sel.showRevalidate ") ? (<>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"fact_check"}>
                                  {"Revalidate the work profile"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </>) : null}
                            {"\n                "}
                            {R(v," sel.showConfirmMatch ") ? (<>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"primary"} icon={"how_to_reg"}>
                                  {"Confirm the match on employee ID"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </>) : null}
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
                        {R(v," sel.showProvisionalNote ") ? (<>
                          {"\n              "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","margin":"0","padding":"var(--space-md) var(--space-lg)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-card)","textWrap":"pretty"}}>
                            {T(v," sel.provisionalNote ")}
                          </p>
                          {"\n            "}
                        </>) : null}
                        {"\n\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xl)","minWidth":"0"}}>
                          {"\n              "}
                          <div style={{"display":"contents"}}>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {T(v," sel.attrHeading ")}
                              </span>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.DataTable columns={R(v," attrColumns ")} rows={R(v," sel.attributes ")} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"WORK PROFILE"}
                              </span>
                              {"\n                  "}
                              {R(v," sel.profile.exists ") ? (<>
                                {"\n                    "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                                  {"\n                      "}
                                  <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                    {"\n                        "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.Badge tone={"neutral"}>
                                        {T(v," sel.profile.basisWord ")}
                                      </__DS.Badge>
                                    </div>
                                    {"\n                        "}
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.Badge tone={R(v," sel.profile.validityTone ")}>
                                        {T(v," sel.profile.validityWord ")}
                                      </__DS.Badge>
                                    </div>
                                    {"\n                      "}
                                  </div>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                    {T(v," sel.profile.line ")}
                                  </span>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v," sel.profile.note ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </>) : null}
                              {"\n                  "}
                              {R(v," sel.profile.absent ") ? (<>
                                {"\n                    "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Badge tone={"neutral"}>
                                      {"No work profile yet"}
                                    </__DS.Badge>
                                  </div>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                    {T(v," sel.profile.absentReason ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </>) : null}
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"COST FOLLOWS THE PERSON"}
                              </span>
                              {"\n                  "}
                              {Arr(R(v," sel.cost.periods ")).map((__it, __i) => { const v16 = { ...v, "period": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v16," period.label ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                      {"\n                        "}
                                      <span style={{"font":"var(--font-weight-bold) var(--text-md)/1.25 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," period.actual ")}
                                      </span>
                                      {"\n                        "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," period.actualNote ")}
                                      </span>
                                      {"\n                      "}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                      {T(v16," period.committed ")}
                                    </span>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v," sel.cost.note ")}
                              </span>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"secondary"} size={"sm"} icon={"receipt_long"}>
                                  {"Open the booking rows"}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"contents"}}>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"HARDWARE HOLDINGS"}
                              </span>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.DataTable columns={R(v," holdingColumns ")} rows={R(v," sel.holdings ")} caption={R(v," sel.holdingCaption ")} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"ACCESS GRANTS AND SEATS"}
                              </span>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.DataTable columns={R(v," accessColumns ")} rows={R(v," sel.access ")} caption={R(v," sel.accessCaption ")} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)"}}>
                                {"MOVEMENT HISTORY, APPEND ONLY"}
                              </span>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.DataTable columns={R(v," movementColumns ")} rows={R(v," sel.movements ")} caption={R(v," sel.movementCaption ")} />
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            {R(v," sel.exit.exists ") ? (<>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","padding":"var(--space-lg)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-card)","minWidth":"0"}}>
                                {"\n                    "}
                                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={HostStyle(R(v," outlineBadge "))}>
                                    <__DS.Badge tone={"neutral"}>
                                      {"EXIT PROPOSAL, NOT EXECUTED"}
                                    </__DS.Badge>
                                  </div>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v," sel.exit.signal ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                {Arr(R(v," sel.exit.steps ")).map((__it, __i) => { const v17 = { ...v, "step": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"grid","gridTemplateColumns":"1fr auto","gap":"var(--space-md)","alignItems":"start","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                                      {"\n                        "}
                                      <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                                        {"\n                          "}
                                        <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.25 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                          {T(v17," step.what ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                          {T(v17," step.why ")}
                                        </span>
                                        {"\n                        "}
                                      </span>
                                      {"\n                        "}
                                      <div className="sc-host-x" style={{ display: "contents" }}>
                                        <__DS.Badge tone={"neutral"}>
                                          {T(v17," step.reversibility ")}
                                        </__DS.Badge>
                                      </div>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v," sel.exit.note ")}
                                </span>
                                {"\n                    "}
                                <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"primary"} size={"sm"} icon={"task_alt"}>
                                      {"Accept the reversible steps"}
                                    </__DS.Button>
                                  </div>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Button variant={"secondary"} size={"sm"} icon={"edit_note"}>
                                      {"Record a reason and hold"}
                                    </__DS.Button>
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

  state = { tab: "all", selectedId: "ananya" };

  originTone(origin) { return origin === "hr" ? "success" : "neutral"; }
  originStyle(origin) { return origin === "sponsored" ? OUTLINE : null; }

  stateTone(kind) {
    if (kind === "past_end") return "danger";
    if (kind === "active") return "success";
    return "neutral";
  }
  stateStyle(kind) { return kind === "offboarding" ? OUTLINE : null; }
  reachTone(reach) { return reach === "reachable" ? "success" : "neutral"; }

  marker(origin) {
    if (origin === "hr") {
      return { width: "26px", height: "26px", borderRadius: "50%", background: "var(--text-success)", display: "block" };
    }
    if (origin === "sponsored") {
      return { width: "26px", height: "26px", borderRadius: "var(--radius-sm)", border: "2px solid var(--border-strong)", display: "block" };
    }
    return { width: "26px", height: "26px", borderRadius: "var(--radius-sm)", border: "2px dashed var(--border-strong)", display: "block" };
  }

  attributesFor(p) {
    const rows = [];
    const src = p.origin === "hr"
      ? "hrms, read only"
      : p.origin === "sponsored"
        ? "Typed here by " + p.sponsor
        : "Typed on " + p.request + ", not register truth";

    if (p.origin === "provisional") {
      rows.push({ field: "Name", value: p.name, source: src });
      rows.push({ field: "Start date", value: p.startDate, source: src });
      rows.push({ field: "Role and level", value: p.role + ", level " + p.level, source: src });
      rows.push({ field: "Location", value: p.location, source: src });
      rows.push({ field: "Hiring manager", value: p.manager, source: src });
      rows.push({ field: "Company email", value: "Issued on day one", source: "Not captured here. IT provisions the address when the hrms record lands, and no personal address is asked for." });
      rows.push({ field: "Team", value: "Not established yet", source: "A team comes from hrms. Nothing has landed, so there is nothing to show." });
      rows.push({ field: "Request", value: p.request + ", " + p.requestState, source: "Request register" });
      return rows;
    }

    rows.push({ field: "Role", value: p.role, source: src });
    rows.push({ field: "Team", value: p.team, source: src });
    rows.push({ field: "Location", value: p.location, source: src });
    rows.push({ field: p.origin === "hr" ? "Manager" : "Reports to", value: p.manager, source: src });
    rows.push({ field: "Company email", value: p.email, source: src });
    if (p.origin === "hr") {
      rows.push({ field: "Employee ID", value: p.employeeId, source: "hrms, read only. This is the only key a reconciliation matches on." });
      if (p.protection) rows.push({ field: "Long leave protection", value: p.protection, source: "hrms, read only" });
    } else {
      rows.push({ field: "Employee ID", value: "None. hrms cannot see a sponsored person.", source: "Stated absence, not a blank field." });
      rows.push({ field: "Accountable sponsor", value: p.sponsor, source: "Typed here. A sponsored record cannot exist without a named sponsor." });
      rows.push({ field: "End date", value: p.endDate + (p.endPassed ? ", passed" : ""), source: "Typed here and mandatory. No feed will fire the leaver event, so it is fired by hand." });
      rows.push({ field: "Engaged through", value: p.vendor, source: "Typed here by the sponsor." });
    }
    return rows;
  }

  profileFor(p) {
    const months = this.props.profileValidityMonths != null ? this.props.profileValidityMonths : 12;
    if (!p.profile) {
      return {
        exists: false, absent: true,
        absentReason: "No work profile has been established, so there is nothing to validate and no basis to show. A profile is established after day one by the classifying department head."
      };
    }
    const stale = p.profile.validity === "stale";
    return {
      exists: true, absent: false,
      basisWord: p.profile.basisWord,
      validityWord: stale ? p.profile.validityWord + ", validated " + p.profile.validated : p.profile.validityWord,
      validityTone: stale ? "neutral" : "success",
      line: "Classified by " + p.profile.classifier + ". Established " + p.profile.established + ", last validated " + p.profile.validated + ".",
      note: stale
        ? "Past the " + months + " month validity window, so it is shown as stale and is not silently trusted. Being out of date is a fact, so it is grey, and the action to fix it is the PriorityPass above."
        : p.profile.detail + " Validity window " + months + " months from the last validation."
    };
  }

  costFor(p) {
    return {
      periods: p.cost.periods.map(x => ({
        label: x.label,
        actual: rupee(x.actual),
        actualNote: x.actualNote,
        committed: x.committed
      })),
      note: p.cost.note
    };
  }

  renderVals() {
    const D = DS();
    const tab = this.state.tab;
    const showProvisional = this.props.showProvisionalPopulation !== false;
    const pool = PEOPLE.filter(p => showProvisional || p.origin !== "provisional");
    const rowsForTab = tab === "all" ? pool : pool.filter(p => p.origin === tab);
    const sel = pool.find(p => p.id === this.state.selectedId) || pool[0];
    const moveRows = this.props.movementRowsShown != null ? this.props.movementRowsShown : 4;

    const identityLine = row => h("span", {
      style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums", textWrap: "pretty" }
    }, "Serial " + row.serial + " \u00B7 purchased " + row.year + " \u00B7 " + row.ram + " RAM \u00B7 " + row.storage + " storage" + (row.belowBar ? " \u00B7 below the minimum spec bar" : ""));

    const registerColumns = [
      {
        key: "name", label: "Person", min: 200, flex: 1.4,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.name),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, row.origin === "provisional"
            ? row.role + ", starts " + row.startDate
            : row.role + ", " + row.location),
          row.id === sel.id ? h(D.Tag, { icon: "arrow_downward" }, "Shown below") : null)
      },
      {
        key: "origin", label: "Origin", min: 132, flex: 0.9,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: this.originTone(row.origin), style: this.originStyle(row.origin) }, ORIGIN_WORD[row.origin]),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } },
            row.origin === "hr" ? "Attributes read only" : row.origin === "sponsored" ? "Attributes typed here" : "Not register truth"))
      },
      {
        key: "team", label: "Team and role source", min: 150, flex: 1.1,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", textWrap: "pretty" } }, row.origin === "provisional" ? "Not established yet" : row.team),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } },
            row.origin === "hr" ? "Source: hrms" : row.origin === "sponsored" ? "Source: " + row.sponsor : "Source: " + row.request))
      },
      {
        key: "stateWord", label: "State and notification reachability", min: 170, flex: 1.2,
        render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: this.stateTone(row.stateKind), style: this.stateStyle(row.stateKind) }, row.stateWord),
          row.stateKind === "past_end" ? h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Ended " + row.endDate + ". Leaver event fired by hand.") : null,
          row.protection ? h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Protected until 12 October 2026") : null,
          h(D.Badge, { tone: this.reachTone(row.reach) }, row.reachWord))
      },
      {
        key: "holdings", label: "Holdings and access", min: 130, flex: 1,
        render: (v, row) => {
          const hw = row.holdings.length;
          const ac = row.access.length;
          return h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } },
              hw === 0 ? "No hardware" : hw + (hw === 1 ? " hardware holding" : " hardware holdings")),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } },
              ac === 0 ? "No access grant or seat yet" : ac + (ac === 1 ? " grant or seat" : " grants and seats")));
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

    const queueRows = [
      {
        provisional: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Aditya Menon"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Provisional, raised on REQ-2026-00417. Starts 1 September 2026, Hyderabad.")),
        candidate: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums" } }, "hrms record ORG-4519"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Landed 21 August 2026. Employee ID present, so a match can be proposed.")),
        state: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Match proposed, awaiting confirmation"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Waiting on a human is not an issue, so this is grey.")),
        action: h("span", { style: { display: "flex", gap: "var(--space-sm)", flexWrap: "wrap", justifyContent: "flex-end" } },
          h(D.Button, { variant: "primary", size: "sm", icon: "how_to_reg" }, "Confirm on employee ID"),
          h(D.Button, { variant: "ghost", size: "sm" }, "Decline"))
      },
      {
        provisional: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)" } }, "Nivedita Rao"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Provisional, raised on REQ-2026-00431. Starts 15 September 2026, Bengaluru.")),
        candidate: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
          h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)" } }, "No candidate record"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Two hrms records share this name and neither carries an employee ID linked to this request. A name is never matched automatically, so nothing is proposed.")),
        state: h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
          h(D.Badge, { tone: "neutral" }, "Nothing to match yet"),
          h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "No match has been attempted, so there is no age and no failure count on this row.")),
        action: h("span", { style: { display: "flex", justifyContent: "flex-end" } },
          h(D.Button, { variant: "secondary", size: "sm", icon: "badge" }, "Search by employee ID"))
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
      crumbs: [{ label: "Home", href: "#home" }, { label: "People", href: "#people" }, { label: "People register" }],
      outlineBadge: OUTLINE,

      sliceLine: "Slice: all three populations, all cities, records with a live engagement or an open request. " + pool.length + " person records in this slice. Money figures cover closed bills, 1 May 2026 to 31 July 2026. As at 23 August 2026, 09:40 IST.",

      populationLines: [
        { name: "HR origin, from the hrms sync", detail: "Attributes are read only with hrms named on the field. IT never types a team.", count: pool.filter(p => p.origin === "hr").length, markerStyle: this.marker("hr") },
        { name: "Sponsored, invisible to hrms", detail: "Every attribute typed here, with a named sponsor, a mandatory end date and a leaver event fired by hand.", count: pool.filter(p => p.origin === "sponsored").length, markerStyle: this.marker("sponsored") },
        { name: "Provisional joiners, raised before the person exists", detail: "Only what was typed on the request. Not register truth, and they reconcile on employee ID with a human confirming.", count: pool.filter(p => p.origin === "provisional").length, markerStyle: this.marker("provisional") }
      ],

      showQueue: this.props.showReconciliationQueue !== false && showProvisional,
      queueColumns: [
        { key: "provisional", label: "Provisional record", min: 230, flex: 1.2 },
        { key: "candidate", label: "hrms candidate", min: 230, flex: 1.3 },
        { key: "state", label: "Match state", min: 200, flex: 1.1 },
        { key: "action", label: "Decision", min: 210, flex: 1, align: "right" }
      ],
      queueRows: queueRows,
      queueCaption: "2 provisional records in the queue as at 23 August 2026, 09:40 IST. A match is proposed only when an employee ID is present on both sides, and a person confirms it.",
      confirmEffects: [
        "The reserved MacBook Air 13 stays in 0160 Reserved for an upcoming hire and its reservation re-points at the confirmed person record, so nothing is released and nothing is re-picked.",
        "REQ-2026-00417 stays at 0250 Executing and keeps its history. The request is not restarted.",
        "The provisional record is superseded by the hrms record and kept as a row, never edited in place, so anything already attached still resolves.",
        "The append-only movement log gains a supersession row naming the person who confirmed the match. No movement row is deleted.",
        "The company email placeholder is replaced by the address hrms supplies, which is why this screen never asks anybody to type one."
      ],

      popTabs: [
        { id: "all", label: "All populations", count: pool.length },
        { id: "hr", label: "HR origin", count: pool.filter(p => p.origin === "hr").length },
        { id: "sponsored", label: "Sponsored", count: pool.filter(p => p.origin === "sponsored").length },
        { id: "provisional", label: "Provisional", count: pool.filter(p => p.origin === "provisional").length }
      ],
      activeTab: tab,
      onTabSelect: id => this.setState({ tab: id }),
      registerCaption: "Showing " + rowsForTab.length + " of " + pool.length + " person records in this slice, as at 23 August 2026, 09:40 IST.",
      registerColumns: registerColumns,
      registerRows: rowsForTab,

      attrColumns: [
        { key: "field", label: "Field", min: 130, flex: 0.7 },
        {
          key: "value", label: "Value", min: 190, flex: 1.1,
          render: v => h("span", { style: { font: "var(--type-body-sm)", color: "var(--text-heading)", textWrap: "pretty" } }, v)
        },
        {
          key: "source", label: "Source", min: 170, flex: 1,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
            sel.origin === "hr" && v.indexOf("hrms") === 0 ? h(D.Tag, { icon: "lock" }, "Read only") : null,
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, v))
        }
      ],

      holdingColumns: [
        {
          key: "model", label: "Hardware", min: 260, flex: 1.4,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.model),
            identityLine(row),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" } }, "Tag " + row.tag))
        },
        {
          key: "code", label: "Custody state", min: 165, flex: 0.9,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", alignItems: "flex-start", minWidth: 0 } },
            h(D.Badge, { tone: "neutral" }, row.code + " " + row.codeWord),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)", textWrap: "pretty" } }, "Movement kind: " + row.kind))
        },
        {
          key: "kindNote", label: "Movement row", min: 230, flex: 1.2,
          render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
        },
        {
          key: "tag", label: "Act", min: 96, flex: 0.4, align: "right",
          render: (v, row) => h(D.IconButton, { icon: "more_horiz", size: "sm", outline: true, label: "Actions for " + row.model })
        }
      ],

      accessColumns: [
        {
          key: "name", label: "Grant or seat", min: 230, flex: 1.3,
          render: (v, row) => h("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0 } },
            h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, row.name),
            h("span", { style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, row.kind))
        },
        {
          key: "state", label: "State", min: 165, flex: 0.9,
          render: (v, row) => h(D.Badge, { tone: row.state === "Active" && sel.stateKind === "past_end" ? "danger" : "neutral", style: row.state === "Active" && sel.stateKind !== "past_end" ? null : null }, row.state)
        },
        {
          key: "note", label: "Note", min: 230, flex: 1.2,
          render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
        }
      ],

      movementColumns: [
        { key: "when", label: "When", min: 120, flex: 0.6 },
        {
          key: "what", label: "Movement", min: 160, flex: 0.8,
          render: v => h("span", { style: { font: "var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)", color: "var(--text-heading)", textWrap: "pretty" } }, v)
        },
        {
          key: "detail", label: "Detail", min: 280, flex: 1.5,
          render: v => h("span", { style: { font: "var(--type-caption)", color: "var(--text-body)", textWrap: "pretty" } }, v)
        },
        { key: "actor", label: "Recorded by", min: 140, flex: 0.7 }
      ],

      sel: {
        name: sel.name,
        identityLine: sel.identityLine,
        originWord: ORIGIN_WORD[sel.origin],
        originTone: this.originTone(sel.origin),
        originStyle: this.originStyle(sel.origin),
        stateWord: sel.stateWord,
        stateTone: this.stateTone(sel.stateKind),
        stateStyle: this.stateStyle(sel.stateKind),
        reachWord: sel.reachWord,
        reachTone: this.reachTone(sel.reach),
        stateCodeNote: "Person state is a word alias. No four-digit code: NEEDS_LIVE_WIRE, set in the LLD. Custody codes below are printed in full.",
        showManualLeaver: sel.origin === "sponsored" && sel.endPassed === true,
        showRevalidate: !!sel.profile && sel.profile.validity === "stale",
        showConfirmMatch: sel.origin === "provisional" && sel.matchPending === true,
        showProvisionalNote: sel.origin === "provisional",
        provisionalNote: sel.origin === "provisional"
          ? "This record is a provisional joiner, not register truth. It carries only what was typed on " + sel.request + ": name, start date, role, level, location and hiring manager. It becomes register truth when the hrms record lands and a human confirms the match on employee ID. Nothing here is matched on a name."
          : "",
        attrHeading: sel.origin === "hr" ? "ATTRIBUTES, READ ONLY FROM hrms" : sel.origin === "sponsored" ? "ATTRIBUTES, TYPED HERE BY THE SPONSOR" : "ATTRIBUTES, TYPED ON THE REQUEST",
        attributes: this.attributesFor(sel),
        profile: this.profileFor(sel),
        cost: this.costFor(sel),
        holdings: sel.holdings,
        holdingCaption: sel.holdings.length === 0
          ? "No hardware holding on this record as at 23 August 2026, 09:40 IST."
          : sel.holdings.length + (sel.holdings.length === 1 ? " hardware holding" : " hardware holdings") + " as at 23 August 2026, 09:40 IST. Each row carries serial, purchase year, RAM and storage in the same order.",
        access: sel.access,
        accessCaption: sel.access.length === 0
          ? "No access grant and no seat yet on this record."
          : sel.access.length + (sel.access.length === 1 ? " grant or seat" : " grants and seats") + " as at 23 August 2026, 09:40 IST. Seats are counted on the software register, not here.",
        movements: sel.movements.slice(0, moveRows),
        movementCaption: "Showing " + Math.min(moveRows, sel.movements.length) + " of " + sel.movements.length + " movement rows, newest first. Rows are appended and never deleted or edited.",
        exit: sel.exit
          ? { exists: true, signal: sel.exit.signal, steps: sel.exit.steps, note: sel.exit.note }
          : { exists: false }
      },

      definitions: [
        { term: "HR origin person", definition: "A person the hrms sync creates and maintains. Role, team, location, manager, company email and employee ID are read only here with hrms named on the field, because IT does not type a person's team." },
        { term: "Sponsored person", definition: "A contractor, intern or vendor engineer hrms cannot see. Every attribute is entered here, a named accountable sponsor is mandatory, an end date is mandatory, and the leaver event is fired by hand because no feed will fire it." },
        { term: "Provisional joiner", definition: "A record raised by a hiring manager or the IT manager before the person exists. It carries only what was typed at that moment: name, start date, role, level, location and hiring manager. It is not register truth and every screen that shows one says so." },
        { term: "Reconciliation on employee ID", definition: "A provisional record is matched to a hrms record on employee ID, and a human confirms the match. A name is never matched automatically, because that is how one person becomes two or the wrong one." },
        { term: "Company email on a provisional record", definition: "Printed as a field with the stated value 'issued on day one'. It is never omitted and never invented, and no personal address is asked for." },
        { term: "Notification reachability", definition: "Whether a confirmed channel exists to notify this person. Confirmed reads green with its date. Not confirmed is waiting, so it is grey with its word." },
        { term: "Long leave protection", definition: "A marker that stops holdings being reclaimed and stops an exit proposal being raised while the leave runs. It is a fact, so it is grey." },
        { term: "Work profile basis", definition: "Declared means the classifying department head stated it. Evidenced means telemetry supported it. Both carry the classifying head, the date established and the date last validated." },
        { term: "Stale work profile", definition: "A profile past its validity window, counted from the last validation. It is shown as stale and never silently trusted. Being out of date is a fact, so it is grey, and the revalidation is the orange action." },
        { term: "Asset identity line", definition: "Four facts in the same order under every hardware model name, in grey tabular figures: serial number, purchase year, RAM, storage." },
        { term: "Below the minimum spec bar", definition: "A word marker on the identity line for a machine under the current spec floor. It is a fact and not a breach, so it is grey and never red." },
        { term: "Custody state codes", definition: "Four digits, xxyy, where xx is the place. The places are 01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. Codes used on this screen: 0110 Available, central stock. 0120 Issued to person. 0160 Reserved for an upcoming hire. 0180 Pending retrieval. 0190 Pending inspection." },
        { term: "Loan versus permanent issue", definition: "Both land in 0120 Issued to person, so state alone cannot tell them apart. The movement kind on the movement row that moved the asset into 0120 says which, and a loan's return-by date lives on that same row. State 0140 Loaner pool is where a loaner sits while nobody holds it, so nothing person held is ever in 0140." },
        { term: "Person state", definition: "A word alias with no four-digit code, because a person record is not one of the six numbered places. NEEDS_LIVE_WIRE, the integers for this lifecycle are set in the LLD." },
        { term: "Cost follows the person", definition: "Cost is booked to the team that held the person on the date of the bill. On a team change, cost already booked to the old team stays booked there, and the two periods are shown separately rather than summed." },
        { term: "Actual and committed", definition: "Actual is closed bills. Committed is value on open purchase orders. They are stored as integers in paise, rendered in rupees with the symbol on every figure, and never added together." },
        { term: "Exit proposal", definition: "What the first leaver signal produces. Reversible steps, a reclaimed seat or a revoked grant, can be accepted now. An irreversible step, a wipe, is held until inspection because a wiped laptop cannot be un-wiped." },
        { term: "Slice and as-at date", definition: "Which records a count, a cost or a list covers, and the moment the figures were read. Every number on this screen carries both." }
      ],
      definitionNotes: "No fleet total and no headcount appear anywhere on this screen: both are unverified, and printing one would invent a fact. Every count here is a count of rows in the stated slice. A provisional record with no attempted match carries no age and no failure count, because that work has not happened.",
      definitionSources: "hrms sync, sponsored person records, request register, custody movement log, software seat register, closed bills and open purchase orders. Read 23 August 2026, 09:40 IST."
    };
  }
}

export default S28PeopleRegister
