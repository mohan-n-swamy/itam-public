// GENERATED from "S16 Procurement And POs.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S16 Procurement And POs"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Card, DataTable, DefinitionsPanel, Input, Logo, NavRail, ThemeToggle, TopBar
import './S16ProcurementAndPOs.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1440,"height":1200}

class S16ProcurementAndPOs extends DCLogic {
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
          <div style={{"fontFamily":"var(--font-brand)","background":"var(--surface-sunken)","color":"var(--text-body)","minHeight":"100vh","padding":"var(--space-3xl) var(--space-xl) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","textWrap":"pretty"}}>
            {"\n\n  "}
            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-xl)","alignItems":"flex-start","justifyContent":"space-between","borderBottom":"1px solid var(--border-subtle)","paddingBottom":"var(--space-xl)"}}>
              {"\n    "}
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","maxWidth":"78ch","minWidth":"0"}}>
                {"\n      "}
                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                  {"NorthstarOps IT assets, S16"}
                </span>
                {"\n      "}
                <h1 style={{"margin":"0","font":"var(--type-h1)","color":"var(--text-heading)"}}>
                  {"Procurement, POs and reservations"}
                </h1>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-body)","color":"var(--text-body)"}}>
                  {"For IT and finance. This screen owns the vendor and PO reference, the purchase date and cost, the provisional asset records a PO creates before anything arrives, the reservation of a unit against a named joiner, the invoice record header, and the PO document itself."}
                </p>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                  {"Slice: POs raised 1 July to 23 August 2026, Bengaluru, Hyderabad, Delhi and Noida, financial year 2026 to 2027. As at 23 August 2026, 10:04 IST. Every figure is stored as integer paise and rendered in rupees."}
                </p>
                {"\n    "}
              </div>
              {"\n    "}
              <div className="sc-host-x" style={{ display: "contents" }}>
                <__DS.ThemeToggle storageKey={"s40-theme"} />
              </div>
              {"\n  "}
            </div>
            {"\n\n  "}
            <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","overflowX":"auto","overflowY":"hidden","background":"var(--surface-card)","boxShadow":"var(--shadow-sm)"}}>
              {"\n\n    "}
              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-lg)","height":"var(--header-height)","padding":"0 var(--space-xl)","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-card)","minWidth":"1280px"}}>
                {"\n      "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flex":"0 0 auto"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo height={"22"} assetPath={"assets"} />
                  </div>
                  {"\n        "}
                  <span style={{"width":"1px","height":"24px","background":"var(--border-subtle)"}} />
                  {"\n        "}
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"IT assets"}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"1 1 auto","minWidth":"0","maxWidth":"560px"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Input icon={"search"} placeholder={"Scan a tag, or type a serial, or REQ-2026-00417"} aria-label={"Search assets, serials and requests"} {...DcProps(R(v," searchProps "))} />
                  </div>
                  {"\n        "}
                  <span style={{"display":"flex","gap":"var(--space-3xs)","flex":"0 0 auto"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"Ctrl"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"K"}
                    </span>
                    {"\n        "}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto","marginLeft":"auto","paddingLeft":"var(--space-md)","borderLeft":"1px solid var(--border-subtle)"}}>
                  {"\n        "}
                  <span style={{"width":"32px","height":"32px","borderRadius":"var(--radius-circle)","background":"var(--surface-inset)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--type-label)","color":"var(--text-muted)","flex":"0 0 auto"}}>
                    {"RM"}
                  </span>
                  {"\n        "}
                  <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Rohit Menon"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-faint)"}}>
                      {"IT lead, Bengaluru, signed in with SSO OAuth"}
                    </span>
                    {"\n        "}
                  </span>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div style={{"display":"flex","alignItems":"stretch","minWidth":"1280px"}}>
                {"\n\n      "}
                <div style={{"flex":"0 0 var(--rail-width)","display":"flex","flexDirection":"column","borderRight":"1px solid var(--border-subtle)","background":"var(--surface-card)"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.NavRail {...DcProps(R(v," navMain "))} />
                  </div>
                  {"\n        "}
                  <div style={{"marginTop":"auto","borderTop":"var(--border-width-thick) solid var(--border-default)","background":"var(--surface-inset)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.NavRail {...DcProps(R(v," navGovernance "))} />
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div style={{"flex":"1 1 auto","minWidth":"1044px","display":"flex","flexDirection":"column","background":"var(--surface-sunken)"}}>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.TopBar title={"Procurement and POs"} subtitle={"Slice: POs raised 1 July to 23 August 2026, four cities, FY 2026 to 2027. As at 23 August 2026, 10:04 IST."} {...DcProps(R(v," topBarProps "))} />
                  </div>
                  {"\n\n        "}
                  <div style={{"flex":"1 1 auto","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xl)"}}>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      {"\n            "}
                      <div style={{"flex":"1 1 560px","minWidth":"520px","display":"flex"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Card title={"Budget position at the point of raising a PO"} subtitle={"IT hardware capex envelope, FY 2026 to 2027, four cities. As at 23 August 2026, 10:04 IST."}>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                                {"\n                    "}
                                {Arr(R(v," budget ")).map((__it, __i) => { const v17 = { ...v, "b": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","flexWrap":"wrap","alignItems":"flex-start","gap":"var(--space-md)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                      {"\n                        "}
                                      <span style={{"flex":"1 1 240px","minWidth":"220px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                          {T(v17," b.label ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v17," b.basis ")}
                                        </span>
                                        {"\n                          "}
                                        <a href={"#"} style={{"font":"var(--type-caption)"}}>
                                          {T(v17," b.drill ")}
                                        </a>
                                        {"\n                        "}
                                      </span>
                                      {"\n                        "}
                                      <span className={"s16-num"} style={S(Rs(v17,["flex:0 0 200px;min-width:180px;font:var(--type-metric);color:"," b.colour ",";text-align:right"]))}>
                                        {T(v17," b.amount ")}
                                      </span>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","border":"1px solid var(--border-default)","borderRadius":"var(--radius-sm)","background":"var(--surface-inset)","padding":"var(--space-lg)"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {"Actual and committed are never summed"}
                                </span>
                                {"\n                    "}
                                <p style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-body)","maxWidth":"80ch"}}>
                                  {"They answer different questions: actual is money that has left, committed is money promised on a raised PO and not yet invoiced. Remaining is the envelope less both, shown as successive subtractions rather than as one blended figure."}
                                </p>
                                {"\n                    "}
                                <p className={"s16-num"} style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                  {T(v," remainingWorking ")}
                                </p>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </__DS.Card>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"flex":"1 1 380px","minWidth":"360px","display":"flex"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Card title={"Three gates before a PO can exist"} subtitle={"Each gate shows what it checked, not just that it passed."}>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                              {"\n                  "}
                              {Arr(R(v," gates ")).map((__it, __i) => { const v16 = { ...v, "g": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                    {"\n                      "}
                                    <span style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-sm)"}}>
                                      {"\n                        "}
                                      <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                        {T(v16," g.name ")}
                                      </span>
                                      {"\n                        "}
                                      {T(v16," g.pill ")}
                                      {"\n                      "}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                                      {T(v16," g.rule ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v16," g.evidence ")}
                                    </span>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                  "}
                              <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Committed spend starts at PO raised, and that state is reachable only on a request that passed finance approval. A purchase that never went to finance cannot reach it."}
                              </p>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </__DS.Card>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"border":"var(--border-width-thick) solid var(--border-strong)","borderRadius":"var(--radius-sm)","background":"var(--surface-card)","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-sm)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                          {"This PO cannot be raised: the vendor is suspended"}
                        </span>
                        {"\n              "}
                        {T(v," vendorRefusalPill ")}
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-body)","maxWidth":"84ch"}}>
                        {"Draft PO for 4 Windows laptops against Sarva Infotech, Hyderabad. The vendor was suspended on 12 August 2026 after two consecutive deliveries failed goods inspection, and a suspended vendor accepts no new commitment."}
                      </p>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"84ch"}}>
                        {"What would change it: procurement lifts the suspension on the vendor record after a passed inspection, or the line moves to another approved vendor. Both are done on the vendors screen, not here."}
                      </p>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"84ch"}}>
                        {"Dark outline, not red. A rule correctly holding somebody back is the system working. Red on this screen means somebody has to act, and here nobody does until procurement or the buyer chooses a route."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Purchase orders in this slice"} subtitle={"9 POs raised 1 July to 23 August 2026, four cities. Value shown is committed on the raised PO, not money spent."} {...DcProps(R(v," tableCardProps "))}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.DataTable columns={R(v," poColumns ")} rows={R(v," poRows ")} zebra={R(v," true ")} caption={"Red marks one overdue delivery, and nothing else on this table. Awaiting delivery inside its expected date is grey with its word, because waiting is not an issue."} />
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"PO-2026-0119, Redington India, Bengaluru"} subtitle={"Raised 12 August 2026 by Rohit Menon against the replacement wave WAVE-2026-08. State: PO raised, awaiting delivery."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            {Arr(R(v," poFacts ")).map((__it, __i) => { const v15 = { ...v, "f": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 220px","minWidth":"200px","display":"flex","flexDirection":"column","gap":"2px","borderLeft":"1px solid var(--border-subtle)","paddingLeft":"var(--space-md)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {T(v15," f.label ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s16-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                    {T(v15," f.value ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                    {T(v15," f.note ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                              {"Line items"}
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.DataTable columns={R(v," lineColumns ")} rows={R(v," lineRows ")} caption={"Unit prices are draft, current as at 21 August 2026. The policy behind them is not signed off, so they are editable and are not fixed facts."} />
                            </div>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                              {"Invoice record header"}
                            </span>
                            {"\n                "}
                            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-sm)","background":"var(--surface-inset)","padding":"var(--space-lg)"}}>
                              {"\n                  "}
                              {Arr(R(v," invoiceFacts ")).map((__it, __i) => { const v16 = { ...v, "i": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 200px","minWidth":"180px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {T(v16," i.label ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s16-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                      {T(v16," i.value ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v16," i.note ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-xl)"}}>
                            {"\n                "}
                            <div style={{"flex":"1 1 420px","minWidth":"380px","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                {"Provisional asset records this PO created"}
                              </span>
                              {"\n                  "}
                              <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Created at PO raised, before anything physically arrives, so a reservation can hold against one. A provisional record carries no serial and no tag: those are captured at intake. Cancelling a line cancels its provisional record as a superseding row, never a deletion."}
                              </p>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," provisionals ")).map((__it, __i) => { const v17 = { ...v, "p": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","flexWrap":"wrap","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-sm)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-sm)","padding":"var(--space-md)"}}>
                                      {"\n                        "}
                                      <span style={{"display":"flex","flexDirection":"column","gap":"2px","flex":"1 1 200px","minWidth":"180px"}}>
                                        {"\n                          "}
                                        <span className={"s16-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                          {T(v17," p.ref ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                                          {T(v17," p.sku ")}
                                        </span>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v17," p.note ")}
                                        </span>
                                        {"\n                        "}
                                      </span>
                                      {"\n                        "}
                                      <span style={{"flex":"0 0 auto"}}>
                                        {T(v17," p.pill ")}
                                      </span>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n\n                "}
                            <div style={{"flex":"1 1 300px","minWidth":"280px","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                {"Documents"}
                              </span>
                              {"\n                  "}
                              <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"The PO document is attached at creation, not afterwards. A PO with no document cannot be raised."}
                              </p>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                                {"\n                    "}
                                {Arr(R(v," documents ")).map((__it, __i) => { const v17 = { ...v, "d": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    {"\n                      "}
                                    <div style={{"display":"flex","alignItems":"flex-start","gap":"var(--space-sm)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-sm)","padding":"var(--space-md)"}}>
                                      {"\n                        "}
                                      {T(v17," d.icon ")}
                                      {"\n                        "}
                                      <span style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                                        {"\n                          "}
                                        <a href={"#"} style={{"font":"var(--type-label)"}}>
                                          {T(v17," d.name ")}
                                        </a>
                                        {"\n                          "}
                                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                          {T(v17," d.note ")}
                                        </span>
                                        {"\n                        "}
                                      </span>
                                      {"\n                      "}
                                    </div>
                                    {"\n                    "}
                                  </React.Fragment>
                                ) })}
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Reservations against named joiners"} subtitle={"4 units reserved out of PO-2026-0119 and PO-2026-0121, as at 23 August 2026, 10:04 IST. A reservation is a movement, and so is its release."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                          {"\n\n              "}
                          {Arr(R(v," reservations ")).map((__it, __i) => { const v14 = { ...v, "r": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-sm)","padding":"var(--space-lg)"}}>
                                {"\n                  "}
                                <div style={{"display":"flex","flexWrap":"wrap","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)"}}>
                                  {"\n                    "}
                                  <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","flex":"1 1 320px","minWidth":"280px"}}>
                                    {"\n                      "}
                                    <span style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-sm)"}}>
                                      {"\n                        "}
                                      <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                        {T(v14," r.person ")}
                                      </span>
                                      {"\n                        "}
                                      {T(v14," r.marker ")}
                                      {"\n                      "}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                                      {T(v14," r.role ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v14," r.identity ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"0 0 auto","display":"flex","flexDirection":"column","alignItems":"flex-end","gap":"var(--space-3xs)","textAlign":"right"}}>
                                    {"\n                      "}
                                    {T(v14," r.pill ")}
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v14," r.since ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                                  {"\n                    "}
                                  {Arr(R(v14," r.facts ")).map((__it, __i) => { const v18 = { ...v14, "f": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                      "}
                                      <span style={{"flex":"1 1 180px","minWidth":"160px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                        {"\n                        "}
                                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {T(v18," f.label ")}
                                        </span>
                                        {"\n                        "}
                                        <span className={"s16-num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                          {T(v18," f.value ")}
                                        </span>
                                        {"\n                      "}
                                      </span>
                                      {"\n                    "}
                                    </React.Fragment>
                                  ) })}
                                  {"\n                  "}
                                </div>
                                {"\n                  "}
                                <p style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-body)","maxWidth":"82ch"}}>
                                  {T(v14," r.note ")}
                                </p>
                                {"\n                  "}
                                <div style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-sm)"}}>
                                  {T(v14," r.actions ")}
                                </div>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","border":"1px solid var(--border-default)","borderRadius":"var(--radius-sm)","background":"var(--surface-inset)","padding":"var(--space-lg)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Release recorded: Arjun Varma did not start"}
                            </span>
                            {"\n                "}
                            <p style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-body)","maxWidth":"82ch"}}>
                              {"Released 21 August 2026, 16:40 IST by Rohit Menon, IT lead. Reason recorded: offer declined, HR withdrew the joiner record on 20 August. The unit returned to Bengaluru city stock the same minute and is visible to the pool check that gates every purchase. A reservation nothing can release is a machine permanently withheld from that check."}
                            </p>
                            {"\n                "}
                            <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Both the reservation and the release are rows in the append only movement log. Neither is edited in place and neither is deleted."}
                            </p>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Replacement wave WAVE-2026-08"} subtitle={"7 end of life machines being replaced, Bengaluru and Hyderabad. Mapped to SKU by role, never like for like. The batch total and the per SKU breakdown are what finance approves."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.DataTable columns={R(v," waveColumns ")} rows={R(v," waveRows ")} zebra={R(v," true ")} caption={"Age is a fact, not a fault: an ageing machine is grey with its word. Coming off a Mac does not mean coming back on one. Role and level resolve the SKU."} />
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-xl)","alignItems":"stretch"}}>
                            {"\n                "}
                            <div style={{"flex":"1 1 340px","minWidth":"320px","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                {"Per SKU breakdown, at draft prices"}
                              </span>
                              {"\n                  "}
                              {Arr(R(v," waveBreakdown ")).map((__it, __i) => { const v16 = { ...v, "w": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <div style={{"display":"flex","flexWrap":"wrap","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-sm)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                                    {"\n                      "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px","flex":"1 1 200px","minWidth":"180px"}}>
                                      {"\n                        "}
                                      <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                        {T(v16," w.sku ")}
                                      </span>
                                      {"\n                        "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                        {T(v16," w.detail ")}
                                      </span>
                                      {"\n                      "}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s16-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)","flex":"0 0 auto"}}>
                                      {T(v16," w.amount ")}
                                    </span>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                  "}
                              <div style={{"display":"flex","flexWrap":"wrap","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-sm)"}}>
                                {"\n                    "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {"Batch total, committed if raised"}
                                </span>
                                {"\n                    "}
                                <span className={"s16-num"} style={{"font":"var(--type-metric)","color":"var(--text-heading)"}}>
                                  {"₹9,79,000"}
                                </span>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"7 units, draft prices current as at 21 August 2026, exclusive of GST which is captured on the invoice record. This is a commitment figure, not spend: nothing has left the account."}
                              </p>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div style={{"flex":"1 1 320px","minWidth":"300px","display":"flex"}}>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Alert tone={"info"} title={"Why this batch is not like for like"}>
                                  {"\n                    "}
                                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-body-sm)"}}>
                                      {"3 of the 7 are non developers coming off old Macs. They come back on the Windows laptop, 16 GB, because role and level resolve the SKU and neither of them is a developer or L4 and above."}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-body-sm)"}}>
                                      {"2 are developers on dying Macs. They come back on the developer Mac, 32 GB, which is mandatory for a developer and not a choice."}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {"Standardising the fleet is not a trigger, and neither is wanting a Mac. Every line here carries EOL or died as its trigger."}
                                    </span>
                                    {"\n                    "}
                                  </div>
                                  {"\n                  "}
                                </__DS.Alert>
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"The catalogue is four SKUs and nothing else"} subtitle={"Prices are draft and editable, current as at 21 August 2026, because the policy behind them is not signed off yet. An approver deciding on a PO needs the number in front of them."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n                "}
                            {Arr(R(v," catalogue ")).map((__it, __i) => { const v15 = { ...v, "c": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"display":"flex","flexWrap":"wrap","alignItems":"flex-start","gap":"var(--space-md)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                                  {"\n                    "}
                                  <span className={"s16-num"} style={{"flex":"0 0 28px","font":"var(--type-label)","color":"var(--text-muted)"}}>
                                    {T(v15," c.n ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 300px","minWidth":"260px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                      {T(v15," c.name ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                                      {T(v15," c.config ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v15," c.who ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"0 0 220px","minWidth":"200px","display":"flex","flexDirection":"column","gap":"2px","textAlign":"right"}}>
                                    {"\n                      "}
                                    <span className={"s16-num"} style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                      {T(v15," c.price ")}
                                    </span>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                      {T(v15," c.priceNote ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                              {"Never bought, stated as a refusal rather than left as an absence"}
                            </span>
                            {"\n                "}
                            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)"}}>
                              {T(v," neverBought ")}
                            </div>
                            {"\n                "}
                            <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"These are dark outline, not red. A refusal is a rule holding, not a breach. A PO line that resolves to any of them cannot be raised."}
                            </p>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.DefinitionsPanel title={"Definitions, formulas and sources"} {...DcProps(R(v," definitions "))} />
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n  "}
            </div>
          </div>
        </div>
      </div>
    )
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

  pill(word, kind) {
    const Icon = this.ns().Icon;
    const map = {
      waiting: { icon: "hourglass_top", colour: "var(--text-muted)", bg: "var(--surface-inset)", border: "var(--border-default)" },
      moving: { icon: "local_shipping", colour: "var(--text-muted)", bg: "var(--surface-inset)", border: "var(--border-default)" },
      ok: { icon: "check_circle", colour: "var(--text-success)", bg: "var(--surface-success-soft)", border: "var(--text-success)" },
      overdue: { icon: "error", colour: "var(--text-danger)", bg: "var(--surface-danger-soft)", border: "var(--text-danger)" },
      refused: { icon: "block", colour: "var(--text-heading)", bg: "transparent", border: "var(--border-strong)" },
      released: { icon: "undo", colour: "var(--text-muted)", bg: "transparent", border: "var(--border-default)" },
      neutral: { icon: "info", colour: "var(--text-muted)", bg: "transparent", border: "var(--border-default)" }
    };
    const s = map[kind] || map.neutral;
    return this.el("span", {
      style: { display: "inline-flex", alignItems: "center", gap: "var(--space-2xs)", font: "var(--type-label)", color: s.colour, background: s.bg, border: "1px solid " + s.border, borderRadius: "var(--radius-pill)", padding: "3px var(--space-sm)", maxWidth: "100%" }
    },
      Icon ? this.el(Icon, { key: "i", name: s.icon, size: 15 }) : null,
      this.el("span", { key: "w", style: { overflowWrap: "break-word" } }, word)
    );
  }

  codeLine(code, alias) {
    const known = code !== "NEEDS_LIVE_WIRE";
    return this.el("span", { style: { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "var(--space-3xs)", font: "var(--type-caption)", color: "var(--text-muted)" } },
      this.el("span", { key: "c", className: "s16-num", style: { fontWeight: 600, color: known ? "var(--text-heading)" : "var(--text-muted)", letterSpacing: known ? "0.04em" : "0.06em" } }, code),
      this.el("span", { key: "a" }, alias)
    );
  }

  stateCell(alias, kind, code, codeNote) {
    return this.cell([
      this.pill(alias, kind),
      this.codeLine(code, codeNote)
    ]);
  }

  provisionalMark(text) {
    return this.el("span", { className: "ui-badge", style: { color: "var(--text-muted)", background: "var(--surface-inset)", border: "1px solid var(--border-default)", flex: "0 0 auto" } }, text || "Provisional person");
  }

  cell(kids, align) {
    const style = { display: "flex", flexDirection: "column", gap: 2, minWidth: 0 };
    if (align === "right") { style.alignItems = "flex-end"; style.textAlign = "right"; }
    return this.el("span", { style }, kids);
  }
  small(text, colour) { return this.el("span", { style: { font: "var(--type-caption)", color: colour || "var(--text-muted)" } }, text); }
  strong(text, colour) { return this.el("span", { className: "s16-num", style: { font: "var(--type-label)", color: colour || "var(--text-heading)", overflowWrap: "break-word" } }, text); }

  poColumns() {
    return [
      { key: "ref", label: "PO reference", min: 140, flex: 1, render: (v, r) => this.cell([
        this.el("a", { key: "a", href: "#", className: "s16-num", style: { font: "var(--type-label)", color: "var(--text-link)" } }, v),
        this.small(r.raised)
      ]) },
      { key: "vendor", label: "Vendor and city", min: 176, flex: 1.15, render: (v, r) => this.cell([
        this.el("span", { key: "a", style: { font: "var(--type-body-sm)", color: "var(--text-heading)", overflowWrap: "break-word" } }, v),
        this.small(r.city)
      ]) },
      { key: "state", label: "State, and its stored code", min: 240, flex: 1.5, render: (v, r) => this.cell([
        this.pill(v, r.kind),
        this.codeLine("NEEDS_LIVE_WIRE", "procurement flow, integers set in the LLD"),
        r.breach ? this.el("span", { key: "b", style: { display: "flex", alignItems: "center", gap: "var(--space-3xs)", font: "var(--type-caption)", color: "var(--text-danger)", fontWeight: 600 } },
          this.el("span", { key: "d", style: { width: 8, height: 8, borderRadius: "50%", background: "var(--text-danger)", flex: "0 0 auto" } }),
          this.el("span", { key: "t" }, r.breach)
        ) : this.small(r.stateNote)
      ]) },
      { key: "value", label: "Committed value", min: 152, flex: 1, align: "right", render: (v, r) => this.cell([
        this.strong(v),
        this.small(r.valueNote)
      ], "right") },
      { key: "expected", label: "Expected delivery", min: 148, flex: 1, render: (v, r) => this.cell([
        this.el("span", { key: "a", className: "s16-num", style: { font: "var(--type-body-sm)", color: r.breach ? "var(--text-danger)" : "var(--text-heading)" } }, v),
        this.small(r.expectedNote, r.breach ? "var(--text-danger)" : "var(--text-muted)")
      ]) },
      { key: "outstanding", label: "Units outstanding", min: 132, flex: 0.8, align: "right", render: (v, r) => this.cell([
        this.strong(v),
        this.small(r.outNote)
      ], "right") }
    ];
  }

  poRows() {
    return [
      { ref: "PO-2026-0119", raised: "Raised 12 Aug 2026", vendor: "Redington India", city: "Bengaluru", state: "PO raised, awaiting delivery", kind: "moving", stateNote: "Inside its expected window", value: "₹9,79,000", valueNote: "Committed, not spent", expected: "27 Aug 2026", expectedNote: "4 days out", outstanding: "7", outNote: "of 7 ordered" },
      { ref: "PO-2026-0121", raised: "Raised 14 Aug 2026", vendor: "Ingram Micro India", city: "Hyderabad", state: "PO raised, awaiting delivery", kind: "moving", stateNote: "Inside its expected window", value: "₹2,12,000", valueNote: "Committed, not spent", expected: "29 Aug 2026", expectedNote: "6 days out", outstanding: "2", outNote: "of 2 ordered" },
      { ref: "PO-2026-0114", raised: "Raised 28 Jul 2026", vendor: "Compuage Infocom", city: "Delhi", state: "Delivery overdue", kind: "overdue", breach: "Overdue: 11 days past 12 Aug", value: "₹1,30,000", valueNote: "Committed, not spent", expected: "12 Aug 2026", expectedNote: "11 days overdue", outstanding: "1", outNote: "of 1 ordered" },
      { ref: "PO-2026-0108", raised: "Raised 16 Jul 2026", vendor: "Redington India", city: "Bengaluru", state: "Part received, part outstanding", kind: "moving", stateNote: "2 units received 4 Aug", value: "₹4,72,000", valueNote: "Committed, not spent", expected: "26 Aug 2026", expectedNote: "3 days out", outstanding: "1", outNote: "of 3 ordered" },
      { ref: "PO-2026-0102", raised: "Raised 3 Jul 2026", vendor: "Ingram Micro India", city: "Bengaluru", state: "Invoiced and received", kind: "ok", stateNote: "Actual booked 24 Jul 2026", value: "₹2,95,000", valueNote: "Now actual, no longer committed", expected: "22 Jul 2026", expectedNote: "Received 22 Jul", outstanding: "0", outNote: "of 1 ordered" },
      { ref: "PO-2026-0097", raised: "Raised 1 Jul 2026", vendor: "Sarva Infotech", city: "Hyderabad", state: "Cancelled by procurement", kind: "released", stateNote: "Superseding row 12 Aug, vendor suspended", value: "₹0", valueNote: "Commitment reversed 12 Aug", outstanding: "0", outNote: "of 4 ordered, none delivered", expected: "Not applicable", expectedNote: "Cancelled before delivery" }
    ];
  }

  lineColumns() {
    return [
      { key: "sku", label: "SKU", min: 200, flex: 1.4, render: (v, r) => this.cell([this.strong(v), this.small(r.config)]) },
      { key: "qty", label: "Quantity", unit: "units", min: 100, flex: 0.6, align: "right", render: (v) => this.strong(v) },
      { key: "unit", label: "Unit price, draft", min: 152, flex: 0.9, align: "right", render: (v, r) => this.cell([this.strong(v), this.small(r.unitNote)], "right") },
      { key: "line", label: "Line value, committed", min: 168, flex: 1, align: "right", render: (v, r) => this.cell([this.strong(v), this.small(r.lineNote)], "right") },
      { key: "state", label: "Line state, and its stored code", min: 216, flex: 1.3, render: (v, r) => this.stateCell(v, r.kind, r.code, r.codeNote) }
    ];
  }

  lineRows() {
    return [
      { sku: "Developer Mac", config: "MacBook Pro 14in, 32 GB, 512 GB, AppleCare+ 2y", qty: "2", unit: "₹2,36,000", unitNote: "As at 21 Aug 2026", line: "₹4,72,000", lineNote: "Committed", state: "Awaiting delivery", kind: "moving", code: "NEEDS_LIVE_WIRE", codeNote: "procurement flow, integers set in the LLD" },
      { sku: "Windows laptop", config: "Win 11 Pro, 16 GB, 512 GB, 3y onsite", qty: "3", unit: "₹1,06,000", unitNote: "As at 21 Aug 2026", line: "₹3,18,000", lineNote: "Committed", state: "Awaiting delivery", kind: "moving", code: "NEEDS_LIVE_WIRE", codeNote: "procurement flow, integers set in the LLD" },
      { sku: "Senior Mac", config: "MacBook Air 13in M5, 24 GB, 512 GB, AppleCare+ 2y", qty: "1", unit: "₹1,65,000", unitNote: "As at 21 Aug 2026", line: "₹1,65,000", lineNote: "Committed", state: "Awaiting delivery", kind: "moving", code: "NEEDS_LIVE_WIRE", codeNote: "procurement flow, integers set in the LLD" },
      { sku: "Windows desktop", config: "Win 11 Pro, 16 GB, 512 GB, fixed desk", qty: "1", unit: "₹71,000", unitNote: "As at 21 Aug 2026", line: "₹71,000", lineNote: "Committed", state: "Reserved for an upcoming hire", kind: "waiting", code: "0160", codeNote: "custody state on the provisional record" }
    ];
  }

  waveColumns() {
    return [
      { key: "person", label: "Person and level", min: 188, flex: 1.2, render: (v, r) => this.cell([
        this.el("span", { key: "a", style: { font: "var(--type-body-sm)", color: "var(--text-heading)", overflowWrap: "break-word" } }, v),
        this.small(r.role)
      ]) },
      { key: "current", label: "Machine coming off", min: 188, flex: 1.2, render: (v, r) => this.cell([
        this.el("span", { key: "a", style: { font: "var(--type-body-sm)", color: "var(--text-heading)", overflowWrap: "break-word" } }, v),
        this.small(r.age)
      ]) },
      { key: "trigger", label: "Trigger", min: 176, flex: 1.1, render: (v, r) => this.cell([
        this.pill(v, "neutral"),
        this.small(r.triggerNote)
      ]) },
      { key: "sku", label: "Resolved SKU", min: 188, flex: 1.2, render: (v, r) => this.cell([this.strong(v), this.small(r.skuNote)]) },
      { key: "price", label: "Unit price, draft", min: 140, flex: 0.8, align: "right", render: (v) => this.cell([this.strong(v), this.small("As at 21 Aug 2026")], "right") }
    ];
  }

  waveRows() {
    return [
      { person: "Kavya Iyer, L3", role: "Product manager, Bengaluru", current: "MacBook Air, 8 GB", age: "Ageing, 5 years 2 months", trigger: "EOL, aged out", triggerNote: "Owned by finance", sku: "Developer Mac", skuNote: "A product manager is a developer, mandatory", price: "₹2,36,000" },
      { person: "Rahul Sharma, L4", role: "Engineering manager, Bengaluru", current: "MacBook Pro 13in, 16 GB", age: "Ageing, 4 years 9 months", trigger: "Died", triggerNote: "Third repair in 12 months", sku: "Developer Mac", skuNote: "Developer, so no platform choice", price: "₹2,36,000" },
      { person: "Tanvi Deshpande, L3", role: "Marketing manager, Bengaluru", current: "MacBook Air, 8 GB", age: "Ageing, 5 years 4 months", trigger: "EOL, aged out", triggerNote: "Owned by finance", sku: "Windows laptop", skuNote: "Below L4 and not a developer, so not like for like", price: "₹1,06,000" },
      { person: "Imran Shaikh, L3", role: "Inside sales manager, Hyderabad", current: "MacBook Air, 8 GB", age: "Ageing, 5 years 1 month", trigger: "EOL, unsupported", triggerNote: "Owned by security, dated table", sku: "Windows laptop", skuNote: "Below L4 and not a developer, so not like for like", price: "₹1,06,000" },
      { person: "Nisha Menon, L3", role: "Senior manager, lab operations, Hyderabad", current: "MacBook Air, 8 GB", age: "Ageing, 5 years", trigger: "EOL, aged out", triggerNote: "Owned by finance", sku: "Windows laptop", skuNote: "Below L4 and not a developer, so not like for like", price: "₹1,06,000" },
      { person: "PeopleLead, L4", role: "General manager, people, Bengaluru", current: "Windows laptop, 8 GB", age: "Ageing, 5 years 6 months", trigger: "EOL, aged out", triggerNote: "Owned by finance", sku: "Senior Mac", skuNote: "L4 chose Mac at equivalent capability", price: "₹1,65,000" },
      { person: "Sanjay Kulkarni, L3", role: "Lab technician, Bengaluru, fixed desk", current: "Windows desktop, 8 GB", age: "Ageing, 6 years 1 month", trigger: "EOL, unsupported", triggerNote: "Owned by security, dated table", sku: "Windows desktop", skuNote: "Fixed desk, lab instrument pins the OS", price: "₹71,000" }
    ];
  }

  renderVals() {
    const ns = this.ns();
    const Button = ns.Button;
    const ExportMenu = ns.ExportMenu;
    const Icon = ns.Icon;

    const railStyle = { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" };
    const govStyle = { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" };

    const actions = this.el("span", { style: { display: "flex", alignItems: "center", gap: "var(--space-sm)", flexWrap: "wrap" } },
      ExportMenu ? this.el(ExportMenu, { key: "x", onExport: () => {} }) : null,
      Button ? this.el(Button, { key: "b", variant: "primary", icon: "add" }, "Raise a PO for wave WAVE-2026-08") : null
    );

    const doc = (name, note, icon) => ({ name, note, icon: Icon ? this.el(Icon, { name: icon, size: 18, style: { color: "var(--text-muted)", flex: "0 0 auto", marginTop: 2 } }) : null });

    return {
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },
      vendorRefusalPill: this.pill("Refused, a rule holding", "refused"),
      navMain: { groups: this.groups(), active: "procurement", style: railStyle },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: govStyle },
      topBarProps: { actions, style: { flexWrap: "wrap", height: "auto", paddingTop: "var(--space-md)", paddingBottom: "var(--space-md)" } },
      tableCardProps: { style: { padding: 0 } },

      budget: [
        { label: "Envelope approved for the year", basis: "IT hardware capex, FY 2026 to 2027, four cities", drill: "Open the approval record", amount: "₹48,00,000", colour: "var(--text-heading)" },
        { label: "Actual, money that has left", basis: "Invoiced and received, booked 1 Apr to 23 Aug 2026", drill: "Open 14 booked invoices", amount: "₹18,64,000", colour: "var(--text-heading)" },
        { label: "Committed, promised and not yet invoiced", basis: "5 POs at raised or part received, as at 23 Aug 2026", drill: "Open the 5 open POs", amount: "₹17,93,000", colour: "var(--text-heading)" },
        { label: "Remaining, uncommitted headroom", basis: "Envelope less actual less committed", drill: "Open the working", amount: "₹11,43,000", colour: "var(--text-success)" }
      ],
      remainingWorking: "₹48,00,000 less ₹18,64,000 actual, then less ₹17,93,000 committed, leaves ₹11,43,000 remaining.",

      gates: [
        { name: "Vendor is approved", pill: this.pill("Passed", "ok"), rule: "A PO cannot be raised against a suspended or blocked vendor.", evidence: "Checked 23 Aug 2026, 10:04 IST. Redington India: approved, last goods inspection passed 6 Aug 2026." },
        { name: "Finance approval on the request", pill: this.pill("Passed", "ok"), rule: "Committed spend starts at request state 0270 PO raised, and that state is reachable only from 0240 finance approval pending once finance has approved. A purchase that never went to finance cannot reach it.", evidence: "REQ-2026-00402 approved by Deepa Krishnan, finance, 21 Aug 2026, 11:52 IST. 2 requests in this wave are still at 0240 finance approval pending and their lines are held out of the PO." },
        { name: "Capex gate: valid trigger and no loaner available", pill: this.pill("Passed", "ok"), rule: "Buy only on a valid trigger with no healthy loaner in the city. A loaner in the right city beats a purchase every time.", evidence: "Pool checked 23 Aug 2026, 09:58 IST. Bengaluru: 2 loaners present, both out on loan with return dates 2 and 9 Sep. Hyderabad: 1 loaner present, awaiting wipe after a return. Nothing healthy and free, so the purchase stands." }
      ],

      poFacts: [
        { label: "Vendor", value: "Redington India", note: "Approved, Bengaluru" },
        { label: "PO reference", value: "PO-2026-0119", note: "Raised 12 Aug 2026, 15:20 IST" },
        { label: "Purchase date", value: "12 Aug 2026", note: "The date the commitment began" },
        { label: "Committed value", value: "₹9,79,000", note: "Not actual, nothing invoiced yet" },
        { label: "Expected delivery", value: "27 Aug 2026", note: "4 days out, inside its window" },
        { label: "Units outstanding", value: "7 of 7", note: "Nothing received yet" }
      ],

      invoiceFacts: [
        { label: "Invoice amount", value: "Not yet raised", note: "Vendor invoices on despatch, so no amount exists to print" },
        { label: "Currency", value: "INR", note: "Domestic vendor, no conversion applies" },
        { label: "FX rate", value: "Not applicable", note: "Recorded only where a PO is placed in a foreign currency" },
        { label: "Rate captured on", value: "Not applicable", note: "The rate date is stored beside the rate, never inferred later" },
        { label: "GST", value: "Captured on the invoice", note: "PO values on this screen are exclusive of GST" }
      ],

      provisionals: [
        { ref: "PROV-2026-0451", sku: "Developer Mac, 32 GB", note: "No serial, no tag: both captured at intake", pill: this.stateCell("Reserved for an upcoming hire", "waiting", "0160", "custody, place 01") },
        { ref: "PROV-2026-0452", sku: "Developer Mac, 32 GB", note: "No serial, no tag: both captured at intake", pill: this.stateCell("Available, central stock", "neutral", "0110", "custody, place 01") },
        { ref: "PROV-2026-0453", sku: "Windows laptop, 16 GB", note: "Allocated to Tanvi Deshpande in wave WAVE-2026-08, who is an existing employee and not an upcoming hire", pill: this.stateCell("Allocated to a wave", "waiting", "NEEDS_LIVE_WIRE", "procurement flow, integers set in the LLD") },
        { ref: "PROV-2026-0448", sku: "Windows laptop, 16 GB", note: "Line cancelled 18 Aug 2026 by a superseding row, not deleted", pill: this.stateCell("Cancelled provisional", "released", "NEEDS_LIVE_WIRE", "procurement flow, integers set in the LLD") }
      ],

      documents: [
        doc("PO-2026-0119 signed order.pdf", "Attached at creation, 12 Aug 2026, 15:20 IST", "description"),
        doc("Vendor quotation, Redington, 8 Aug 2026.pdf", "The quote the draft prices were read from", "request_quote"),
        doc("Finance approval, WAVE-2026-08.pdf", "Deepa Krishnan, 21 Aug 2026", "verified")
      ],

      reservations: [
        {
          person: "Nikhil Bhat",
          marker: this.provisionalMark("Provisional person"),
          role: "Joining as SDE 2, Engineering, Bengaluru",
          identity: "Raised by Suresh Balan, hiring manager. Reconciles to HR on employee id, with a human confirming the match before the record becomes real.",
          pill: this.stateCell("Reserved for an upcoming hire", "waiting", "0160", "custody, place 01"),
          since: "Reserved 12 Aug 2026, 15:26 IST",
          facts: [
            { label: "Unit held", value: "PROV-2026-0451, developer Mac" },
            { label: "Start date held for", value: "1 September 2026" },
            { label: "City", value: "Bengaluru" },
            { label: "Company email", value: "Issued on day one" },
            { label: "Out of", value: "PO-2026-0119, awaiting delivery" }
          ],
          note: "The HR feed has not landed this person yet, which is legitimate: a hiring manager can raise a request for someone who has no account. The reservation says provisional in words, so nobody reads it as a confirmed employee. The machine is waiting on day one. The email field is printed with its reason rather than left out, because a missing field reads as an oversight and IT cannot tell whether an address already exists to provision against. No address is invented and no personal one is asked for.",
          actions: this.el("span", { style: { display: "flex", flexWrap: "wrap", gap: "var(--space-sm)", alignItems: "center" } },
            Button ? this.el(Button, { key: "r", variant: "secondary", icon: "undo" }, "Release this reservation") : null,
            this.el("span", { key: "n", style: { font: "var(--type-caption)", color: "var(--text-muted)", flex: "1 1 220px", minWidth: 200 } }, "Releasing asks for one thing only: the reason. Actor, unit, person, city and timestamp are already known.")
          )
        },
        {
          person: "Anitha Rao",
          marker: this.provisionalMark("Provisional person, HR match pending"),
          role: "Joining as lab operations executive, Hyderabad",
          identity: "Raised by Rohit Menon, IT lead. Employee id received from HR on 19 Aug 2026 and awaiting a human confirming the match.",
          pill: this.stateCell("Reserved for an upcoming hire", "waiting", "0160", "custody, place 01"),
          since: "Reserved 14 Aug 2026, 10:11 IST",
          facts: [
            { label: "Unit held", value: "PROV-2026-0466, Windows laptop" },
            { label: "Start date held for", value: "8 September 2026" },
            { label: "City", value: "Hyderabad" },
            { label: "Company email", value: "Issued on day one" },
            { label: "Out of", value: "PO-2026-0121, awaiting delivery" }
          ],
          note: "Waiting on the HR match is grey with its word, not red. Nothing is wrong here: the feed is one step behind the hiring manager, which is the ordinary case.",
          actions: this.el("span", { style: { display: "flex", flexWrap: "wrap", gap: "var(--space-sm)", alignItems: "center" } },
            Button ? this.el(Button, { key: "r", variant: "secondary", icon: "undo" }, "Release this reservation") : null,
            Button ? this.el(Button, { key: "c", variant: "ghost", icon: "person_search" }, "Open the HR match") : null
          )
        },
        {
          person: "Arjun Varma",
          marker: this.provisionalMark("Provisional person, withdrawn by HR"),
          role: "Was joining as inside sales executive, Bengaluru",
          identity: "Raised by Sneha Pillai, hiring manager. HR withdrew the joiner record on 20 August 2026.",
          pill: this.stateCell("Available, central stock", "released", "0110", "custody, place 01, after release"),
          since: "Released 21 Aug 2026, 16:40 IST",
          facts: [
            { label: "Unit released", value: "PROV-2026-0452, developer Mac" },
            { label: "Start date it had held", value: "25 August 2026" },
            { label: "Released by", value: "Rohit Menon, IT lead" },
            { label: "Company email", value: "Never issued, joiner withdrawn" },
            { label: "Reason recorded", value: "Offer declined, joiner withdrawn" }
          ],
          note: "The unit moved from 0160 reserved for an upcoming hire to 0110 available, central stock, at the moment of release, and it is now visible to the pool check that gates every purchase. A release is grey with its word, never red: nothing here needs acting on.",
          actions: this.el("span", { style: { display: "flex", flexWrap: "wrap", gap: "var(--space-sm)", alignItems: "center" } },
            Button ? this.el(Button, { key: "m", variant: "ghost", icon: "history" }, "Open both movement rows") : null,
            this.el("span", { key: "n", style: { font: "var(--type-caption)", color: "var(--text-muted)", flex: "1 1 220px", minWidth: 200 } }, "The reservation row and the release row both stand. Nothing was edited in place and nothing was deleted.")
          )
        }
      ],

      waveBreakdown: [
        { sku: "Developer Mac", detail: "2 units at ₹2,36,000, both developers on dying or aged Macs", amount: "₹4,72,000" },
        { sku: "Windows laptop", detail: "3 units at ₹1,06,000, all non developers below L4 coming off old Macs", amount: "₹3,18,000" },
        { sku: "Senior Mac", detail: "1 unit at ₹1,65,000, L4 who chose Mac at equivalent capability", amount: "₹1,65,000" },
        { sku: "Windows desktop", detail: "1 unit at ₹71,000, fixed desk with a lab instrument pinning the OS", amount: "₹71,000" }
      ],

      catalogue: [
        { n: "1", name: "Developer Mac", config: "MacBook Pro 14in, 32 GB, 512 GB, AppleCare+ 2 years", who: "Any developer: product managers, SDEs and engineering managers. Mandatory, not a choice.", price: "₹2,36,000 to ₹2,95,000", priceNote: "Draft, as at 21 Aug 2026, by config" },
        { n: "2", name: "Senior Mac", config: "MacBook Air 13in M5, 24 GB, 512 GB, AppleCare+ 2 years", who: "L4 and above who choose Mac: GM, Director, Senior Director.", price: "₹1,65,000", priceNote: "Draft, as at 21 Aug 2026" },
        { n: "3", name: "Windows laptop", config: "Win 11 Pro, 16 GB, 512 GB, 3 year onsite", who: "Below L4, and L4 and above who choose Windows at equivalent capability.", price: "₹1,06,000 to ₹1,30,000", priceNote: "Draft, as at 21 Aug 2026, by config" },
        { n: "4", name: "Windows desktop", config: "Win 11 Pro, 16 GB, 512 GB", who: "A fixed desk, including lab desks where an instrument pins the OS.", price: "₹71,000", priceNote: "Draft, as at 21 Aug 2026" }
      ],

      neverBought: this.el("span", { style: { display: "flex", flexWrap: "wrap", gap: "var(--space-sm)" } },
        ["8 GB anything", "An Air for a developer", "A Mac below GM", "A second premium Windows line", "A refurbished primary SKU"].map((t, i) =>
          this.el("span", { key: i }, this.pill(t, "refused"))
        )
      ),

      definitions: {
        items: [
          { term: "PO reference", definition: "The permanent identifier a purchase order gets when it is raised, in the form PO-2026-0119. It is quotable and it never changes. A cancelled PO keeps its reference and gains a superseding row." },
          { term: "State and its word alias", definition: "States are stored as integers with an editable word alias. The human reads the alias, and the alias always travels with the colour and the mark. Nothing is edited in place: a cancellation is a superseding row and the movement log is append only." },
          { term: "State code shape, xxyy", definition: "Every stored state is four digits. xx names the place the state lives in, yy names the state inside that place. The same yy in a different place is a different state and the code says which, so the two can never be confused. A bare two digit state is never printed.", formula: "state code = place (xx) followed by state within that place (yy)" },
          { term: "The places", definition: "01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. A state never borrows a code from another place." },
          { term: "0110 Available, central stock", definition: "A custody state, place 01. The unit is held centrally and nobody has it. This is where a released reservation lands, which is what makes it visible to the pool check." },
          { term: "0160 Reserved for an upcoming hire", definition: "A custody state, place 01. The unit is held for a named joiner against their start date. It is the only reservation state on this screen, and it applies to upcoming hires only, never to an existing employee in a replacement wave." },
          { term: "0240 Finance approval pending, and 0270 PO raised", definition: "Request states, place 02. Committed spend begins at 0270, and 0270 is reachable only once finance has approved from 0240. Two requests in the wave are still at 0240 and their lines are held out of the PO." },
          { term: "NEEDS_LIVE_WIRE", definition: "Written wherever a stored code would naturally appear but the integers for that flow are not yet assigned by the state pack. The procurement flow's own lifecycle states, PO raised through invoiced and received, are set in the LLD. The word alias is shown and no code is invented, because a made up integer is the part an engineer copies." },
          { term: "Committed", definition: "Money promised on a raised PO and not yet invoiced. It begins at PO raised and ends when the unit is invoiced and received, at which point it becomes actual.", formula: "committed = sum of line values on POs at raised or part received" },
          { term: "Actual", definition: "Money that has left, booked against a received invoice. Actual and committed answer different questions and are never summed into one figure." },
          { term: "Remaining", definition: "Uncommitted headroom in the envelope, shown as successive subtractions with the working printed.", formula: "remaining = envelope less actual less committed" },
          { term: "Purchase cost and book value", definition: "Purchase cost is what was paid on the invoice. Book value is what finance carries the asset at after depreciation. They are different numbers and are never conflated. This screen shows purchase cost only." },
          { term: "Paise", definition: "Every money figure is stored as an integer number of paise and rendered in rupees with the currency symbol, so no rounding drift can enter through a floating point figure." },
          { term: "Provisional asset record", definition: "An asset record created at PO raised, before anything physically arrives, so a reservation can hold against it. It carries no serial and no tag: both are captured at intake." },
          { term: "Provisional person", definition: "A joiner the HR feed has not yet landed as a real people record. A hiring manager or the IT manager can raise a request and a reservation for one. The record reconciles to HR on employee id, with a human confirming the match. Marked in words, never by colour alone." },
          { term: "Company email on a provisional person", definition: "Printed as a field with a stated reason where the address would go, because the mailbox is issued on day one. Not omitted, because a missing field reads as an oversight and nobody can tell whether IT already holds an address to provision against. Not invented, and never asked for: the form does not capture a personal address. Where the joiner withdrew, the field says the address was never issued. This is the same treatment an unreached stage gets when it says it has no date yet." },
          { term: "Reservation, and release", definition: "A reservation holds a specific unit for a named joiner against their start date, so the machine is waiting on day one. A release returns it to city stock. Both are movements: both are rows in the append only log, with the actor, the timestamp and the reason recorded." },
          { term: "Invoice record header", definition: "Amount, currency, FX rate and the date that rate was captured. The rate date is stored beside the rate and never inferred later. Where a PO is domestic, currency is INR and the FX fields do not apply, which is stated rather than left blank." },
          { term: "Capex gate", definition: "A purchase is allowed only on a valid trigger with no healthy loaner free in the city. The screen prints what the pool check found, not merely that the gate passed, because a loaner in the right city beats a purchase every time." },
          { term: "Finance approval gate", definition: "PO raised is reachable only on a request that passed finance approval, so committed spend cannot begin outside that path. A purchase that never went to finance cannot reach this state." },
          { term: "Suspended vendor", definition: "A vendor barred from accepting new commitment, set on the vendor record with a reason and a date. A PO against one is refused, in dark outline and never in red, because a refusal is a rule correctly holding somebody back rather than something anybody must act on." },
          { term: "A decision is not a breach", definition: "A refusal, a cancellation, a release and a never bought SKU are all the system working. They carry a dark outline or grey with their word. A component's tone is colour too, so no danger tone is passed to any of them." },
          { term: "Replacement wave", definition: "A batch of end of life machines replaced together. SKUs are resolved by role and level, never like for like: a non developer below L4 coming off an old Mac comes back on the Windows laptop. The batch total and the per SKU breakdown are what finance approves." },
          { term: "Draft prices", definition: "Catalogue prices are draft and editable, current as at 21 August 2026, because the policy behind them is not signed off. They are shown as current as at a date rather than as fixed facts." },
          { term: "Ageing, and overdue", definition: "An ageing or low specification machine is a fact, not a fault: grey with its word. Red on this screen marks one thing only, a delivery overdue against its expected date. Awaiting delivery inside its window is grey." },
          { term: "Slice and as at", definition: "This screen shows POs raised 1 July to 23 August 2026 across Bengaluru, Hyderabad, Delhi and Noida, in financial year 2026 to 2027, as at 23 August 2026, 10:04 IST." },
          { term: "Why no fleet total", definition: "Reconciliation is open and the HRMS people sync is degraded, so no fleet figure would be true. The absence is stated rather than filled in with a placeholder." }
        ],
        notes: "Every money figure on this screen drills to its evidence: the approval record, the booked invoices, the open POs or the working. The export control offers PNG and CSV together, never one alone. Red appears in exactly three places on this screen: the overdue delivery on PO-2026-0114, the breaching count on Exception queues in the rail, and the failed bulk job in the rail. All three are things somebody has to act on. The vendor refusal, the cancelled PO, the released reservation and the never bought SKUs carry no red at all.",
        sources: "POs, line items, provisional records and documents from procurement. Vendor state from the vendors screen. Approval evidence from the request service, append only. Budget envelope and booked actuals from finance, FY 2026 to 2027. Loaner pool state from the pool check run at 09:58 IST on 23 August 2026. Draft prices from vendor quotations dated 8 to 21 August 2026."
      }
    };
  }
}

export default S16ProcurementAndPOs
