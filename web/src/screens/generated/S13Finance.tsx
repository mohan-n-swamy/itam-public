// GENERATED from "S13 Finance.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S13 Finance"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, BarRow, Button, ChartFrame, DataTable, DefinitionsPanel, ExportMenu, Input, Logo, Meter, NavRail, Tag, ThemeToggle, TopBar
import './S13Finance.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1280,"height":1400}

class S13Finance extends DCLogic {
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
            {"\n  "}
            <div style={{"minWidth":"1280px","display":"flex","alignItems":"stretch"}}>
              {"\n\n    "}
              <div style={{"width":"236px","flex":"0 0 236px","borderRight":"1px solid var(--border-subtle)","background":"var(--surface-card)","minHeight":"100vh"}}>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.NavRail groups={R(v," railGroups ")} active={R(v," railActive ")} onSelect={R(v," onRail ")} />
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div style={{"flex":"1 1 auto","minWidth":"0","display":"flex","flexDirection":"column"}}>
                {"\n\n      "}
                <div style={{"height":"64px","flex":"0 0 64px","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-card)","display":"flex","alignItems":"center","gap":"var(--space-xl)","padding":"0 var(--space-xl)"}}>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo variant={"horizontal"} tone={"colour"} height={R(v," 26 ")} assetPath={"assets"} />
                  </div>
                  {"\n        "}
                  <div style={{"flex":"1 1 auto","maxWidth":"420px"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Input icon={"search"} placeholder={"Scan a tag, or type a serial or REQ-2026-00417"} aria-label={"Search assets, serials and requests"} />
                    </div>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div style={{"marginLeft":"auto","display":"flex","alignItems":"center","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","alignItems":"flex-end","gap":"1px"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                        {"Meera Krishnan"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Finance business partner, signed in with SSO OAuth"}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.ThemeToggle compact={R(v," true ")} />
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div style={{"padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.TopBar title={"Finance"} subtitle={"Budget, spend position, book value, recoveries and the capex forecast."} />
                  </div>
                  {"\n\n        "}
                  <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","maxWidth":"68ch"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Slice and as-at date"}
                        </span>
                        {"\n              "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                          {"Financial year 2026-27, India Apr to Mar. Quarter 2, 1 July to 30 September 2026. Category: IT hardware capex. Location: Bengaluru HQ. Currency: INR."}
                        </p>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"As at 23 August 2026, 09:40 IST. Amounts are stored as integer paise and rendered as rupees. Every figure names its evidence. No fleet total appears on this screen: the register is unverified until the reconciliation drive completes."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu label={"Export"} onExport={R(v," noop ")} />
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"primary"} icon={"rule"} onClick={R(v," noop ")}>
                            {"Clear 2 money exceptions"}
                          </__DS.Button>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Tag>
                          {"FY 2026-27, Q2"}
                        </__DS.Tag>
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Tag>
                          {"IT hardware capex"}
                        </__DS.Tag>
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Tag>
                          {"Bengaluru HQ"}
                        </__DS.Tag>
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Tag>
                          {"Owner: Meera Krishnan"}
                        </__DS.Tag>
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Budget lines, loaded per period"}
                      </h3>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"A change is an appended superseding row. Nothing is edited in place and no valid-to is written onto an existing row."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div className={"ui-card"} style={{"padding":"0"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.DataTable columns={R(v," budgetCols ")} rows={R(v," budgetRows ")} zebra={R(v," true ")} caption={R(v," budgetCaption ")} />
                      </div>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                      {"Q4 of FY 2026-27 and all four quarters of FY 2027-28 read Unloaded, not zero. Unloaded means no budget row exists for that period, so there is no amount to show and none is invented. Owner of the gap: Meera Krishnan, finance business partner."}
                    </p>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                      {"Position on this budget line"}
                    </h3>
                    {"\n          "}
                    <div className={"ui-card"} style={{"display":"grid","gridTemplateColumns":"5fr 8fr","gap":"var(--space-xl)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","borderRight":"1px solid var(--border-subtle)","paddingRight":"var(--space-xl)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Budget in force"}
                          </span>
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--type-metric)","color":"var(--text-heading)"}}>
                            {"₹42,00,000.00"}
                          </span>
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Stored as 420000000 paise, INR."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"Evidence: superseding budget row appended 14 July 2026 by Meera Krishnan, reason recorded as mid-year uplift. It supersedes the row of 2 April 2026 at ₹40,00,000.00, which stays on the record."}
                        </p>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Button variant={"ghost"} size={"sm"} icon={"receipt_long"} onClick={R(v," noop ")}>
                            {"Open the budget row trail"}
                          </__DS.Button>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                            {"\n                  "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Actual, invoices booked"}
                            </span>
                            {"\n                  "}
                            <span className={"num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                              {"₹18,74,500.00"}
                            </span>
                            {"\n                "}
                          </div>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Meter value={R(v," 44.6 ")} max={R(v," 100 ")} tone={"var(--chart-1)"} />
                          </div>
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"44.6 percent of the budget line in force (₹18,74,500.00 of ₹42,00,000.00). Stored as 187450000 paise. Evidence: 9 invoices, INV-4103 to INV-4468."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n\n              "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                            {"\n                  "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Committed, from PO onward"}
                            </span>
                            {"\n                  "}
                            <span className={"num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                              {"₹9,60,000.00"}
                            </span>
                            {"\n                "}
                          </div>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Meter value={R(v," 22.9 ")} max={R(v," 100 ")} tone={"var(--chart-2)"} />
                          </div>
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"22.9 percent of the budget line in force (₹9,60,000.00 of ₹42,00,000.00). Stored as 96000000 paise. Evidence: 3 open purchase orders, PO-2026-0904, PO-2026-0912 and PO-2026-0917. Commitment starts at PO, not at request."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n\n              "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)"}}>
                          {"\n                "}
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                            {"\n                  "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Remaining"}
                            </span>
                            {"\n                  "}
                            <span className={"num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                              {"₹13,65,500.00"}
                            </span>
                            {"\n                "}
                          </div>
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Budget in force minus actual minus committed. Stored as 136550000 paise."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"Actual and committed are different kinds of fact and are never added into one spend figure: an invoice raised against a PO would then be counted twice. They are subtracted separately to reach remaining, and each is shown with its own evidence."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Cost attribution across a team change"}
                      </h3>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"One asset, two cost centres. Correct, not a rounding error."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"MacBook Pro 14, serial C0000000000, held by Jordan Taylor"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                          {"Custody 0120 Issued to person. Arjun moved from Inside Sales to Field Ops on 1 July 2026. Cost follows the person from the move date onward, and periods already booked to Inside Sales stay booked there."}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.DataTable columns={R(v," splitCols ")} rows={R(v," splitRows ")} caption={R(v," splitCaption ")} />
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Each money record carries the cost centre as at its own period. There is no live join to the person's current team: if there were, the eight months booked to Inside Sales would silently move to Field Ops and both cost centres would be wrong."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Depreciation and book value, owned assets"}
                      </h3>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Straight line, pro-rata from the intake movement date, not the purchase order date."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div className={"ui-card"} style={{"padding":"0"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.DataTable columns={R(v," depCols ")} rows={R(v," depRows ")} zebra={R(v," true ")} caption={R(v," depCaption ")} />
                      </div>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"A life that spans a policy dial change: Dell PowerEdge R450, serial J7HK2M3"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                          {"Method, useful life and salvage are policy dials set on the admin screen, not constants. A dial change is prospective only, so booked periods keep their booked value and the asset shows two segments."}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.DataTable columns={R(v," segCols ")} rows={R(v," segRows ")} caption={R(v," segCaption ")} />
                      </div>
                      {"\n            "}
                      <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Accumulated depreciation ₹2,68,042.50"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Book value ₹2,17,957.50"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Acquisition cost ₹4,86,000.00"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Book value and purchase cost are different figures and are never conflated. Book value never gates a repair decision: that test is made against replacement value, on the repair screen."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"info"} title={"Rentals never depreciate"}>
                        {"\n            A rental is opex and sits in the run rate. It is excluded from capital held, from book value and from the capex forecast. The Lenovo ThinkPad E14 on the row above shows rent per month and no book value, because it has none.\n          "}
                      </__DS.Alert>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                      {"Recoveries"}
                    </h3>
                    {"\n          "}
                    <div style={{"display":"grid","gridTemplateColumns":"7fr 5fr","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      {"\n            "}
                      <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Salary recovery batch, September 2026 payroll cycle"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"Consolidated per cycle and handed to HR and payroll on 25 August 2026. Consented cases only."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n\n              "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                            {"\n                  "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                              {"Handed over, 3 consented cases"}
                            </span>
                            {"\n                  "}
                            <span className={"num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                              {"₹34,700.00"}
                            </span>
                            {"\n                "}
                          </div>
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Stored as 3470000 paise. Evidence: batch BR-2026-09-01, 3 case references attached."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n\n              "}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Confirmation received from payroll"}
                          </span>
                          {"\n                "}
                          {Arr(R(v," recoveryCases ")).map((__it, __i) => { const v14 = { ...v, "c": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                  "}
                              <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                                {"\n                    "}
                                <div style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v14," c.person ")}
                                  </span>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v14," c.detail ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)"}}>
                                  {"\n                      "}
                                  <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v14," c.amount ")}
                                  </span>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Badge tone={R(v14," c.tone ")} dot={R(v14," c.dot ")}>
                                      {T(v14," c.word ")}
                                    </__DS.Badge>
                                  </div>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </React.Fragment>
                          ) })}
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Confirmed by payroll: 33.3 percent (1 of 3) of consented cases, ₹11,200.00 of ₹34,700.00."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n\n              "}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)","flexWrap":"wrap"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Consent not given, 2 cases"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Excluded from the batch. No amount is handed over, so none is shown."}
                            </span>
                            {"\n                "}
                          </div>
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"The system never deducts anything. It hands payroll a list and waits. A case marked recovered without payroll confirming is a case nobody actually recovered, so until the confirmation lands the amount stays in awaiting confirmation and out of recovered."}
                          </p>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Other recovery routes"}
                        </span>
                        {"\n              "}
                        {Arr(R(v," otherRecoveries ")).map((__it, __i) => { const v13 = { ...v, "r": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n                "}
                            <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)","display":"flex","flexDirection":"column"}}>
                              {"\n                  "}
                              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","width":"100%"}}>
                                {"\n                    "}
                                <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v13," r.kind ")}
                                  </span>
                                  {"\n                      "}
                                  <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                    {T(v13," r.amount ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                    "}
                                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)","flexWrap":"wrap"}}>
                                  {"\n                      "}
                                  <div className="sc-host-x" style={{ display: "contents" }}>
                                    <__DS.Badge tone={R(v13," r.tone ")} dot={R(v13," r.dot ")}>
                                      {T(v13," r.word ")}
                                    </__DS.Badge>
                                  </div>
                                  {"\n                      "}
                                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                    {T(v13," r.detail ")}
                                  </span>
                                  {"\n                    "}
                                </div>
                                {"\n                  "}
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </React.Fragment>
                        ) })}
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"Awaiting insurer is waiting, not an issue, so it is grey with its word. A settled claim is confirmed money and reads green."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Money exceptions lane"}
                      </h3>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Two rows are wrong and carry red. One row is waiting on a decision and is grey."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      {Arr(R(v," exceptions ")).map((__it, __i) => { const v12 = { ...v, "e": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          {"\n              "}
                          <div style={{"display":"grid","gridTemplateColumns":"7fr 3fr 2fr","gap":"var(--space-lg)","alignItems":"start","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)"}}>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","minWidth":"0"}}>
                              {"\n                  "}
                              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)","flexWrap":"wrap"}}>
                                {"\n                    "}
                                <div className="sc-host-x" style={{ display: "contents" }}>
                                  <__DS.Badge tone={R(v12," e.tone ")} dot={R(v12," e.dot ")}>
                                    {T(v12," e.word ")}
                                  </__DS.Badge>
                                </div>
                                {"\n                    "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                  {T(v12," e.title ")}
                                </span>
                                {"\n                  "}
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v12," e.detail ")}
                              </span>
                              {"\n                  "}
                              <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," e.evidence ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"1px"}}>
                              {"\n                  "}
                              <span className={"num"} style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                                {T(v12," e.amount ")}
                              </span>
                              {"\n                  "}
                              <span className={"num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {T(v12," e.paise ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","alignItems":"flex-start"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                {T(v12," e.owner ")}
                              </span>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Button variant={"secondary"} size={"sm"} onClick={R(v12," noop ")}>
                                  {T(v12," e.action ")}
                                </__DS.Button>
                              </div>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </React.Fragment>
                      ) })}
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Capex forecast, FY 2026-27 and FY 2027-28"}
                      </h3>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Two waves, different inputs, different confidence. They are never blended into one number."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","maxWidth":"68ch"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Replacement wave, computed from data the system holds"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {"Inputs: asset age, config obsolescence against the moving minimum spec bar, and the lemon signal, a third repair in twelve months. Resolved to SKU by role and priced from the catalogue. Computed at 23 August 2026, 06:10 IST. Config captured on: earliest 12 June 2026, latest 21 August 2026, because there is no MDM and every config fact is a point-in-time scan."}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu label={"Export"} onExport={R(v," noop ")} />
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.DataTable columns={R(v," fcCols ")} rows={R(v," fcRows ")} zebra={R(v," true ")} caption={R(v," fcCaption ")} />
                      </div>
                      {"\n            "}
                      <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"FY 2026-27 priced total ₹11,18,000.00"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"FY 2027-28 priced total ₹7,16,000.00"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Unpriced: 2 units, Lab workstation W340"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"An unpriced SKU is reported as unpriced and is never dropped from the wave: 2 Lab workstation W340 units at Hyderabad lab sit outside both priced totals, and the price gap is owned by Vikram Shetty, procurement. No forecast figure is hand entered and there is no override field. If a number looks wrong, an input is wrong."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.ChartFrame title={"Replacement wave by quarter, priced units only"} subtitle={"FY 2026-27 Q3 to FY 2027-28 Q2, all locations in scope, priced from the catalogue of 18 August 2026."} series={R(v," chartSeries ")} source={"Source: asset register rows verified in the reconciliation drive, config scans of 12 June to 21 August 2026, and the SKU catalogue of 18 August 2026. Computed at 23 August 2026, 06:10 IST. Unpriced units are excluded from the bars and are listed in the table above."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","padding":"var(--space-md) 0"}}>
                          {"\n              "}
                          {Arr(R(v," chartRows ")).map((__it, __i) => { const v14 = { ...v, "b": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.BarRow label={R(v14," b.label ")} value={R(v14," b.value ")} max={R(v14," 900000 ")} display={R(v14," b.display ")} share={R(v14," b.share ")} />
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.ChartFrame>
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"grid","gridTemplateColumns":"6fr 6fr","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      {"\n            "}
                      <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)","flexWrap":"wrap"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Joiner wave"}
                          </span>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Unavailable"}
                            </__DS.Badge>
                          </div>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"No figure is shown, and no zero either. Reason: the forward hiring plan is not machine readable. It exists as a spreadsheet held by the people team and has never been loaded into this system, so there is no role list to resolve into SKUs."}
                        </p>
                        {"\n              "}
                        <div style={{"display":"grid","gridTemplateColumns":"132px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Owner"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                            {"Deepa Iyer, HR business partner, people systems"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Plan loaded on"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                            {"Never loaded"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Plan source"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                            {"None recorded"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Computed at"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                            {"Not computed, no input"}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"Pool absorption subtracts from the joiner wave only. With no joiner wave there is nothing to subtract, so no absorption figure is applied anywhere and the replacement wave is untouched. For context when the plan lands: 7 units in 0110 Available at Bengaluru HQ, and 2 units in 0160 Reserved for an upcoming hire, already committed to named hires."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Variance against past quarters, per wave"}
                        </span>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.DataTable columns={R(v," varCols ")} rows={R(v," varRows ")} caption={R(v," varCaption ")} />
                        </div>
                        {"\n              "}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)","flexWrap":"wrap"}}>
                            {"\n                  "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Excluded from both waves"}
                              </__DS.Badge>
                            </div>
                            {"\n                  "}
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                              {"Trigger 40, role change"}
                            </span>
                            {"\n                "}
                          </div>
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"A role change is not forecastable from anything the system holds, so it is excluded from the replacement wave and from the joiner wave, and it arrives as unforecast variance. Q1 FY 2026-27 carried ₹1,86,000.00 of role change spend across 2 role changes, evidence PO-2026-0771 and PO-2026-0788. Absorbing it into the replacement wave would make that wave look wrong when it is right."}
                          </p>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"info"} title={"What this forecast covers"}>
                        {"\n            The reconciliation drive is still running, so the forecast reads only register rows a walker has verified: 214 verified rows at Bengaluru HQ, 96 at Hyderabad lab, 61 at Noida office, and Delhi office not yet walked, so it has no verified rows and no forecast contribution. No coverage percentage is shown, because the register total is unverified until the drive completes and a share against an unverified denominator would be a made-up number.\n          "}
                      </__DS.Alert>
                    </div>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.DefinitionsPanel items={R(v," defs ")} notes={R(v," defsNotes ")} sources={R(v," defsSources ")} />
                  </div>
                  {"\n\n      "}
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

  state = { rail: "money-finance" };

  renderVals() {
    return {
      railActive: this.state.rail,
      onRail: (id) => this.setState({ rail: id }),
      noop: () => {},
      railGroups: [
        { label: "Today", items: [
          { id: "today-desk", label: "My desk", icon: "dashboard" },
          { id: "today-queue", label: "Work queue", icon: "fact_check" }
        ] },
        { label: "Assets", items: [
          { id: "assets-register", label: "Register", icon: "inventory_2" },
          { id: "assets-movements", label: "Movements", icon: "swap_horiz" },
          { id: "assets-loaners", label: "Loaners", icon: "schedule" }
        ] },
        { label: "Software", items: [
          { id: "sw-seats", label: "Seats", icon: "apps" },
          { id: "sw-renewals", label: "Renewals", icon: "event_repeat" }
        ] },
        { label: "People", items: [
          { id: "people-holdings", label: "Holdings", icon: "group" },
          { id: "people-offboarding", label: "Offboarding", icon: "logout" }
        ] },
        { label: "Places", items: [
          { id: "places-sites", label: "Sites", icon: "location_on" },
          { id: "places-walks", label: "Reconciliation walks", icon: "checklist" }
        ] },
        { label: "Services", items: [
          { id: "svc-repairs", label: "Repairs", icon: "build_circle" },
          { id: "svc-vendors", label: "Vendors", icon: "store" },
          { id: "svc-coverage", label: "Coverage", icon: "verified" }
        ] },
        { label: "Money", items: [
          { id: "money-finance", label: "Finance", icon: "payments" },
          { id: "money-forecast", label: "Capex forecast", icon: "trending_up" },
          { id: "money-recoveries", label: "Recoveries", icon: "undo" }
        ] },
        { label: "Insight", items: [
          { id: "insight-accuracy", label: "Register accuracy", icon: "query_stats" },
          { id: "insight-spend", label: "Spend and run rate", icon: "monitoring" }
        ] },
        { label: "Requests", items: [
          { id: "req-inbox", label: "Approvals", icon: "how_to_reg" },
          { id: "req-all", label: "All requests", icon: "list_alt" }
        ] },
        { label: "Governance", items: [
          { id: "gov-policy", label: "Policy dials", icon: "tune" },
          { id: "gov-audit", label: "Audit trail", icon: "history" },
          { id: "gov-data", label: "Data gate and disposal", icon: "delete_sweep" }
        ] }
      ],

      budgetCaption: "Budget lines for FY 2026-27 and FY 2027-28, all categories and locations in scope, as at 23 August 2026, 09:40 IST. Rows are append only: a change is a new superseding row and the row it supersedes stays visible.",
      budgetCols: [
        { key: "fy", label: "Financial year", min: 108 },
        { key: "q", label: "Quarter", min: 78 },
        { key: "cat", label: "Category", min: 150 },
        { key: "loc", label: "Location", min: 118 },
        { key: "amt", label: "Amount", unit: "INR", min: 128, align: "right" },
        { key: "paise", label: "Stored value", unit: "paise", min: 108, align: "right" },
        { key: "owner", label: "Owner", min: 122 },
        { key: "row", label: "Row status and evidence", min: 210 }
      ],
      budgetRows: [
        { fy: "2026-27", q: "Q1", cat: "IT hardware capex", loc: "Bengaluru HQ", amt: "₹38,50,000.00", paise: "385000000", owner: "Meera Krishnan", row: "In force. Loaded 2 April 2026." },
        { fy: "2026-27", q: "Q2", cat: "IT hardware capex", loc: "Bengaluru HQ", amt: "₹40,00,000.00", paise: "400000000", owner: "Meera Krishnan", row: "Superseded by the row below. Loaded 2 April 2026, kept on the record." },
        { fy: "2026-27", q: "Q2", cat: "IT hardware capex", loc: "Bengaluru HQ", amt: "₹42,00,000.00", paise: "420000000", owner: "Meera Krishnan", row: "In force. Superseding row appended 14 July 2026, reason mid-year uplift." },
        { fy: "2026-27", q: "Q2", cat: "IT hardware capex", loc: "Hyderabad lab", amt: "₹12,60,000.00", paise: "126000000", owner: "Kavya Reddy", row: "In force. Loaded 2 April 2026." },
        { fy: "2026-27", q: "Q2", cat: "IT services opex, rentals", loc: "Delhi office", amt: "₹4,80,000.00", paise: "48000000", owner: "Meera Krishnan", row: "In force. Loaded 2 April 2026." },
        { fy: "2026-27", q: "Q3", cat: "IT hardware capex", loc: "Bengaluru HQ", amt: "₹35,00,000.00", paise: "350000000", owner: "Meera Krishnan", row: "In force. Loaded 2 April 2026." },
        { fy: "2026-27", q: "Q4", cat: "IT hardware capex", loc: "Bengaluru HQ", amt: "Unloaded", paise: "None", owner: "Meera Krishnan", row: "Unloaded. No budget row exists for this period, so there is no amount." },
        { fy: "2027-28", q: "Q1 to Q4", cat: "All categories", loc: "All locations", amt: "Unloaded", paise: "None", owner: "Meera Krishnan", row: "Unloaded. Next year's lines are loaded after the February planning round." }
      ],

      splitCaption: "Money records for one asset, MacBook Pro 14, serial C0000000000, from intake to the last closed period, 31 July 2026. Each row carries the cost centre as at its own period.",
      splitCols: [
        { key: "period", label: "Period", min: 156 },
        { key: "months", label: "Months booked", min: 116, align: "right" },
        { key: "cc", label: "Cost centre as at period", min: 190 },
        { key: "loc", label: "Location", min: 118 },
        { key: "amt", label: "Depreciation booked", unit: "INR", min: 148, align: "right" },
        { key: "why", label: "Evidence", min: 200 }
      ],
      splitRows: [
        { period: "FY 2025-26, Q3", months: "2", cc: "CC-IS-BLR, Inside Sales", loc: "Bengaluru HQ", amt: "₹7,494.44", why: "Intake movement 1 November 2025. Period closed." },
        { period: "FY 2025-26, Q4", months: "3", cc: "CC-IS-BLR, Inside Sales", loc: "Bengaluru HQ", amt: "₹11,241.66", why: "Period closed. Booked value kept." },
        { period: "FY 2026-27, Q1", months: "3", cc: "CC-IS-BLR, Inside Sales", loc: "Bengaluru HQ", amt: "₹11,241.66", why: "Period closed. Booked before the team move." },
        { period: "FY 2026-27, Q2, July only", months: "1", cc: "CC-FO-BLR, Field Ops", loc: "Bengaluru HQ", amt: "₹3,747.22", why: "Team change movement 1 July 2026. Cost follows the person from the move date onward." },
        { period: "FY 2026-27, Q2, August", months: "Not closed", cc: "CC-FO-BLR, Field Ops", loc: "Bengaluru HQ", amt: "Not booked yet", why: "The period is open, so no figure is derived for it." }
      ],

      depCaption: "Owned assets on this slice, with accumulated depreciation and book value to the last closed period, 31 July 2026. Straight line on cost minus 5 percent residual salvage, pro-rata from the intake movement date.",
      depCols: [
        { key: "asset", label: "Asset and serial", min: 210 },
        { key: "class", label: "Class and useful life", min: 168 },
        { key: "cost", label: "Acquisition cost", unit: "INR", min: 130, align: "right" },
        { key: "intake", label: "Intake movement date", min: 142 },
        { key: "accum", label: "Accumulated depreciation", unit: "INR", min: 148, align: "right" },
        { key: "bv", label: "Book value", unit: "INR", min: 128, align: "right" },
        { key: "policy", label: "Policy version and effective date", min: 196 }
      ],
      depRows: [
        { asset: "MacBook Pro 14, C0000000000", class: "End-user device, 3 years", cost: "₹1,42,000.00", intake: "1 November 2025", accum: "₹33,724.98", bv: "₹1,08,275.02", policy: "Policy v3, effective 1 April 2025" },
        { asset: "MacBook Air M2, FVFXK2Q9Q6L4", class: "End-user device, 3 years", cost: "₹94,000.00", intake: "12 January 2024", accum: "₹56,105.56", bv: "₹37,894.44", policy: "Policy v3, effective 1 April 2025" },
        { asset: "Dell PowerEdge R450, J7HK2M3", class: "Server, 6 years", cost: "₹4,86,000.00", intake: "15 June 2023", accum: "₹2,68,042.50", bv: "₹2,17,957.50", policy: "Two segments, policy v2 then v3. See below." },
        { asset: "Cisco C9200L switch, FCW2331L0K2", class: "Network, 6 years", cost: "₹2,18,000.00", intake: "3 February 2025", accum: "₹52,554.17", bv: "₹1,65,445.83", policy: "Policy v3, effective 1 April 2025" },
        { asset: "Lenovo ThinkPad E14, PF3K9L22", class: "Rental, does not depreciate", cost: "Not applicable, rented", intake: "9 May 2026", accum: "None, rentals never depreciate", bv: "None, opex", policy: "Rent ₹2,450.00 per month, in run rate" }
      ],

      segCaption: "Dell PowerEdge R450, serial J7HK2M3. A dial change is prospective only, so the first segment keeps the value it was booked at.",
      segCols: [
        { key: "seg", label: "Segment", min: 150 },
        { key: "policy", label: "Policy version and dials", min: 260 },
        { key: "months", label: "Months in segment", min: 130, align: "right" },
        { key: "rate", label: "Monthly charge", unit: "INR", min: 132, align: "right" },
        { key: "amt", label: "Depreciation in segment", unit: "INR", min: 152, align: "right" }
      ],
      segRows: [
        { seg: "15 June 2023 to 31 March 2025", policy: "Policy v2, effective 1 April 2022. Straight line, 5 years, 5 percent salvage.", months: "21.5", rate: "₹7,695.00", amt: "₹1,65,442.50" },
        { seg: "1 April 2025 to 31 July 2026", policy: "Policy v3, effective 1 April 2025. Straight line, 6 years, 5 percent salvage.", months: "16.0", rate: "₹6,412.50", amt: "₹1,02,600.00" }
      ],

      recoveryCases: [
        { person: "Rohit Desai, Field Ops, Bengaluru", detail: "Laptop not returned at offboarding. Consent recorded 19 August 2026.", amount: "₹11,200.00", word: "Payroll confirmed 21 August 2026", tone: "success", dot: true },
        { person: "Nisha Bhatt, Inside Sales, Hyderabad", detail: "Damaged screen, assessed 12 August 2026. Consent recorded 18 August 2026.", amount: "₹14,800.00", word: "Awaiting payroll confirmation", tone: "neutral", dot: false },
        { person: "Imran Sheikh, Lab Ops, Noida", detail: "Lost mobile handset. Consent recorded 20 August 2026.", amount: "₹8,700.00", word: "Awaiting payroll confirmation", tone: "neutral", dot: false }
      ],
      otherRecoveries: [
        { kind: "Insurance claim, laptop theft, Delhi office", amount: "₹78,000.00", word: "Awaiting insurer", tone: "neutral", dot: false, detail: "Filed 4 July 2026, claim CL-2026-118. Nothing is booked as recovered until the insurer settles." },
        { kind: "Warranty settlement, Dell ProSupport", amount: "₹12,400.00", word: "Settled and confirmed", tone: "success", dot: true, detail: "Credit note CN-8841 received 11 August 2026." },
        { kind: "Negligence assessment, Hyderabad lab", amount: "₹9,600.00", word: "Consent not given", tone: "neutral", dot: false, detail: "Excluded from the salary recovery batch. A refusal is the process working, so it is not an issue. Next step is a manager conversation, owned by Kavya Reddy." }
      ],

      exceptions: [
        { word: "Double counted", tone: "danger", dot: true, title: "PO-2026-0912 sits in both actual and committed", detail: "The invoice was booked without releasing the commitment, so this budget line reads ₹9,60,000.00 too high. Somebody has to release it before the Q2 position is reported.", evidence: "Evidence: PO-2026-0912 dated 2 July 2026 and INV-4468 dated 12 August 2026, same 6 line items.", amount: "₹9,60,000.00", paise: "Stored as 96000000 paise", owner: "Meera Krishnan, finance business partner", action: "Release the commitment" },
        { word: "No link", tone: "danger", dot: true, title: "INV-4471 has no asset link and no PO link", detail: "An invoice with nothing to attach to cannot be attributed to a cost centre or an asset, so it is wrong wherever it lands. It is held out of actual until it is linked.", evidence: "Evidence: INV-4471 dated 14 August 2026, vendor Redington India, 4 line items, no goods receipt.", amount: "₹1,18,000.00", paise: "Stored as 11800000 paise", owner: "Sunita Rao, accounts payable", action: "Link or reject" },
        { word: "Awaiting decision", tone: "neutral", dot: false, title: "Orphan spend with no matching request", detail: "Spend booked to IT hardware capex with no request behind it. Nothing is wrong with the figure, a person has to decide whether it belongs here or moves to opex, so it is grey and not red.", evidence: "Evidence: INV-4402 dated 30 July 2026, vendor Cloudtail India, decision due 29 August 2026.", amount: "₹27,600.00", paise: "Stored as 2760000 paise", owner: "Meera Krishnan, finance business partner", action: "Open the decision" }
      ],

      fcCaption: "Replacement wave only, by quarter, SKU and location. Joiner wave rows are absent because the wave is unavailable, not zero. Priced from the SKU catalogue of 18 August 2026.",
      fcCols: [
        { key: "fy", label: "Financial year", min: 108 },
        { key: "q", label: "Quarter", min: 74 },
        { key: "sku", label: "SKU by role", min: 216 },
        { key: "loc", label: "Location", min: 118 },
        { key: "units", label: "Units", min: 66, align: "right" },
        { key: "amt", label: "Forecast amount", unit: "INR", min: 138, align: "right" },
        { key: "why", label: "Trigger and config captured on", min: 232 }
      ],
      fcRows: [
        { fy: "2026-27", q: "Q3", sku: "MacBook Air M2, Sales role", loc: "Bengaluru HQ", units: "6", amt: "₹5,64,000.00", why: "Age at 3 years plus. Config captured 12 to 19 June 2026." },
        { fy: "2026-27", q: "Q3", sku: "ThinkPad L14, Ops role", loc: "Hyderabad lab", units: "4", amt: "₹2,72,000.00", why: "Below the minimum spec bar. Config captured 4 August 2026." },
        { fy: "2026-27", q: "Q4", sku: "MacBook Air M2, Sales role", loc: "Bengaluru HQ", units: "3", amt: "₹2,82,000.00", why: "Lemon signal, third repair in twelve months. Config captured 21 August 2026." },
        { fy: "2026-27", q: "Q4", sku: "Lab workstation W340, Lab role", loc: "Hyderabad lab", units: "2", amt: "Unpriced", why: "Age at 3 years plus. No catalogue price loaded for this SKU." },
        { fy: "2027-28", q: "Q1", sku: "ThinkPad L14, Ops role", loc: "Noida office", units: "5", amt: "₹3,40,000.00", why: "Age at 3 years plus. Config captured 7 August 2026." },
        { fy: "2027-28", q: "Q2", sku: "MacBook Air M2, Sales role", loc: "Bengaluru HQ", units: "4", amt: "₹3,76,000.00", why: "Below the minimum spec bar. Config captured 19 June 2026." }
      ],

      chartSeries: [
        { label: "Replacement wave, priced", colour: "var(--chart-1)" },
        { label: "Unpriced units, not in the bars", colour: "var(--border-strong)" }
      ],
      chartRows: [
        { label: "FY 2026-27 Q3", value: 836000, display: "₹8,36,000.00", share: "10 units" },
        { label: "FY 2026-27 Q4", value: 282000, display: "₹2,82,000.00", share: "3 units priced, 2 unpriced" },
        { label: "FY 2027-28 Q1", value: 340000, display: "₹3,40,000.00", share: "5 units" },
        { label: "FY 2027-28 Q2", value: 376000, display: "₹3,76,000.00", share: "4 units" }
      ],

      varCaption: "Variance is reported per wave and never combined, because the two waves have different inputs and different confidence.",
      varCols: [
        { key: "period", label: "Past quarter", min: 128 },
        { key: "wave", label: "Wave", min: 132 },
        { key: "fc", label: "Forecast", unit: "INR", min: 122, align: "right" },
        { key: "act", label: "Actual", unit: "INR", min: 122, align: "right" },
        { key: "var", label: "Variance", min: 168, align: "right" }
      ],
      varRows: [
        { period: "FY 2026-27 Q1", wave: "Replacement", fc: "₹6,40,000.00", act: "₹7,18,500.00", var: "₹78,500.00 over, 12.3 percent" },
        { period: "FY 2026-27 Q1", wave: "Joiner", fc: "Unavailable", act: "₹2,94,000.00", var: "Not computed, no forecast existed" },
        { period: "FY 2026-27 Q2", wave: "Replacement", fc: "₹5,90,000.00", act: "₹3,12,000.00 to date", var: "Period not closed, not computed" },
        { period: "FY 2026-27 Q2", wave: "Joiner", fc: "Unavailable", act: "₹1,42,000.00 to date", var: "Not computed, no forecast existed" }
      ],

      defs: [
        { term: "Budget line", definition: "A loaded period record carrying financial year, quarter, category, location, amount, currency and owner. Rows are append only: a change is a new superseding row and the superseded row stays visible. No valid-to is written onto an existing row." },
        { term: "Unloaded", definition: "No budget row exists for that period. It is shown as Unloaded, never as zero, because zero is a budget decision and Unloaded is the absence of one." },
        { term: "Actual", definition: "Invoices booked against the budget line, with the invoice references as evidence." },
        { term: "Committed", definition: "Value committed from the purchase order onward, with the PO references as evidence. A request is not a commitment." },
        { term: "Remaining", definition: "What is left on the budget line in force. Actual and committed are subtracted separately and are never added into a single spend figure, because an invoice raised against a PO would then be counted twice.", formula: "remaining = budget in force minus actual minus committed" },
        { term: "Cost centre as at period", definition: "The cost centre recorded on the money record for its own period. There is no live join to the person's current team, so cost already booked to an old team stays booked there and a single asset's lifetime cost can split across two cost centres." },
        { term: "Depreciation, owned assets", definition: "Straight line on acquisition cost minus a 5 percent residual salvage, over the useful life for the asset class, pro-rata from the intake movement date and not from the purchase order date. 3 years for end-user devices, 6 years for servers and networks under policy v3.", formula: "monthly charge = (acquisition cost minus 5 percent salvage) divided by (useful life in years times 12)" },
        { term: "Accumulated depreciation", definition: "The sum of monthly charges booked from the intake movement date to the last closed period, 31 July 2026 on this screen. Open periods are not derived." },
        { term: "Book value", definition: "Acquisition cost minus accumulated depreciation, under a named policy version. Book value and purchase cost are never conflated, and book value never gates a repair decision: that test is made against replacement value.", formula: "book value = acquisition cost minus accumulated depreciation" },
        { term: "Policy dials", definition: "Method, useful life and salvage, set on the admin screen and versioned. Every book-value figure names the policy version and its effective date. A dial change is prospective only, so an asset whose life spans a change shows two segments and booked periods keep their booked value." },
        { term: "Rental", definition: "Opex, in the run rate. Rentals never depreciate and are excluded from capital held, from book value and from the capex forecast." },
        { term: "Salary recovery batch", definition: "A consolidated per-cycle list handed to HR and payroll, carrying consented cases only. The system never deducts anything: it hands over the list and waits for confirmation. A case is recovered only when payroll confirms it." },
        { term: "Consent not given", definition: "The person has not consented to a salary recovery. The case is excluded from the batch and no amount is handed over. A refusal is the process working, so it is grey with its word, never red." },
        { term: "Money exception", definition: "A money record that cannot be reported as it stands: a PO counted in both actual and committed, an invoice with no asset or PO link, or orphan spend with no matching request. The first two are wrong and carry red because somebody has to correct them. The third is waiting on a decision, so it is grey." },
        { term: "Replacement wave", definition: "The part of the capex forecast computed from data the system holds: asset age, config obsolescence against the moving minimum spec bar, and the lemon signal. Resolved to SKU by role and priced from the catalogue. It carries a computed-at date and the config captured-on dates, because there is no MDM and every config fact is a point-in-time scan." },
        { term: "Lemon signal", definition: "A third repair on the same asset inside twelve months. It feeds the replacement wave and is a fact on the record, not a fault of the holder.", formula: "lemon signal = repairs on this asset within the last 12 months, counted at 3 or more" },
        { term: "Joiner wave", definition: "The part of the forecast that would come from the forward hiring plan, resolved role to SKU, minus pool absorption, plus known project kits. It is Unavailable on this screen: no machine-readable hiring plan has ever been loaded. It renders as an absence with a reason and a named owner, never as zero and never as a figure." },
        { term: "Pool absorption", definition: "Available pool units that reduce the joiner wave. It subtracts from the joiner wave only and is never applied to the replacement wave, so it cannot manufacture a negative replacement figure." },
        { term: "Unpriced SKU", definition: "A SKU in a wave with no catalogue price loaded. It is reported as unpriced with its unit count and its named owner, and it is never dropped from the wave or hidden inside a total." },
        { term: "Trigger 40, role change", definition: "A device change caused by a person changing role. It is excluded from both waves because it is not forecastable from data the system holds, and it arrives as unforecast variance, stated on the surface rather than absorbed into the replacement wave." },
        { term: "Forecast coverage", definition: "Which register rows the forecast could read. The reconciliation drive is still running, so only walker-verified rows are in scope, stated per site. No coverage percentage is shown, because the register total is unverified and a share against an unverified denominator would be invented." },
        { term: "0110 Available", definition: "Custody flow 01, state 10. Central stock, held by nobody." },
        { term: "0120 Issued to person", definition: "Custody flow 01, state 20. Held by a live person. A loaner and a permanent issue both land here, so the loan is marked by the movement kind on the movement row." },
        { term: "0160 Reserved for an upcoming hire", definition: "Custody flow 01, state 60. Held against a named incoming person, so it is already committed and is not free pool." },
        { term: "Slice", definition: "The records a figure is read from, with its as-at date. Every count, cost and list on this screen names both." }
      ],
      defsNotes: "Red on this screen marks a money record that is wrong and needs correcting: the double-counted PO and the unlinked invoice. Waiting is grey with its word, including awaiting payroll confirmation, awaiting insurer and awaiting decision. A refusal, a consent not given and an unloaded period are the system working and are grey too. Unavailable and Unloaded are absences with reasons, never zero. Amounts are stored as integer paise and rendered as rupees with a currency symbol on every figure. No fleet total appears anywhere on this screen.",
      defsSources: "Budget line register, invoice ledger, purchase order ledger, movement log, depreciation engine under policy v3 effective 1 April 2025, recovery case file, payroll confirmation feed, SKU catalogue of 18 August 2026, config scans of 12 June to 21 August 2026, and reconciliation drive verification rows. Read at 23 August 2026, 09:40 IST. Forecast computed at 23 August 2026, 06:10 IST."
    };
  }
}

export default S13Finance
