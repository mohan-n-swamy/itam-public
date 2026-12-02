// GENERATED from "S34 Contracts And Renewals.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S34 Contracts And Renewals"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Button, Card, ChartFrame, DefinitionsPanel, ExportMenu, NavRail, Radio, StatTile, ThemeToggle
import './S34ContractsAndRenewals.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAt": "23 August 2026, 09:40 IST",
  "showDecidedClocks": true,
  "density": "Comfortable"
}

class S34ContractsAndRenewals extends DCLogic {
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
          <div style={{"minHeight":"100vh","background":"var(--surface-sunken)","font":"var(--type-body)","color":"var(--text-body)","overflowX":"auto"}}>
            <div style={{"display":"flex","alignItems":"stretch","minWidth":"1280px"}}>
              <div style={{"position":"sticky","top":"0","height":"100vh","flex":"0 0 236px","display":"flex","flexDirection":"column","background":"var(--surface-card)","borderRight":"1px solid var(--border-subtle)","overflowY":"auto"}}>
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","padding":"var(--space-lg) var(--space-md) var(--space-xs)"}}>
                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"20px","color":"var(--text-accent)"}}>
                    {"inventory_2"}
                  </span>
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"Asset management"}
                  </span>
                </div>
                <div className="sc-host-x" style={HostStyle(R(v," railStyle "))}>
                  <__DS.NavRail groups={R(v," railGroups ")} active={"contracts"} />
                </div>
                <div style={{"marginTop":"auto","borderTop":"1px solid var(--border-subtle)"}}>
                  <div className="sc-host-x" style={HostStyle(R(v," railStyle "))}>
                    <__DS.NavRail groups={R(v," govGroups ")} active={"none"} />
                  </div>
                </div>
              </div>
              <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column"}}>
                <header style={{"position":"sticky","top":"0","zIndex":"12","display":"flex","alignItems":"center","gap":"var(--space-lg)","height":"64px","padding":"0 var(--space-xl)","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)"}}>
                  <img src={"_ds/NorthstarOps-design-system-DESIGN_SYSTEM_PROJECT_ID/assets/logo-horizontal-colour.png"} alt={"Northstar Operations"} style={{"height":"24px","width":"143px","objectFit":"contain","display":"block"}} />
                  <span className={"ui-inputwrap"} style={{"flex":"1","maxWidth":"440px"}}>
                    <span className={"ui-inputicon"}>
                      <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                        {"search"}
                      </span>
                    </span>
                    <input className={"ui-input"} type={"search"} aria-label={"Search a scanned tag, a serial or a request reference"} placeholder={"Scan a tag, or search a serial or REQ-2026-00417"} />
                  </span>
                  <div style={{"marginLeft":"auto","display":"flex","alignItems":"center","gap":"var(--space-md)"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.ThemeToggle compact={R(v," true ")} />
                    </div>
                    <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","padding":"var(--space-3xs) var(--space-sm) var(--space-3xs) var(--space-3xs)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-capsule)"}}>
                      <span style={{"width":"30px","height":"30px","borderRadius":"50%","background":"var(--surface-accent-soft)","color":"var(--text-accent)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--font-weight-bold) var(--text-xs)/1 var(--font-brand)"}}>
                        {"MR"}
                      </span>
                      <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                        <span style={{"font":"var(--font-weight-semibold) var(--text-xs)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                          {"Meera Rao"}
                        </span>
                        <span style={{"font":"var(--type-caption)","fontSize":"9.9px","color":"var(--text-muted)"}}>
                          {"Signed in with SSO OAuth"}
                        </span>
                      </span>
                    </div>
                  </div>
                </header>
                <main data-screen-label={"S34 Contracts and renewals"} style={{"padding":"var(--space-3xl) var(--space-xl) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
                  <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                    <div style={{"minWidth":"0","maxWidth":"68ch"}}>
                      <nav className={"ui-crumbs"} aria-label={"Breadcrumb"}>
                        <a href={"#services"}>
                          {"Services"}
                        </a>
                        <span aria-hidden={"true"}>
                          {"/"}
                        </span>
                        <span>
                          {"Contracts"}
                        </span>
                      </nav>
                      <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                        {"Contracts, renewals and claims"}
                      </h1>
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                        {"Screen S34. Every clock in the estate in one calendar: warranty, AppleCare, insurance, licence, AMC, ISP and rental. Slice: contracts owned by IT asset management, all sites, current period records plus their superseded periods. Spend figures cover financial year 2026 to 2027, 01 April 2026 to 22 August 2026. As at "}
                        {T(v," asAt ")}
                        {"."}
                      </p>
                    </div>
                    <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export calendar"} />
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} size={"sm"} icon={"add"}>
                          {"Add contract"}
                        </__DS.Button>
                      </div>
                    </div>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card tone={"sunken"}>
                      <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <label className={"ui-field"} style={{"flex":"1 1 200px"}}>
                          <span className={"ui-field__label"}>
                            {"Contract type"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All types"}
                              </option>
                              <option>
                                {"Warranty"}
                              </option>
                              <option>
                                {"AppleCare"}
                              </option>
                              <option>
                                {"Insurance"}
                              </option>
                              <option>
                                {"Licence"}
                              </option>
                              <option>
                                {"AMC"}
                              </option>
                              <option>
                                {"ISP"}
                              </option>
                              <option>
                                {"Rental"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <label className={"ui-field"} style={{"flex":"1 1 220px"}}>
                          <span className={"ui-field__label"}>
                            {"Renewal decision state"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All decision states"}
                              </option>
                              <option>
                                {"Not in the reminder window"}
                              </option>
                              <option>
                                {"Reminder fired, decision open"}
                              </option>
                              <option>
                                {"Inside the notice window, no decision"}
                              </option>
                              <option>
                                {"Past its date, decision open"}
                              </option>
                              <option>
                                {"Decision recorded"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <label className={"ui-field"} style={{"flex":"1 1 180px"}}>
                          <span className={"ui-field__label"}>
                            {"Site"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All sites"}
                              </option>
                              <option>
                                {"Bengaluru, Midtown"}
                              </option>
                              <option>
                                {"Bengaluru, Westside lab"}
                              </option>
                              <option>
                                {"Hyderabad, Westpark lab"}
                              </option>
                              <option>
                                {"Noida office"}
                              </option>
                              <option>
                                {"Delhi, Southridge collection hub"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0 0 var(--space-sm)","flex":"1 1 240px","textWrap":"pretty"}}>
                          {"Showing "}
                          {T(v," shownCount ")}
                          {" of "}
                          {T(v," totalCount ")}
                          {" contract records. Register read at "}
                          {T(v," asAt ")}
                          {". Contract periods are append-only: a renewal writes a new period record and marks the prior one superseded."}
                        </p>
                      </div>
                    </__DS.Card>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Alert tone={"danger"} title={"ISP leased line renewed with no decision recorded"}>
                      <p style={{"margin":"0","font":"var(--type-body-sm)","textWrap":"pretty"}}>
                        {"CTR-2026-0004, Bharti Airtel Limited, Bengaluru HQ. The term ended 10 August 2026, auto-renew fired on 11 August 2026 and wrote a new period record. The reminder that fired on 11 July 2026 is still open, 43 days. A twelve month commitment of ₹5,04,000 now stands on a decision nobody made, so somebody has to act."}
                      </p>
                      <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"var(--space-sm)"}}>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"secondary"} size={"sm"} icon={"description"}>
                            {"Open CTR-2026-0004"}
                          </__DS.Button>
                        </div>
                      </div>
                    </__DS.Alert>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0"}}>
                          <h3 className={"ui-card__title"}>
                            {"Clock calendar"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"The primary surface of this screen. Slice: contract clocks owned by IT asset management, all sites, five weeks, 03 August to 06 September 2026. As at "}
                            {T(v," asAt ")}
                            {"."}
                          </p>
                        </div>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export window"} />
                        </div>
                      </div>
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(4, minmax(150px, 1fr))","gap":"var(--space-xl)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg) var(--space-xl)","background":"var(--surface-sunken)"}}>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.StatTile label={"Clocks in this window"} value={"12"} sub={"Five weeks, 03 August to 06 September 2026."} />
                        </div>
                        <div style={{"borderLeft":"1px solid var(--border-subtle)","paddingLeft":"var(--space-xl)"}}>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Decisions recorded"} value={"2"} sub={"Both recorded before their reminder date."} />
                          </div>
                        </div>
                        <div style={{"borderLeft":"1px solid var(--border-subtle)","paddingLeft":"var(--space-xl)"}}>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Decisions open"} value={"3"} sub={"1 past its date, 1 inside its notice window, 1 due 03 September 2026."} />
                          </div>
                        </div>
                        <div style={{"borderLeft":"1px solid var(--border-subtle)","paddingLeft":"var(--space-xl)"}}>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Open rental obligations"} value={"3"} unit={"units"} sub={"Returned, lessor confirmation not yet recorded. 1 is past its confirmation clock."} />
                          </div>
                        </div>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ChartFrame title={"Contract clocks by day"} subtitle={"Notice windows, term ends, reminders, recorded decisions and rental confirmation dates. Warranty claims sit in their own table below."} series={R(v," calSeries ")} source={"Source: contract register, period records, renewal reminder log and rental return log. Read 23 August 2026, 09:40 IST. Every chip carries its word and its contract reference, so no state is carried by colour alone."}>
                          <div style={{"display":"grid","gridTemplateColumns":"repeat(7, minmax(0, 1fr))","gap":"1px","background":"var(--border-subtle)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","overflow":"hidden"}}>
                            {Arr(R(v," dayNames ")).map((__it, __i) => { const v15 = { ...v, "n": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div style={{"background":"var(--surface-inset)","padding":"var(--space-2xs) var(--space-sm)"}}>
                                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                                    {T(v15," n ")}
                                  </span>
                                </div>
                              </React.Fragment>
                            ) })}
                            {Arr(R(v," calDays ")).map((__it, __i) => { const v15 = { ...v, "d": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div style={S(Rs(v15,["background: "," d.bg ","; padding: var(--space-sm); min-height: 96px; display: flex; flex-direction: column; gap: var(--space-3xs);"]))}>
                                  <span style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-3xs)"}}>
                                    <span style={S(Rs(v15,["font: var(--font-weight-semibold) var(--text-xs)/1.2 var(--font-brand); color: "," d.numColour ","; font-variant-numeric: tabular-nums;"]))}>
                                      {T(v15," d.num ")}
                                    </span>
                                    <span style={S(Rs(v15,["font: var(--type-caption); font-size: 9.9px; letter-spacing: var(--tracking-caps); text-transform: uppercase; color: "," d.tagColour ",";"]))}>
                                      {T(v15," d.tag ")}
                                    </span>
                                  </span>
                                  {Arr(R(v15," d.chips ")).map((__it, __i) => { const v18 = { ...v15, "c": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      <span style={S(Rs(v18,["display: flex; flex-direction: column; gap: 1px; padding: var(--space-3xs) var(--space-2xs); border: 1px solid "," c.bd ","; border-radius: var(--radius-xs); background: var(--surface-card);"]))}>
                                        <span style={S(Rs(v18,["font: var(--font-weight-bold) 9.9px/1.3 var(--font-brand); letter-spacing: var(--tracking-caps); text-transform: uppercase; color: "," c.fg ",";"]))}>
                                          {T(v18," c.kind ")}
                                        </span>
                                        <span style={{"font":"var(--font-weight-semibold) 11px/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                          {T(v18," c.word ")}
                                        </span>
                                        <span style={{"font":"400 11px/1.35 var(--font-brand)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                          {T(v18," c.ref ")}
                                        </span>
                                      </span>
                                    </React.Fragment>
                                  ) })}
                                </div>
                              </React.Fragment>
                            ) })}
                          </div>
                        </__DS.ChartFrame>
                      </div>
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                        {"Three markers, and the data on this screen obeys them. A clock inside its notice window with no decision is an exception, drawn as a dark outline: the clean exit has closed. A clock past its date with its decision still open is red: the clock has run out and somebody has to act. A clock with its decision recorded, and a cover that simply ran to its end date with nothing left to decide, is grey or green with its word, because a decision is the system working and not a breach. Where both the exception and the past-its-date test apply, past its date wins."}
                      </p>
                      <p className={"ui-card__foot"}>
                        {"Reminders fire 30 days ahead of the date they concern. A reminder nobody decided on is still open, so it stays on this calendar with its age until a decision is recorded against it."}
                      </p>
                    </__DS.Card>
                  </div>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                    <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                      <div style={{"minWidth":"0"}}>
                        <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Open decision, oldest first"}
                        </span>
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                          {"Record the decision on CTR-2026-0004, ISP leased line"}
                        </h2>
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0"}}>
                          {"Bharti Airtel Limited. Reminder fired 11 July 2026, open 43 days. Past its date since 11 August 2026."}
                        </p>
                      </div>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(380px, 1.15fr) minmax(340px, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"What the system already knows"} subtitle={"Read from the contract register and the period records. Shown, not asked."}>
                          <dl style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(200px, 1fr))","gap":"var(--space-md) var(--space-xl)","margin":"0"}}>
                            {Arr(R(v," knownFacts ")).map((__it, __i) => { const v15 = { ...v, "f": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div style={{"minWidth":"0"}}>
                                  <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                    {T(v15," f.k ")}
                                  </dt>
                                  <dd style={{"margin":"2px 0 0","font":"var(--type-body-sm)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                    {T(v15," f.v ")}
                                  </dd>
                                </div>
                              </React.Fragment>
                            ) })}
                          </dl>
                          <p className={"ui-card__foot"}>
                            {"Vendor, type, period, value, notice period, coverage, owner, document and approval chain are all held already, so none of them is a field on this form. Money is stored in paise: ₹42,000 per month is 4200000 paise, and the committed twelve months are 50400000 paise."}
                          </p>
                        </__DS.Card>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"What only a person can supply"} subtitle={"One choice and one sentence. Nothing else is asked."}>
                          <fieldset style={{"border":"0","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            <legend style={{"font":"var(--type-label)","color":"var(--text-heading)","padding":"0 0 var(--space-2xs)"}}>
                              {"Decision on the renewed period"}
                            </legend>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Radio name={"isp-decision"} label={"Accept the renewed period as written"} hint={"Period 3, 11 August 2026 to 10 August 2027, stays as the live record."} />
                            </div>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Radio name={"isp-decision"} label={"Renegotiate, then write a superseding period"} hint={"A new period record supersedes period 3. Period 3 is not edited."} />
                            </div>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Radio name={"isp-decision"} label={"Cancel, notice served today"} hint={"Notice runs 60 days. Consequences are set out in the cancellation card below."} />
                            </div>
                          </fieldset>
                          <label className={"ui-field"}>
                            <span className={"ui-field__label"}>
                              {"Exit reason"}
                            </span>
                            <span className={"ui-selectwrap"}>
                              <select className={"ui-input ui-select"}>
                                <option>
                                  {"Not applicable, the contract is not ending"}
                                </option>
                                <option>
                                  {"Price: better rate available"}
                                </option>
                                <option>
                                  {"Service: repeated outage or missed response"}
                                </option>
                                <option>
                                  {"Consolidation: covered by another contract"}
                                </option>
                                <option>
                                  {"No longer needed: site closed or moved"}
                                </option>
                                <option>
                                  {"Compliance: vendor cannot meet a requirement"}
                                </option>
                              </select>
                              <span className={"ui-selecticon"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                  {"expand_more"}
                                </span>
                              </span>
                            </span>
                            <span className={"ui-field__hint"}>
                              {"Asked only when the decision ends the contract, at cancellation or at lapse. Recorded on the decision row."}
                            </span>
                          </label>
                          <label className={"ui-field"}>
                            <span className={"ui-field__label"}>
                              {"One sentence for the record"}
                            </span>
                            <textarea className={"ui-input ui-textarea"} rows={"3"} placeholder={"Why this decision, in one sentence."} />
                            <span className={"ui-field__hint"}>
                              {"Appended to the decision row with your name and the time. Nothing on the contract is edited in place."}
                            </span>
                          </label>
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"var(--space-2xs)"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"} size={"sm"} icon={"how_to_reg"}>
                                {"Record decision"}
                              </__DS.Button>
                            </div>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} size={"sm"} icon={"history"}>
                                {"Reminder history"}
                              </__DS.Button>
                            </div>
                          </div>
                        </__DS.Card>
                      </div>
                    </div>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                          <div style={{"minWidth":"0"}}>
                            <h3 className={"ui-card__title"}>
                              {"Cancellation: two distinct actions, and which one applies today"}
                            </h3>
                            <p className={"ui-card__sub"}>
                              {"Shown for CTR-2025-0072, AMC, UPS and power backup, Skyline Facilities Private Limited, Noida office. Term 01 October 2025 to 30 September 2026. Notice period 45 days. As at "}
                              {T(v," asAt ")}
                              {"."}
                            </p>
                          </div>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"ghost"} size={"sm"} icon={"swap_horiz"}>
                              {"Change contract"}
                            </__DS.Button>
                          </div>
                        </div>
                        <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(300px, 1fr))","gap":"var(--space-xl)"}}>
                          <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-sunken)","display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                            <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                              <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                                {"Cancel outside the notice window"}
                              </span>
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={"neutral"}>
                                  {"Not available today"}
                                </__DS.Badge>
                              </div>
                            </div>
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"The clean exit. Notice given before the window opens ends the contract at term end, 30 September 2026, with no notice charge and no new period record written."}
                            </p>
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"It is not available today because the window opened on 16 August 2026, 7 days ago. The rule holding this back is the rule working, so it is not drawn as an error."}
                            </p>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} size={"sm"} disabled={R(v," true ")} icon={"event_busy"}>
                                {"Window closed 16 August 2026"}
                              </__DS.Button>
                            </div>
                          </div>
                          <div style={{"border":"1px solid var(--text-heading)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                            <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                              <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                                {"Cancel inside the notice window"}
                              </span>
                              <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-3xs)","padding":"3px var(--space-sm)","border":"1px solid var(--text-heading)","borderRadius":"var(--radius-capsule)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                                {"Applies today"}
                              </span>
                            </div>
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"Notice served today runs 45 days to 07 October 2026, which is past term end. The renewal therefore fires on 01 October 2026 and cover is paid to 07 October 2026, ₹1,260 pro rata, stored as 126000 paise. A new period record is written for those seven days and marked as closing."}
                            </p>
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                              {"An exit reason is captured with the notice. Committed spend moves by ₹1,260. Actual spend does not change until the invoice is paid, and the two are never summed."}
                            </p>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} size={"sm"} icon={"edit_calendar"}>
                                {"Serve notice and record the reason"}
                              </__DS.Button>
                            </div>
                          </div>
                        </div>
                        <p className={"ui-card__foot"}>
                          {"For CTR-2026-0004 the reverse holds today: it sits outside its notice window, so notice served now ends that contract at term end, 10 August 2027, with no notice charge. Same two actions, opposite answer, because the answer depends on the date and the notice period."}
                        </p>
                      </__DS.Card>
                    </div>
                  </section>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                      <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                        {"Contract register"}
                      </h2>
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Current period record per contract. Scroll sideways for coverage and decision columns."}
                      </span>
                    </div>
                    <div className={"ui-table__scroll"}>
                      <div className={"ui-table"} style={{"minWidth":"1320px"}}>
                        <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(220px,1.5fr) minmax(110px,.8fr) minmax(190px,1.3fr) minmax(150px,1.05fr) minmax(210px,1.4fr) minmax(230px,1.5fr) minmax(120px,.8fr)"}}>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Contract and vendor"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Type"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Term, notice and auto-renew"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Value and currency"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Coverage scope"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Renewal decision"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Owner and document"}
                          </span>
                        </div>
                        {Arr(R(v," contracts ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div className={"ui-table__row"} style={S(Rs(v13,["grid-template-columns: minmax(220px,1.5fr) minmax(110px,.8fr) minmax(190px,1.3fr) minmax(150px,1.05fr) minmax(210px,1.4fr) minmax(230px,1.5fr) minmax(120px,.8fr); align-items: start; padding: "," rowPad "," var(--space-md);"]))}>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v13," c.ref ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-body)"}}>
                                  {T(v13," c.vendor ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," c.type ")}
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," c.term ")}
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v13," c.notice ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"block","fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                                  {T(v13," c.value ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v13," c.valueSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," c.coverage ")}
                                <span style={S(Rs(v13,["display: block; font: var(--type-caption); color: "," c.coverageColour ",";"]))}>
                                  {T(v13," c.coverageSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span aria-hidden={"true"} style={S(Rs(v13,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," c.dot ",";"]))} />
                                  <span style={S(Rs(v13,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," c.stateColour ",";"]))}>
                                    {T(v13," c.state ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                  {T(v13," c.stateSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," c.owner ")}
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v13," c.doc ")}
                                </span>
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                      </div>
                    </div>
                    <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                      {"Decision state is an explicit field on the decision row, not a reading of the words in it: no colour on this screen is chosen by matching part of a label. Source: contract register and period records, read "}
                      {T(v," asAt ")}
                      {". Every figure drills to its invoice or its credit note."}
                    </p>
                  </section>
                  <div style={{"display":"grid","gridTemplateColumns":"minmax(420px, 1.05fr) minmax(400px, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Period records, CTR-2026-0004"} subtitle={"A renewal writes a new period record. The prior period is marked superseded and stays readable."}>
                        <ol style={{"listStyle":"none","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {Arr(R(v," periods ")).map((__it, __i) => { const v14 = { ...v, "p": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <li style={S(Rs(v14,["border: 1px "," p.borderStyle "," "," p.border ","; border-radius: var(--radius-card); padding: var(--space-md); background: "," p.bg ","; min-width: 0;"]))}>
                                <span style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                  <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                    {T(v14," p.title ")}
                                  </span>
                                  <span style={S(Rs(v14,["font: var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand); letter-spacing: var(--tracking-caps); text-transform: uppercase; color: "," p.wordColour ",";"]))}>
                                    {T(v14," p.word ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-body-sm)","color":"var(--text-body)","marginTop":"var(--space-3xs)","textWrap":"pretty"}}>
                                  {T(v14," p.body ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                  {T(v14," p.meta ")}
                                </span>
                              </li>
                            </React.Fragment>
                          ) })}
                        </ol>
                        <p className={"ui-card__foot"}>
                          {"There is no edit control on a period and no renew button here: a period is written, then superseded. The first entitlement period for a software product is written once on the software product register, screen S26. Every period after the first is written here."}
                        </p>
                      </__DS.Card>
                    </div>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Warranty claims through to settlement"} subtitle={"Slice: claims raised against contracts in this register, 01 April 2026 to 22 August 2026. As at 23 August 2026, 09:40 IST."}>
                        <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(130px, 1fr))","gap":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)","paddingBottom":"var(--space-md)"}}>
                          <div style={{"minWidth":"0"}}>
                            <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Raised"}
                            </span>
                            <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {"5"}
                            </span>
                          </div>
                          <div style={{"minWidth":"0"}}>
                            <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Settled"}
                            </span>
                            <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-success)","fontVariantNumeric":"tabular-nums"}}>
                              {"20.0% "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"(1 of 5)"}
                              </span>
                            </span>
                          </div>
                          <div style={{"minWidth":"0"}}>
                            <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Refused"}
                            </span>
                            <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {"20.0% "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"(1 of 5)"}
                              </span>
                            </span>
                          </div>
                          <div style={{"minWidth":"0"}}>
                            <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Open with the vendor"}
                            </span>
                            <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                              {"60.0% "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"(3 of 5)"}
                              </span>
                            </span>
                          </div>
                        </div>
                        <ul style={{"listStyle":"none","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {Arr(R(v," claims ")).map((__it, __i) => { const v14 = { ...v, "k": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <li style={{"display":"grid","gridTemplateColumns":"minmax(0, 1.25fr) minmax(0, 1fr)","gap":"var(--space-md)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)","minWidth":"0"}}>
                                <span style={{"minWidth":"0"}}>
                                  <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," k.ref ")}
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                    {T(v14," k.what ")}
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," k.raised ")}
                                  </span>
                                </span>
                                <span style={{"minWidth":"0"}}>
                                  <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                    <span aria-hidden={"true"} style={S(Rs(v14,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," k.dot ",";"]))} />
                                    <span style={S(Rs(v14,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," k.colour ",";"]))}>
                                      {T(v14," k.state ")}
                                    </span>
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                    {T(v14," k.outcome ")}
                                  </span>
                                </span>
                              </li>
                            </React.Fragment>
                          ) })}
                        </ul>
                        <p className={"ui-card__foot"}>
                          {"Recovered by settlement in this slice: ₹18,500, stored as 1850000 paise, credited against the purchase ledger. A refusal carries its ground and is a decision recorded, so it is grey with its word and never red. Claim lifecycle states sit outside the six flow bands, so only the word alias is shown: the integers are set in the LLD, NEEDS_LIVE_WIRE."}
                        </p>
                      </__DS.Card>
                    </div>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0","maxWidth":"80ch"}}>
                          <h3 className={"ui-card__title"}>
                            {"Rental returns and the lessor's confirmation of receipt"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"CTR-2026-0013, Sterling Rentals Private Limited, 18 laptops, Hyderabad, Westpark lab. Contracted confirmation clock: 7 calendar days from proof of delivery. As at "}
                            {T(v," asAt ")}
                            {"."}
                          </p>
                        </div>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export lines"} />
                        </div>
                      </div>
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                        {"\"We sent it back\" is not evidence. A rental line closes on the lessor's recorded confirmation of receipt, and until then the obligation is open and the unit is still billing. Billed units: 17. Units held at the lab: 14. The difference of 3 units is the open obligation below."}
                      </p>
                      <div className={"ui-table__scroll"} style={{"border":"0"}}>
                        <div className={"ui-table"} style={{"minWidth":"1000px"}}>
                          <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(140px,1fr) minmax(150px,1.1fr) minmax(150px,1.1fr) minmax(190px,1.4fr) minmax(160px,1.1fr) minmax(170px,1.2fr)"}}>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Return line"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Units and tags"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Sent back"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Lessor confirmation of receipt"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Days outstanding"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Billing and line state"}
                            </span>
                          </div>
                          {Arr(R(v," returns ")).map((__it, __i) => { const v14 = { ...v, "r": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(140px,1fr) minmax(150px,1.1fr) minmax(150px,1.1fr) minmax(190px,1.4fr) minmax(160px,1.1fr) minmax(170px,1.2fr)","alignItems":"start"}}>
                                <span className={"ui-table__cell"} style={{"fontWeight":"600","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," r.ref ")}
                                </span>
                                <span className={"ui-table__cell"}>
                                  {T(v14," r.units ")}
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," r.tags ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"}>
                                  {T(v14," r.sent ")}
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," r.sentSub ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"}>
                                  {T(v14," r.confirmed ")}
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," r.confirmedSub ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"} style={S(Rs(v14,["font-variant-numeric: tabular-nums; color: "," r.daysColour ","; font-weight: 600;"]))}>
                                  {T(v14," r.days ")}
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                    {T(v14," r.daysSub ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"}>
                                  <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                    <span aria-hidden={"true"} style={S(Rs(v14,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," r.dot ",";"]))} />
                                    <span style={S(Rs(v14,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," r.colour ",";"]))}>
                                      {T(v14," r.state ")}
                                    </span>
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                    {T(v14," r.billing ")}
                                  </span>
                                </span>
                              </div>
                            </React.Fragment>
                          ) })}
                        </div>
                      </div>
                      <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","alignItems":"flex-start","gap":"var(--space-md)"}}>
                        <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"20px","color":"var(--text-danger)"}}>
                          {"error"}
                        </span>
                        <div style={{"minWidth":"0"}}>
                          <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                            {"Confirmation clock breached: RTN-2026-0012"}
                          </p>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"2px 0 0","textWrap":"pretty"}}>
                            {"Proof of delivery recorded 04 August 2026 and the contracted 7 day clock ran out on 11 August 2026, 12 days ago. The obligation is open, the unit is still billing at ₹2,400 per month, and somebody has to chase Sterling Rentals for the confirmation. RTN-2026-0014 is not an issue: it is 3 days old and its confirmation is due 27 August 2026, so it is grey with its word."}
                          </p>
                        </div>
                      </div>
                      <p className={"ui-card__foot"}>
                        {"Actual paid on this contract, FY 2026 to 2027 to date: ₹1,72,800, 4 invoices, stored as 17280000 paise. Committed for 01 September 2026 to 31 January 2027 at the current billed count: ₹2,04,000. The two are shown separately and never summed. Data gate before hand-back: wipe verified on all 4 units, flow 05 disposal and data gate, stored code NEEDS_LIVE_WIRE, the integers for flow 05 are set in the LLD."}
                      </p>
                    </__DS.Card>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.DefinitionsPanel items={R(v," definitions ")} notes={R(v," defNotes ")} sources={R(v," defSources ")} />
                  </div>
                </main>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  onExport = () => {};

  toneColour(tone) {
    const map = {
      issue: "var(--text-danger)",
      exception: "var(--text-heading)",
      decided: "var(--text-success)",
      covered: "var(--text-success)",
      pending: "var(--text-muted)"
    };
    return map[tone] || map.pending;
  }

  chip(tone, kind, word, ref) {
    const fg = this.toneColour(tone);
    const bd = tone === "issue" ? "var(--text-danger)" : tone === "exception" ? "var(--text-heading)" : "var(--border-default)";
    return { kind, word, ref, fg, bd, tone };
  }

  calendar() {
    const c = (t, k, w, r) => this.chip(t, k, w, r);
    const events = {
      "2026-08-04": [c("pending", "Obligation opened", "Rental return sent, 2 units", "CTR-2026-0013")],
      "2026-08-06": [c("decided", "Closed", "Lessor confirmed receipt, 1 unit", "CTR-2026-0013")],
      "2026-08-10": [c("issue", "Past its date", "Term end, auto-renew fired, no decision", "CTR-2026-0004")],
      "2026-08-11": [c("issue", "Past its date", "Lessor confirmation clock ran out, 1 unit", "CTR-2026-0013")],
      "2026-08-12": [c("decided", "Decision recorded", "Notice served, let lapse 31 August", "CTR-2025-0061")],
      "2026-08-16": [c("exception", "Exception", "Notice window opened, no decision", "CTR-2025-0072")],
      "2026-08-19": [c("decided", "Decision recorded", "Renew, same cover", "CTR-2025-0088")],
      "2026-08-20": [c("pending", "Obligation opened", "Rental return sent, 2 units", "CTR-2026-0013")],
      "2026-08-27": [c("pending", "Scheduled", "Lessor confirmation due, 2 units", "CTR-2026-0013")],
      "2026-08-31": [
        c("decided", "Scheduled", "Reminder fires, decision already recorded", "CTR-2025-0088"),
        c("exception", "Exception", "Reminder fires after the notice window closed", "CTR-2025-0072")
      ],
      "2026-09-03": [c("pending", "Decision open", "Cover ends, 3 units, decision due today", "CTR-2024-0093")]
    };
    const days = [];
    const start = new Date(Date.UTC(2026, 7, 3));
    for (let i = 0; i < 35; i++) {
      const d = new Date(start.getTime() + i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const dom = d.getUTCDate();
      const month = d.getUTCMonth();
      const isToday = iso === "2026-08-23";
      const weekend = i % 7 >= 5;
      days.push({
        iso,
        num: dom,
        tag: isToday ? "Today" : (dom === 1 ? (month === 8 ? "September" : "August") : ""),
        tagColour: isToday ? "var(--text-heading)" : "var(--text-faint)",
        numColour: isToday ? "var(--text-heading)" : "var(--text-muted)",
        bg: isToday ? "var(--surface-inset)" : weekend ? "var(--surface-sunken)" : "var(--surface-card)",
        chips: events[iso] || []
      });
    }
    return days;
  }

  renderVals() {
    const asAt = this.props.asAt ?? "23 August 2026, 09:40 IST";
    const compact = (this.props.density ?? "Comfortable") === "Compact";
    const showDecided = this.props.showDecidedClocks ?? true;
    const days = this.calendar().map(d => ({
      ...d,
      chips: showDecided ? d.chips : d.chips.filter(c => c.tone !== "decided")
    }));

    const green = "var(--text-success)", dark = "var(--text-heading)", muted = "var(--text-muted)", red = "var(--text-danger)";

    const contracts = [
      {
        ref: "CTR-2026-0004", vendor: "Bharti Airtel Limited", type: "ISP",
        term: "11 August 2026 to 10 August 2027", notice: "Notice 60 days. Auto-renew on, fired 11 August 2026.",
        value: "\u20B942,000 per month, INR", valueSub: "Committed 12 months \u20B95,04,000. Actual paid FY to date \u20B91,68,000, 4 invoices.",
        coverage: "1 leased line, 200 Mbps, Bengaluru, Midtown", coverageSub: "Entitlement: circuit and static addresses. No assets attached.", coverageColour: muted,
        state: "Past its date, decision open", stateSub: "Reminder fired 11 July 2026, open 43 days. Renewal period written with no decision recorded.", dot: red, stateColour: red,
        owner: "Meera Rao", doc: "Signed order form, uploaded 04 August 2025"
      },
      {
        ref: "CTR-2025-0061", vendor: "Sundar Systems and Services LLP", type: "AMC",
        term: "01 September 2025 to 31 August 2026", notice: "Notice 15 days. Auto-renew on, cancelled by notice.",
        value: "\u20B98,000 per month, INR", valueSub: "Actual paid FY to date \u20B940,000, 5 invoices. No committed amount beyond 31 August 2026.",
        coverage: "Repair labour, laptops and desktops, Bengaluru and Hyderabad", coverageSub: "Entitlement: labour only, parts billed separately. No assets attached.", coverageColour: muted,
        state: "Decision recorded, let lapse", stateSub: "Notice served 12 August 2026 by Ritu Verma, outside the notice window, so no notice charge. Exit reason: service, repeated non-OEM parts fitted without approval.", dot: green, stateColour: dark,
        owner: "Ritu Verma", doc: "Signed AMC, uploaded 26 August 2025"
      },
      {
        ref: "CTR-2025-0072", vendor: "Skyline Facilities Private Limited", type: "AMC",
        term: "01 October 2025 to 30 September 2026", notice: "Notice 45 days. Auto-renew on.",
        value: "\u20B964,800 per year, INR", valueSub: "Actual paid FY to date \u20B932,400, 2 invoices. Stored as 6480000 paise per year.",
        coverage: "2 UPS units and power backup, Noida office", coverageSub: "Entitlement: quarterly service and parts to \u20B910,000 per visit.", coverageColour: muted,
        state: "Inside the notice window, no decision", stateSub: "Window opened 16 August 2026. Notice period 45 days is longer than the 30 day reminder lead, so the clean exit closed before the reminder fires on 31 August 2026. Exception.", dot: dark, stateColour: dark,
        owner: "Meera Rao", doc: "Signed AMC, uploaded 22 September 2025"
      },
      {
        ref: "CTR-2025-0088", vendor: "ICICI Lombard General Insurance Company Limited", type: "Insurance",
        term: "01 October 2025 to 30 September 2026", notice: "Notice 30 days. Auto-renew off.",
        value: "\u20B92,15,000 premium per year, INR", valueSub: "No actual spend in FY 2026 to 2027: the premium was paid 01 October 2025, in FY 2025 to 2026.",
        coverage: "Laptops in custody states 0120 issued to person and 0140 loaner pool, Bengaluru, Hyderabad, Noida", coverageSub: "Entitlement: theft and accidental damage. Counts per site drill to the register.", coverageColour: muted,
        state: "Decision recorded, renew", stateSub: "Recorded 19 August 2026 by Meera Rao, ahead of the reminder on 31 August 2026. A new period record is written at term end, same cover.", dot: green, stateColour: dark,
        owner: "Meera Rao", doc: "Policy schedule, uploaded 02 October 2025"
      },
      {
        ref: "CTR-2024-0093", vendor: "Apple India Private Limited", type: "AppleCare",
        term: "04 September 2023 to 03 September 2026", notice: "No notice period, so no notice window. Auto-renew off.",
        value: "\u20B98,900 per unit, \u20B926,700 in total, INR", valueSub: "Paid once on 04 September 2023, in FY 2023 to 2024. Stored as 2670000 paise.",
        coverage: "3 MacBook units, Bengaluru, Midtown", coverageSub: "Entitlement: hardware repair and 2 accidental damage incidents per unit.", coverageColour: muted,
        state: "Reminder fired, decision open", stateSub: "Reminder fired 04 August 2026, open 19 days, with Meera Rao. Due by 03 September 2026. No notice window applies, so this is not an exception.", dot: muted, stateColour: muted,
        owner: "Meera Rao", doc: "Cover certificate, uploaded 06 September 2023"
      },
      {
        ref: "CTR-2024-0112", vendor: "Nexcom Infotech Private Limited", type: "Warranty",
        term: "14 May 2024 to 13 May 2027", notice: "No notice period, warranty runs to its end date. Auto-renew off.",
        value: "No separate charge", valueSub: "Included in the purchase price of the units it covers. Purchase cost sits on each asset record and is never conflated with book value.",
        coverage: "84 units across 5 batches, Bengaluru and Hyderabad", coverageSub: "Entitlement: on-site repair, replacement unit in 3 working days.", coverageColour: muted,
        state: "In coverage", stateSub: "Nothing to decide. Reminder fires 13 April 2027. Warranty counterparty flag is set on the vendor, so a claim has an entity to claim against.", dot: green, stateColour: dark,
        owner: "Meera Rao", doc: "Purchase order and warranty terms, uploaded 16 May 2024"
      },
      {
        ref: "CTR-2026-0021", vendor: "Zoho Corporation Private Limited", type: "Licence",
        term: "01 April 2026 to 31 March 2027", notice: "Notice 60 days. Auto-renew on.",
        value: "\u20B94,200 per seat per year, \u20B91,68,000 contracted, INR", valueSub: "Actual paid FY to date \u20B91,68,000, 1 invoice. Stored as 16800000 paise.",
        coverage: "40 seats, subscription seat lane, all sites", coverageSub: "Period 2. Period 1 was written on the software product register, screen S26.", coverageColour: muted,
        state: "Not in the reminder window", stateSub: "Reminder fires 30 January 2027, 30 days before the 01 March 2027 notice window opens.", dot: muted, stateColour: muted,
        owner: "Deepak Menon", doc: "Order form and notice terms, uploaded 28 March 2026"
      },
      {
        ref: "CTR-2026-0013", vendor: "Sterling Rentals Private Limited", type: "Rental",
        term: "01 February 2026 to 31 January 2027", notice: "Notice 30 days. Auto-renew off.",
        value: "\u20B92,400 per unit per month, INR", valueSub: "Actual paid FY to date \u20B91,72,800, 4 invoices. Committed 01 September 2026 to 31 January 2027 \u20B92,04,000.",
        coverage: "18 contracted units, 14 held at Hyderabad, Westpark lab, custody state 0130 issued to location", coverageSub: "1 return past its confirmation clock, 12 days. 17 units still billing.", coverageColour: red,
        state: "Not in the reminder window", stateSub: "Reminder fires 01 January 2027. The open return obligations are tracked on the returns card below, not as a renewal decision.", dot: muted, stateColour: muted,
        owner: "Anita Krishnan", doc: "Master rental agreement, uploaded 24 January 2026"
      }
    ];

    return {
      asAt,
      onExport: this.onExport,
      rowPad: compact ? "var(--space-2xs)" : "var(--space-md)",
      shownCount: contracts.length,
      totalCount: contracts.length,
      contracts,
      railStyle: { borderRight: 0, width: "100%", minWidth: 0, flex: "0 0 auto", background: "transparent", paddingTop: 0 },
      railGroups: [
        { label: "Today", items: [
          { id: "today", icon: "wb_sunny", label: "Today" },
          { id: "tasks", icon: "task_alt", label: "My tasks", badge: 6 }
        ] },
        { label: "Assets", items: [
          { id: "register", icon: "devices", label: "Asset register" },
          { id: "movements", icon: "swap_horiz", label: "Movements" },
          { id: "repairs", icon: "build_circle", label: "Repairs" },
          { id: "transfers", icon: "local_shipping", label: "Transfers" },
          { id: "disposal", icon: "delete_sweep", label: "Disposal and data gate" }
        ] },
        { label: "Software", items: [
          { id: "licences", icon: "grid_view", label: "Licences" },
          { id: "subs", icon: "autorenew", label: "Subscriptions" }
        ] },
        { label: "People", items: [
          { id: "directory", icon: "group", label: "Directory" },
          { id: "joiners", icon: "person_add", label: "Joiners" },
          { id: "leavers", icon: "person_remove", label: "Leavers" }
        ] },
        { label: "Places", items: [
          { id: "sites", icon: "apartment", label: "Sites and labs" },
          { id: "stock", icon: "inventory_2", label: "Stock rooms" }
        ] },
        { label: "Services", items: [
          { id: "vendors", icon: "handshake", label: "Vendors" },
          { id: "contracts", icon: "description", label: "Contracts" },
          { id: "warranties", icon: "verified_user", label: "Warranties" }
        ] },
        { label: "Money", items: [
          { id: "spend", icon: "payments", label: "Spend" },
          { id: "depreciation", icon: "trending_down", label: "Depreciation" }
        ] },
        { label: "Insight", items: [
          { id: "reports", icon: "bar_chart", label: "Reports" },
          { id: "recon", icon: "fact_check", label: "Reconciliation drive" }
        ] },
        { label: "Requests", items: [
          { id: "requests", icon: "assignment", label: "Requests" },
          { id: "approvals", icon: "approval", label: "Approvals", badge: 3 }
        ] }
      ],
      govGroups: [
        { label: "Governance", items: [
          { id: "policies", icon: "policy", label: "Policies" },
          { id: "audit", icon: "history", label: "Audit log" },
          { id: "defs", icon: "menu_book", label: "State definitions" }
        ] }
      ],
      dayNames: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      calDays: days,
      calSeries: [
        { label: "Decision recorded, or cover simply ended", colour: green },
        { label: "Scheduled or waiting, nothing due yet", colour: muted },
        { label: "Exception: inside the notice window with no decision", colour: dark },
        { label: "Past its date with its decision still open", colour: red }
      ],
      knownFacts: [
        { k: "Contract", v: "CTR-2026-0004, ISP leased line, 200 Mbps" },
        { k: "Vendor", v: "Bharti Airtel Limited, active, warranty counterparty not applicable" },
        { k: "Current period", v: "Period 3, 11 August 2026 to 10 August 2027, written by auto-renew" },
        { k: "Prior period", v: "Period 2, 11 August 2025 to 10 August 2026, superseded" },
        { k: "Value", v: "\u20B942,000 per month, INR" },
        { k: "Committed by the renewal", v: "\u20B95,04,000 for 12 months" },
        { k: "Actual paid, FY to date", v: "\u20B91,68,000, 4 invoices, April to July 2026" },
        { k: "Notice period", v: "60 days. The window on period 3 opens 12 June 2027." },
        { k: "Coverage", v: "1 circuit, Bengaluru, Midtown. No assets attached." },
        { k: "Owner", v: "Meera Rao, IT asset manager" },
        { k: "Approval chain", v: "Finance approval on file from period 2, Deepak Menon" },
        { k: "Document", v: "Signed order form, uploaded 04 August 2025" }
      ],
      periods: [
        {
          title: "Period 1: 11 August 2024 to 10 August 2025", word: "Superseded", wordColour: muted,
          border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)",
          body: "\u20B938,000 per month. Closed at term end and superseded by period 2.",
          meta: "Written 02 August 2024. Readable, not editable. Invoices for this period still point here."
        },
        {
          title: "Period 2: 11 August 2025 to 10 August 2026", word: "Superseded", wordColour: muted,
          border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)",
          body: "\u20B942,000 per month. Renewal decision recorded 28 July 2025 by Deepak Menon, renew at the revised rate.",
          meta: "Superseded 11 August 2026 when period 3 was written. No date on this row was overwritten."
        },
        {
          title: "Period 3: 11 August 2026 to 10 August 2027", word: "Live, decision open", wordColour: red,
          border: "var(--text-danger)", borderStyle: "solid", bg: "var(--surface-card)",
          body: "\u20B942,000 per month, \u20B95,04,000 committed. Written by the auto-renewal on 11 August 2026 with no decision recorded against the reminder.",
          meta: "The decision is still open, 43 days. Recording it appends a decision row against this period. Accepting, renegotiating or cancelling all write rows: none of them edits period 3."
        }
      ],
      claims: [
        {
          ref: "CLM-2026-0031", what: "Nexcom warranty CTR-2024-0112. Laptop ORG-LAP-1187, serial NX5R2K9, display panel failure.",
          raised: "Raised 12 July 2026", state: "Settled", dot: green, colour: dark,
          outcome: "Settlement \u20B918,500, credit note CN-4471, credited 04 August 2026. Stored as 1850000 paise."
        },
        {
          ref: "CLM-2026-0036", what: "Nexcom warranty CTR-2024-0112. Laptop ORG-LAP-1204, cracked lid.",
          raised: "Raised 28 July 2026", state: "Refused", dot: dark, colour: dark,
          outcome: "Ground recorded: physical damage excluded by the warranty terms. No settlement. A refusal is a decision recorded, not a breach."
        },
        {
          ref: "CLM-2026-0040", what: "AppleCare CTR-2024-0093. MacBook ORG-MBP-0442, keyboard fault.",
          raised: "Raised 11 August 2026", state: "Open with the vendor", dot: muted, colour: muted,
          outcome: "12 days with Apple India Private Limited. Waiting on the vendor, so grey with its word."
        },
        {
          ref: "CLM-2026-0041", what: "Vaayu peripherals warranty CTR-2026-0019. 4 docking stations, batch VP-1104.",
          raised: "Raised 19 August 2026", state: "Submitted", dot: muted, colour: muted,
          outcome: "4 days, awaiting vendor acknowledgement. No settlement amount exists yet, so none is shown."
        },
        {
          ref: "CLM-2026-0043", what: "Nexcom warranty CTR-2024-0112. Batch claim on 7 units of batch NX-2504.",
          raised: "Raised 20 August 2026", state: "Open with the vendor", dot: muted, colour: muted,
          outcome: "3 days, escalated at L2 on the vendor escalation path. The batch fault cluster itself is the issue and is tracked on screen S33."
        }
      ],
      returns: [
        {
          ref: "RTN-2026-0011", units: "1 unit", tags: "ORG-LAP-0993",
          sent: "04 August 2026", sentSub: "Courier proof of delivery recorded",
          confirmed: "Confirmed 06 August 2026", confirmedSub: "GRN SR-8842, signed by Anand Kulkarni, Sterling Rentals. Evidence attached.",
          days: "Closed", daysSub: "Confirmed in 2 days, inside the 7 day clock", daysColour: dark,
          state: "Closed", dot: green, colour: dark, billing: "Billing stopped 06 August 2026."
        },
        {
          ref: "RTN-2026-0012", units: "1 unit", tags: "ORG-LAP-0994",
          sent: "04 August 2026", sentSub: "Courier proof of delivery recorded",
          confirmed: "Not recorded", confirmedSub: "Nothing received from the lessor. The obligation stays open until it is.",
          days: "19 days", daysSub: "12 days past the contracted 7 day clock", daysColour: red,
          state: "Open obligation, confirmation overdue", dot: red, colour: red, billing: "Still billing \u20B92,400 per month."
        },
        {
          ref: "RTN-2026-0014", units: "2 units", tags: "ORG-LAP-1002, ORG-LAP-1003",
          sent: "20 August 2026", sentSub: "Courier proof of delivery recorded",
          confirmed: "Not recorded", confirmedSub: "Due 27 August 2026 under the contracted 7 day clock.",
          days: "3 days", daysSub: "Inside the 7 day clock", daysColour: dark,
          state: "Open obligation, awaiting the lessor", dot: muted, colour: muted, billing: "Still billing \u20B94,800 per month for the 2 units."
        }
      ],
      definitions: [
        { term: "Slice", definition: "The subset a figure is read from. Every count, cost and list on this screen names its slice and the time it was read." },
        { term: "As-at", definition: "The clock the figures were read at, 23 August 2026, 09:40 IST. Rows appended after that time are not included." },
        { term: "Clock", definition: "Any dated obligation on a contract: a term end, a renewal reminder, a notice window opening, a rental confirmation due date. The calendar plots contract clocks only." },
        { term: "Notice period", definition: "The number of days of notice the contract requires before it can end. Held per contract: 15, 30, 45 and 60 days appear in this register, and warranty and AppleCare have none." },
        { term: "Notice window", definition: "The last stretch before term end, equal in length to the notice period. Inside it, notice served can no longer take effect at term end." },
        { term: "Cancellation outside the notice window", definition: "Notice served before the window opens. The contract ends at term end, no notice charge, no new period record." },
        { term: "Cancellation inside the notice window", definition: "Notice served after the window opens. Notice runs past term end, so the renewal fires and cover is paid pro rata to the notice end date. A distinct action with a distinct consequence, recorded as such." },
        { term: "Renewal reminder", definition: "Fires 30 days ahead of the date it concerns. A reminder nobody decided on is still open and keeps its age. Where the notice period is longer than 30 days, the notice window opens before the reminder fires, which is what CTR-2025-0072 shows." },
        { term: "Decision state", definition: "An explicit field on the decision row: not in the reminder window, reminder fired and decision open, inside the notice window with no decision, past its date with the decision open, or decision recorded. Colour is read from that field, never from the words in a label." },
        { term: "Exception", definition: "A clock inside its notice window with no decision recorded. Drawn with a dark outline, not red: the clean exit has closed, but no clock has yet run out." },
        { term: "Past its date", definition: "A clock whose date has gone by with its decision still open. Red, because the clock has run out and somebody has to act. Where a clock is both an exception and past its date, past its date wins." },
        { term: "Period record", definition: "One row per contracted period, holding contracted quantity, unit price in paise, term start, term end and renewal date. Written once, then superseded. A renewal never edits a period and never overwrites a date." },
        { term: "Superseded period", definition: "A period replaced by a later one. It stays readable so historical invoices still point at the period that governed them." },
        { term: "Auto-renew", definition: "A contract flag. When it is on and no decision is recorded, the renewal writes a new period anyway, which is how CTR-2026-0004 committed twelve months with nobody deciding." },
        { term: "Exit reason", definition: "Captured at cancellation or at lapse, from a fixed list, with one sentence. Recorded on the decision row, never on the contract." },
        { term: "Coverage scope", definition: "What the contract covers: assets, entitlements and locations. Asset counts are per contract and per site. No fleet total is printed anywhere in this product, because the fleet count is unverified." },
        { term: "Warranty claim states", definition: "Submitted, open with the vendor, settled, refused. Claim lifecycle states sit outside the six flow bands, so only the word alias is shown here: the integers are set in the LLD, NEEDS_LIVE_WIRE." },
        { term: "Settlement amount", definition: "The value actually recovered on a settled claim, stored in paise and drilling to its credit note. A refused claim has no settlement amount, so none is shown rather than a zero." },
        { term: "Vendor confirmation of receipt", definition: "The lessor's recorded acknowledgement that a returned unit arrived, with its reference and signatory. It is the evidence that moves a rental line to closed. Proof of delivery alone does not close a line." },
        { term: "Days outstanding", definition: "Calendar days from proof of delivery to the as-at date, on a return line with no confirmation recorded. The contracted confirmation clock on CTR-2026-0013 is 7 days: past it, the line is an issue." },
        { term: "Actual and committed", definition: "Actual is invoices paid inside the period. Committed is contracted value not yet invoiced. They are shown separately and never summed into one number." },
        { term: "Book value", definition: "Not shown here. Purchase cost is what a vendor charged; book value after depreciation lives on the asset record, and the two are never conflated." },
        { term: "Colour on this screen", definition: "Red marks an issue somebody has to act on, and here that is two things only: CTR-2026-0004 past its date with the decision still open, and return line RTN-2026-0012 past its confirmation clock. Waiting, ageing, refusals, lapses, expiries and rules holding somebody back are grey or dark outline with their word. Orange marks the single action being asked for, recording the open decision." },
        { term: "State codes used here", definition: "Custody flow 01: 0120 issued to person, 0130 issued to location, 0140 loaner pool. Contract, renewal, claim and data gate lifecycles are not in flows 01 or 02, so their word aliases are shown and their integers are set in the LLD: NEEDS_LIVE_WIRE for flow 05 disposal and data gate and for the contract and claim lifecycles." }
      ],
      defNotes: "Contracts and their periods are append-only. A renewal is a new period record, a correction is a superseding row, a decision is a decision row, and the movement log behind the custody counts is never deleted. Money is stored as integers in paise and rendered in rupees.",
      defSources: "Contract register, period records, renewal reminder log, claims register, rental return log and purchase ledger. Read 23 August 2026, 09:40 IST. Exports offer PNG and CSV together."
    };
  }
}

export default S34ContractsAndRenewals
