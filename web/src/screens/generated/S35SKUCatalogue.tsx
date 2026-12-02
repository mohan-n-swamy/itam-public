// GENERATED from "S35 SKU Catalogue.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S35 SKU Catalogue"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Button, Card, ChartFrame, DefinitionsPanel, ExportMenu, NavRail, ThemeToggle
import './S35SKUCatalogue.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "asAt": "23 August 2026, 09:40 IST",
  "includeDisposed": true,
  "density": "Comfortable"
}

class S35SKUCatalogue extends DCLogic {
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
                  <__DS.NavRail groups={R(v," railGroups ")} active={"skus"} />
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
                <main data-screen-label={"S35 SKU catalogue"} style={{"padding":"var(--space-3xl) var(--space-xl) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
                  <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                    <div style={{"minWidth":"0","maxWidth":"68ch"}}>
                      <nav className={"ui-crumbs"} aria-label={"Breadcrumb"}>
                        <a href={"#assets"}>
                          {"Assets"}
                        </a>
                        <span aria-hidden={"true"}>
                          {"/"}
                        </span>
                        <span>
                          {"SKU catalogue"}
                        </span>
                      </nav>
                      <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                        {"SKU catalogue and model performance"}
                      </h1>
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                        {"Screen S35. Slice: laptop, desktop and dock SKUs held in the catalogue, all sites, every lifecycle state including proposed and end of life. Failure and repair figures cover units acquired 01 April 2023 onward, live plus archived and disposed. Money is FY 2026 to 2027 unless a row says otherwise. As at "}
                        {T(v," asAt ")}
                        {"."}
                      </p>
                    </div>
                    <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export catalogue"} />
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} size={"sm"} icon={"add"}>
                          {"Propose a SKU"}
                        </__DS.Button>
                      </div>
                    </div>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card tone={"sunken"}>
                      <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <label className={"ui-field"} style={{"flex":"1 1 180px"}}>
                          <span className={"ui-field__label"}>
                            {"Platform"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All platforms"}
                              </option>
                              <option>
                                {"macOS, Apple silicon"}
                              </option>
                              <option>
                                {"Windows"}
                              </option>
                              <option>
                                {"Peripheral, no platform"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <label className={"ui-field"} style={{"flex":"1 1 200px"}}>
                          <span className={"ui-field__label"}>
                            {"Lifecycle state"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All lifecycle states"}
                              </option>
                              <option>
                                {"Proposed"}
                              </option>
                              <option>
                                {"Current"}
                              </option>
                              <option>
                                {"Deprecated, no new purchase"}
                              </option>
                              <option>
                                {"End of life"}
                              </option>
                            </select>
                            <span className={"ui-selecticon"}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px"}}>
                                {"expand_more"}
                              </span>
                            </span>
                          </span>
                        </label>
                        <label className={"ui-field"} style={{"flex":"1 1 200px"}}>
                          <span className={"ui-field__label"}>
                            {"Upgradeable memory"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"Any"}
                              </option>
                              <option>
                                {"Upgradeable, slots present"}
                              </option>
                              <option>
                                {"Soldered, fixed at purchase"}
                              </option>
                              <option>
                                {"Not applicable"}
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
                          {" SKUs. Catalogue read at "}
                          {T(v," asAt ")}
                          {". Failure rates on this screen include archived and disposed units: "}
                          {T(v," scopeWord ")}
                          {"."}
                        </p>
                      </div>
                    </__DS.Card>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Alert tone={"danger"} title={"Nexcom NX-2504 fails at 22.4 percent (11 of 49) and the failures are not site concentrated"}>
                      <p style={{"margin":"0","font":"var(--type-body-sm)","textWrap":"pretty"}}>
                        {"6 of the 11 failures sit on units already disposed, so the live-only rate reads 15.2 percent (5 of 33) and the model looked acceptable until archived units were counted. No site holds more than 27.3 percent (3 of 11) of the failures, so this is the model and not a place. 9 of the 11 were board or charging circuit faults inside 20 months. Somebody has to act: this SKU is still buyable."}
                      </p>
                      <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"var(--space-sm)"}}>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"secondary"} size={"sm"} icon={"block"}>
                            {"Deprecate NX-2504, no new purchase"}
                          </__DS.Button>
                        </div>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"ghost"} size={"sm"} icon={"fact_check"}>
                            {"Open the 11 repair records"}
                          </__DS.Button>
                        </div>
                      </div>
                    </__DS.Alert>
                  </div>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                    <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                      <div style={{"minWidth":"0","maxWidth":"76ch"}}>
                        <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Role to SKU mapping"}
                        </span>
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                          {"Two tests and an override, in that order"}
                        </h2>
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                          {"The mapping resolves role first, then level. It is not a list of personas and nothing in it evaluates a designation. Draft, awaiting its owner: Deepak Menon, head of IT. Drafted 19 August 2026, not published, so nothing below is enforced yet."}
                        </p>
                      </div>
                      <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)","padding":"4px var(--space-sm)","border":"1px solid var(--text-heading)","borderRadius":"var(--radius-capsule)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                        <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                          {"hourglass_empty"}
                        </span>
                        {"Draft, awaiting its owner\n"}
                      </span>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(300px, 1fr) minmax(300px, 1.1fr) minmax(280px, .95fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Test 1, asked first"}
                          </span>
                          <h3 className={"ui-card__title"} style={{"marginTop":"var(--space-3xs)"}}>
                            {"Is this person a developer"}
                          </h3>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Product managers, software engineers and engineering managers are all developers for this purpose. A developer resolves to the developer Mac, mandatory. There is no choice on this branch and grade is not consulted, so the second test never runs."}
                          </p>
                          <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-md)","background":"var(--surface-sunken)"}}>
                            <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                              {"Resolves to: MacBook Pro M4 Pro 14, 24 GB, 512 GB"}
                            </span>
                            <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                              {"SKU-MBP14-M4P-24-512. Mandatory, so the request screen shows it as resolved and asks nothing."}
                            </span>
                          </div>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Worked example, read from hrms: Ananya Iyer, product manager, grade 3B, Bengaluru, Midtown. Developer, so the Mac is mandatory and her grade never enters the decision."}
                          </p>
                          <p className={"ui-card__foot"}>
                            {"Role is read from the HR record. Nobody is asked whether they are a developer."}
                          </p>
                        </__DS.Card>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Test 2, everyone else"}
                          </span>
                          <h3 className={"ui-card__title"} style={{"marginTop":"var(--space-3xs)"}}>
                            {"The gate is on grade, never on designation"}
                          </h3>
                          <ul style={{"listStyle":"none","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {Arr(R(v," gradeRules ")).map((__it, __i) => { const v15 = { ...v, "g": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <li style={{"display":"grid","gridTemplateColumns":"96px minmax(0, 1fr)","gap":"var(--space-md)","alignItems":"start"}}>
                                  <span style={{"font":"var(--font-weight-bold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v15," g.grade ")}
                                  </span>
                                  <span style={{"minWidth":"0"}}>
                                    <span style={S(Rs(v15,["display: block; font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," g.colour ",";"]))}>
                                      {T(v15," g.outcome ")}
                                    </span>
                                    <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v15," g.note ")}
                                    </span>
                                  </span>
                                </li>
                              </React.Fragment>
                            ) })}
                          </ul>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Grade is the hrms value written exactly as stored, 3A and not 30 or L3. It is HR's vocabulary and not ours to renumber."}
                          </p>
                          <p className={"ui-card__foot"}>
                            {"Designation is explanation and never the rule. Verified against the grade export of 610 employees on 23 August 2026: Senior Director appears at grade 3A for one person and 4A for another, so a designation cannot determine a level, and General Manager, which the old rule placed at L4, never reaches grade 4 at all."}
                          </p>
                        </__DS.Card>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Override, applied last"}
                          </span>
                          <h3 className={"ui-card__title"} style={{"marginTop":"var(--space-3xs)"}}>
                            {"Lab compatibility overrides both"}
                          </h3>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Where a person's work drives an instrument, the compatible SKU wins, whatever the first two tests returned. A developer pinned to an analyser workstation gets the pinned SKU and not the developer Mac."}
                          </p>
                          <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-md)","background":"var(--surface-sunken)"}}>
                            <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                              {"Pinned SKUs: 2"}
                            </span>
                            <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                              {"Both Windows, both pinned to instrument software at Bengaluru, Westside lab and Hyderabad, Westpark lab. Pins are held on the SKU, not on the person."}
                            </span>
                          </div>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Designations are shown across this screen so a person recognises themselves. Nothing here evaluates one."}
                          </p>
                          <p className={"ui-card__foot"}>
                            {"Order matters: role, then grade, then the lab override. Reversing them puts a developer on the wrong machine or a lab on an unsupported one."}
                          </p>
                        </__DS.Card>
                      </div>
                    </div>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                          <div style={{"minWidth":"0","maxWidth":"80ch"}}>
                            <h3 className={"ui-card__title"}>
                              {"Four rows the mapping does not resolve"}
                            </h3>
                            <p className={"ui-card__sub"}>
                              {"Left unresolved on purpose. Filling one in would publish a rule nobody decided. Each carries what blocks it and who it is with. As at "}
                              {T(v," asAt ")}
                              {"."}
                            </p>
                          </div>
                        </div>
                        <div className={"ui-table__scroll"}>
                          <div className={"ui-table"} style={{"minWidth":"1080px"}}>
                            <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(180px,1.1fr) minmax(150px,1fr) minmax(300px,2fr) minmax(180px,1.2fr)"}}>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Row"}
                              </span>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Resolution"}
                              </span>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"What blocks it"}
                              </span>
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"With"}
                              </span>
                            </div>
                            {Arr(R(v," unresolved ")).map((__it, __i) => { const v15 = { ...v, "u": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(180px,1.1fr) minmax(150px,1fr) minmax(300px,2fr) minmax(180px,1.2fr)","alignItems":"start"}}>
                                  <span className={"ui-table__cell"}>
                                    <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                      {T(v15," u.row ")}
                                    </span>
                                    <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                      {T(v15," u.who ")}
                                    </span>
                                  </span>
                                  <span className={"ui-table__cell"}>
                                    <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)","padding":"3px var(--space-sm)","border":"1px solid var(--text-heading)","borderRadius":"var(--radius-capsule)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                                      {"Unresolved"}
                                    </span>
                                    <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"4px"}}>
                                      {"No SKU is shown, because none resolves."}
                                    </span>
                                  </span>
                                  <span className={"ui-table__cell"} style={{"textWrap":"pretty"}}>
                                    {T(v15," u.blocker ")}
                                  </span>
                                  <span className={"ui-table__cell"}>
                                    {T(v15," u.owner ")}
                                    <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v15," u.since ")}
                                    </span>
                                  </span>
                                </div>
                              </React.Fragment>
                            ) })}
                          </div>
                        </div>
                        <p className={"ui-card__foot"}>
                          {"Unresolved is a fact, not a fault, so these rows are drawn with a dark outline and their word, never in red. No count of resolved rows is shown for this mapping, because the mapping has not been published and resolving has not happened."}
                        </p>
                      </__DS.Card>
                    </div>
                  </section>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                      <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                        {"Catalogue"}
                      </h2>
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"One row per SKU. Scroll sideways for upgradeability and cost columns."}
                      </span>
                    </div>
                    <div className={"ui-table__scroll"}>
                      <div className={"ui-table"} style={{"minWidth":"1440px"}}>
                        <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(230px,1.5fr) minmax(140px,.95fr) minmax(190px,1.3fr) minmax(240px,1.6fr) minmax(190px,1.3fr) minmax(200px,1.3fr) minmax(190px,1.3fr)"}}>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"SKU and model"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Platform"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Shipped configuration"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Upgradeability and maximum"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Lifecycle state"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Units, by custody state"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Purchase cost per unit"}
                          </span>
                        </div>
                        {Arr(R(v," skus ")).map((__it, __i) => { const v13 = { ...v, "s": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div className={"ui-table__row"} style={S(Rs(v13,["grid-template-columns: minmax(230px,1.5fr) minmax(140px,.95fr) minmax(190px,1.3fr) minmax(240px,1.6fr) minmax(190px,1.3fr) minmax(200px,1.3fr) minmax(190px,1.3fr); align-items: start; padding: "," rowPad "," var(--space-md);"]))}>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                  {T(v13," s.model ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v13," s.code ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v13," s.role ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," s.platform ")}
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," s.config ")}
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v13," s.configSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={S(Rs(v13,["font-size: 16px; color: "," s.upColour ",";"]))}>
                                    {T(v13," s.upIcon ")}
                                  </span>
                                  <span style={S(Rs(v13,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," s.upColour ",";"]))}>
                                    {T(v13," s.upWord ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                  {T(v13," s.upDetail ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span aria-hidden={"true"} style={S(Rs(v13,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," s.stateDot ",";"]))} />
                                  <span style={S(Rs(v13,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," s.stateColour ",";"]))}>
                                    {T(v13," s.state ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                  {T(v13," s.stateSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                {T(v13," s.units ")}
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," s.unitsSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"block","fontVariantNumeric":"tabular-nums","fontWeight":"600","color":"var(--text-heading)"}}>
                                  {T(v13," s.cost ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                  {T(v13," s.costSub ")}
                                </span>
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                      </div>
                    </div>
                    <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","maxWidth":"92ch","textWrap":"pretty"}}>
                      {"Lifecycle state is an explicit field on the SKU row and colour is read from that field, never from the words in a label. SKU lifecycle sits outside the six flow bands, so only the word alias is shown and the stored value is NEEDS_LIVE_WIRE: the integers for it are set in the LLD. Custody counts use flow 01 codes in full: 0110 available, 0120 issued to person, 0130 issued to location, 0140 loaner pool. Source: SKU catalogue and asset register, read "}
                      {T(v," asAt ")}
                      {"."}
                    </p>
                  </section>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0","maxWidth":"80ch"}}>
                          <h3 className={"ui-card__title"}>
                            {"Why upgradeability is load-bearing"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"The fulfilment ladder reads this attribute to decide whether its cheapest rung exists at all. Without it, the rung always appears to pass and a memory problem becomes a laptop purchase."}
                          </p>
                        </div>
                      </div>
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(320px, 1fr))","gap":"var(--space-xl)"}}>
                        <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-sunken)","display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                          <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                            {"Rung available: the complaint is a memory problem"}
                          </span>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"ORG-LAP-1187, Nexcom NX-2504, 16 GB, custody state 0120 issued to person. The SKU reports 2 memory slots and a 64 GB maximum, so the ladder offers the upgrade rung: ₹4,200, stored as 420000 paise, against a replacement at ₹94,500."}
                          </p>
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"The rung exists because the attribute says so, not because the price is attractive."}
                          </span>
                        </div>
                        <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-sunken)","display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                          <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                            {"Rung absent: Apple silicon memory is soldered"}
                          </span>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"MacBook Air M2 13 and MacBook Pro M4 Pro 14. Memory and storage are soldered, so configuration is fixed at purchase and the upgrade rung does not exist. The ladder skips to the next rung and says why. This is a fact about the machine, not a fault, so it is grey with its word."}
                          </p>
                          <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-muted)"}}>
                            <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"16px"}}>
                              {"lock"}
                            </span>
                            {"Not upgradeable, fixed at purchase\n"}
                          </span>
                        </div>
                      </div>
                    </__DS.Card>
                  </div>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                    <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                      <div style={{"minWidth":"0","maxWidth":"76ch"}}>
                        <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Lemon detection"}
                        </span>
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                          {"Failure rate per model, live plus archived and disposed"}
                        </h2>
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                          {"A model whose failures only show up after disposal is exactly the one that escapes notice, so disposed units stay in the denominator. Slice: units acquired 01 April 2023 onward, all sites. "}
                          {T(v," scopeWord ")}
                          {". As at "}
                          {T(v," asAt ")}
                          {"."}
                        </p>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export rates"} />
                      </div>
                    </div>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.ChartFrame title={"Failure rate by model"} subtitle={"Share of units with at least one recorded fault, live units and archived or disposed units counted together. Bars are 10px."} series={R(v," rateSeries ")} source={"Source: repair records and disposal records joined to the asset register on model, read 23 August 2026, 09:40 IST. Denominator is units acquired 01 April 2023 onward. Every bar carries its percent and its count, and its verdict word, so no reading depends on colour."}>
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {Arr(R(v," rateRows ")).map((__it, __i) => { const v14 = { ...v, "r": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <div style={{"display":"grid","gridTemplateColumns":"minmax(220px, 1.1fr) minmax(220px, 1.6fr) minmax(210px, 1.1fr)","gap":"var(--space-md)","alignItems":"center"}}>
                                <span style={{"minWidth":"0"}}>
                                  <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                    {T(v14," r.model ")}
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," r.split ")}
                                  </span>
                                </span>
                                <span style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"4px"}}>
                                  <span aria-hidden={"true"} style={{"display":"block","height":"10px","borderRadius":"var(--radius-capsule)","background":"var(--surface-inset)","overflow":"hidden"}}>
                                    <span style={S(Rs(v14,["display: block; height: 10px; width: "," r.width ","; background: "," r.colour ",";"]))} />
                                  </span>
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," r.figure ")}
                                  </span>
                                </span>
                                <span style={{"minWidth":"0"}}>
                                  <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                    <span aria-hidden={"true"} style={S(Rs(v14,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," r.colour ",";"]))} />
                                    <span style={S(Rs(v14,["font: var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand); color: "," r.colour ",";"]))}>
                                      {T(v14," r.verdict ")}
                                    </span>
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px","textWrap":"pretty"}}>
                                    {T(v14," r.verdictSub ")}
                                  </span>
                                </span>
                              </div>
                            </React.Fragment>
                          ) })}
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","alignItems":"flex-start","gap":"var(--space-md)"}}>
                            <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)"}}>
                              {"remove"}
                            </span>
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                              {"HP ProBook 445 G11, SKU-HPB445-G11-16-512, has no bar. It is proposed and no unit is in service, so no failure rate exists. A rate derived from units nobody has bought would invent the fault history."}
                            </p>
                          </div>
                        </div>
                      </__DS.ChartFrame>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(420px, 1fr) minmax(420px, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <h3 className={"ui-card__title"}>
                            {"A bad model: Nexcom NX-2504 laptop"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"22.4 percent (11 of 49). Failures spread across 4 sites, so no place explains them."}
                          </p>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ChartFrame title={"Where the 11 failures sit, by site"} subtitle={"Failure count per site beside the unit count per site."} series={R(v," siteSeries ")} source={"Source: repair records joined to the site the asset was issued to at the time of the fault. Read 23 August 2026, 09:40 IST."}>
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                {Arr(R(v," badModelSites ")).map((__it, __i) => { const v17 = { ...v, "b": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    <div style={{"display":"grid","gridTemplateColumns":"minmax(160px, 1fr) minmax(140px, 1.4fr) minmax(120px, .9fr)","gap":"var(--space-md)","alignItems":"center"}}>
                                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                                        {T(v17," b.site ")}
                                      </span>
                                      <span aria-hidden={"true"} style={{"display":"block","height":"10px","borderRadius":"var(--radius-capsule)","background":"var(--surface-inset)","overflow":"hidden"}}>
                                        <span style={S(Rs(v17,["display: block; height: 10px; width: "," b.width ","; background: var(--text-muted);"]))} />
                                      </span>
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v17," b.figure ")}
                                      </span>
                                    </div>
                                  </React.Fragment>
                                ) })}
                              </div>
                            </__DS.ChartFrame>
                          </div>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Highest single site share is 27.3 percent (3 of 11), close to that site's 26.5 percent (13 of 49) of the units. Failures track the fleet spread, so the model is the cause and the action sits on the SKU: deprecate it for new purchase."}
                          </p>
                          <p className={"ui-card__foot"}>
                            {"Board or charging circuit faults: 9 of 11. Median age at first fault: 14 months. Warranty on this model runs to 13 May 2027, CTR-2024-0112, so 6 of the 11 were recoverable and 2 claims are still open with the vendor."}
                          </p>
                        </__DS.Card>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <h3 className={"ui-card__title"}>
                            {"A bad site: Vaayu VP-1104 dock"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"18.2 percent (8 of 44) across the model, but 75.0 percent (6 of 8) of the failures sit at one lab holding 34.1 percent (15 of 44) of the units."}
                          </p>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ChartFrame title={"Where the 8 failures sit, by site"} subtitle={"Failure count per site beside the unit count per site."} series={R(v," siteSeries ")} source={"Source: repair records joined to the site the asset was issued to at the time of the fault. Read 23 August 2026, 09:40 IST."}>
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                {Arr(R(v," badSiteSites ")).map((__it, __i) => { const v17 = { ...v, "b": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    <div style={{"display":"grid","gridTemplateColumns":"minmax(160px, 1fr) minmax(140px, 1.4fr) minmax(120px, .9fr)","gap":"var(--space-md)","alignItems":"center"}}>
                                      <span style={S(Rs(v17,["font: var(--type-body-sm); color: "," b.labelColour ","; text-wrap: pretty;"]))}>
                                        {T(v17," b.site ")}
                                      </span>
                                      <span aria-hidden={"true"} style={{"display":"block","height":"10px","borderRadius":"var(--radius-capsule)","background":"var(--surface-inset)","overflow":"hidden"}}>
                                        <span style={S(Rs(v17,["display: block; height: 10px; width: "," b.width ","; background: "," b.colour ",";"]))} />
                                      </span>
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v17," b.figure ")}
                                      </span>
                                    </div>
                                  </React.Fragment>
                                ) })}
                              </div>
                            </__DS.ChartFrame>
                          </div>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Outside Bengaluru, Westside lab this model fails at 6.9 percent (2 of 29), in line with the other dock in the catalogue. The same rate means a different thing once the place is separated out."}
                          </p>
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","alignItems":"flex-start","gap":"var(--space-md)"}}>
                            <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"20px","color":"var(--text-danger)"}}>
                              {"error"}
                            </span>
                            <div style={{"minWidth":"0"}}>
                              <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                                {"Site fault, open: Bengaluru, Westside lab, bench circuit 3"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"2px 0 0","textWrap":"pretty"}}>
                                {"All 6 failures are power delivery boards on the same bench circuit, 5 of them since 12 June 2026. Reported to facilities 07 August 2026 as an electrical fault, 16 days open, no inspection recorded. Somebody has to act, so this is red. The SKU itself is not deprecated on this evidence."}
                              </p>
                            </div>
                          </div>
                        </__DS.Card>
                      </div>
                    </div>
                  </section>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0","maxWidth":"80ch"}}>
                          <h3 className={"ui-card__title"}>
                            {"Cost of ownership per model, not just purchase price"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"Slice: units acquired 01 April 2023 onward, all sites. Repair spend is actual paid, FY 2023 to 2024 onward. Committed cover is contracted and not yet invoiced, and the two are never summed. As at "}
                            {T(v," asAt ")}
                            {"."}
                          </p>
                        </div>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export costs"} />
                        </div>
                      </div>
                      <div className={"ui-table__scroll"}>
                        <div className={"ui-table"} style={{"minWidth":"1180px"}}>
                          <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(220px,1.4fr) minmax(170px,1.1fr) minmax(200px,1.3fr) minmax(190px,1.2fr) minmax(210px,1.3fr)"}}>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Model"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Purchase cost per unit"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Repair actual, per unit"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Cover committed"}
                            </span>
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Cost of ownership per unit, to date"}
                            </span>
                          </div>
                          {Arr(R(v," tco ")).map((__it, __i) => { const v14 = { ...v, "t": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <div className={"ui-table__row"} style={S(Rs(v14,["grid-template-columns: minmax(220px,1.4fr) minmax(170px,1.1fr) minmax(200px,1.3fr) minmax(190px,1.2fr) minmax(210px,1.3fr); align-items: start; padding: "," rowPad "," var(--space-md);"]))}>
                                <span className={"ui-table__cell"}>
                                  <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","textWrap":"pretty"}}>
                                    {T(v14," t.model ")}
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v14," t.months ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," t.purchase ")}
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," t.purchaseSub ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," t.repair ")}
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," t.repairSub ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                  {T(v14," t.committed ")}
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," t.committedSub ")}
                                  </span>
                                </span>
                                <span className={"ui-table__cell"}>
                                  <span style={{"display":"block","fontWeight":"600","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {T(v14," t.total ")}
                                  </span>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," t.totalSub ")}
                                  </span>
                                </span>
                              </div>
                            </React.Fragment>
                          ) })}
                        </div>
                      </div>
                      <p className={"ui-card__foot"}>
                        {"Cost of ownership per unit to date is purchase cost per unit plus repair actual per unit, both actual money paid. Committed cover is shown in its own column and is never added into that figure. Book value after depreciation is not shown here: it lives on the asset record and is never conflated with purchase cost. Every figure drills to its invoice, credit note or purchase order. Cheapest to buy is not cheapest to own: the ThinkPad E14 costs ₹33,700 less per unit at purchase than the MacBook Air M2 and ₹1,157 more per unit in repairs."}
                      </p>
                    </__DS.Card>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0","maxWidth":"80ch"}}>
                          <h3 className={"ui-card__title"}>
                            {"SKU lifecycle, and the transition that is blocked"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"Lifecycle states are integers with word aliases. They sit outside the six flow bands, so the alias is shown and the stored value is NEEDS_LIVE_WIRE: the integers are set in the LLD. Nothing is edited in place, each transition is an appended row."}
                          </p>
                        </div>
                      </div>
                      <div style={{"display":"grid","gridTemplateColumns":"repeat(4, minmax(200px, 1fr))","gap":"var(--space-md)"}}>
                        {Arr(R(v," lifecycle ")).map((__it, __i) => { const v13 = { ...v, "l": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div style={S(Rs(v13,["border: 1px "," l.borderStyle "," "," l.border ","; border-radius: var(--radius-card); padding: var(--space-md); background: "," l.bg ","; display: flex; flex-direction: column; gap: var(--space-2xs); min-width: 0;"]))}>
                              <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                {T(v13," l.word ")}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v13," l.meaning ")}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                                {T(v13," l.count ")}
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                      </div>
                      <div style={{"display":"grid","gridTemplateColumns":"minmax(380px, 1.2fr) minmax(320px, 1fr)","gap":"var(--space-xl)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-lg)"}}>
                        <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                            {"HP ProBook 445 G11 sits at proposed and cannot move"}
                          </span>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"SKU-HPB445-G11-16-512, proposed 04 August 2026 by Anita Krishnan to replace the Nexcom line. Quoted at ₹81,900 per unit, stored as 8190000 paise, quote valid to 30 September 2026. Duplicate check against the catalogue: no current Windows SKU at this configuration, so it is not a duplicate."}
                          </p>
                          <div style={{"border":"1px solid var(--text-heading)","borderRadius":"var(--radius-card)","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"lock"}
                              </span>
                              {"Transition unavailable\n"}
                            </span>
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"Proposed cannot reach current, because nobody has been named as the SKU authoriser. The transition is drawn as unavailable rather than offered, so the record cannot claim an approval that does not exist."}
                            </p>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} size={"sm"} disabled={R(v," true ")} icon={"how_to_reg"}>
                                {"Awaiting a named SKU authoriser"}
                              </__DS.Button>
                            </div>
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"A rule correctly holding somebody back is the system working, so this is a dark outline and not red. No days-open figure is shown against the authoriser: the role does not exist yet, so there is no queue to age."}
                            </span>
                          </div>
                        </div>
                        <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          <span style={{"font":"var(--font-weight-semibold) var(--text-md)/1.3 var(--font-brand)","color":"var(--text-heading)"}}>
                            {"Not the same question as the purchase approval"}
                          </span>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"The purchase approval asks whether this request may spend. It has a person, Deepak Menon, finance, and no threshold, and it runs on the request in state 0240 Finance approval pending."}
                          </p>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"The SKU authoriser asks the prior question: what may be bought at all. Until that role is named, a proposed SKU stays proposed however many purchases are approved, and a request that names it cannot leave 0230 Pool check for 0250 Executing."}
                          </p>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Deprecated and end of life both remain reachable from current, because both are decisions somebody already holds. Only proposed to current is blocked."}
                          </p>
                        </div>
                      </div>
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

  renderVals() {
    const asAt = this.props.asAt ?? "23 August 2026, 09:40 IST";
    const includeDisposed = this.props.includeDisposed ?? true;
    const compact = (this.props.density ?? "Comfortable") === "Compact";

    const green = "var(--text-success)", dark = "var(--text-heading)", muted = "var(--text-muted)", red = "var(--text-danger)";

    const rateData = [
      {
        model: "Nexcom NX-2504 laptop",
        live: [5, 33], all: [11, 49],
        split: "Live 5 of 33. Archived or disposed 6 of 16.",
        verdict: "Bad model, act",
        verdictSub: "Failures spread across 4 sites. Deprecate for new purchase.",
        issue: true
      },
      {
        model: "Vaayu VP-1104 dock",
        live: [6, 38], all: [8, 44],
        split: "Live 6 of 38. Archived or disposed 2 of 6.",
        verdict: "Site concentrated",
        verdictSub: "75.0 percent (6 of 8) at one lab. Read the site, not the model.",
        issue: false, tone: dark
      },
      {
        model: "Lenovo ThinkPad E14 laptop",
        live: [4, 21], all: [9, 45],
        split: "Live 4 of 21. Archived or disposed 5 of 24.",
        verdict: "End of life",
        verdictSub: "Already off the catalogue for new purchase, so nothing to act on.",
        issue: false, tone: muted
      },
      {
        model: "Dell Latitude 5450 laptop",
        live: [3, 52], all: [4, 61],
        split: "Live 3 of 52. Archived or disposed 1 of 9.",
        verdict: "Within the range",
        verdictSub: "No action.",
        issue: false, tone: green
      },
      {
        model: "MacBook Air M2 13",
        live: [2, 41], all: [2, 44],
        split: "Live 2 of 41. Archived or disposed 0 of 3.",
        verdict: "Within the range",
        verdictSub: "No action.",
        issue: false, tone: green
      },
      {
        model: "MacBook Pro M4 Pro 14",
        live: [1, 27], all: [1, 27],
        split: "Live 1 of 27. No archived or disposed unit on this model yet, so this rate is live only.",
        verdict: "Within the range",
        verdictSub: "No action.",
        issue: false, tone: green
      }
    ];

    const pct = (n, d) => (Math.round((n / d) * 1000) / 10).toFixed(1);
    const rateRows = rateData.map(r => {
      const [n, d] = includeDisposed ? r.all : r.live;
      const p = pct(n, d);
      return {
        model: r.model,
        split: r.split,
        width: Math.round(Number(p) * 3.4) + "%",
        colour: r.issue ? red : r.tone,
        figure: p + " percent (" + n + " of " + d + ")",
        verdict: r.verdict,
        verdictSub: r.verdictSub
      };
    });

    return {
      asAt,
      onExport: this.onExport,
      rowPad: compact ? "var(--space-2xs)" : "var(--space-md)",
      scopeWord: includeDisposed
        ? "archived and disposed units are counted in both the numerator and the denominator"
        : "live units only, so a model whose failures landed after disposal will read lower than it is",
      shownCount: 7,
      totalCount: 7,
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
      gradeRules: [
        {
          grade: "3A to 5B", colour: dark,
          outcome: "Mac or Windows, the person chooses",
          note: "Grades 3A, 3B, 3C, 4A, 4B, 5A and 5B clear the gate. One choice is asked, nothing else. Designations seen at these grades include Senior Director, Director and Senior Manager."
        },
        {
          grade: "Below 3", colour: muted,
          outcome: "Windows, resolved for the person",
          note: "Grades 1A to 2C. Platform is not a choice, so the request screen shows the resolved SKU and asks nothing. Worked example: Priya Nair, associate, grade 2B, Hyderabad, Westpark lab."
        },
        {
          grade: "NA", colour: muted,
          outcome: "Standard SKU, gate not cleared",
          note: "Grade is absent in hrms, so the gate does not open and the standard SKU applies. The absence is shown as a fact and never guessed past. Worked example: Kiran Das, contract technician, grade NA, Delhi, Southridge collection hub."
        }
      ],
      unresolved: [
        {
          row: "Heavy analyst, 32 GB Windows",
          who: "Data and reporting analysts, grades 2C to 3B, Bengaluru and Noida.",
          blocker: "No current Windows SKU ships above 16 GB. The only Windows SKU that reaches 32 GB by upgrade is Nexcom NX-2504, which carries an open failure issue and a deprecation decision nobody has recorded, so no settled SKU resolves this row.",
          owner: "Deepak Menon, head of IT", since: "Open since 19 August 2026"
        },
        {
          row: "Creative role",
          who: "Brand and content, 2 people, Bengaluru, Midtown.",
          blocker: "No SKU exists in the catalogue for this role at any grade. The row is left empty rather than pointed at the developer Mac, which is specified for a different workload.",
          owner: "Deepak Menon, head of IT", since: "Open since 19 August 2026"
        },
        {
          row: "Lab-pinned machines",
          who: "2 pinned Windows SKUs, Westside lab and Westpark lab.",
          blocker: "The lab override pins these SKUs to instrument software, and the end-of-life rule would retire one of them on 31 March 2027. The two rules collide and neither has been given precedence.",
          owner: "Deepak Menon, head of IT, with lab operations", since: "Open since 19 August 2026"
        },
        {
          row: "Field workers",
          who: "Phlebotomists and logistics riders, grades 1A to 2A, all cities.",
          blocker: "The rugged convertible that suits the work is barred by the current purchase policy, and the SKU that is allowed does not survive the field. The bar is policy, so the mapping cannot resolve around it.",
          owner: "Deepak Menon, head of IT, with operations", since: "Open since 19 August 2026"
        }
      ],
      skus: [
        {
          model: "MacBook Pro M4 Pro 14", code: "SKU-MBP14-M4P-24-512", role: "Developer Mac, mandatory on test 1",
          platform: "macOS, Apple silicon", config: "24 GB, 512 GB SSD", configSub: "M4 Pro, 12 core",
          upWord: "Not upgradeable", upIcon: "lock", upColour: muted,
          upDetail: "Memory and storage soldered. Maximum is the shipped configuration, fixed at purchase.",
          state: "Current", stateDot: green, stateColour: dark, stateSub: "Stored value NEEDS_LIVE_WIRE, integers set in the LLD.",
          units: "27", unitsSub: "0120 issued to person 25, 0110 available 2",
          cost: "\u20B91,89,900", costSub: "18990000 paise. Latest purchase order 12 June 2026."
        },
        {
          model: "MacBook Air M2 13", code: "SKU-MBA13-M2-16-256", role: "Choice SKU at grade 3 and above",
          platform: "macOS, Apple silicon", config: "16 GB, 256 GB SSD", configSub: "M2, 8 core",
          upWord: "Not upgradeable", upIcon: "lock", upColour: muted,
          upDetail: "Memory and storage soldered. Maximum is the shipped configuration, fixed at purchase.",
          state: "Current", stateDot: green, stateColour: dark, stateSub: "Stored value NEEDS_LIVE_WIRE, integers set in the LLD.",
          units: "44", unitsSub: "0120 issued to person 38, 0140 loaner pool 3, 3 disposed",
          cost: "\u20B91,04,900", costSub: "10490000 paise. Latest purchase order 04 April 2026."
        },
        {
          model: "Dell Latitude 5450 laptop", code: "SKU-LAT5450-16-512", role: "Standard SKU, and the Windows choice",
          platform: "Windows", config: "16 GB, 512 GB SSD", configSub: "Core Ultra 5",
          upWord: "Storage only", upIcon: "memory", upColour: dark,
          upDetail: "Memory soldered at 16 GB. Storage 1 M.2 slot, maximum 2 TB.",
          state: "Current", stateDot: green, stateColour: dark, stateSub: "Stored value NEEDS_LIVE_WIRE, integers set in the LLD.",
          units: "61", unitsSub: "0120 issued to person 44, 0130 issued to location 6, 0110 available 2, 9 disposed",
          cost: "\u20B978,400", costSub: "7840000 paise. Latest purchase order 21 July 2026."
        },
        {
          model: "Nexcom NX-2504 laptop", code: "SKU-NX2504-16-512", role: "Windows choice at grade 3 and above",
          platform: "Windows", config: "16 GB, 512 GB SSD", configSub: "Core i5, 13th generation",
          upWord: "Upgradeable", upIcon: "memory", upColour: dark,
          upDetail: "Memory 2 SODIMM slots, maximum 64 GB. Storage 2 M.2 slots, maximum 4 TB.",
          state: "Current, open failure issue", stateDot: red, stateColour: red,
          stateSub: "Failure rate 22.4 percent (11 of 49). No deprecation decision has been recorded, so this SKU is still buyable and somebody has to act.",
          units: "49", unitsSub: "0120 issued to person 28, 0150 in repair 3, 0110 available 2, 16 disposed",
          cost: "\u20B994,500", costSub: "9450000 paise. Latest purchase order 09 February 2026."
        },
        {
          model: "Lenovo ThinkPad E14 laptop", code: "SKU-E14-G5-16-512", role: "Former standard SKU",
          platform: "Windows", config: "16 GB, 512 GB SSD", configSub: "8 GB soldered plus 8 GB in slot",
          upWord: "Upgradeable", upIcon: "memory", upColour: dark,
          upDetail: "1 SODIMM slot beside 8 GB soldered, maximum 24 GB. Storage 1 M.2 slot, maximum 1 TB.",
          state: "End of life", stateDot: muted, stateColour: muted,
          stateSub: "Decision recorded 30 April 2026 by Deepak Menon. No new purchase, no new issue. A decision, so grey with its word.",
          units: "45", unitsSub: "0120 issued to person 17, 0180 pending retrieval 2, 0190 pending inspection 2, 24 disposed",
          cost: "\u20B971,200", costSub: "7120000 paise. Last purchase order 18 August 2024."
        },
        {
          model: "Vaayu VP-1104 dock", code: "SKU-VP1104-DOCK", role: "Peripheral, issued with any laptop",
          platform: "Peripheral, no platform", config: "90 W, dual display", configSub: "USB-C",
          upWord: "Not applicable", upIcon: "remove", upColour: muted,
          upDetail: "No memory or storage on this device, so upgradeability does not apply.",
          state: "Current", stateDot: green, stateColour: dark, stateSub: "Stored value NEEDS_LIVE_WIRE, integers set in the LLD.",
          units: "44", unitsSub: "0130 issued to location 32, 0110 available 6, 6 disposed",
          cost: "\u20B99,400", costSub: "940000 paise. Latest purchase order 30 May 2026."
        },
        {
          model: "HP ProBook 445 G11 laptop", code: "SKU-HPB445-G11-16-512", role: "Proposed replacement for the Nexcom line",
          platform: "Windows", config: "16 GB, 512 GB SSD", configSub: "Ryzen 5",
          upWord: "Upgradeable", upIcon: "memory", upColour: dark,
          upDetail: "Memory 2 SODIMM slots, maximum 64 GB. Storage 2 M.2 slots, maximum 2 TB. Vendor specification, not yet verified on a unit.",
          state: "Proposed", stateDot: muted, stateColour: muted,
          stateSub: "Waiting, so grey with its word. Cannot reach current: no named SKU authoriser.",
          units: "None in service", unitsSub: "No unit has been bought, so there is no custody count and no failure rate.",
          cost: "\u20B981,900 quoted", costSub: "8190000 paise. Quote valid to 30 September 2026, no purchase order raised."
        }
      ],
      rateSeries: [
        { label: "Bad model, action on the SKU", colour: red },
        { label: "Site concentrated, action on the place", colour: dark },
        { label: "Within the range, no action", colour: green },
        { label: "Off the catalogue already, nothing to act on", colour: muted }
      ],
      rateRows,
      siteSeries: [
        { label: "Failures at this site", colour: "var(--text-muted)" },
        { label: "Site under an open fault", colour: "var(--text-danger)" }
      ],
      badModelSites: [
        { site: "Bengaluru, Midtown", width: "27%", figure: "3 failures of 13 units, 23.1 percent" },
        { site: "Bengaluru, Westside lab", width: "27%", figure: "3 failures of 12 units, 25.0 percent" },
        { site: "Hyderabad, Westpark lab", width: "27%", figure: "3 failures of 14 units, 21.4 percent" },
        { site: "Noida office", width: "18%", figure: "2 failures of 10 units, 20.0 percent" }
      ],
      badSiteSites: [
        { site: "Bengaluru, Westside lab", width: "75%", figure: "6 failures of 15 units, 40.0 percent", colour: red, labelColour: red },
        { site: "Hyderabad, Westpark lab", width: "13%", figure: "1 failure of 12 units, 8.3 percent", colour: muted, labelColour: "var(--text-body)" },
        { site: "Noida office", width: "13%", figure: "1 failure of 9 units, 11.1 percent", colour: muted, labelColour: "var(--text-body)" },
        { site: "Bengaluru, Midtown", width: "0%", figure: "0 failures of 8 units", colour: muted, labelColour: "var(--text-body)" }
      ],
      tco: [
        {
          model: "Nexcom NX-2504 laptop", months: "Median 22 months in service",
          purchase: "\u20B994,500", purchaseSub: "9450000 paise",
          repair: "\u20B9843", repairSub: "\u20B941,300 across 11 repairs on 49 units",
          committed: "\u20B928,000", committedSub: "Extended cover contracted to 13 May 2027, not yet invoiced",
          total: "\u20B995,343", totalSub: "Purchase plus repair, both actual"
        },
        {
          model: "Lenovo ThinkPad E14 laptop", months: "Median 34 months in service",
          purchase: "\u20B971,200", purchaseSub: "7120000 paise",
          repair: "\u20B91,298", repairSub: "\u20B958,400 across 9 repairs on 45 units",
          committed: "None", committedSub: "No cover bought on this model",
          total: "\u20B972,498", totalSub: "Cheapest to buy, dearest per unit to repair"
        },
        {
          model: "Vaayu VP-1104 dock", months: "Median 16 months in service",
          purchase: "\u20B99,400", purchaseSub: "940000 paise",
          repair: "\u20B9161", repairSub: "\u20B97,100 across 8 repairs on 44 units",
          committed: "None", committedSub: "No cover bought on this model",
          total: "\u20B99,561", totalSub: "6 of the 8 repairs are the Westside bench circuit, so this figure reads high for the model"
        },
        {
          model: "Dell Latitude 5450 laptop", months: "Median 11 months in service",
          purchase: "\u20B978,400", purchaseSub: "7840000 paise",
          repair: "\u20B9157", repairSub: "\u20B99,600 across 4 repairs on 61 units",
          committed: "None", committedSub: "In manufacturer warranty to 20 July 2027",
          total: "\u20B978,557", totalSub: "Purchase plus repair, both actual"
        },
        {
          model: "MacBook Air M2 13", months: "Median 19 months in service",
          purchase: "\u20B91,04,900", purchaseSub: "10490000 paise",
          repair: "\u20B9141", repairSub: "\u20B96,200 across 2 repairs on 44 units",
          committed: "\u20B926,700", committedSub: "AppleCare on 3 units, CTR-2024-0093",
          total: "\u20B91,05,041", totalSub: "Purchase plus repair, both actual"
        },
        {
          model: "MacBook Pro M4 Pro 14", months: "Median 7 months in service",
          purchase: "\u20B91,89,900", purchaseSub: "18990000 paise",
          repair: "\u20B9111", repairSub: "\u20B93,000 on 1 repair across 27 units",
          committed: "None", committedSub: "In manufacturer warranty to 11 June 2027",
          total: "\u20B91,90,011", totalSub: "Purchase plus repair, both actual"
        },
        {
          model: "HP ProBook 445 G11 laptop", months: "Not in service",
          purchase: "\u20B981,900 quoted", purchaseSub: "8190000 paise, no purchase order raised",
          repair: "No figure", repairSub: "No unit is in service, so no repair has happened",
          committed: "None", committedSub: "Nothing contracted",
          total: "No figure", totalSub: "Deriving one from a quote would invent the ownership history"
        }
      ],
      lifecycle: [
        {
          word: "Proposed", meaning: "Put forward, nothing may be bought against it yet.",
          count: "1 SKU", border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)"
        },
        {
          word: "Current", meaning: "Buyable and issuable. 1 of the 5 carries an open failure issue with no deprecation decision recorded against it yet.",
          count: "5 SKUs", border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-card)"
        },
        {
          word: "Deprecated", meaning: "No new seat and no new purchase, existing units stay in service. Different from end of life.",
          count: "None", border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)"
        },
        {
          word: "End of life", meaning: "No new purchase and no new issue. Units in service run to disposal.",
          count: "1 SKU", border: "var(--border-subtle)", borderStyle: "solid", bg: "var(--surface-sunken)"
        }
      ],
      definitions: [
        { term: "Slice", definition: "The subset a figure is read from. Every count, cost and list on this screen names its slice and the time it was read." },
        { term: "As-at", definition: "The clock the figures were read at, 23 August 2026, 09:40 IST. Rows appended after that time are not included." },
        { term: "SKU", definition: "A purchasable configuration, not a model. Two memory sizes of one model are two SKUs, because they carry different prices, different maxima and different performance." },
        { term: "Role to SKU mapping", definition: "Resolves in a fixed order: test 1 is role, test 2 is grade, and the lab compatibility override is applied last. Draft, awaiting its owner Deepak Menon, drafted 19 August 2026, not published." },
        { term: "Developer", definition: "For this mapping: product managers, software engineers and engineering managers. A developer resolves to the developer Mac, mandatory, and grade is never consulted on that branch." },
        { term: "Grade", definition: "The hrms value written exactly as stored: 3A, not 30 or L3. It is HR's vocabulary and this product does not renumber it." },
        { term: "The platform gate", definition: "Opens at grade 3 and above: 3A, 3B, 3C, 4A, 4B, 5A, 5B. Below grade 3, platform is resolved for the person and is not a choice. Grade NA does not clear the gate and resolves to the standard SKU." },
        { term: "Designation", definition: "Explanation, never the rule. Nothing on this screen evaluates a designation. Verified against the grade export of 610 employees on 23 August 2026: Senior Director sits at 3A for one person and 4A for another, and General Manager never reaches grade 4." },
        { term: "Lab compatibility override", definition: "Where work drives an instrument, the pinned SKU wins over both tests. Pins are held on the SKU, not on the person." },
        { term: "Unresolved row", definition: "A mapping row where no SKU resolves. Shown with its blocker and its owner and no SKU. Unresolved is a fact and not a fault, so it is a dark outline with its word, never red." },
        { term: "Upgradeability", definition: "Whether memory and storage can be changed after purchase, and to what maximum. It decides whether the fulfilment ladder's cheapest rung exists at all. It does not apply to Apple silicon, where memory and storage are soldered and configuration is fixed at purchase." },
        { term: "Fulfilment ladder", definition: "The ordered set of ways to answer a performance complaint, cheapest first: a memory or storage upgrade, then a pool swap, then a new purchase. A rung that does not exist for a model is skipped with its reason stated." },
        { term: "Failure rate per model", definition: "Units with at least one recorded fault, divided by units acquired 01 April 2023 onward, counting live units and archived or disposed units together. Live-only rates are shown beside it, because a model whose failures landed after disposal reads lower on live units alone." },
        { term: "Bad model", definition: "A high failure rate whose failures track the fleet spread across sites. Highest single site share close to that site's share of units. The action sits on the SKU." },
        { term: "Bad site", definition: "A high failure rate concentrated in one location beyond its share of units. The action sits on the place. Vaayu VP-1104 reads 18.2 percent (8 of 44) across the model and 6.9 percent (2 of 29) once one lab is set aside." },
        { term: "Purchase cost", definition: "What the vendor charged per unit, stored in paise. Never conflated with book value, which lives on the asset record after depreciation and is not shown on this screen." },
        { term: "Repair actual, per unit", definition: "Repair invoices paid for the model, divided by units in the slice. Actual money, drilling to each invoice." },
        { term: "Cover committed", definition: "Extended cover contracted and not yet invoiced. Shown in its own column and never added into cost of ownership." },
        { term: "Cost of ownership per unit, to date", definition: "Purchase cost per unit plus repair actual per unit, both actual money paid. Committed amounts are never summed into it." },
        { term: "SKU lifecycle states", definition: "Proposed, current, deprecated, end of life. Deprecated means no new purchase with existing units in service; end of life means no new purchase and no new issue. These sit outside the six flow bands, so the word alias is shown and the stored value is NEEDS_LIVE_WIRE: the integers are set in the LLD." },
        { term: "SKU authoriser", definition: "The role that decides what may be bought at all. It has not been named, so the proposed to current transition is unavailable and is drawn as such rather than offered." },
        { term: "Purchase approval", definition: "A different question and a different person: whether a given request may spend. Deepak Menon, finance, no threshold, running on the request in state 0240 Finance approval pending." },
        { term: "Custody states used here", definition: "Flow 01, written in full: 0110 available central stock, 0120 issued to person, 0130 issued to location, 0140 loaner pool, 0150 in repair, 0180 pending retrieval, 0190 pending inspection. Disposed units are counted separately and are not a custody state." },
        { term: "Request states used here", definition: "Flow 02, written in full: 0230 pool check, 0240 finance approval pending, 0250 executing." },
        { term: "Colour on this screen", definition: "Red marks an issue somebody has to act on, and here that is two things only: the Nexcom NX-2504 failure rate on a SKU that is still buyable, and the open electrical fault on bench circuit 3 at Bengaluru, Westside lab. Proposed, end of life, unresolved, not upgradeable, below-the-bar specification and the blocked transition are all facts or decisions, so they are grey or dark outline with their word. Orange marks the single action being asked for." }
      ],
      defNotes: "Nothing on this screen is edited in place. A lifecycle change, a suspension and a mapping revision are all appended rows, and the movement log behind the custody counts is never deleted. Money is stored as integers in paise and rendered in rupees. No fleet total is printed anywhere in this product, because the fleet count is unverified: the counts here are per SKU and per site.",
      defSources: "SKU catalogue, asset register, repair records, disposal records, purchase ledger and the hrms grade export of 610 employees dated 23 August 2026. Read 23 August 2026, 09:40 IST. Exports offer PNG and CSV together."
    };
  }
}

export default S35SKUCatalogue
