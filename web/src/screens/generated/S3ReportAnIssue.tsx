// GENERATED from "S3 Report An Issue.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S3 Report An Issue"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Button, DefinitionsPanel, Input, Radio, ThemeToggle
import './S3ReportAnIssue.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "showNotAskedPanel": true,
  "historyMonths": 12
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":430,"height":1200}

const ASSETS = {
  mac: {
    name: "MacBook Air M2, 13 inch",
    serial: "FVFXK2Q9Q6L4",
    custody: "0120 Issued to person, Priya Ramesh",
    coverage: "in",
    coverageLine: "In coverage. AppleCare+ live to 11 January 2027.",
    coverageNote: "A repair under a live contract is carried by the contract. Nothing is charged to your team unless the vendor rules it out of contract, and that decision is recorded against this asset.",
    loanerLine: "2 laptop loaners available at Bengaluru HQ, custody state 0140 Loaner pool, as at 23 August 2026, 09:40 IST.",
    loanerNext: "If the IT desk issues you one, a movement row moves it out of 0140 into 0120 Issued to person against your name, with a return by date on that loan movement row. Your own machine keeps its own record.",
    repairs: [
      { what: "Keyboard, spacebar not registering", when: "24 June 2026", vendor: "Apple authorised service, Bengaluru", state: "Closed, returned to you", monthsAgo: 2 },
      { what: "Display flicker on wake", when: "18 February 2026", vendor: "Apple authorised service, Bengaluru", state: "Closed, no fault found", monthsAgo: 6 }
    ]
  },
  dell: {
    name: "Dell Latitude 3440",
    serial: "7XQ4RD3",
    custody: "0120 Issued to person, Priya Ramesh, loaner issue of 5 August 2026",
    coverage: "in",
    coverageLine: "In coverage. Dell ProSupport live to 18 April 2028.",
    coverageNote: "This machine is a loaner in your hands, so it sits in 0120 Issued to person like any other issue. It is overdue by 4 days against the return by date on its loan movement row, and that is separate from this report.",
    loanerLine: "2 laptop loaners available at Bengaluru HQ, custody state 0140 Loaner pool, as at 23 August 2026, 09:40 IST.",
    loanerNext: "A replacement loaner is a new loan movement with its own return by date. The overdue loan you already hold stays on the record until it is returned or extended by the IT desk.",
    repairs: []
  },
  monitor: {
    name: "Dell P2422H monitor, 24 inch",
    serial: "CN0J8H2K7",
    custody: "0120 Issued to person, Priya Ramesh",
    coverage: "out",
    coverageLine: "Out of coverage. Manufacturer warranty ran to 13 July 2026 and has expired.",
    coverageNote: "An expiry is the policy working, not a fault, so it is grey with its word. A repair here is quoted before anything is done, and the quote drills to the vendor rate card.",
    loanerLine: "1 spare 24 inch monitor available at Bengaluru HQ, custody state 0140 Loaner pool, as at 23 August 2026, 09:40 IST.",
    loanerNext: "If it is issued, a movement row moves it out of 0140 into 0120 Issued to person against your name, with a return by date on that loan movement row.",
    repairs: [
      { what: "Vertical line of dead pixels", when: "12 November 2025", vendor: "Dell onsite, Bengaluru", state: "Closed, panel replaced", monthsAgo: 9 }
    ]
  },
  printer: {
    name: "HP LaserJet MFP M428fdw printer",
    serial: "CNB9K2L071",
    custody: "0130 Issued to location, Bengaluru HQ, Inside Sales floor",
    coverage: "in",
    coverageLine: "In coverage. Annual maintenance contract live to 31 March 2027, Sharp Business Systems.",
    coverageNote: "Shared kit has no holder, so the contract sits against the location rather than against a person. Consumables are outside the contract and are raised as a request, not as a fault.",
    loanerLine: "A loaner does not apply to this asset: it is held by the location, not by a person, so there is nothing to hand you.",
    loanerNext: "If it goes to the vendor, the floor is without a printer for the duration and Facilities at Bengaluru HQ is told on the same movement. The nearest working printer is on the second floor.",
    repairs: [
      { what: "Paper jam, fuser assembly", when: "6 July 2026", vendor: "Sharp Business Systems, Bengaluru", state: "With vendor", monthsAgo: 2 },
      { what: "Duplex unit misfeed", when: "19 March 2026", vendor: "Sharp Business Systems, Bengaluru", state: "Closed, part replaced", monthsAgo: 5 },
      { what: "Network card not responding", when: "27 November 2025", vendor: "Sharp Business Systems, Bengaluru", state: "Closed, card replaced", monthsAgo: 9 }
    ]
  },
  wifi: {
    name: "Ubiquiti U6-Pro access point, desk row 4",
    serial: "FCECDA71B93C",
    custody: "0130 Issued to location, Bengaluru HQ, Inside Sales floor",
    coverage: "out",
    coverageLine: "Out of coverage. Manufacturer warranty ran to 9 February 2026 and has expired.",
    coverageNote: "An expired warranty is a fact, not a fault. Network kit at this site is repaired or swapped by the network vendor against a quote.",
    loanerLine: "A loaner does not apply to this asset: it is held by the location, not by a person.",
    loanerNext: "If it is pulled for a swap, the desks on row 4 fall back to the row 3 access point until it is replaced, and Facilities at Bengaluru HQ is told on the same movement.",
    repairs: []
  },
  cctv: {
    name: "Hikvision dome camera, reception corridor",
    serial: "DS7841192",
    custody: "0130 Issued to location, Bengaluru HQ, reception",
    coverage: "unknown",
    coverageLine: "Coverage not recorded for this asset.",
    coverageNote: "Reason: the surveillance vendor contract has not been loaded against this record. No coverage date is shown rather than a guess. Owner of the gap: Rakesh Menon, Facilities, Bengaluru.",
    loanerLine: "A loaner does not apply to this asset: it is held by the location, not by a person.",
    loanerNext: "A camera fault is routed to Facilities and to the security lead for this site alongside the IT desk, because the corridor is a monitored area.",
    repairs: []
  },
  nvr: {
    name: "Hikvision DS-7608NI recorder, server room",
    serial: "NV5520771",
    custody: "0130 Issued to location, Bengaluru HQ, server room",
    coverage: "in",
    coverageLine: "In coverage. Annual maintenance contract live to 31 March 2027, Zicom, Bengaluru.",
    coverageNote: "A recorder fault affects every camera on this site, so triage reads it against the site and not against one corridor.",
    loanerLine: "A loaner does not apply to this asset: it is held by the location, not by a person.",
    loanerNext: "If it goes out, recording for this site stops for the duration. Facilities and the security lead are told on the same movement, and the IT desk needs your description to know whether recording is already down.",
    repairs: []
  }
};

class S3ReportAnIssue extends DCLogic {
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
          <div style={{"minHeight":"100vh","background":"var(--surface-sunken)","display":"flex","justifyContent":"center","padding":"var(--space-xl) 0","font":"var(--type-body)","color":"var(--text-body)"}}>
            {"\n  "}
            <div style={{"width":"390px","maxWidth":"100%","background":"var(--surface-page)","border":"1px solid var(--border-subtle)","borderRadius":"24px","overflow":"hidden","display":"flex","flexDirection":"column"}}>
              {"\n\n    "}
              <div style={{"height":"64px","padding":"0 var(--space-xl)","borderBottom":"1px solid var(--border-subtle)","display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)"}}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-accent)"}}>
                    {"NorthstarOps"}
                  </span>
                  {"\n        "}
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"IT assets"}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.ThemeToggle compact={R(v," true ")} />
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div style={{"padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                {"\n\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                    {"\n          "}
                    <h1 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                      {"Report an issue"}
                    </h1>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"Priya Ramesh, Inside Sales, Bengaluru HQ. Signed in with SSO OAuth."}
                    </p>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div style={{"background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Slice and as-at date"}
                    </span>
                    {"\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"You can report a fault on anything you hold, custody state 0120 Issued to person, and on anything held by your location, custody state 0130 Issued to location, Bengaluru HQ, Inside Sales floor. As at 23 August 2026, 09:40 IST."}
                    </p>
                    {"\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-heading)","margin":"0","fontVariantNumeric":"tabular-nums"}}>
                      {"3 items held by you, 4 items at your location."}
                    </p>
                    {"\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                      {"Shared kit has no holder, so it is offered here too. Without it, a fault on the floor printer would have nowhere to go."}
                    </p>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n\n      "}
                {R(v," formOpen ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Step 1 of 2"}
                        </span>
                        {"\n              "}
                        <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                          {"Which one has the fault?"}
                        </h2>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Held by you"}
                      </span>
                      {"\n\n            "}
                      <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Radio name={"asset"} value={"mac"} label={"MacBook Air M2, 13 inch"} checked={R(v," pickedMac ")} onChange={R(v," onPick ")} />
                        </div>
                        {"\n              "}
                        <div style={{"paddingLeft":"27px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                            {"Apple M2, 8 GB memory, 256 GB SSD. Serial FVFXK2Q9Q6L4. Age 2 years 7 months."}
                          </span>
                          {"\n                "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"0120 Issued to person"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"success"} dot={R(v," true ")}>
                                {"In coverage"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Below minimum spec bar"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Radio name={"asset"} value={"dell"} label={"Dell Latitude 3440"} checked={R(v," pickedDell ")} onChange={R(v," onPick ")} />
                        </div>
                        {"\n              "}
                        <div style={{"paddingLeft":"27px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                            {"Core i5 1335U, 16 GB memory, 512 GB SSD. Serial 7XQ4RD3. Age 1 year 4 months."}
                          </span>
                          {"\n                "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"0120 Issued to person"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Loaner issue"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"danger"} dot={R(v," true ")}>
                                {"Overdue by 4 days"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Radio name={"asset"} value={"monitor"} label={"Dell P2422H monitor, 24 inch"} checked={R(v," pickedMonitor ")} onChange={R(v," onPick ")} />
                        </div>
                        {"\n              "}
                        <div style={{"paddingLeft":"27px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                            {"1920 by 1080, DisplayPort and HDMI. Serial CN0J8H2K7. Age 3 years 1 month."}
                          </span>
                          {"\n                "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"0120 Issued to person"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Out of coverage"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"At Bengaluru HQ, Inside Sales floor"}
                      </span>
                      {"\n\n            "}
                      <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Radio name={"asset"} value={"printer"} label={"HP LaserJet MFP M428fdw printer"} checked={R(v," pickedPrinter ")} onChange={R(v," onPick ")} />
                        </div>
                        {"\n              "}
                        <div style={{"paddingLeft":"27px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                            {"Mono laser, duplex, network. Serial CNB9K2L071. Age 2 years 10 months."}
                          </span>
                          {"\n                "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"0130 Issued to location"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"success"} dot={R(v," true ")}>
                                {"In coverage"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Lemon signal raised"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Radio name={"asset"} value={"wifi"} label={"Ubiquiti U6-Pro access point, desk row 4"} checked={R(v," pickedWifi ")} onChange={R(v," onPick ")} />
                        </div>
                        {"\n              "}
                        <div style={{"paddingLeft":"27px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                            {"WiFi 6 access point, ceiling mount. Serial FCECDA71B93C. Age 1 year 6 months."}
                          </span>
                          {"\n                "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"0130 Issued to location"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Out of coverage"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Radio name={"asset"} value={"cctv"} label={"Hikvision dome camera, reception corridor"} checked={R(v," pickedCctv ")} onChange={R(v," onPick ")} />
                        </div>
                        {"\n              "}
                        <div style={{"paddingLeft":"27px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                            {"DS-2CD2143G2, 4 MP fixed dome. Serial DS7841192. Age 2 years 2 months."}
                          </span>
                          {"\n                "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"0130 Issued to location"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Coverage not recorded"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Radio name={"asset"} value={"nvr"} label={"Hikvision DS-7608NI recorder, server room"} checked={R(v," pickedNvr ")} onChange={R(v," onPick ")} />
                        </div>
                        {"\n              "}
                        <div style={{"paddingLeft":"27px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                            {"8 channel network video recorder. Serial NV5520771. Age 2 years 2 months."}
                          </span>
                          {"\n                "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"0130 Issued to location"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"success"} dot={R(v," true ")}>
                                {"In coverage"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Something else at this site, a meeting room screen or a lab machine, is reported by Facilities. Ask the IT desk in Slack and they will raise it against the right record."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    {R(v," hasPick ") ? (<>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {"\n              "}
                        <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                          {"What the system already knows about "}
                          {T(v," pickName ")}
                        </h2>
                        {"\n\n              "}
                        <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Coverage, decides whether a repair costs anything"}
                          </span>
                          {"\n                "}
                          {R(v," coverageIn ") ? (<>
                            {"\n                  "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-success)","margin":"0"}}>
                              {T(v," coverageLine ")}
                            </p>
                            {"\n                "}
                          </>) : null}
                          {"\n                "}
                          {R(v," coverageNotIn ") ? (<>
                            {"\n                  "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","margin":"0"}}>
                              {T(v," coverageLine ")}
                            </p>
                            {"\n                "}
                          </>) : null}
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {T(v," coverageNote ")}
                          </p>
                          {"\n              "}
                        </section>
                        {"\n\n              "}
                        <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"A loaner in your city, Bengaluru"}
                          </span>
                          {"\n                "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                            {T(v," loanerLine ")}
                          </p>
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {T(v," loanerNext ")}
                          </p>
                          {"\n              "}
                        </section>
                        {"\n\n              "}
                        <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n                "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                            {"\n                  "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                              {"Service history"}
                            </span>
                            {"\n                  "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","margin":"0","fontVariantNumeric":"tabular-nums"}}>
                              {T(v," historyHeadline ")}
                            </p>
                            {"\n                "}
                          </div>
                          {"\n\n                "}
                          {Arr(R(v," repairs ")).map((__it, __i) => { const v14 = { ...v, "r": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                  "}
                              <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)","display":"flex","flexDirection":"column","gap":"2px"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                  {T(v14," r.what ")}
                                </span>
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," r.when ")}
                                  {". "}
                                  {T(v14," r.vendor ")}
                                  {"."}
                                </span>
                                {"\n                    "}
                                <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {"Repair state: "}
                                  {T(v14," r.state ")}
                                  {", repair flow 03, code NEEDS_LIVE_WIRE. The state integers for flow 03 are set in the LLD."}
                                </span>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </React.Fragment>
                          ) })}
                          {"\n\n                "}
                          {R(v," lemon ") ? (<>
                            {"\n                  "}
                            <div style={{"background":"var(--surface-inset)","borderRadius":"10px","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n                    "}
                              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)","alignItems":"center"}}>
                                {"\n                      "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={"neutral"}>
                                    {"Lemon signal raised"}
                                  </__DS.Badge>
                                </div>
                                {"\n                    "}
                              </div>
                              {"\n                    "}
                              <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                                {"Three repairs in twelve months. This is a fact on the record, not a fault of yours, and it feeds the replacement wave rather than this report. Repair or replace is decided against replacement value, not book value."}
                              </p>
                              {"\n                  "}
                            </div>
                            {"\n                "}
                          </>) : null}
                          {"\n\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Source: the append-only movement log and the repair register for this asset, read at 23 August 2026, 09:40 IST."}
                          </p>
                          {"\n              "}
                        </section>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </>) : null}
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Step 2 of 2"}
                        </span>
                        {"\n              "}
                        <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                          {"What is happening?"}
                        </h2>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Input label={"Describe it in your own words"} multiline={R(v," true ")} rows={R(v," 4 ")} value={R(v," symptom ")} onChange={R(v," onSymptom ")} placeholder={"One or two sentences. What you saw, and when it started."} hint={R(v," symptomHint ")} />
                      </div>
                      {"\n\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} size={"sm"} block={R(v," true ")} icon={"add_a_photo"} onClick={R(v," addPhoto ")}>
                          {"Add a photo, optional"}
                        </__DS.Button>
                      </div>
                      {"\n\n            "}
                      {R(v," photoAdded ") ? (<>
                        {"\n              "}
                        <div style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"1 photo attached"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Taken 23 August 2026, 09:38 IST."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </>) : null}
                      {"\n\n            "}
                      {R(v," showNotAsked ") ? (<>
                        {"\n              "}
                        <div style={{"background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"What you are not asked for"}
                          </span>
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Severity, category and trade are assigned by triage from your description, not by you. Asking a person to rate their own urgency produces either everything urgent or nothing urgent."}
                          </p>
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Your name, role, team, manager, location, the serial, the config, the coverage and the repair history are already on the record, so they are shown rather than asked."}
                          </p>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </>) : null}
                      {"\n\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," submitDisabled ")} onClick={R(v," submit ")}>
                          {"Send report to the IT desk"}
                        </__DS.Button>
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {T(v," submitHelp ")}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," sent ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"success"} title={"Report sent"}>
                        {"\n            The IT desk triages your description and messages you in Slack with the trade and the severity it assigned, within the working day.\n          "}
                      </__DS.Alert>
                    </div>
                    {"\n\n          "}
                    <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"104px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Reference"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","letterSpacing":"0.02em"}}>
                          {"FLT-2026-01184"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Asset"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {T(v," pickName ")}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Serial"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","letterSpacing":"0.02em"}}>
                          {T(v," pickSerial ")}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Custody"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {T(v," pickCustody ")}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Sent"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                          {"23 August 2026, 09:41 IST"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"You wrote"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                          {T(v," symptomSent ")}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Triage pending"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Repair flow 03, code NEEDS_LIVE_WIRE"}
                            </__DS.Badge>
                          </div>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"Severity, trade and target date: not yet assigned, because triage has not run. No figure is shown for work that has not happened. Waiting is not an issue, so this reads grey with its word."}
                        </p>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"Custody is unchanged by this report. If the asset goes to a vendor, a movement row moves it into 0150 In repair and you will see that on the tracking link."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                        {"Track it from the link in your Slack confirmation, or reply there to add anything. This page can be closed."}
                      </p>
                      {"\n          "}
                    </section>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.DefinitionsPanel items={R(v," defs ")} notes={R(v," defsNotes ")} sources={R(v," defsSources ")} />
                </div>
                {"\n\n    "}
              </div>
              {"\n  "}
            </div>
          </div>
        </div>
      </div>
    )
  }

  state = { pick: "", symptom: "", photo: false, sent: false };

  renderVals() {
    const months = this.props.historyMonths ?? 12;
    const key = this.state.pick;
    const a = ASSETS[key];
    const inWindow = a ? a.repairs.filter(r => r.monthsAgo <= months) : [];
    const count = inWindow.length;
    const lemonCount = a ? a.repairs.filter(r => r.monthsAgo <= 12).length : 0;
    const symptomOk = this.state.symptom.trim().length >= 10;
    const ready = key !== "" && symptomOk;

    let headline;
    if (!a) {
      headline = "";
    } else if (count === 0) {
      headline = "No repair recorded against this asset in the past " + months + " months.";
    } else if (count === 1) {
      headline = "1 repair in the past " + months + " months.";
    } else {
      headline = count + " repairs in the past " + months + " months.";
    }

    let help;
    if (key === "" && !symptomOk) {
      help = "Pick the item with the fault and write a sentence about it. That is everything this screen needs from you.";
    } else if (key === "") {
      help = "Pick the item with the fault to send this.";
    } else if (!symptomOk) {
      help = "Write a sentence about what is happening to send this.";
    } else {
      help = "Nothing else is asked. Triage assigns the trade and the severity from what you wrote.";
    }

    return {
      formOpen: !this.state.sent,
      sent: this.state.sent,
      hasPick: key !== "",
      pickedMac: key === "mac",
      pickedDell: key === "dell",
      pickedMonitor: key === "monitor",
      pickedPrinter: key === "printer",
      pickedWifi: key === "wifi",
      pickedCctv: key === "cctv",
      pickedNvr: key === "nvr",
      onPick: (e) => this.setState({ pick: e.target.value }),
      pickName: a ? a.name : "",
      pickSerial: a ? a.serial : "",
      pickCustody: a ? a.custody : "",
      coverageIn: a ? a.coverage === "in" : false,
      coverageNotIn: a ? a.coverage !== "in" : false,
      coverageLine: a ? a.coverageLine : "",
      coverageNote: a ? a.coverageNote : "",
      loanerLine: a ? a.loanerLine : "",
      loanerNext: a ? a.loanerNext : "",
      repairs: inWindow,
      historyHeadline: headline,
      lemon: lemonCount >= 3,
      symptom: this.state.symptom,
      symptomSent: this.state.symptom.trim(),
      symptomHint: "Plain words are fine. Do not classify it: triage reads this and assigns the trade and the severity.",
      onSymptom: (e) => this.setState({ symptom: e.target.value }),
      addPhoto: () => this.setState({ photo: true }),
      photoAdded: this.state.photo,
      showNotAsked: this.props.showNotAskedPanel ?? true,
      submitDisabled: !ready,
      submitHelp: help,
      submit: () => { if (ready) this.setState({ sent: true }); },
      defs: [
        { term: "0120 Issued to person", definition: "Custody flow 01, state 20. The asset is held by a live person. A loaner and a permanent issue both land here, so the loan is marked by the movement kind on the movement row, not by a different state." },
        { term: "0130 Issued to location", definition: "Custody flow 01, state 30. The asset is held by an office or a lab and has no holder. Shared kit sits here, which is why it appears in this picker." },
        { term: "0140 Loaner pool", definition: "Custody flow 01, state 40. Where a loaner waits at a location while nobody holds it. Nothing person held is ever in 0140." },
        { term: "0150 In repair", definition: "Custody flow 01, state 50. The asset sits in repair custody. It is a custody state, not a repair lifecycle state: the repair's own state is an 03xx code and those integers are set in the LLD, so this screen shows the word alias and writes NEEDS_LIVE_WIRE where a code would sit." },
        { term: "Coverage", definition: "A manufacturer warranty, an AppleCare contract or an annual maintenance contract that is live on the as-at date. Out of coverage means that period has expired, which is the policy working, so it reads grey. Coverage not recorded means no contract has been loaded, and the gap is shown with its named owner rather than filled with a guess." },
        { term: "Triage", definition: "The step that reads the description and assigns the trade, the severity and the target date. Until it runs there is no severity, so none is shown: a count of work not yet done is absent, never a number." },
        { term: "Lemon signal", definition: "A third repair on the same asset inside twelve months. It is a fact on the record and it feeds the replacement wave. It is grey, because it is not a fault of the person reporting.", formula: "lemon signal = repairs closed or open on this asset within the last 12 months, counted at 3 or more" },
        { term: "Age", definition: "Time since the intake movement date, not the purchase order date.", formula: "age = as-at date minus intake movement date" },
        { term: "Below minimum spec bar", definition: "The config captured for this asset is under the moving minimum spec bar for the role. It is a fact, not a fault, so it is grey with its word. There is no MDM, so every config fact is a point-in-time scan." },
        { term: "Overdue loan", definition: "The as-at date is past the return by date on the loan movement row. This is the only red on this screen, because somebody has to act on it.", formula: "days overdue = as-at date minus return by date" },
        { term: "Slice", definition: "The records this screen offers: assets in 0120 against this person, and assets in 0130 at this person's location, at the stated as-at date." }
      ],
      defsNotes: "Red on this screen marks an issue that needs action, and the only red here is the overdue loan. Triage pending, out of coverage, coverage not recorded, below the spec bar and the lemon signal are all grey with their word. No fleet total appears here: this is one person and one floor.",
      defsSources: "Custody and movement log, repair register, coverage contracts, loaner pool at Bengaluru HQ. All read at 23 August 2026, 09:40 IST."
    };
  }
}

export default S3ReportAnIssue
