// GENERATED from "S33 Vendor Register.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S33 Vendor Register"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Badge, BarRow, Button, Card, ChartFrame, DefinitionsPanel, ExportMenu, NavRail, PercentWithCount, StatTile, ThemeToggle
import './S33VendorRegister.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "showSuperseded": true,
  "density": "Comfortable",
  "asAt": "23 August 2026, 09:40 IST"
}

class S33VendorRegister extends DCLogic {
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
                  <__DS.NavRail groups={R(v," railGroups ")} active={"vendors"} />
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
                <main data-screen-label={"S33 Vendor register"} style={{"padding":"var(--space-3xl) var(--space-xl) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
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
                          {"Vendors"}
                        </span>
                      </nav>
                      <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                        {"Vendor register and performance"}
                      </h1>
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                        {"Screen S33. Slice: every vendor record, all categories and all states, superseded records included. Spend covers financial year 2026 to 2027, 01 April 2026 to 22 August 2026. As at "}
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
                          {"Add vendor"}
                        </__DS.Button>
                      </div>
                    </div>
                  </div>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card tone={"sunken"}>
                      <div style={{"display":"flex","alignItems":"flex-end","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <label className={"ui-field"} style={{"flex":"1 1 220px"}}>
                          <span className={"ui-field__label"}>
                            {"Category"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All categories"}
                              </option>
                              <option>
                                {"Laptops and desktops"}
                              </option>
                              <option>
                                {"Peripherals and accessories"}
                              </option>
                              <option>
                                {"Network hardware"}
                              </option>
                              <option>
                                {"Repairs, laptops and desktops"}
                              </option>
                              <option>
                                {"Inter-city asset transport"}
                              </option>
                              <option>
                                {"Disposal and data destruction"}
                              </option>
                              <option>
                                {"Lab peripherals"}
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
                            {"Vendor state"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"All states"}
                              </option>
                              <option>
                                {"Active"}
                              </option>
                              <option>
                                {"Suspended"}
                              </option>
                              <option>
                                {"Superseded"}
                              </option>
                              <option>
                                {"Awaiting compliance documents"}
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
                            {"Spend period"}
                          </span>
                          <span className={"ui-selectwrap"}>
                            <select className={"ui-input ui-select"}>
                              <option>
                                {"FY 2026 to 2027, to date"}
                              </option>
                              <option>
                                {"FY 2025 to 2026, full year"}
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
                          {" vendor records. Register read at "}
                          {T(v," asAt ")}
                          {". Vendor records are append-only: a correction is a superseding row, never an edit."}
                        </p>
                      </div>
                    </__DS.Card>
                  </div>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                      <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                        {"Register"}
                      </h2>
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Legal name first, trading name below it. Scroll sideways for contract columns."}
                      </span>
                    </div>
                    <div className={"ui-table__scroll"}>
                      <div className={"ui-table"} style={{"minWidth":"1220px"}}>
                        <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(230px,1.6fr) minmax(140px,1fr) minmax(160px,1.1fr) minmax(150px,1.1fr) minmax(110px,.8fr) minmax(190px,1.3fr) minmax(130px,.9fr)"}}>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Vendor"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Category"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"State"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Warranty counterparty"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Payment terms"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"}>
                            {"Contracted SLA"}
                          </span>
                          <span className={"ui-table__cell ui-table__cell--head"} style={{"textAlign":"right"}}>
                            {"Actual spend, FY 26 to 27"}
                          </span>
                        </div>
                        {Arr(R(v," vendors ")).map((__it, __i) => { const v13 = { ...v, "v": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div className={"ui-table__row"} style={S(Rs(v13,["grid-template-columns: minmax(230px,1.6fr) minmax(140px,1fr) minmax(160px,1.1fr) minmax(150px,1.1fr) minmax(110px,.8fr) minmax(190px,1.3fr) minmax(130px,.9fr); align-items: start; padding: "," rowPad "," var(--space-md);"]))}>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                  {T(v13," v.legal ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {"Trades as "}
                                  {T(v13," v.trading ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," v.category ")}
                              </span>
                              <span className={"ui-table__cell"}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                                  <span aria-hidden={"true"} style={S(Rs(v13,["width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: "," v.dot ",";"]))} />
                                  <span style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)"}}>
                                    {T(v13," v.state ")}
                                  </span>
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","marginTop":"2px"}}>
                                  {T(v13," v.stateSub ")}
                                </span>
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," v.warranty ")}
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," v.terms ")}
                              </span>
                              <span className={"ui-table__cell"}>
                                {T(v13," v.sla ")}
                              </span>
                              <span className={"ui-table__cell"} style={{"textAlign":"right"}}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.35 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v13," v.spend ")}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {T(v13," v.spendSub ")}
                                </span>
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                      </div>
                    </div>
                    <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","maxWidth":"90ch","textWrap":"pretty"}}>
                      {"A warranty claim needs a vendor entity to claim against. Where the counterparty flag is not set, an asset bought from that vendor has nobody to claim against, so onboarding completes before a purchase order is raised. Source: vendor master and purchase ledger, read "}
                      {T(v," asAt ")}
                      {"."}
                    </p>
                  </section>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0"}}>
                          <h3 className={"ui-card__title"}>
                            {"Suspended vendor: Sundar Systems and Services LLP"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"Repairs, laptops and desktops. Suspension recorded 04 August 2026, 16:12 IST."}
                          </p>
                        </div>
                        <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                              {"Suspended"}
                            </__DS.Badge>
                          </div>
                          <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--space-3xs)","padding":"3px var(--space-sm)","border":"1px solid var(--text-heading)","borderRadius":"var(--radius-capsule)","font":"var(--font-weight-semibold) var(--text-2xs)/1.4 var(--font-brand)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                            {"New purchase orders refused"}
                          </span>
                        </div>
                      </div>
                      <div style={{"display":"grid","gridTemplateColumns":"minmax(300px, 1.25fr) minmax(280px, 1fr)","gap":"var(--space-xl)"}}>
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0"}}>
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Recorded reason"}
                          </span>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"Three consecutive repair returns in July 2026 carried non-OEM display panels fitted without written approval, across 3 machines. Contract review is open with Legal."}
                          </p>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Recorded by Ritu Verma, procurement lead, 04 August 2026, 16:12 IST. Appended as a superseding state row. The earlier Active row is retained and still readable."}
                          </p>
                        </div>
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"0","paddingLeft":"var(--space-xl)","borderLeft":"1px solid var(--border-subtle)"}}>
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"What the suspension does"}
                          </span>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Procurement refuses a new purchase order for this vendor. Request REQ-2026-00417 is held at "}
                            <span style={{"fontWeight":"600","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {"0240"}
                            </span>
                            {" Finance approval pending and cannot advance to "}
                            <span style={{"fontWeight":"600","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {"0270"}
                            </span>
                            {" PO raised while the suspension stands. The refusal is the rule working, so it is not an error and it is not drawn in red. The buyer picks another vendor in the category, or asks Procurement to lift the suspension."}
                          </p>
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"Work already with the vendor is not recalled: 2 machines sit in custody state "}
                            <span style={{"fontWeight":"600","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {"0150"}
                            </span>
                            {" In repair, repair state With vendor, awaiting parts, stored code NEEDS_LIVE_WIRE. The integers for flow 03 repair are set in the LLD."}
                          </p>
                          <div style={{"display":"flex","gap":"var(--space-sm)","flexWrap":"wrap","marginTop":"var(--space-3xs)"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} size={"sm"} icon={"receipt_long"}>
                                {"Open REQ-2026-00417"}
                              </__DS.Button>
                            </div>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"ghost"} size={"sm"} icon={"history"}>
                                {"State history"}
                              </__DS.Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </__DS.Card>
                  </div>
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                    <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                      <div style={{"minWidth":"0"}}>
                        <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                          {"Selected from the register"}
                        </span>
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                          {"Nexcom Infotech Private Limited"}
                        </h2>
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0"}}>
                          {"Laptops and desktops. Active, contracted since 14 May 2024. Vendor code VEN-0031, GSTIN 29AABCN1234K1Z7."}
                        </p>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export vendor"} />
                      </div>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(360px, 1.45fr) minmax(300px, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"Identity and contract"} subtitle={"Recorded on the vendor master. Read as at 23 August 2026."}>
                          <dl style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(220px, 1fr))","gap":"var(--space-md) var(--space-xl)","margin":"0"}}>
                            <div style={{"minWidth":"0"}}>
                              <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Legal name"}
                              </dt>
                              <dd style={{"margin":"2px 0 0","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {"Nexcom Infotech Private Limited"}
                              </dd>
                            </div>
                            <div style={{"minWidth":"0"}}>
                              <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Trading name"}
                              </dt>
                              <dd style={{"margin":"2px 0 0","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {"Nexcom"}
                              </dd>
                            </div>
                            <div style={{"minWidth":"0"}}>
                              <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Category"}
                              </dt>
                              <dd style={{"margin":"2px 0 0","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {"Laptops and desktops"}
                              </dd>
                            </div>
                            <div style={{"minWidth":"0"}}>
                              <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Payment terms"}
                              </dt>
                              <dd style={{"margin":"2px 0 0","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {"Net 30 from invoice date"}
                              </dd>
                            </div>
                            <div style={{"minWidth":"0"}}>
                              <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Registered office"}
                              </dt>
                              <dd style={{"margin":"2px 0 0","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {"Midtown, Bengaluru 560038"}
                              </dd>
                            </div>
                            <div style={{"minWidth":"0"}}>
                              <dt style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Serves"}
                              </dt>
                              <dd style={{"margin":"2px 0 0","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {"Bengaluru, Hyderabad"}
                              </dd>
                            </div>
                          </dl>
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"Contracted SLAs"}
                            </span>
                            <ul style={{"listStyle":"none","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                              <li style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                <span>
                                  {"Delivery from purchase order, Bengaluru and Hyderabad"}
                                </span>
                                <span style={{"fontWeight":"600","color":"var(--text-heading)","whiteSpace":"nowrap"}}>
                                  {"5 working days"}
                                </span>
                              </li>
                              <li style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                <span>
                                  {"On-site repair response"}
                                </span>
                                <span style={{"fontWeight":"600","color":"var(--text-heading)","whiteSpace":"nowrap"}}>
                                  {"1 working day"}
                                </span>
                              </li>
                              <li style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                <span>
                                  {"Replacement unit on in-warranty failure"}
                                </span>
                                <span style={{"fontWeight":"600","color":"var(--text-heading)","whiteSpace":"nowrap"}}>
                                  {"3 working days"}
                                </span>
                              </li>
                              <li style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                <span>
                                  {"Warranty, on-site"}
                                </span>
                                <span style={{"fontWeight":"600","color":"var(--text-heading)","whiteSpace":"nowrap"}}>
                                  {"36 months"}
                                </span>
                              </li>
                            </ul>
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                              {"These are contract terms, not measurements. Adherence is not shown anywhere on this screen because the turnaround definition has no owner yet."}
                            </p>
                          </div>
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","alignItems":"flex-start","gap":"var(--space-md)"}}>
                            <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"20px","color":"var(--text-success)"}}>
                              {"verified_user"}
                            </span>
                            <div style={{"minWidth":"0"}}>
                              <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                                {"Warranty counterparty: yes"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0","textWrap":"pretty"}}>
                                {"Claims on assets supplied by Nexcom are raised against this entity. Without a vendor entity a warranty claim has nobody to claim against."}
                              </p>
                            </div>
                          </div>
                        </__DS.Card>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"Escalation path"} subtitle={"Contractual. A stuck repair always has a named next person."}>
                          <ol style={{"listStyle":"none","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            <li style={{"display":"flex","gap":"var(--space-md)","minWidth":"0"}}>
                              <span style={{"flex":"0 0 auto","width":"26px","height":"26px","borderRadius":"50%","background":"var(--surface-inset)","color":"var(--text-heading)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--font-weight-bold) var(--text-2xs)/1 var(--font-brand)"}}>
                                {"L1"}
                              </span>
                              <span style={{"minWidth":"0"}}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)"}}>
                                  {"Anil Raghavan, account manager"}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-body)"}}>
                                  {"anil.raghavan@nexcom.example, +91 90000 00101"}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {"Contracted response: 4 working hours"}
                                </span>
                              </span>
                            </li>
                            <li style={{"display":"flex","gap":"var(--space-md)","minWidth":"0"}}>
                              <span style={{"flex":"0 0 auto","width":"26px","height":"26px","borderRadius":"50%","background":"var(--surface-inset)","color":"var(--text-heading)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--font-weight-bold) var(--text-2xs)/1 var(--font-brand)"}}>
                                {"L2"}
                              </span>
                              <span style={{"minWidth":"0"}}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)"}}>
                                  {"Sharmila Nair, regional service head"}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-body)"}}>
                                  {"sharmila.nair@nexcom.example, +91 90000 00102"}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {"Contracted response: 1 working day"}
                                </span>
                              </span>
                            </li>
                            <li style={{"display":"flex","gap":"var(--space-md)","minWidth":"0"}}>
                              <span style={{"flex":"0 0 auto","width":"26px","height":"26px","borderRadius":"50%","background":"var(--surface-inset)","color":"var(--text-heading)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--font-weight-bold) var(--text-2xs)/1 var(--font-brand)"}}>
                                {"L3"}
                              </span>
                              <span style={{"minWidth":"0"}}>
                                <span style={{"display":"block","font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)"}}>
                                  {"Vikram Deshpande, director, sales"}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-body)"}}>
                                  {"vikram.deshpande@nexcom.example, +91 90000 00103"}
                                </span>
                                <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                  {"Contracted response: 2 working days"}
                                </span>
                              </span>
                            </li>
                          </ol>
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"NorthstarOps owner"}
                            </span>
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                              {"Meera Rao, IT asset manager"}
                            </span>
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Escalations raised in the last 90 days: 2, both closed at L2."}
                            </span>
                          </div>
                        </__DS.Card>
                      </div>
                    </div>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                          <div style={{"minWidth":"0"}}>
                            <h3 className={"ui-card__title"}>
                              {"Performance"}
                            </h3>
                            <p className={"ui-card__sub"}>
                              {"Nexcom Infotech Private Limited. Slice: this vendor, financial year 2026 to 2027, 01 April 2026 to 22 August 2026. As at "}
                              {T(v," asAt ")}
                              {". Two measures are named here and carry no figure, because their definitions have no owner."}
                            </p>
                          </div>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"primary"} size={"sm"} icon={"assignment_ind"}>
                              {"Assign definition owner, 2 measures"}
                            </__DS.Button>
                          </div>
                        </div>
                        <div style={{"display":"grid","gridTemplateColumns":"repeat(4, minmax(150px, 1fr))","gap":"var(--space-xl)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg) var(--space-xl)","background":"var(--surface-sunken)"}}>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.StatTile label={"Actual spend, paid"} value={"₹18,42,000"} sub={"11 invoices. Stored as 184200000 paise."} />
                          </div>
                          <div style={{"borderLeft":"1px solid var(--border-subtle)","paddingLeft":"var(--space-xl)"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.StatTile label={"Committed, open POs"} value={"₹6,75,000"} sub={"4 open purchase orders. Never added to actual."} />
                            </div>
                          </div>
                          <div style={{"borderLeft":"1px solid var(--border-subtle)","paddingLeft":"var(--space-xl)"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.StatTile label={"Units supplied"} value={"96"} unit={"units"} sub={"5 batches delivered in this period."} />
                            </div>
                          </div>
                          <div style={{"borderLeft":"1px solid var(--border-subtle)","paddingLeft":"var(--space-xl)"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.StatTile label={"Claims settled"} value={"64.3%"} sub={"9 of 14 claims raised in this period."} />
                            </div>
                          </div>
                        </div>
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          <div style={{"display":"grid","gridTemplateColumns":"minmax(240px, 1fr) minmax(320px, 1.6fr)","gap":"var(--space-xl)","alignItems":"start","border":"1px dashed var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                            <div style={{"minWidth":"0"}}>
                              <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                                {"Turnaround on repairs and deliveries, against contracted SLA"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0"}}>
                                {"Would be the headline measure for this vendor."}
                              </p>
                            </div>
                            <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                <span style={{"font":"var(--font-weight-semibold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-muted)"}}>
                                  {"No figure shown"}
                                </span>
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={"neutral"}>
                                    {"Definition awaiting owner"}
                                  </__DS.Badge>
                                </div>
                              </div>
                              <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                                {"Three things are undefined: where the clock starts, where the clock stops, and what the denominator counts. Printing a percentage, a bar or a trend line here would invent the definition rather than report it."}
                              </p>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Owner: unassigned. Raised by IT asset management, 06 August 2026."}
                              </span>
                            </div>
                          </div>
                          <div style={{"display":"grid","gridTemplateColumns":"minmax(240px, 1fr) minmax(320px, 1.6fr)","gap":"var(--space-xl)","alignItems":"start","border":"1px dashed var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                            <div style={{"minWidth":"0"}}>
                              <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                                {"Dispute rate"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0"}}>
                                {"Invoice and claim disputes with this vendor."}
                              </p>
                            </div>
                            <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flexWrap":"wrap"}}>
                                <span style={{"font":"var(--font-weight-semibold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-muted)"}}>
                                  {"No figure shown"}
                                </span>
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={"neutral"}>
                                    {"Definition awaiting owner"}
                                  </__DS.Badge>
                                </div>
                              </div>
                              <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                                {"What counts as a dispute is unset, and so is the denominator: per invoice, per purchase order, or per claim. The three answers differ by more than a rounding, so no number is shown."}
                              </p>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Owner: unassigned. Raised by Finance, 06 August 2026."}
                              </span>
                            </div>
                          </div>
                          <div style={{"display":"grid","gridTemplateColumns":"minmax(240px, 1fr) minmax(320px, 1.6fr)","gap":"var(--space-xl)","alignItems":"start","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                            <div style={{"minWidth":"0"}}>
                              <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                                {"Spend concentration, laptops and desktops"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0"}}>
                                {"How exposed the fleet is to one supplier."}
                              </p>
                            </div>
                            <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.PercentWithCount count={R(v," 1842000 ")} total={R(v," 3986000 ")} />
                              </div>
                              <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                                {"Nexcom holds 46.2 percent of category actual spend, ₹18,42,000 of ₹39,86,000, across four active suppliers. Committed spend is excluded, it is counted separately."}
                              </p>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Counts shown in rupees, not units. Chart below."}
                              </span>
                            </div>
                          </div>
                          <div style={{"display":"grid","gridTemplateColumns":"minmax(240px, 1fr) minmax(320px, 1.6fr)","gap":"var(--space-xl)","alignItems":"start","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                            <div style={{"minWidth":"0"}}>
                              <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                                {"Claim outcomes"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0"}}>
                                {"Warranty and service claims raised in this period."}
                              </p>
                            </div>
                            <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                              <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit, minmax(150px, 1fr))","gap":"var(--space-md)"}}>
                                <div style={{"minWidth":"0"}}>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {"Raised"}
                                  </span>
                                  <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {"14"}
                                  </span>
                                </div>
                                <div style={{"minWidth":"0"}}>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {"Settled"}
                                  </span>
                                  <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-success)","fontVariantNumeric":"tabular-nums"}}>
                                    {"64.3% "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {"(9 of 14)"}
                                    </span>
                                  </span>
                                </div>
                                <div style={{"minWidth":"0"}}>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {"Refused"}
                                  </span>
                                  <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                    {"21.4% "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {"(3 of 14)"}
                                    </span>
                                  </span>
                                </div>
                                <div style={{"minWidth":"0"}}>
                                  <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {"Open with vendor"}
                                  </span>
                                  <span style={{"display":"block","font":"var(--font-weight-bold) var(--text-lg)/1.2 var(--font-brand)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                                    {"14.3% "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {"(2 of 14)"}
                                    </span>
                                  </span>
                                </div>
                              </div>
                              <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                                {"The 3 refusals each carry a stated ground: 2 outside the warranty period, 1 physical damage excluded. A refusal is a decision recorded, not a breach, so it is grey and carries its word. The 2 open claims are waiting on the vendor, oldest opened 11 August 2026."}
                              </p>
                            </div>
                          </div>
                          <div style={{"display":"grid","gridTemplateColumns":"minmax(240px, 1fr) minmax(320px, 1.6fr)","gap":"var(--space-xl)","alignItems":"start","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)"}}>
                            <div style={{"minWidth":"0"}}>
                              <p style={{"font":"var(--font-weight-semibold) var(--text-sm)/1.4 var(--font-brand)","color":"var(--text-heading)","margin":"0"}}>
                                {"Assets supplied and failure rate"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"2px 0 0"}}>
                                {"Connects a supplier to a batch."}
                              </p>
                            </div>
                            <div style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.PercentWithCount count={R(v," 11 ")} total={R(v," 84 ")} />
                              </div>
                              <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                                {"13.1 percent across rated batches, 11 faults reported on 84 units. Batch NX-2521 is inside its 90 day fault window and is not rated, so its 12 units are outside this figure. One batch sits above tolerance and has an action open. Batch table below."}
                              </p>
                            </div>
                          </div>
                        </div>
                      </__DS.Card>
                    </div>
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(420px, 1.1fr) minmax(360px, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card>
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ChartFrame title={"Actual spend by vendor, laptops and desktops"} subtitle={"Financial year 2026 to 2027, 01 April 2026 to 22 August 2026. Paid invoices only, committed spend excluded."} series={R(v," spendSeries ")} source={"Source: purchase ledger, paid invoices, category slice laptops and desktops, read 23 August 2026, 09:40 IST. Shares round to 99.9 percent."}>
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                                {Arr(R(v," spendBars ")).map((__it, __i) => { const v17 = { ...v, "b": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    <div className="sc-host-x" style={{ display: "contents" }}>
                                      <__DS.BarRow label={R(v17," b.label ")} value={R(v17," b.value ")} max={R(v17," 3986000 ")} display={R(v17," b.display ")} share={R(v17," b.share ")} tone={R(v17," b.tone ")} />
                                    </div>
                                  </React.Fragment>
                                ) })}
                              </div>
                            </__DS.ChartFrame>
                          </div>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                            {"Hexa Devices India Private Limited is superseded and paid nothing in this period, so it draws no bar. Its FY 2025 to 2026 spend of ₹9,34,000 stays on the superseded record."}
                          </p>
                          <div style={{"display":"flex","gap":"var(--space-sm)"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.ExportMenu onExport={R(v," onExport ")} label={"Export chart"} />
                            </div>
                          </div>
                        </__DS.Card>
                      </div>
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Card title={"Batches supplied by Nexcom"} subtitle={"Faults reported within 90 days of delivery. Tolerance is 12 percent of units in a batch."}>
                          <div className={"ui-table__scroll"} style={{"border":"0"}}>
                            <div className={"ui-table"} style={{"minWidth":"620px"}}>
                              <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(120px,1fr) minmax(150px,1.2fr) minmax(90px,.7fr) minmax(160px,1.2fr) minmax(150px,1.1fr)"}}>
                                <span className={"ui-table__cell ui-table__cell--head"}>
                                  {"Batch"}
                                </span>
                                <span className={"ui-table__cell ui-table__cell--head"}>
                                  {"Model, delivered"}
                                </span>
                                <span className={"ui-table__cell ui-table__cell--head"} style={{"textAlign":"right"}}>
                                  {"Units"}
                                </span>
                                <span className={"ui-table__cell ui-table__cell--head"}>
                                  {"Faults reported, rate"}
                                </span>
                                <span className={"ui-table__cell ui-table__cell--head"}>
                                  {"Custody now"}
                                </span>
                              </div>
                              {Arr(R(v," batches ")).map((__it, __i) => { const v16 = { ...v, "b": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(120px,1fr) minmax(150px,1.2fr) minmax(90px,.7fr) minmax(160px,1.2fr) minmax(150px,1.1fr)","alignItems":"start"}}>
                                    <span className={"ui-table__cell"} style={{"fontWeight":"600","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v16," b.ref ")}
                                    </span>
                                    <span className={"ui-table__cell"}>
                                      {T(v16," b.model ")}
                                      <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," b.delivered ")}
                                      </span>
                                    </span>
                                    <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v16," b.units ")}
                                    </span>
                                    <span className={"ui-table__cell"}>
                                      <span style={S(Rs(v16,["display: block; font-weight: 600; color: "," b.rateColour ","; font-variant-numeric: tabular-nums;"]))}>
                                        {T(v16," b.rate ")}
                                      </span>
                                      <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," b.rateWord ")}
                                      </span>
                                    </span>
                                    <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                      {T(v16," b.custody ")}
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
                                {"Fault cluster, action open: batch NX-2504"}
                              </p>
                              <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"2px 0 0","textWrap":"pretty"}}>
                                {"29.2 percent (7 of 24) faulted inside 90 days, against a 12 percent tolerance. Somebody has to act: a batch claim is open with Nexcom, and 5 units sit in custody state 0150 In repair. Repair lifecycle state on those units is With vendor, awaiting parts, stored code NEEDS_LIVE_WIRE, flow band 03 repair. The integers for flow 03 are set in the LLD."}
                              </p>
                            </div>
                          </div>
                          <p className={"ui-card__foot"}>
                            {"Source: goods receipt records and fault reports, read 23 August 2026, 09:40 IST. Purchase cost per batch drills to its invoice. Book value after depreciation is not shown here, it lives on each asset record."}
                          </p>
                        </__DS.Card>
                      </div>
                    </div>
                  </section>
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Card>
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                        <div style={{"minWidth":"0"}}>
                          <h3 className={"ui-card__title"}>
                            {"Merger and rename: the record is superseded, never edited"}
                          </h3>
                          <p className={"ui-card__sub"}>
                            {"Recorded 12 June 2026, 11:05 IST by Ritu Verma, procurement lead."}
                          </p>
                        </div>
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                            {"Superseded"}
                          </__DS.Badge>
                        </div>
                      </div>
                      <div style={{"display":"grid","gridTemplateColumns":"minmax(260px, 1fr) 44px minmax(260px, 1fr)","gap":"var(--space-md)","alignItems":"center"}}>
                        <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","background":"var(--surface-sunken)","minWidth":"0"}}>
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Superseded record"}
                          </span>
                          <p style={{"font":"var(--font-weight-semibold) var(--text-md)/1.35 var(--font-brand)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                            {"Hexa Devices India Private Limited"}
                          </p>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                            {"VEN-0018. Readable, not editable. 9 historical purchases and 31 assets still point here, because this is the entity that sold them. Warranty claims route to the successor, which is recorded as the counterparty."}
                          </p>
                          <p style={{"margin":"var(--space-sm) 0 0"}}>
                            <a href={"#ven-0018"}>
                              {"Open superseded record"}
                            </a>
                          </p>
                        </div>
                        <div style={{"display":"flex","alignItems":"center","justifyContent":"center","color":"var(--text-muted)"}}>
                          <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"24px"}}>
                            {"arrow_forward"}
                          </span>
                        </div>
                        <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","minWidth":"0"}}>
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Successor record"}
                          </span>
                          <p style={{"font":"var(--font-weight-semibold) var(--text-md)/1.35 var(--font-brand)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                            {"Hexa Technologies India Private Limited"}
                          </p>
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"var(--space-2xs) 0 0","textWrap":"pretty"}}>
                            {"VEN-0044. Active since 12 June 2026, new GSTIN, same contract terms carried forward. Links back to VEN-0018, so a reader can walk the chain in either direction."}
                          </p>
                          <p style={{"margin":"var(--space-sm) 0 0"}}>
                            <a href={"#ven-0044"}>
                              {"Open successor record"}
                            </a>
                          </p>
                        </div>
                      </div>
                      <p className={"ui-card__foot"}>
                        {"A merger or a rename is a new period record with the link preserved. Editing the old row in place would make historical purchases point at an entity that never sold them."}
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

  vendorRows() {
    const green = "var(--text-success)", dark = "var(--text-heading)", faint = "var(--text-faint)", muted = "var(--text-muted)";
    return [
      { legal: "Nexcom Infotech Private Limited", trading: "Nexcom", category: "Laptops and desktops", state: "Active", stateSub: "Contracted since 14 May 2024", dot: green, warranty: "Yes, claims sit with this entity", terms: "Net 30 from invoice", sla: "Delivery 5 working days, on-site repair response 1 working day", spend: "₹18,42,000", spendSub: "11 paid invoices", superseded: false },
      { legal: "Girish Computers Private Limited", trading: "Girish", category: "Laptops and desktops", state: "Active", stateSub: "Contracted since 02 February 2023", dot: green, warranty: "Yes", terms: "Net 30 from invoice", sla: "Delivery 7 working days, on-site repair response 2 working days", spend: "₹11,24,000", spendSub: "8 paid invoices", superseded: false },
      { legal: "Hexa Technologies India Private Limited", trading: "Hexa", category: "Laptops and desktops", state: "Active", stateSub: "Successor record opened 12 June 2026", dot: green, warranty: "Yes, also counterparty for assets sold by Hexa Devices", terms: "Net 30 from invoice", sla: "Delivery 7 working days", spend: "₹5,20,000", spendSub: "3 paid invoices", superseded: false },
      { legal: "Padmini Digital LLP", trading: "Padmini", category: "Laptops and desktops", state: "Active", stateSub: "Contracted since 09 September 2025", dot: green, warranty: "Yes", terms: "Net 15 from invoice", sla: "Delivery 6 working days", spend: "₹5,00,000", spendSub: "4 paid invoices", superseded: false },
      { legal: "Vaayu Peripherals Private Limited", trading: "Vaayu", category: "Peripherals and accessories", state: "Active", stateSub: "Contracted since 21 November 2024", dot: green, warranty: "Yes", terms: "Net 15 from invoice", sla: "Delivery 3 working days", spend: "₹3,96,500", spendSub: "12 paid invoices", superseded: false },
      { legal: "Trueline Networks Private Limited", trading: "Trueline", category: "Network hardware", state: "Active", stateSub: "Contracted since 30 July 2023", dot: green, warranty: "Yes", terms: "Net 45 from invoice", sla: "Delivery 10 working days, swap-out 2 working days", spend: "₹7,12,000", spendSub: "5 paid invoices", superseded: false },
      { legal: "Sundar Systems and Services LLP", trading: "Sundar Systems", category: "Repairs, laptops and desktops", state: "Suspended", stateSub: "Reason recorded 04 August 2026. New purchase orders refused.", dot: dark, warranty: "No, repair labour only. Claims stay with the supplying vendor.", terms: "Net 30 from invoice", sla: "Repair turnaround 4 working days", spend: "₹1,08,400", spendSub: "6 paid invoices, none after 04 August 2026", superseded: false },
      { legal: "Kaveri Logistics Private Limited", trading: "Kaveri Movers", category: "Inter-city asset transport", state: "Active", stateSub: "Contracted since 18 March 2025", dot: green, warranty: "No, carrier only", terms: "Net 30 from invoice", sla: "City to city 3 calendar days", spend: "₹84,200", spendSub: "9 paid invoices", superseded: false },
      { legal: "Bharat Secure Wipe Private Limited", trading: "Bharat Secure Wipe", category: "Disposal and data destruction", state: "Active", stateSub: "Contracted since 06 June 2025", dot: green, warranty: "No, processor only", terms: "Net 30 from invoice", sla: "Wipe certificate 7 calendar days from collection", spend: "₹62,800", spendSub: "4 paid invoices", superseded: false },
      { legal: "Hexa Devices India Private Limited", trading: "Hexa Devices", category: "Laptops and desktops", state: "Superseded", stateSub: "Superseded by Hexa Technologies India Private Limited, 12 June 2026", dot: faint, warranty: "Yes, claims route to the successor", terms: "Net 30, as last contracted", sla: "Delivery 7 working days, as last contracted", spend: "None in this period", spendSub: "₹9,34,000 in FY 2025 to 2026 sits on this record", superseded: true },
      { legal: "Anvi Medtech Supplies Private Limited", trading: "Anvi", category: "Lab peripherals", state: "Awaiting compliance documents", stateSub: "Onboarding opened 17 August 2026. Waiting on the vendor.", dot: muted, warranty: "Not set, onboarding is not complete", terms: "Not agreed", sla: "Not contracted", spend: "None", spendSub: "No purchase order raised, so there is no spend to show", superseded: false }
    ];
  }

  renderVals() {
    const all = this.vendorRows();
    const showSuperseded = this.props.showSuperseded ?? true;
    const vendors = showSuperseded ? all : all.filter(v => v.superseded !== true);
    const compact = (this.props.density ?? "Comfortable") === "Compact";

    return {
      asAt: this.props.asAt ?? "23 August 2026, 09:40 IST",
      vendors,
      shownCount: vendors.length,
      totalCount: all.length,
      rowPad: compact ? "var(--space-2xs)" : "var(--space-md)",
      onExport: this.onExport,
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
      spendSeries: [{ label: "Actual spend, paid invoices", colour: "var(--chart-1)" }],
      spendBars: [
        { label: "Nexcom Infotech Private Limited", value: 1842000, display: "₹18,42,000", share: "46.2%", tone: "var(--chart-1)" },
        { label: "Girish Computers Private Limited", value: 1124000, display: "₹11,24,000", share: "28.2%", tone: "var(--chart-1)" },
        { label: "Hexa Technologies India Private Limited", value: 520000, display: "₹5,20,000", share: "13.0%", tone: "var(--chart-1)" },
        { label: "Padmini Digital LLP", value: 500000, display: "₹5,00,000", share: "12.5%", tone: "var(--chart-1)" }
      ],
      batches: [
        { ref: "NX-2504", model: "Laptop, 14 inch, i5 16GB", delivered: "Delivered 18 April 2026", units: 24, rate: "29.2% (7 of 24)", rateWord: "Fault cluster, action open", rateColour: "var(--text-danger)", custody: "16 at 0120 issued to person, 5 at 0150 in repair, 3 at 0190 pending inspection" },
        { ref: "NX-2506", model: "Laptop, 14 inch, i7 16GB", delivered: "Delivered 06 May 2026", units: 18, rate: "5.6% (1 of 18)", rateWord: "Within tolerance", rateColour: "var(--text-success)", custody: "17 at 0120 issued to person, 1 at 0150 in repair" },
        { ref: "NX-2511", model: "Desktop, small form factor", delivered: "Delivered 22 June 2026", units: 20, rate: "10.0% (2 of 20)", rateWord: "Within tolerance", rateColour: "var(--text-success)", custody: "18 at 0130 issued to location, 2 at 0150 in repair" },
        { ref: "NX-2517", model: "Laptop, 14 inch, i5 8GB", delivered: "Delivered 21 July 2026", units: 22, rate: "4.5% (1 of 22)", rateWord: "Within tolerance", rateColour: "var(--text-success)", custody: "19 at 0120 issued to person, 2 at 0140 loaner pool, 1 at 0150 in repair" },
        { ref: "NX-2521", model: "Docking station", delivered: "Delivered 11 August 2026", units: 12, rate: "Not rated", rateWord: "90 day fault window open, 12 days elapsed. 0 faults reported so far.", rateColour: "var(--text-muted)", custody: "12 at 0110 available, central stock" }
      ],
      definitions: [
        { term: "Slice", definition: "The subset a figure is read from. Every count, cost and list on this screen names its slice and the time it was read." },
        { term: "As-at", definition: "The clock the figures were read at, 23 August 2026, 09:40 IST. Rows appended after that time are not included." },
        { term: "Actual spend", definition: "Invoices paid to the vendor inside the period. Stored as integers in paise, rendered in rupees. Period here is 01 April 2026 to 22 August 2026." },
        { term: "Committed spend", definition: "Value of open purchase orders not yet invoiced. Shown separately and never added to actual spend, because the two answer different questions." },
        { term: "Spend concentration", definition: "Vendor actual spend divided by category actual spend, same slice and same period. Nexcom: 46.2 percent, ₹18,42,000 of ₹39,86,000." },
        { term: "Warranty counterparty flag", definition: "Whether this vendor entity can be claimed against. Without a vendor entity a warranty claim has nobody to claim against, so the flag is set before a purchase order is raised." },
        { term: "Turnaround, repairs and deliveries", definition: "Not defined, and so not shown. Clock start, clock stop and denominator are all unset. Owner unassigned. No figure, bar or trend line is drawn for it anywhere on this screen." },
        { term: "Dispute rate", definition: "Not defined, and so not shown. What counts as a dispute is unset, and the denominator could be per invoice, per purchase order or per claim. Owner unassigned." },
        { term: "Claim outcomes", definition: "Raised is every warranty or service claim opened in the period. Settled, refused and open are its outcomes. A refusal is a decision recorded with its ground, not a breach." },
        { term: "Failure rate, by batch", definition: "Faults reported divided by units supplied in that batch, counted inside 90 days of delivery. Tolerance is 12 percent. A batch still inside its window is not rated, because rating it would invent work that has not happened." },
        { term: "Suspended", definition: "A vendor state carrying a recorded reason, a recorder and a time. It blocks a new purchase order and does not recall work already with the vendor." },
        { term: "Superseded", definition: "A vendor record replaced by another after a merger or a rename. The old record is never edited: the successor links back, and historical purchases keep pointing at the entity that sold them." },
        { term: "Vendor state codes", definition: "Vendor lifecycle states sit outside the six flow bands in the state pack, so only the word alias is shown. Their integers are set in the LLD: NEEDS_LIVE_WIRE." },
        { term: "State codes used here", definition: "Request flow 02: 0240 finance approval pending, 0270 PO raised. Custody flow 01: 0110 available, 0120 issued to person, 0130 issued to location, 0140 loaner pool, 0150 in repair, 0190 pending inspection. Repair lifecycle is flow 03 and its integers are not yet assigned: NEEDS_LIVE_WIRE." },
        { term: "Colour on this screen", definition: "Red marks an issue somebody has to act on, and here that is one thing only: the fault cluster in batch NX-2504. Waiting, ageing and decisions are grey with their word, including onboarding, suspension, refusal and supersession. Orange marks the single action being asked for." },
        { term: "Book value", definition: "Not shown here. Purchase cost is what the vendor charged. Book value after depreciation lives on the asset record, and the two are never conflated." }
      ],
      defNotes: "Vendor records are append-only. A correction is a superseding row, a renewal is a new period record, and the movement log behind the custody counts is never deleted.",
      defSources: "Vendor master, purchase ledger, claims register, goods receipt records and movement log. Read 23 August 2026, 09:40 IST. Exports offer PNG and CSV together."
    };
  }
}

export default S33VendorRegister
