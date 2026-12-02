// GENERATED from "S2 My Holdings.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S2 My Holdings"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Button, DefinitionsPanel, IconButton, Input, Select, ThemeToggle
import './S2MyHoldings.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":430,"height":1200}

const ITEMS = {
  mac: {
    asset: "MacBook Air M2, 13 inch",
    serial: "FVFXK2Q9Q6L4",
    movement: "Permanent issue, 12 January 2024"
  },
  dell: {
    asset: "Dell Latitude 3440",
    serial: "7XQ4RD3",
    movement: "Loaner issue, 5 August 2026, return by 19 August 2026"
  },
  monitor: {
    asset: "Dell P2422H monitor, 24 inch",
    serial: "CN0J8H2K7",
    movement: "Permanent issue, 14 July 2023"
  }
};

class S2MyHoldings extends DCLogic {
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
                      {"My holdings"}
                    </h1>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"Priya Ramesh, Inside Sales, Bengaluru HQ. Signed in with SSO OAuth."}
                    </p>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <div style={{"background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Slice and as-at date"}
                    </span>
                    {"\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"Items recorded against you: hardware in custody state 0120 Issued to person, software seats assigned to your account, and connections and services in your name. As at 23 August 2026, 09:40 IST."}
                    </p>
                    {"\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-heading)","margin":"0","fontVariantNumeric":"tabular-nums"}}>
                      {"3 hardware items, 3 software seats, 2 services."}
                    </p>
                    {"\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                      {"One seat request is still in flight and is not counted above. No fleet total is shown here: this is your slice only."}
                    </p>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Alert tone={"danger"} title={"One loaner is overdue"}>
                    {"\n        Dell Latitude 3440, serial 7XQ4RD3, was due back on 19 August 2026. It is 4 days overdue. Drop it at the Bengaluru HQ IT desk, or ask the IT desk for an extension on the loan.\n      "}
                  </__DS.Alert>
                </div>
                {"\n\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                      {"Hardware"}
                    </h2>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"3 items"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"MacBook Air M2, 13 inch"}
                      </h3>
                      {"\n            "}
                      <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"0120 Issued to person"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Permanent issue"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"success"} dot={R(v," true ")}>
                            {"In coverage"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Below minimum spec bar"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"grid","gridTemplateColumns":"104px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Model"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                        {"Apple MacBook Air, M2, 2023 model year"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Config"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"Apple M2, 8 GB memory, 256 GB SSD"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Serial"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","letterSpacing":"0.02em"}}>
                        {"FVFXK2Q9Q6L4"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Age"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"2 years 7 months"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"You got it"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"12 January 2024, intake movement"}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Coverage"}
                      </span>
                      {"\n            "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-success)","margin":"0"}}>
                        {"In coverage. AppleCare+ live to 11 January 2027."}
                      </p>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Below minimum spec bar is a fact, not a fault: the bar is 16 GB memory for this role, and this config was captured by scan on 4 August 2026. There is no MDM, so every config fact is point in time."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Button variant={"secondary"} size={"sm"} block={R(v," true ")} icon={"flag"} onClick={R(v," disputeMac ")}>
                        {"I do not hold this"}
                      </__DS.Button>
                    </div>
                    {"\n\n          "}
                    {R(v," claimMac ") ? (<>
                      {"\n            "}
                      <div style={{"background":"var(--surface-inset)","borderRadius":"10px","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)","alignItems":"center"}}>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Claim open"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Reconciliation walk, flow 06, state code NEEDS_LIVE_WIRE"}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"You reported: "}
                          {T(v," claimMacWhere ")}
                          {". Sent 23 August 2026, 09:41 IST to Anitha Raghavan, reconciliation walk, Bengaluru HQ. Custody is unchanged: this asset still reads 0120 Issued to person against you until the walk resolves the claim."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </>) : null}
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Dell Latitude 3440"}
                      </h3>
                      {"\n            "}
                      <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"0120 Issued to person"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Loaner issue"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"danger"} dot={R(v," true ")}>
                            {"Overdue by 4 days"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"success"} dot={R(v," true ")}>
                            {"In coverage"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"background":"var(--surface-danger-soft)","borderRadius":"10px","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Due back"}
                      </span>
                      {"\n            "}
                      <p style={{"font":"var(--font-weight-semibold) var(--text-md)/1.25 var(--font-brand)","color":"var(--text-danger)","margin":"0","fontVariantNumeric":"tabular-nums"}}>
                        {"19 August 2026, overdue by 4 days"}
                      </p>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                        {"Return by date is held on the loan movement row dated 5 August 2026, not on the asset, because one machine can be loaned many times with different return dates."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"grid","gridTemplateColumns":"104px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Model"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                        {"Dell Latitude 3440, 14 inch"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Config"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"Core i5 1335U, 16 GB memory, 512 GB SSD"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Serial"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","letterSpacing":"0.02em"}}>
                        {"7XQ4RD3"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Age"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"1 year 4 months"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"You got it"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"5 August 2026, loan movement"}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Coverage"}
                      </span>
                      {"\n            "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-success)","margin":"0"}}>
                        {"In coverage. Dell ProSupport live to 18 April 2028."}
                      </p>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"A loaner in your hands sits in 0120 Issued to person, the same state as a permanent issue. State 0140 Loaner pool is where a loaner waits when nobody holds it. The loan is marked by the movement kind, not by a different state."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Button variant={"secondary"} size={"sm"} block={R(v," true ")} icon={"flag"} onClick={R(v," disputeDell ")}>
                        {"I do not hold this"}
                      </__DS.Button>
                    </div>
                    {"\n\n          "}
                    {R(v," claimDell ") ? (<>
                      {"\n            "}
                      <div style={{"background":"var(--surface-inset)","borderRadius":"10px","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)","alignItems":"center"}}>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Claim open"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Reconciliation walk, flow 06, state code NEEDS_LIVE_WIRE"}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"You reported: "}
                          {T(v," claimDellWhere ")}
                          {". Sent 23 August 2026, 09:41 IST to Anitha Raghavan, reconciliation walk, Bengaluru HQ. Custody is unchanged: this asset still reads 0120 Issued to person against you, and the return by date still stands, until the walk resolves the claim."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </>) : null}
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"Dell P2422H monitor, 24 inch"}
                      </h3>
                      {"\n            "}
                      <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"0120 Issued to person"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Permanent issue"}
                          </__DS.Badge>
                        </div>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"}>
                            {"Out of coverage"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"grid","gridTemplateColumns":"104px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Model"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                        {"Dell P2422H, 24 inch monitor"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Config"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"1920 by 1080, DisplayPort and HDMI"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Serial"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","letterSpacing":"0.02em"}}>
                        {"CN0J8H2K7"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Age"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"3 years 1 month"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"You got it"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                        {"14 July 2023, intake movement"}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"Coverage"}
                      </span>
                      {"\n            "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","margin":"0"}}>
                        {"Out of coverage. Manufacturer warranty ran to 13 July 2026 and has expired."}
                      </p>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"An expiry is the policy working, not a fault, so it is grey with its word. If this monitor develops a fault, report it and the repair will be quoted as out of coverage."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Button variant={"secondary"} size={"sm"} block={R(v," true ")} icon={"flag"} onClick={R(v," disputeMonitor ")}>
                        {"I do not hold this"}
                      </__DS.Button>
                    </div>
                    {"\n\n          "}
                    {R(v," claimMonitor ") ? (<>
                      {"\n            "}
                      <div style={{"background":"var(--surface-inset)","borderRadius":"10px","padding":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)","alignItems":"center"}}>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Claim open"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Reconciliation walk, flow 06, state code NEEDS_LIVE_WIRE"}
                          </span>
                          {"\n              "}
                        </div>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"You reported: "}
                          {T(v," claimMonitorWhere ")}
                          {". Sent 23 August 2026, 09:41 IST to Anitha Raghavan, reconciliation walk, Bengaluru HQ. Custody is unchanged: this asset still reads 0120 Issued to person against you until the walk resolves the claim."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </>) : null}
                    {"\n        "}
                  </section>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                      {"Software seats"}
                    </h2>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"3 seats"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Google Workspace Business Standard"}
                        </span>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"success"} dot={R(v," true ")}>
                            {"Seat live"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                        {"Assigned 12 January 2024. Current period to 31 March 2027."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Zoom Pro"}
                        </span>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"success"} dot={R(v," true ")}>
                            {"Seat live"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                        {"Assigned 4 March 2025. Current period to 31 March 2027."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Adobe Acrobat Standard"}
                        </span>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"success"} dot={R(v," true ")}>
                            {"Seat live"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                        {"Assigned 2 May 2026. Current period to 1 May 2027."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                      {"Last-used dates are not shown: usage is not collected for these tools, so there is nothing to report."}
                    </p>
                    {"\n        "}
                  </section>
                  {"\n\n        "}
                  <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Asked for, not held yet"}
                    </span>
                    {"\n          "}
                    <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                        {"Figma Professional"}
                      </span>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Badge tone={"neutral"}>
                          {"0240 Finance approval pending"}
                        </__DS.Badge>
                      </div>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                      {"REQ-2026-00417, raised 18 August 2026. Waiting on finance, so it is not a seat yet and is not counted above."}
                    </span>
                    {"\n        "}
                  </section>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                      {"Connections and services"}
                    </h2>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"2 services"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"VPN access, Zscaler Private Access"}
                        </span>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"success"} dot={R(v," true ")}>
                            {"Active"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                        {"Active since 12 January 2024. Group: Inside Sales, Bengaluru."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"2px"}}>
                      {"\n            "}
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Postpaid data SIM, Airtel"}
                        </span>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"success"} dot={R(v," true ")}>
                            {"Active"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums"}}>
                        {"Number ending 4417. Active since 20 June 2025."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </section>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                    {"Something here is not yours?"}
                  </h2>
                  {"\n        "}
                  <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                    {"Use I do not hold this on the item. It raises a claim, and a claim is not a correction: it does not change custody, it does not clear the item off your name, and nothing is deducted from anyone. A person on the reconciliation walk resolves it and records what they found."}
                  </p>
                  {"\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.DefinitionsPanel items={R(v," defs ")} notes={R(v," defsNotes ")} sources={R(v," defsSources ")} />
                  </div>
                  {"\n      "}
                </div>
                {"\n\n    "}
              </div>
              {"\n  "}
            </div>
            {"\n\n  "}
            {R(v," sheetOpen ") ? (<>
              {"\n    "}
              <div style={{"position":"fixed","inset":"0","background":"rgba(51,51,51,0.5)","display":"flex","alignItems":"flex-end","justifyContent":"center","zIndex":"20"}}>
                {"\n      "}
                <div style={{"width":"390px","maxWidth":"100%","maxHeight":"92vh","overflowY":"auto","background":"var(--surface-card)","borderTopLeftRadius":"24px","borderTopRightRadius":"24px","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                      {"\n            "}
                      <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"I do not hold this"}
                      </h2>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"A claim for the reconciliation walk"}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.IconButton icon={"close"} label={"Close without sending"} onClick={R(v," closeSheet ")} />
                    </div>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Alert tone={"info"} title={"This is a claim, not a correction"}>
                      {"\n          Sending this does not change custody. The record keeps reading 0120 Issued to person against you until a human on the reconciliation walk resolves the claim. Nothing is deducted and nothing is reassigned by this screen.\n        "}
                    </__DS.Alert>
                  </div>
                  {"\n\n        "}
                  <div style={{"background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"var(--space-lg)","display":"grid","gridTemplateColumns":"104px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Asset"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                      {T(v," sheetAsset ")}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Serial"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","letterSpacing":"0.02em"}}>
                      {T(v," sheetSerial ")}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Recorded"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                      {"0120 Issued to person, Priya Ramesh"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Movement"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                      {T(v," sheetMovement ")}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Location"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                      {"Bengaluru HQ, Inside Sales floor"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Goes to"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                      {"Anitha Raghavan, reconciliation walk, Bengaluru HQ"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Select label={"Where do you think it is?"} options={R(v," whereOptions ")} value={R(v," where ")} onChange={R(v," onWhere ")} hint={"The walk needs a starting point. This is the only thing the system cannot know."} />
                  </div>
                  {"\n\n        "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Input label={"Anything the walk should know"} multiline={R(v," true ")} rows={R(v," 3 ")} value={R(v," note ")} onChange={R(v," onNote ")} placeholder={"One sentence is enough."} hint={"Optional."} />
                  </div>
                  {"\n\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Button variant={"primary"} block={R(v," true ")} disabled={R(v," submitDisabled ")} onClick={R(v," submitClaim ")}>
                        {"Send claim to the reconciliation walk"}
                      </__DS.Button>
                    </div>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Button variant={"ghost"} block={R(v," true ")} onClick={R(v," closeSheet ")}>
                        {"Cancel"}
                      </__DS.Button>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n  "}
            </>) : null}
          </div>
        </div>
      </div>
    )
  }

  state = { open: null, where: "", note: "", claims: {} };

  openFor(id) {
    this.setState({ open: id, where: "", note: "" });
  }

  renderVals() {
    const open = this.state.open;
    const item = ITEMS[open] || { asset: "", serial: "", movement: "" };
    const claims = this.state.claims;
    return {
      sheetOpen: !!open,
      sheetAsset: item.asset,
      sheetSerial: item.serial,
      sheetMovement: item.movement,
      whereOptions: [
        { value: "", label: "Choose one" },
        { value: "Handed to a colleague", label: "Handed to a colleague" },
        { value: "Returned to the IT desk", label: "Returned to the IT desk" },
        { value: "Never received it", label: "Never received it" },
        { value: "Not sure where it is", label: "Not sure where it is" }
      ],
      where: this.state.where,
      note: this.state.note,
      submitDisabled: this.state.where === "",
      onWhere: (e) => this.setState({ where: e.target.value }),
      onNote: (e) => this.setState({ note: e.target.value }),
      closeSheet: () => this.setState({ open: null }),
      submitClaim: () => {
        if (this.state.where === "") return;
        const next = Object.assign({}, this.state.claims);
        next[this.state.open] = this.state.where;
        this.setState({ claims: next, open: null });
      },
      disputeMac: () => this.openFor("mac"),
      disputeDell: () => this.openFor("dell"),
      disputeMonitor: () => this.openFor("monitor"),
      claimMac: claims.mac !== undefined,
      claimDell: claims.dell !== undefined,
      claimMonitor: claims.monitor !== undefined,
      claimMacWhere: claims.mac,
      claimDellWhere: claims.dell,
      claimMonitorWhere: claims.monitor,
      defs: [
        { term: "0120 Issued to person", definition: "Custody flow 01, state 20. The asset is held by a live person. A loaner and a permanent issue both land here, so state alone cannot tell them apart." },
        { term: "0140 Loaner pool", definition: "Custody flow 01, state 40. Where a loaner sits at a location while nobody holds it. Nothing person held is ever in 0140." },
        { term: "Movement kind", definition: "The reason recorded on the movement row that moved the asset into a state. Loaner issue and permanent issue are movement kinds, not states, and the return by date lives on the loan movement row." },
        { term: "0240 Finance approval pending", definition: "Request flow 02, state 40. The request is waiting on finance. Waiting is not an issue, so it is grey with its word." },
        { term: "Claim, I do not hold this", definition: "A person's statement that a recorded holding is not with them. It is appended, it does not edit custody, and it is resolved by a human on the reconciliation walk, flow 06. The state integers for flow 06 are set in the LLD, so the code reads NEEDS_LIVE_WIRE here." },
        { term: "Age", definition: "Time since the intake movement date, not the purchase order date.", formula: "age = as-at date minus intake movement date" },
        { term: "Below minimum spec bar", definition: "The config captured for this asset is under the moving minimum spec bar for the role. It is a fact, not a fault, so it is grey with its word and never red." },
        { term: "Config captured on", definition: "The date the config was read by scan. There is no MDM, so every config fact is point in time and can be stale." },
        { term: "In coverage", definition: "A manufacturer warranty or AppleCare contract is live on the as-at date. Out of coverage means that period has expired, which is the policy working, so it is grey." },
        { term: "Overdue", definition: "The as-at date is past the return by date on the loan movement row. This is the only red on this screen, because somebody has to act on it.", formula: "days overdue = as-at date minus return by date" },
        { term: "Slice", definition: "The set of records this view reads: hardware in 0120 against this person, software seats assigned to this person, and services in this person's name, at the stated as-at date." }
      ],
      defsNotes: "Red on this screen marks an issue that needs action. Waiting, ageing, below the spec bar and an expired warranty are grey with their word. No fleet total appears here: this is one person's slice.",
      defsSources: "Custody and movement log, seat register, service register. As at 23 August 2026, 09:40 IST."
    };
  }
}

export default S2MyHoldings
