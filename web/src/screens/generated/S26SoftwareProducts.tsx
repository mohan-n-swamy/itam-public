// GENERATED from "S26 Software Products.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S26 Software Products"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Button, Card, ChartFrame, DefinitionsPanel, ExportMenu, NavRail, Radio, ThemeToggle
import './S26SoftwareProducts.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAt": "23 August 2026, 09:40 IST",
  "showProbeEvidence": true,
  "density": "Comfortable"
}

class S26SoftwareProducts extends DCLogic {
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
                  <__DS.NavRail groups={R(v," railGroups ")} active={"products"} />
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
                <main data-screen-label={"S26 Software products"} style={{"padding":"var(--space-3xl) var(--space-xl) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
                  <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                    <div style={{"minWidth":"0","maxWidth":"68ch"}}>
                      <nav className={"ui-crumbs"} aria-label={"Breadcrumb"}>
                        <a href={"#software"}>
                          {"Software"}
                        </a>
                        <span aria-hidden={"true"}>
                          {"/"}
                        </span>
                        <span>
                          {"Product register"}
                        </span>
                      </nav>
                      <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                        {"Software product register and onboarding"}
                      </h1>
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                        {"Screen S26. Slice: software products in the estate register, every onboarding state including proposed and under review, all sites. Seat figures are read from each product's admin API where one exists, and are stated as absent where one does not. Money is FY 2026 to 2027 unless a row says otherwise. As at "}
                        {T(v," asAt ")}
                        {"."}
                      </p>
                    </div>
                    <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export register"} />
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} size={"sm"} icon={"add"}>
                          {"Propose a product"}
                        </__DS.Button>
                      </div>
                    </div>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card tone={"sunken"}>
                      <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <label className={"ui-field"} style={{"flex":"1 1 190px"}}>
                          <span className={"ui-field__label"}>
                            {"Onboarding state"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All states"}
                              </option>
                              <option>
                                {"Proposed"}
                              </option>
                              <option>
                                {"Under review"}
                              </option>
                              <option>
                                {"Approved"}
                              </option>
                              <option>
                                {"Active"}
                              </option>
                              <option>
                                {"Deprecated, no new seats"}
                              </option>
                              <option>
                                {"Retired"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <label className={"ui-field"} style={{"flex":"1 1 210px"}}>
                          <span className={"ui-field__label"}>
                            {"Deprovisioning probe"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"Any probe outcome"}
                              </option>
                              <option>
                                {"Probed, revokes on suspension"}
                              </option>
                              <option>
                                {"Probed, does not revoke"}
                              </option>
                              <option>
                                {"Probed, reclaims on inactivity"}
                              </option>
                              <option>
                                {"Not probed, unknown"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <label className={"ui-field"} style={{"flex":"1 1 190px"}}>
                          <span className={"ui-field__label"}>
                            {"Acquisition lane"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All lanes"}
                              </option>
                              <option>
                                {"Subscription seat, poolable"}
                              </option>
                              <option>
                                {"Bought outright, perpetual"}
                              </option>
                              <option>
                                {"OEM or bundled, machine bound"}
                              </option>
                              <option>
                                {"Lane not yet decided"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0 0 var(--space-sm)","flex":"1 1 220px","textWrap":"pretty"}}>
                          {"Showing "}
                          {T(v," shownCount ")}
                          {" of "}
                          {T(v," totalCount ")}
                          {" products. Register read at "}
                          {T(v," asAt ")}
                          {". Probe findings carry the date they were run, and an unrun probe carries no outcome."}
                        </p>
                      </div>
                    </__DS.Card>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Alert tone={"danger"} title={"Adobe Creative Cloud is assigned beyond its contracted seats: 44 assigned against 40 contracted"}>
                      <p style={{"margin":"0","font":"var(--type-body-sm)","textWrap":"pretty"}}>
                        {"4 seats over, since 11 August 2026. The auto-assignment rule on the Design group grants a seat on first launch with no approval and never reclaims, so the overage grew without a request. Every one of the 4 is billable at ₹4,230 per seat per month, ₹16,920 a month unbudgeted, and the contract has no true-up cap. Somebody has to act: turn the rule off, then reconcile the 4."}
                      </p>
                      <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"var(--space-sm)"}}>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"secondary"} size={"sm"} icon={"rule_settings"}>
                            {"Turn off the auto-assignment rule"}
                          </__DS.Button>
                        </div>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"ghost"} size={"sm"} icon={"fact_check"}>
                            {"Open the 4 extra seats"}
                          </__DS.Button>
                        </div>
                      </div>
                    </__DS.Alert>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Alert tone={"danger"} title={"A live employee lost a Microsoft 365 seat to the inactivity reclaim: 1 seat, 9 days unrestored"}>
                      <p style={{"margin":"0","font":"var(--type-body-sm)","textWrap":"pretty"}}>
                        {"Kavya Menon, lab operations, Hyderabad, Westpark lab, on approved leave. The tenant reclaimed her E3 seat on 14 August 2026 after 61 days without a sign-in, which is the probed behaviour and not a surprise. She is a live employee with no working mailbox, so somebody has to act: restore the seat and exclude the leave roster from the reclaim rule."}
                      </p>
                      <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"var(--space-sm)"}}>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"secondary"} size={"sm"} icon={"restore"}>
                            {"Restore the seat"}
                          </__DS.Button>
                        </div>
                      </div>
                    </__DS.Alert>
                  </div>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                      <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                        {"Product register"}
                      </h2>
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"One row per product. Scroll sideways for the probe, the admin API and the seat columns."}
                      </span>
                    </div>
                    <div className={"ui-table__scroll"}>
                      <div className={"ui-table"} style={{"minWidth":"1680px"}}>
                        <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(220px,1.4fr) minmax(180px,1.2fr) minmax(250px,1.7fr) minmax(210px,1.4fr) minmax(150px,1fr) minmax(260px,1.7fr) minmax(200px,1.3fr) minmax(210px,1.4fr)"}}>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Product and vendor"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Business owner and category"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Data processed, and where it lives"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Security and compliance review"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Admin API and SSO"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Probed deprovisioning behaviour"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Onboarding state"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Seats and lane"}
                          </span>
                        </div>
                        {Arr(R(v," products ")).map((__it, __i) => { const v13 = { ...v, "p": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div className={"ui-table__row"} style={S(Rs(v13,["grid-template-columns: minmax(220px,1.4fr) minmax(180px,1.2fr) minmax(250px,1.7fr) minmax(210px,1.4fr) minmax(150px,1fr) minmax(260px,1.7fr) minmax(200px,1.3fr) minmax(210px,1.4fr); align-items: start; padding: "," rowPad "," var(--space-md);"]))}>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                  {T(v13," p.name ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                  {T(v13," p.vendor ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," p.owner ")}
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v13," p.category ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"} style={{"textWrap":"pretty"}}>
                                {T(v13," p.data ")}
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," p.dataHome ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span aria-hidden={"true"} style={S(Rs(v13,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," p.reviewDot ",";"]))} />
                                  <span style={S(Rs(v13,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," p.reviewColour ",";"]))}>
                                    {T(v13," p.review ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                  {T(v13," p.reviewSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," p.api ")}
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," p.sso ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={S(Rs(v13,["font-size: 16px; color: "," p.probeColour ",";"]))}>
                                    {T(v13," p.probeIcon ")}
                                  </span>
                                  <span style={S(Rs(v13,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," p.probeColour ",";"]))}>
                                    {T(v13," p.probeWord ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-body)","marginTop":"2px","textWrap":"pretty"}}>
                                  {T(v13," p.probeFinding ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                  {T(v13," p.probeDate ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span aria-hidden={"true"} style={S(Rs(v13,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," p.stateDot ",";"]))} />
                                  <span style={S(Rs(v13,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," p.stateColour ",";"]))}>
                                    {T(v13," p.state ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                  {T(v13," p.stateSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={S(Rs(v13,["display: block; font-variant-numeric: tabular-nums; color: "," p.seatColour ","; font-weight: 600;"]))}>
                                  {T(v13," p.seats ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," p.lane ")}
                                </span>
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                      </div>
                    </div>
                    <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","maxWidth":"92ch","textWrap":"pretty"}}>
                      {"Review outcome, probe outcome and onboarding state are each an explicit field on the product row, and colour is read from that field, never from the words in a label: \"not approved\" is not read as approved and \"unverified\" is not read as verified. Onboarding and probe lifecycles sit outside the six flow bands, so the word alias is shown and the stored value is NEEDS_LIVE_WIRE: the integers are set in the LLD. Source: software product register, admin API reads and the security review log, read "}
                      {T(v," asAt ")}
                      {"."}
                    </p>
                  </section>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                    <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                      <div style={{"minWidth":"0","maxWidth":"78ch"}}>
                        <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Deprovisioning"}
                        </span>
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                          {"Probed, not assumed"}
                        </h2>
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                          {"Each finding below was produced by running the leaver path against a real test account and watching what actually happened. A behaviour nobody has probed carries no outcome on this screen, because assuming it revokes is how a leaver keeps access for weeks. As at "}
                          {T(v," asAt ")}
                          {"."}
                        </p>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export findings"} />
                      </div>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(400px, 1fr))","gap":"var(--space-xl)"}}>
                      {Arr(R(v," probes ")).map((__it, __i) => { const v12 = { ...v, "q": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Card>
                              <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                                <div style={{"minWidth":"0"}}>
                                  <h3 className={"ui-card__title"}>
                                    {T(v12," q.product ")}
                                  </h3>
                                  <p className={"ui-card__sub"}>
                                    {T(v12," q.scope ")}
                                  </p>
                                </div>
                                <span style={S(Rs(v12,["display: inline-flex; align-items: center; gap: var(--space-3xs); padding: 3px var(--space-sm); border: 1px solid "," q.badgeBorder ","; border-radius: var(--radius-capsule); font: var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand); letter-spacing: var(--tracking-caps); text-transform: uppercase; color: "," q.badgeColour ","; white-space: nowrap;"]))}>
                                  {T(v12," q.badge ")}
                                </span>
                              </div>
                              <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                                {T(v12," q.finding ")}
                              </p>
                              <dl style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(150px, 1fr))","gap":"var(--space-sm) var(--space-lg)","margin":"0"}}>
                                {Arr(R(v12," q.rows ")).map((__it, __i) => { const v17 = { ...v12, "r": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    <div style={{"minWidth":"0"}}>
                                      <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                        {T(v17," r.k ")}
                                      </dt>
                                      <dd style={S(Rs(v17,["margin: 2px 0 0; font: var(--type-body-sm); color: "," r.colour ","; text-wrap: pretty;"]))}>
                                        {T(v17," r.v ")}
                                      </dd>
                                    </div>
                                  </React.Fragment>
                                ) })}
                              </dl>
                              <p className={"ui-card__foot"}>
                                {T(v12," q.foot ")}
                              </p>
                            </__DS.Card>
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                  </section>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                    <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                      <div style={{"minWidth":"0","maxWidth":"78ch"}}>
                        <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Onboarding, gated sequence"}
                        </span>
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                          {"Notion Business is at approved, and the approved to active step is the one open action"}
                        </h2>
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                          {"Proposed 28 July 2026 by Ritu Verma, operations. Security and compliance review passed 14 August 2026. Approved 18 August 2026 by Deepak Menon, head of IT. Each gate is an appended row, so nothing behind it is edited."}
                        </p>
                      </div>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"repeat(4, minmax(200px, 1fr))","gap":"var(--space-md)"}}>
                      {Arr(R(v," gates ")).map((__it, __i) => { const v12 = { ...v, "g": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={S(Rs(v12,["border: 1px "," g.borderStyle "," "," g.border ","; border-radius: var(--radius-card); padding: var(--space-md); background: "," g.bg ","; display: flex; flex-direction: column; gap: var(--space-2xs); min-width: 0;"]))}>
                            <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={S(Rs(v12,["font-size: 16px; color: "," g.colour ",";"]))}>
                                {T(v12," g.icon ")}
                              </span>
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                {T(v12," g.word ")}
                              </span>
                            </span>
                            <span style={S(Rs(v12,["font: var(--type-caption); color: "," g.colour ","; font-weight: 600;"]))}>
                              {T(v12," g.status ")}
                            </span>
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {T(v12," g.detail ")}
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                          <div style={{"minWidth":"0","maxWidth":"80ch"}}>
                            <h3 className={"ui-card__title"}>
                              {"Duplicate check against what we already own"}
                            </h3>
                            <p className={"ui-card__sub"}>
                              {"Run 18 August 2026 against the register: capability overlap read from each product's category and its recorded functions. Buying a second tool that does what one already does is the cheapest saving in this product, so the check is a gate and not a suggestion."}
                            </p>
                          </div>
                        </div>
                        <div className={"ui-table__scroll"}>
                          <div className={"ui-table"} style={{"minWidth":"1060px"}}>
                            <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(220px,1.3fr) minmax(200px,1.3fr) minmax(180px,1.1fr) minmax(280px,1.8fr)"}}>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Capability asked for"}
                              </span>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Already owned"}
                              </span>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Overlap"}
                              </span>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"What was decided"}
                              </span>
                            </div>
                            {Arr(R(v," dupes ")).map((__it, __i) => { const v15 = { ...v, "d": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(220px,1.3fr) minmax(200px,1.3fr) minmax(180px,1.1fr) minmax(280px,1.8fr)","alignItems":"start"}}>
                                  <span className={"ui-table__cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," d.capability ")}
                                  </span>
                                  <span className={"ui-table__cell"}>
                                    {T(v15," d.owned ")}
                                    <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v15," d.ownedSub ")}
                                    </span>
                                  </span>
                                  <span className={"ui-table__cell"}>
                                    <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                      <span aria-hidden={"true"} style={S(Rs(v15,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," d.dot ",";"]))} />
                                      <span style={S(Rs(v15,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," d.colour ",";"]))}>
                                        {T(v15," d.overlap ")}
                                      </span>
                                    </span>
                                  </span>
                                  <span className={"ui-table__cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," d.decision ")}
                                  </span>
                                </div>
                              </React.Fragment>
                            ) })}
                          </div>
                        </div>
                        <p className={"ui-card__foot"}>
                          {"Outcome recorded 18 August 2026 by Deepak Menon: 1 of the 4 capabilities is already owned, so the contracted quantity was cut from 60 seats to 40 and the wiki capability stays on Confluence. Saving against the original proposal, 20 seats at ₹1,750 per seat per month for 12 months: ₹4,20,000 committed, not spent. A partial overlap is a fact for the decider to weigh, not a fault, so it is grey with its word."}
                        </p>
                      </__DS.Card>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(400px, 1.05fr) minmax(400px, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                            <div style={{"minWidth":"0"}}>
                              <h3 className={"ui-card__title"}>
                                {"The acquisition lane, chosen once"}
                              </h3>
                              <p className={"ui-card__sub"}>
                                {"Recorded as a decision with its date and its decider, never as an editable field. The lane decides whether seats can pool at all, so it is fixed permanently at this step."}
                              </p>
                            </div>
                          </div>
                          <fieldset style={{"border":"0","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            <legend style={{"font":"var(--type-label)","color":"var(--text-heading)","padding":"0 0 var(--space-2xs)"}}>
                              {"Lane for Notion Business"}
                            </legend>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Radio name={"lane"} label={"Subscription seat, recurring and poolable"} hint={"A returned seat goes back to the pool and can be reissued. This is the lane the contract terms describe."} />
                            </div>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Radio name={"lane"} label={"Bought outright, perpetual and transferable"} hint={"A one time purchase, transferable between people, no renewal date."} />
                            </div>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Radio name={"lane"} label={"OEM or bundled, machine bound and never poolable"} hint={"Tied to the machine it shipped with. It dies with the machine and cannot be reissued to a person."} />
                            </div>
                          </fieldset>
                          <label className={"ui-field"}>
                            <span className={"ui-field__label"}>
                              {"One sentence for the record"}
                            </span>
                            <textarea className={"ui-input ui-textarea"} rows={"2"} placeholder={"Why this lane, in one sentence."} />
                            <span className={"ui-field__hint"}>
                              {"Stored on the decision row with your name and the time. Vendor, contract terms and the review outcome are already held, so none of them is asked here."}
                            </span>
                          </label>
                          <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-md)","background":"var(--surface-sunken)","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                            <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                              {"What recording this does"}
                            </span>
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"The lane is written once and then shown as a fact, with the decision date and the decider beside it. There is no edit control on it afterwards: a lane that turned out wrong is corrected by a superseding decision row that states what changed and why."}
                            </span>
                          </div>
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                              {"Lanes already fixed in the register"}
                            </span>
                            <dl style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(170px, 1fr))","gap":"var(--space-sm) var(--space-lg)","margin":"0"}}>
                              {Arr(R(v," fixedLanes ")).map((__it, __i) => { const v16 = { ...v, "l": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  <div style={{"minWidth":"0"}}>
                                    <dt style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                      {T(v16," l.product ")}
                                    </dt>
                                    <dd style={{"margin":"2px 0 0","font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                      {T(v16," l.lane ")}
                                    </dd>
                                    <dd style={{"margin":"2px 0 0","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v16," l.fixed ")}
                                    </dd>
                                  </div>
                                </React.Fragment>
                              ) })}
                            </dl>
                          </div>
                          <div style={{"marginTop":"auto","display":"flex","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"} size={"sm"} icon={"how_to_reg"}>
                                {"Fix the lane and go active"}
                              </__DS.Button>
                            </div>
                          </div>
                          <p className={"ui-card__foot"}>
                            {"A lane is never asked twice. The instrument control software that shipped with the analyser is machine bound, so its seats can never pool to a person, and that is a fact of the lane and not a restriction anyone applied."}
                          </p>
                        </__DS.Card>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                            <div style={{"minWidth":"0"}}>
                              <h3 className={"ui-card__title"}>
                                {"First entitlement period, written here and only here"}
                              </h3>
                              <p className={"ui-card__sub"}>
                                {"This screen is the only place a product's first period is written. Quantity and price come from the approved proposal and the signed order form, so they are shown, not asked."}
                              </p>
                            </div>
                          </div>
                          <dl style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(190px, 1fr))","gap":"var(--space-md) var(--space-lg)","margin":"0"}}>
                            {Arr(R(v," firstPeriod ")).map((__it, __i) => { const v15 = { ...v, "f": __it, $index: __i }; return (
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
                          <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-md)","background":"var(--surface-sunken)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"16px","color":"var(--text-muted)"}}>
                                {"description"}
                              </span>
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                {"Contract form, embedded from screen S34 contracts"}
                              </span>
                            </span>
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"This is the contracts screen's own form, mounted here. It is what carries the contract itself and its notice period, so there is no second contract form in this product."}
                            </span>
                            <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(180px, 1fr))","gap":"var(--space-sm)"}}>
                              <label className={"ui-field"}>
                                <span className={"ui-field__label"}>
                                  {"Notice period, days"}
                                </span>
                                <input className={"ui-input"} type={"number"} value={"30"} style={{"fontVariantNumeric":"tabular-nums"}} />
                                <span className={"ui-field__hint"}>
                                  {"The one field the order form does not state."}
                                </span>
                              </label>
                              <label className={"ui-field"}>
                                <span className={"ui-field__label"}>
                                  {"Signed contract document"}
                                </span>
                                <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"16px","color":"var(--text-success)"}}>
                                    {"check_circle"}
                                  </span>
                                  {"Order form, uploaded 18 August 2026\n"}
                                </span>
                                <span className={"ui-field__hint"}>
                                  {"Already attached to the approval, so it is not asked again."}
                                </span>
                              </label>
                            </div>
                          </div>
                          <div style={{"border":"1px solid var(--text-heading)","borderRadius":"var(--radius-card)","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"east"}
                              </span>
                              {"The boundary\n"}
                            </span>
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"Every period after this one is written on screen S34 contracts, never here. There is no renew control on this screen by design: a renewal is a new period record with the prior period marked superseded, and that record belongs to the contracts calendar that watches its notice window."}
                            </span>
                          </div>
                          <p className={"ui-card__foot"}>
                            {"Unit price is stored as an integer in paise: ₹1,750 per seat per month is 175000 paise. Committed for the first period, 40 seats for 12 months, is ₹8,40,000. Actual spend on this product is nil so far, because nothing has been invoiced, and the two figures are never summed."}
                          </p>
                        </__DS.Card>
                      </div>
                    </div>
                  </section>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0","maxWidth":"80ch"}}>
                          <h3 className={"ui-card__title"}>
                            {"Retirement is gated on seat count, and deprecated is not retired"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"Slice: products with a retirement request open, all sites. Seat counts read from each product's admin API at "}
                            {T(v," asAt ")}
                            {"."}
                          </p>
                        </div>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export seats"} />
                        </div>
                      </div>
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(360px, 1fr))","gap":"var(--space-xl)"}}>
                        <div style={{"border":"1px solid var(--text-heading)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                              {"Slack Pro cannot be retired"}
                            </span>
                            <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-3xs)","padding":"3px var(--space-sm)","border":"1px solid var(--text-heading)","borderRadius":"var(--radius-capsule)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                              {"Blocked by the gate"}
                            </span>
                          </div>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Retirement requested 20 August 2026 by Ritu Verma. 23 live seats remain, so the gate holds: retiring a product with live seats would strand the people holding them. The rule is doing its job, so this is a dark outline and not red."}
                          </p>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"secondary"} size={"sm"} disabled={R(v," true ")} icon={"lock"}>
                              {"Retire, blocked by 23 live seats"}
                            </__DS.Button>
                          </div>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Available now instead: deprecate it. Deprecated means no new seats, existing seats keep working, so the 23 can drain by attrition. It is a different state from retired, and the register holds both separately."}
                          </p>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"secondary"} size={"sm"} icon={"block"}>
                              {"Deprecate, no new seats"}
                            </__DS.Button>
                          </div>
                        </div>
                        <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-sunken)","display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                            <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                              {"Zoom Pro is deprecated, and can be retired"}
                            </span>
                            <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-3xs)","padding":"3px var(--space-sm)","border":"1px solid var(--border-default)","borderRadius":"var(--radius-capsule)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                              {"Gate clear"}
                            </span>
                          </div>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Deprecated 12 May 2026 by Deepak Menon: no new seats since. The last live seat was released 09 August 2026, so 0 live seats remain and the gate is clear. Deprecated is not retired, so the product is still on the register with its contract running to 30 November 2026."}
                          </p>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Retiring it does not cancel the contract. The cancellation, its notice window and its exit reason are handled on screen S34 contracts."}
                          </p>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"secondary"} size={"sm"} icon={"archive"}>
                              {"Retire product"}
                            </__DS.Button>
                          </div>
                        </div>
                      </div>
                      <p className={"ui-card__foot"}>
                        {"Live seat means an assignment that has not been released, read from the admin API. Where a product has no admin API, live seats cannot be counted from the vendor and the gate reads the register's own assignment rows instead, stating which source it used. No utilisation figure is used by this gate: assignment and utilisation are different questions, and one of them is not answerable for every product."}
                      </p>
                    </__DS.Card>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.ChartFrame title={"Contracted seats against assigned seats, by product"} subtitle={"Read from each product's admin API. Assigned is what the vendor reports as granted, not what anyone uses. Bars are 10px."} series={R(v," seatSeries ")} source={"Source: admin API reads on Microsoft 365, Google Workspace, Adobe Creative Cloud and Slack, plus contracted quantities from the current period records. Read 23 August 2026, 09:40 IST. Every bar carries its counts, so no reading depends on colour."}>
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {Arr(R(v," seatRows ")).map((__it, __i) => { const v13 = { ...v, "s": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div style={{"display":"grid","gridTemplateColumns":"minmax(210px, 1fr) minmax(220px, 1.5fr) minmax(230px, 1.2fr)","gap":"var(--space-md)","alignItems":"center"}}>
                              <span style={{"minWidth":"0"}}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                  {T(v13," s.product ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," s.lane ")}
                                </span>
                              </span>
                              <span style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"4px"}}>
                                <span aria-hidden={"true"} style={{"display":"block","height":"10px","borderRadius":"var(--radius-capsule)","background":"var(--surface-inset)","overflow":"hidden"}}>
                                  <span style={S(Rs(v13,["display: block; height: 10px; width: "," s.width ","; background: "," s.colour ",";"]))} />
                                </span>
                                <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                  {T(v13," s.figure ")}
                                </span>
                              </span>
                              <span style={{"minWidth":"0"}}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span aria-hidden={"true"} style={S(Rs(v13,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," s.colour ",";"]))} />
                                  <span style={S(Rs(v13,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," s.colour ",";"]))}>
                                    {T(v13," s.word ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                  {T(v13," s.note ")}
                                </span>
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","alignItems":"flex-start","gap":"var(--space-md)"}}>
                          <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)"}}>
                            {"remove"}
                          </span>
                          <div style={{"minWidth":"0"}}>
                            <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                              {"Utilisation: no figure, for any product on this chart"}
                            </p>
                            <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"2px 0 0","textWrap":"pretty"}}>
                              {"Adobe's admin API reports assignment and not utilisation, and no last-used signal is exposed. Deriving a utilisation percentage from assignment would invent the measure, so the row is named and left without a number. Notion Business has no bar at all: it is approved and not yet active, so no seat has been assigned and there is nothing to count."}
                            </p>
                          </div>
                        </div>
                      </div>
                    </__DS.ChartFrame>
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

  renderVals() {
    const asAt = this.props.asAt ?? "23 August 2026, 09:40 IST";
    const compact = (this.props.density ?? "Comfortable") === "Compact";
    const showProbeDetail = this.props.showProbeEvidence ?? true;

    const green = "var(--text-success)", dark = "var(--text-heading)", muted = "var(--text-muted)", red = "var(--text-danger)";

    const products = [
      {
        name: "Microsoft 365 E3", vendor: "Microsoft Regional Sales Pte Limited",
        owner: "Deepak Menon, head of IT", category: "Productivity and mail",
        data: "Employee mail, documents, calendars. Patient identifiers appear in attachments on the pathology mailbox.",
        dataHome: "Data at rest in the India Central region, tenant residency confirmed 04 April 2024.",
        review: "Passed", reviewDot: green, reviewColour: dark, reviewSub: "Security and compliance review 22 March 2024. Next review due 22 March 2027.",
        api: "Admin API, yes", sso: "SSO in front, SSO OAuth via Entra federation.",
        probeWord: "Probed, reclaims on inactivity", probeIcon: "science", probeColour: dark,
        probeFinding: "The tenant reclaims a seat after about 60 days without a sign-in and will take a live employee's seat. 1 live employee has lost a seat this way and it is still unrestored, which is the open issue at the top of this screen.",
        probeDate: "Probed 11 June 2026, re-probed 15 August 2026",
        state: "Active", stateDot: green, stateColour: dark, stateSub: "Active since 04 April 2024. Stored value NEEDS_LIVE_WIRE, integers set in the LLD.",
        seats: "214 assigned of 220 contracted", seatColour: dark, lane: "Subscription seat, poolable. Lane fixed 04 April 2024 by Deepak Menon."
      },
      {
        name: "Google Workspace Business Plus", vendor: "Google Cloud India Private Limited",
        owner: "Deepak Menon, head of IT", category: "Identity and collaboration",
        data: "Employee identity, mail, drive files. No patient identifiers by policy, spot checked 08 August 2026.",
        dataHome: "Data at rest in multiple regions, no India-only residency on this plan. Recorded as a known limitation.",
        review: "Passed with conditions", reviewDot: dark, reviewColour: dark, reviewSub: "Review 19 January 2025. Condition: no patient data in Drive, audited quarterly. A condition is a decision, not a fault.",
        api: "Admin API, yes", sso: "It is the identity provider behind SSO OAuth, so SSO does not sit in front of it.",
        probeWord: "Probed, does not revoke downstream", probeIcon: "science", probeColour: dark,
        probeFinding: "Suspending the account blocks Google sign-in but does not revoke third-party OAuth tokens, and downstream SSO'd seats keep working. The test account held a working token for 31 days after suspension.",
        probeDate: "Probed 03 July 2026",
        state: "Active", stateDot: green, stateColour: dark, stateSub: "Active since 04 April 2024. Stored value NEEDS_LIVE_WIRE, integers set in the LLD.",
        seats: "231 assigned of 240 contracted", seatColour: dark, lane: "Subscription seat, poolable. Lane fixed 04 April 2024 by Deepak Menon."
      },
      {
        name: "Adobe Creative Cloud, all apps", vendor: "Adobe Systems India Private Limited",
        owner: "Ritu Verma, brand and content", category: "Design and content",
        data: "Marketing artwork and brand files. No employee or patient records.",
        dataHome: "Creative Cloud storage, United States region. Recorded, and accepted for non-personal data.",
        review: "Passed", reviewDot: green, reviewColour: dark, reviewSub: "Review 07 February 2025. Scope limited to non-personal data.",
        api: "Admin API, yes, assignment only", sso: "SSO in front, federated to SSO OAuth.",
        probeWord: "Probed, grants without approval", probeIcon: "science", probeColour: dark,
        probeFinding: "The admin API reports assignment but not utilisation, and no last-used signal exists. Auto-assignment rules grant a seat on first launch with no approval and never reclaim, which is how the contracted quantity was passed.",
        probeDate: "Probed 21 May 2026, re-probed 12 August 2026",
        state: "Active, seat overage open", stateDot: red, stateColour: red, stateSub: "44 assigned against 40 contracted since 11 August 2026, billing unbudgeted. Somebody has to act.",
        seats: "44 assigned of 40 contracted", seatColour: red, lane: "Subscription seat, poolable. Lane fixed 07 February 2025 by Deepak Menon."
      },
      {
        name: "Slack Pro", vendor: "Slack Technologies Limited",
        owner: "Ritu Verma, operations", category: "Messaging",
        data: "Internal messages and shared files. Patient identifiers prohibited by policy.",
        dataHome: "United States region. No India residency option on this plan.",
        review: "Passed with conditions", reviewDot: dark, reviewColour: dark, reviewSub: "Review 14 November 2024. Condition: retention capped at 90 days.",
        api: "Admin API, yes", sso: "SSO in front, federated to SSO OAuth.",
        probeWord: "Probed, revokes on suspension", probeIcon: "science", probeColour: green,
        probeFinding: "Suspending the account through SCIM removed the seat within 4 minutes and invalidated the session token. The cleanest leaver path of the four probed.",
        probeDate: "Probed 03 July 2026",
        state: "Active, retirement requested", stateDot: muted, stateColour: muted, stateSub: "Requested 20 August 2026 by Ritu Verma. Waiting on the seat gate, so grey with its word.",
        seats: "23 live seats of 30 contracted", seatColour: dark, lane: "Subscription seat, poolable. Lane fixed 14 November 2024 by Deepak Menon."
      },
      {
        name: "Notion Business", vendor: "Notion Labs Incorporated",
        owner: "Ritu Verma, operations", category: "Documents and wiki",
        data: "Operating procedures and meeting notes. No patient identifiers, no employee records.",
        dataHome: "United States region, declared in the order form. Recorded as a known limitation.",
        review: "Passed", reviewDot: green, reviewColour: dark, reviewSub: "Review 14 August 2026, conditions none.",
        api: "Admin API, yes", sso: "SSO in front at go live, federated to SSO OAuth. Configured, not yet enforced.",
        probeWord: "Not probed, unknown", probeIcon: "help", probeColour: muted,
        probeFinding: "The leaver path has not been run against a test account, so the deprovisioning behaviour is unknown and no outcome is recorded. It is not assumed safe: the probe is a condition of going active.",
        probeDate: "No probe date, nothing has been run",
        state: "Approved", stateDot: muted, stateColour: muted, stateSub: "Approved 18 August 2026 by Deepak Menon. Waiting on the approved to active step, so grey with its word.",
        seats: "No seat has been assigned", seatColour: muted, lane: "Lane not yet decided. It is fixed at the approved to active step below."
      },
      {
        name: "Zoom Pro", vendor: "Zoom Communications Incorporated",
        owner: "Ritu Verma, operations", category: "Video meetings",
        data: "Meeting metadata. Recording disabled at the tenant, so no meeting content is stored.",
        dataHome: "Singapore region, set 11 August 2023.",
        review: "Passed", reviewDot: green, reviewColour: dark, reviewSub: "Review 11 August 2023. Superseded by the Microsoft Teams consolidation decision.",
        api: "Admin API, yes", sso: "SSO in front, federated to SSO OAuth.",
        probeWord: "Probed, revokes on suspension", probeIcon: "science", probeColour: green,
        probeFinding: "Suspension through SCIM removed the seat within 2 minutes. Re-probing is not planned: the product is deprecated.",
        probeDate: "Probed 03 July 2026",
        state: "Deprecated, no new seats", stateDot: muted, stateColour: muted, stateSub: "Decision recorded 12 May 2026 by Deepak Menon. A decision, so grey with its word. Not retired.",
        seats: "0 live seats of 25 contracted", seatColour: muted, lane: "Subscription seat, poolable. Lane fixed 11 August 2023 by Deepak Menon."
      },
      {
        name: "Tally Prime", vendor: "Tally Solutions Private Limited",
        owner: "Deepak Menon, finance systems", category: "Accounting",
        data: "Financial ledgers and vendor records. No patient identifiers.",
        dataHome: "On the finance workstation at Bengaluru, Midtown, custody state 0130 issued to location. Backups to the finance file server.",
        review: "Passed", reviewDot: green, reviewColour: dark, reviewSub: "Review 19 September 2023. On-premise scope, no vendor data processing.",
        api: "No admin API", sso: "No SSO. Local account on the machine, reviewed each quarter.",
        probeWord: "Probed, no seat to revoke", probeIcon: "science", probeColour: dark,
        probeFinding: "The licence is bound to the machine and not to a person, so there is no seat for a leaver to keep. Removal is a machine action recorded on the asset, not a deprovisioning step.",
        probeDate: "Probed 03 July 2026",
        state: "Active", stateDot: green, stateColour: dark, stateSub: "Active since 19 September 2023. Stored value NEEDS_LIVE_WIRE, integers set in the LLD.",
        seats: "2 perpetual licences, both installed", seatColour: dark, lane: "Bought outright, perpetual and transferable. Lane fixed 19 September 2023 by Deepak Menon."
      }
    ];

    const probes = [
      {
        product: "Google Workspace Business Plus",
        scope: "Leaver path run against a test account, sanjana.test, on 03 July 2026.",
        badge: "Probed, does not revoke downstream", badgeBorder: "var(--text-heading)", badgeColour: dark,
        finding: "Suspending the Google account blocked Google sign-in immediately. It did not revoke third-party OAuth tokens, and it did not remove the seats held in products federated behind it. Those linger.",
        rows: [
          { k: "Google sign-in blocked", v: "Immediately", colour: dark },
          { k: "Third-party OAuth token", v: "Still valid 31 days later, when the probe was closed", colour: dark },
          { k: "Downstream SSO'd seat", v: "Still assigned in 2 of the 3 products tested", colour: dark },
          { k: "What the offboarding runbook now does", v: "Revokes tokens per product, then suspends. Never the other way round.", colour: dark }
        ],
        foot: showProbeDetail
          ? "Evidence: token introspection log and the two admin API seat reads, attached to the finding. The behaviour is a recorded fact about the product, not a fault to fix, so it is grey and dark, never red. What would be red is a live leaver still holding access, and there is none open today."
          : "Evidence attached to the finding. The behaviour is a recorded fact about the product, not a fault to fix."
      },
      {
        product: "Microsoft 365 E3",
        scope: "Inactivity reclaim observed on the live tenant, first probed 11 June 2026, re-probed 15 August 2026.",
        badge: "Probed, reclaims on inactivity", badgeBorder: "var(--text-heading)", badgeColour: dark,
        finding: "The tenant reclaims a seat after about 60 days without a sign-in. The reclaim does not ask whether the person still works here, so it can and does take a live employee's seat.",
        rows: [
          { k: "Observed reclaim threshold", v: "61 days without a sign-in, on the one case measured", colour: dark },
          { k: "Live employees affected", v: "1, Kavya Menon, seat taken 14 August 2026 and not restored, 9 days", colour: red },
          { k: "Leavers correctly reclaimed", v: "6 in the last quarter", colour: dark },
          { k: "Runbook change made", v: "Exclude the approved leave roster from the reclaim rule. Not yet applied.", colour: dark }
        ],
        foot: "The behaviour is a fact and stays grey. The live employee without a mailbox is the issue, and that one line is red because somebody has to act on it today."
      },
      {
        product: "Adobe Creative Cloud, all apps",
        scope: "Admin API read and auto-assignment rule inspection, 21 May 2026, re-probed 12 August 2026.",
        badge: "Probed, grants without approval", badgeBorder: "var(--text-heading)", badgeColour: dark,
        finding: "The admin API reports which seats are assigned. It does not report utilisation and exposes no last-used signal, so nobody can tell an idle seat from a used one. Auto-assignment rules grant on first launch with no approval and never reclaim.",
        rows: [
          { k: "Assignment visible", v: "Yes, 44 seats assigned", colour: dark },
          { k: "Utilisation visible", v: "No figure. The API exposes no utilisation or last-used field, so none is shown.", colour: muted },
          { k: "Auto-assignment rules live", v: "1, on the Design group. Grants with no approval, never reclaims.", colour: dark },
          { k: "Over contracted quantity", v: "4 seats over, since 11 August 2026, all billable", colour: red }
        ],
        foot: "The absence of utilisation is stated rather than filled in: a percentage derived from assignment would invent the measure. The overage is red because it is spending money now and can be stopped today."
      },
      {
        product: "Notion Business",
        scope: "No probe has been run. The product is approved and not yet active.",
        badge: "Not probed, unknown", badgeBorder: "var(--border-default)", badgeColour: muted,
        finding: "The leaver path has not been run against a test account, so what happens to a seat and its tokens on suspension is unknown. It is recorded as unknown, not as safe, and the probe is a condition of the approved to active step.",
        rows: [
          { k: "Probe outcome", v: "None. Nothing has been run, so there is no finding and no date.", colour: muted },
          { k: "Assumed behaviour", v: "None recorded. Assuming revocation is what let a leaver keep a token for 31 days elsewhere.", colour: muted },
          { k: "Blocks going active", v: "Yes. The probe is on the approved to active checklist.", colour: dark },
          { k: "Owner of the probe", v: "Anita Krishnan, IT operations", colour: dark }
        ],
        foot: "An unrun probe carries no failure count and no age against the product, because no work has been done to age. Unknown is a fact and not a fault, so it is grey with its word."
      }
    ];

    return {
      asAt,
      onExport: this.onExport,
      rowPad: compact ? "var(--space-2xs)" : "var(--space-md)",
      shownCount: products.length,
      totalCount: products.length,
      products,
      probes,
      railStyle: { borderRight: 0, width: "100%", minWidth: 0, flex: "0 0 auto", background: "transparent", paddingTop: 0 },
      railGroups: [
        { label: "Today", items: [
          { id: "today", icon: "wb_sunny", label: "Today" },
          { id: "tasks", icon: "task_alt", label: "My tasks", badge: 6 }
        ] },
        { label: "Assets", items: [
          { id: "register", icon: "devices", label: "Asset register" },
          { id: "skus", icon: "category", label: "SKU catalogue" },
          { id: "movements", icon: "swap_horiz", label: "Movements" },
          { id: "repairs", icon: "build_circle", label: "Repairs" },
          { id: "disposal", icon: "delete_sweep", label: "Disposal and data gate" }
        ] },
        { label: "Software", items: [
          { id: "products", icon: "grid_view", label: "Product register" },
          { id: "seats", icon: "confirmation_number", label: "Seats and entitlements" },
          { id: "reclaim", icon: "autorenew", label: "Reclaim queue" }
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
      gates: [
        {
          word: "Proposed", status: "Cleared 28 July 2026", icon: "check_circle", colour: green,
          detail: "Raised by Ritu Verma, operations, with the business case and the vendor's order form.",
          border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)"
        },
        {
          word: "Under review", status: "Cleared 14 August 2026", icon: "check_circle", colour: green,
          detail: "Security and compliance review passed with no conditions. Data processed and its residency recorded on the product row.",
          border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)"
        },
        {
          word: "Approved", status: "Current gate, since 18 August 2026", icon: "trip_origin", colour: dark,
          detail: "Approved by Deepak Menon, head of IT, after the duplicate check cut the quantity from 60 seats to 40.",
          border: "var(--text-heading)", borderStyle: "solid", bg: "var(--surface-card)"
        },
        {
          word: "Active", status: "Not reached", icon: "radio_button_unchecked", colour: muted,
          detail: "Needs the lane fixed, the first period written, and the deprovisioning probe run. No seat has been assigned, so there is nothing to count yet.",
          border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)"
        }
      ],
      dupes: [
        {
          capability: "Shared documents and pages",
          owned: "Google Workspace Business Plus", ownedSub: "Active, 231 seats assigned",
          overlap: "Partial overlap", dot: dark, colour: dark,
          decision: "Kept in the proposal. Docs covers files, not structured operating procedures with databases, and the review agreed the gap is real."
        },
        {
          capability: "Team wiki",
          owned: "Confluence Standard", ownedSub: "Active, 46 seats assigned, owned by engineering",
          overlap: "Full overlap", dot: muted, colour: muted,
          decision: "Cut from the proposal. Engineering already runs the wiki on Confluence, so the wiki capability stays there and 20 of the 60 proposed seats were removed."
        },
        {
          capability: "Task and project tracking",
          owned: "Jira Software", ownedSub: "Active, 88 seats assigned, owned by engineering",
          overlap: "Partial overlap", dot: dark, colour: dark,
          decision: "Kept, scoped. Jira stays the system of record for engineering work. Notion is for operations checklists only, and that boundary is written into the approval."
        },
        {
          capability: "Lab standard operating procedure versioning",
          owned: "Nothing in the register", ownedSub: "No product covers this today",
          overlap: "No overlap", dot: green, colour: green,
          decision: "Kept. This is the capability the proposal exists for, and no owned product provides it."
        }
      ],
      fixedLanes: [
        { product: "Microsoft 365 E3", lane: "Subscription seat, poolable", fixed: "Fixed 04 April 2024 by Deepak Menon" },
        { product: "Google Workspace Business Plus", lane: "Subscription seat, poolable", fixed: "Fixed 04 April 2024 by Deepak Menon" },
        { product: "Tally Prime", lane: "Bought outright, perpetual and transferable", fixed: "Fixed 19 September 2023 by Deepak Menon" },
        { product: "Instrument control software", lane: "OEM or bundled, machine bound and never poolable", fixed: "Fixed 02 February 2025 by Anita Krishnan" }
      ],
      firstPeriod: [
        { k: "Product", v: "Notion Business, Notion Labs Incorporated" },
        { k: "Contracted quantity", v: "40 seats, cut from 60 by the duplicate check" },
        { k: "Unit price", v: "\u20B91,750 per seat per month, stored as 175000 paise" },
        { k: "Term start", v: "01 September 2026" },
        { k: "Term end", v: "31 August 2027" },
        { k: "Renewal date", v: "31 August 2027, reminder fires 01 August 2027" },
        { k: "Committed for the period", v: "\u20B98,40,000, 40 seats for 12 months" },
        { k: "Actual spend to date", v: "Nil. Nothing has been invoiced yet, so no actual figure exists." },
        { k: "Business owner", v: "Ritu Verma, operations. Read from the approval, not asked." },
        { k: "Period number", v: "Period 1. This is the only period this screen can write." }
      ],
      seatSeries: [
        { label: "Assigned within the contracted quantity", colour: green },
        { label: "Assigned beyond the contracted quantity, an open issue", colour: red },
        { label: "Draining by attrition under a deprecation decision", colour: muted }
      ],
      seatRows: [
        {
          product: "Microsoft 365 E3", lane: "Subscription seat, poolable",
          width: "97%", colour: green, figure: "214 assigned of 220 contracted, 97.3 percent (214 of 220)",
          word: "Within the quantity", note: "6 seats spare in the pool."
        },
        {
          product: "Google Workspace Business Plus", lane: "Subscription seat, poolable",
          width: "96%", colour: green, figure: "231 assigned of 240 contracted, 96.3 percent (231 of 240)",
          word: "Within the quantity", note: "9 seats spare in the pool."
        },
        {
          product: "Adobe Creative Cloud, all apps", lane: "Subscription seat, poolable",
          width: "100%", colour: red, figure: "44 assigned of 40 contracted, 110.0 percent (44 of 40)",
          word: "Over the quantity", note: "4 seats over since 11 August 2026, billing unbudgeted. Somebody has to act."
        },
        {
          product: "Slack Pro", lane: "Subscription seat, poolable",
          width: "77%", colour: green, figure: "23 live of 30 contracted, 76.7 percent (23 of 30)",
          word: "Within the quantity", note: "The 23 live seats are what blocks retirement, on the gate above."
        },
        {
          product: "Zoom Pro", lane: "Subscription seat, poolable, deprecated",
          width: "0%", colour: muted, figure: "0 live of 25 contracted, 0.0 percent (0 of 25)",
          word: "Drained", note: "Deprecated 12 May 2026, last seat released 09 August 2026. A decision, so grey with its word."
        }
      ],
      definitions: [
        { term: "Slice", definition: "The subset a figure is read from. Every count, cost and list on this screen names its slice and the time it was read." },
        { term: "As-at", definition: "The clock the figures were read at, 23 August 2026, 09:40 IST. Rows appended after that time are not included." },
        { term: "Software product", definition: "One purchasable tool in the estate, with its own vendor, business owner, data footprint and entitlement periods. Two editions of one vendor's tool are two products where they carry different terms." },
        { term: "Data processed, and where it lives", definition: "What the product handles and the region its data rests in, recorded per product. A region with no India residency option is recorded as a known limitation, which is a fact and not a fault." },
        { term: "Security and compliance review", definition: "An outcome with a date: passed, passed with conditions, or not approved. A condition is a decision that lets the product in with a boundary, so it is dark or grey with its word and never red. The outcome is an explicit field and colour is read from it, never from the words in the label." },
        { term: "Admin API", definition: "Whether the vendor exposes an interface this product can read seats from. Where there is none, seat counts are read from the register's own assignment rows and the source is stated." },
        { term: "Probed deprovisioning behaviour", definition: "What actually happens to a seat and its tokens when a person is suspended, established by running the leaver path against a test account. Recorded as a finding with its date and its evidence." },
        { term: "Not probed, unknown", definition: "No probe has been run, so no outcome exists. Recorded as unknown and never as safe. An unrun probe carries no failure count and no age, because no work has happened to count." },
        { term: "Single sign-on in front", definition: "Whether authentication is federated to SSO OAuth. It is separate from deprovisioning: Google Workspace sits behind SSO for other products and still leaves their seats assigned after suspension." },
        { term: "Onboarding states", definition: "Proposed, under review, approved, active, and after that deprecated or retired. Each gate is an appended row. These sit outside the six flow bands, so the word alias is shown and the stored value is NEEDS_LIVE_WIRE: the integers are set in the LLD." },
        { term: "Duplicate check", definition: "A gate at approval that compares the capability asked for against what the register already owns: full overlap, partial overlap or no overlap. A full overlap cuts the capability from the proposal." },
        { term: "Acquisition lane", definition: "Chosen once and permanently fixed as a decision carrying its date and its decider. Subscription seat is recurring and poolable. Bought outright is perpetual and transferable. OEM or bundled is machine bound and never poolable. The lane decides whether seats can pool at all." },
        { term: "First entitlement period", definition: "Contracted quantity, unit price in paise, term start, term end and renewal date, written on this screen and only on this screen. Period 1 for the product." },
        { term: "Embedded contract form", definition: "The contracts screen's own form, mounted here, carrying the contract document and its notice period. There is no second contract form in this product." },
        { term: "The period boundary", definition: "Every period after the first is written on screen S34 contracts, never here. This screen offers no renew control: a renewal is a new period record with the prior period marked superseded." },
        { term: "Live seat", definition: "An assignment that has not been released, read from the admin API where one exists. It is not a utilisation measure." },
        { term: "Utilisation", definition: "Whether an assigned seat is actually used. Not shown on this screen for any product: Adobe's admin API reports assignment only and exposes no last-used signal, so a utilisation figure would invent the measure." },
        { term: "Deprecated", definition: "No new seats. Existing seats keep working and drain by attrition. A decision, so grey with its word, and a different state from retired." },
        { term: "Retired", definition: "The product is out of the estate. Gated on seat count: a product with live seats cannot be retired, and the gate holding it is the rule working, drawn as a dark outline and never red." },
        { term: "Actual and committed", definition: "Actual is money invoiced and paid. Committed is contracted value not yet invoiced. They are shown separately and never summed into one number." },
        { term: "Custody states used here", definition: "Flow 01, written in full: 0130 issued to location, for the finance workstation the Tally licence is bound to." },
        { term: "Colour on this screen", definition: "Red marks an issue somebody has to act on, and here that is two things only: Adobe assigned 4 seats beyond its contracted quantity and billing, and a live employee whose Microsoft seat was reclaimed and not restored, 9 days. Unknown probes, review conditions, pending gates, deprecation, drained pools, partial overlaps and the blocked retirement are all facts or decisions, so they are grey or dark outline with their word. Orange marks the single action being asked for, fixing the lane and going active." }
      ],
      defNotes: "Nothing on this screen is edited in place. A gate, a lane, a review outcome and a probe finding are all appended rows, and a lane that turned out wrong is corrected by a superseding decision row rather than an edit. Money is stored as integers in paise and rendered in rupees. No fleet total is printed anywhere in this product, because the fleet count is unverified: the counts here are per product.",
      defSources: "Software product register, security and compliance review log, deprovisioning probe findings, admin API reads on Microsoft 365, Google Workspace, Adobe Creative Cloud, Slack and Zoom, and the current period records. Read 23 August 2026, 09:40 IST. Exports offer PNG and CSV together."
    };
  }
}

export default S26SoftwareProducts
