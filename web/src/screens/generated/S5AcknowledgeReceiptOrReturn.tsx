// GENERATED from "S5 Acknowledge Receipt Or Return.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S5 Acknowledge Receipt Or Return"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Alert, Badge, Button, DefinitionsPanel, ThemeToggle
import './S5AcknowledgeReceiptOrReturn.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "mode": "receipt-loaner"
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":430,"height":1200}

class S5AcknowledgeReceiptOrReturn extends DCLogic {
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
                    <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {T(v," overline ")}
                    </span>
                    {"\n          "}
                    <h1 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                      {T(v," title ")}
                    </h1>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {T(v," who ")}
                    </p>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                    {T(v," slice ")}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                {R(v," isReceipt ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                    {"\n\n          "}
                    <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                          {"MacBook Air M3, 13 inch"}
                        </h2>
                        {"\n              "}
                        <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {T(v," movementBadge ")}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Now 0120 Issued to person"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Acknowledgement pending"}
                            </__DS.Badge>
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"background":"var(--surface-inset)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Check this against the label on the machine"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--font-weight-bold) var(--text-2xl)/1.12 var(--font-brand)","color":"var(--text-heading)","letterSpacing":"0.04em"}}>
                          {T(v," serial ")}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Asset tag "}
                          {T(v," tag ")}
                        </span>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"The serial is on the underside of the machine and on the box label. Confirming the wrong unit is the realistic mistake here, so read it before you tap."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"108px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Model"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Apple MacBook Air, M3, 2025 model year"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Config"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Apple M3, 16 GB memory, 512 GB SSD"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Charger"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"35W dual USB-C adapter, in the box"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Handed over"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {T(v," handedOver ")}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Request"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"REQ-2026-00417, now 0260 Issued"}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      {R(v," isLoaner ") ? (<>
                        {"\n              "}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Due back"}
                          </span>
                          {"\n                "}
                          <span className={"num"} style={{"font":"var(--font-weight-semibold) var(--text-lg)/1.25 var(--font-brand)","color":"var(--text-heading)"}}>
                            {"14 September 2026, in 22 days"}
                          </span>
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"This is a loan, so it carries a return by date and you are seeing it now rather than later. The date lives on the loan movement row of 23 August 2026, not on the machine, because one machine can be loaned many times with different dates."}
                          </p>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </>) : null}
                      {"\n\n            "}
                      {R(v," isPermanent ") ? (<>
                        {"\n              "}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                            {"Due back"}
                          </span>
                          {"\n                "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                            {"No return by date. This is a permanent issue, not a loan."}
                          </span>
                          {"\n                "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"A permanent issue and a loan both sit in 0120 Issued to person, so the difference is carried by the movement kind on the movement row, not by the state."}
                          </p>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </>) : null}
                      {"\n\n            "}
                      <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Coverage"}
                        </span>
                        {"\n              "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-success)","margin":"0"}}>
                          {"In coverage. AppleCare+ live to 22 August 2029."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </section>
                    {"\n\n          "}
                    <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                        {"What you are agreeing to"}
                      </h2>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                        {"\n              "}
                        {Arr(R(v," terms ")).map((__it, __i) => { const v13 = { ...v, "t": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            {"\n                "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"1px"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                                {T(v13," t.head ")}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {T(v13," t.body ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </React.Fragment>
                        ) })}
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Policy version 4, effective 1 April 2026. The full text is linked in your Slack confirmation."}
                      </p>
                      {"\n          "}
                    </section>
                    {"\n\n          "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"primary"} block={R(v," true ")} size={"lg"} icon={"task_alt"} onClick={R(v," confirm ")}>
                          {"Yes, I have this machine"}
                        </__DS.Button>
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} block={R(v," true ")} icon={"report"} onClick={R(v," mismatch ")}>
                          {"The serial does not match"}
                        </__DS.Button>
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Nothing else is asked. Your name, role, team, location, the serial, the config, the coverage and the handover are already on the record, so they are shown rather than typed."}
                      </p>
                      {"\n          "}
                    </section>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," isReturn ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xl)"}}>
                    {"\n          "}
                    <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                          {"Dell Latitude 3440"}
                        </h2>
                        {"\n              "}
                        <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Return movement, 23 August 2026"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Now 0190 Pending inspection"}
                            </__DS.Badge>
                          </div>
                          {"\n                "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Badge tone={"neutral"}>
                              {"Acknowledgement pending"}
                            </__DS.Badge>
                          </div>
                          {"\n              "}
                        </div>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"background":"var(--surface-inset)","borderRadius":"10px","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Check this against the label on the machine you handed over"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--font-weight-bold) var(--text-2xl)/1.12 var(--font-brand)","color":"var(--text-heading)","letterSpacing":"0.04em"}}>
                          {"7XQ4RD3"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Asset tag NSO-BLR-04412"}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"108px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Handed to"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Anitha Raghavan, IT desk, Bengaluru HQ"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"When"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"23 August 2026, 09:22 IST"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Included"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Machine and 65W USB-C adapter"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Was"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"0120 Issued to person, loan movement of 5 August 2026, return by 19 August 2026"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Returned late"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"4 days after the return by date. Recorded on the movement, and the IT desk closes it off."}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n\n            "}
                      <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"What happens next"}
                        </span>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"The machine sits in 0190 Pending inspection until the IT desk checks it and wipes it. The wipe is recorded against the asset with the operator and the timestamp, in the disposal and data gate flow 05, and the state integers for that flow are set in the LLD, so no code is printed here."}
                        </p>
                        {"\n              "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"Nothing about this needs anything from you after the tap. Waiting for inspection is waiting, not a problem."}
                        </p>
                        {"\n            "}
                      </div>
                      {"\n          "}
                    </section>
                    {"\n\n          "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"primary"} block={R(v," true ")} size={"lg"} icon={"task_alt"} onClick={R(v," confirm ")}>
                          {"Yes, I handed this back"}
                        </__DS.Button>
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"} block={R(v," true ")} icon={"report"} onClick={R(v," mismatch ")}>
                          {"This is not what I handed back"}
                        </__DS.Button>
                      </div>
                      {"\n          "}
                    </section>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," isDone ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"success"} title={R(v," doneTitle ")}>
                        {"\n            "}
                        {T(v," doneBody ")}
                        {"\n          "}
                      </__DS.Alert>
                    </div>
                    {"\n          "}
                    <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                        {"The event that was written"}
                      </span>
                      {"\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"116px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Event"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {T(v," doneEvent ")}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Against"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {T(v," doneAgainst ")}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Confirmed by"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Priya Ramesh, Inside Sales, Bengaluru HQ, via SSO OAuth"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Confirmed at"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"23 August 2026, 09:41 IST"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"State change"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"None. "}
                          {T(v," doneState ")}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"This is evidence, not a status flip. The movement already happened when the machine changed hands; this event records that a human independent of the approver corroborated it. It is appended and never deleted."}
                      </p>
                      {"\n            "}
                      <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                        {"Nothing further is needed. This page can be closed."}
                      </p>
                      {"\n          "}
                    </section>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," isFlagged ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"danger"} title={"Serial mismatch raised"}>
                        {"\n            You have told us the machine in front of you is not the one on this record. That is a real error in the register and somebody has to correct it, so it goes to the IT desk now rather than into a queue.\n          "}
                      </__DS.Alert>
                    </div>
                    {"\n          "}
                    <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <div style={{"display":"grid","gridTemplateColumns":"116px 1fr","gap":"var(--space-2xs) var(--space-md)","alignItems":"baseline"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Event"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Acknowledgement refused, serial mismatch"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Against"}
                        </span>
                        {"\n              "}
                        <span className={"num"} style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {T(v," doneAgainst ")}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Raised by"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Priya Ramesh, 23 August 2026, 09:41 IST"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Goes to"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"Anitha Raghavan, IT desk, Bengaluru HQ"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"State change"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                          {"None. The record stands until the desk appends a correcting movement."}
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"The desk will message you in Slack. Do not use the machine until they confirm which record it belongs to."}
                      </p>
                      {"\n          "}
                    </section>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                <section className={"ui-card"} style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"0.08em","textTransform":"uppercase","color":"var(--text-muted)"}}>
                    {"Why you are being asked at all"}
                  </span>
                  {"\n        "}
                  <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                    {"Separation of duties. This request was approved by Suresh Menon, your manager, and executed by Anitha Raghavan at the IT desk. Neither of them can also be the person who confirms it arrived."}
                  </p>
                  {"\n        "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                    {"Without your tap, issued is only IT's word for it and nothing independent corroborates that the machine reached a human."}
                  </p>
                  {"\n      "}
                </section>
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

  state = { step: "open", flagged: false };

  renderVals() {
    const mode = this.props.mode ?? "receipt-loaner";
    const receipt = mode !== "return";
    const loaner = mode === "receipt-loaner";
    const done = this.state.step === "done";
    const flagged = this.state.step === "flagged";
    const open = this.state.step === "open";

    return {
      overline: receipt ? "Acknowledge receipt" : "Acknowledge return",
      title: receipt ? "Do you have this machine?" : "Did you hand this back?",
      who: "Priya Ramesh, Inside Sales, Bengaluru HQ. Signed in with SSO OAuth.",
      slice: receipt
        ? "One movement awaiting your acknowledgement: the handover recorded against you at Bengaluru HQ. As at 23 August 2026, 09:40 IST."
        : "One movement awaiting your acknowledgement: the return recorded against you at Bengaluru HQ. As at 23 August 2026, 09:40 IST.",

      isReceipt: receipt && open,
      isReturn: !receipt && open,
      isDone: done,
      isFlagged: flagged,
      isLoaner: loaner,
      isPermanent: receipt && !loaner,

      serial: loaner ? "C1MXR4KQ7P" : "C1MXR4KQ7P",
      tag: "NSO-BLR-05128",
      handedOver: "23 August 2026, 09:15 IST, by Anitha Raghavan, IT desk, Bengaluru HQ",
      movementBadge: loaner ? "Loan movement, 23 August 2026" : "Permanent issue movement, 23 August 2026",

      terms: loaner ? [
        { head: "Company data stays on company kit", body: "Work data lives in Google Workspace and the approved tools. Do not copy it to personal storage or a personal machine." },
        { head: "Disk encryption stays on", body: "FileVault is enabled at handover. Leaving it on is the condition under which a lost machine is a lost machine and not a data incident." },
        { head: "Report a fault or a loss the same day", body: "Report it on the fault screen. Reporting early is what keeps a repair inside coverage." },
        { head: "When you return it", body: "Hand it to the IT desk with the adapter. It moves to 0190 Pending inspection, the desk checks it and wipes it, and the wipe is recorded against the asset with the operator and the timestamp." },
        { head: "This is a loan, so it comes back", body: "Return it by 14 September 2026, or ask the IT desk to extend the loan before that date. An extension is a new movement row, not an edit to this one." }
      ] : [
        { head: "Company data stays on company kit", body: "Work data lives in Google Workspace and the approved tools. Do not copy it to personal storage or a personal machine." },
        { head: "Disk encryption stays on", body: "FileVault is enabled at handover. Leaving it on is the condition under which a lost machine is a lost machine and not a data incident." },
        { head: "Report a fault or a loss the same day", body: "Report it on the fault screen. Reporting early is what keeps a repair inside coverage." },
        { head: "When you return it", body: "At offboarding, or when it is replaced, hand it to the IT desk with the adapter. It moves to 0190 Pending inspection, the desk checks it and wipes it, and the wipe is recorded against the asset with the operator and the timestamp." }
      ],

      confirm: () => this.setState({ step: "done" }),
      mismatch: () => this.setState({ step: "flagged" }),

      doneTitle: receipt ? "Receipt acknowledged" : "Return acknowledged",
      doneBody: receipt
        ? "Your confirmation is on the record against the handover movement. The IT desk needs nothing further from you."
        : "Your confirmation is on the record against the return movement. The IT desk inspects and wipes the machine next.",
      doneEvent: receipt ? "Receipt acknowledged by holder" : "Return acknowledged by holder",
      doneAgainst: receipt
        ? (loaner ? "Loan movement of 23 August 2026, asset serial C1MXR4KQ7P, request REQ-2026-00417" : "Permanent issue movement of 23 August 2026, asset serial C1MXR4KQ7P, request REQ-2026-00417")
        : "Return movement of 23 August 2026, asset serial 7XQ4RD3",
      doneState: receipt
        ? "The asset was already in 0120 Issued to person from the movement itself."
        : "The asset was already in 0190 Pending inspection from the movement itself.",

      defs: [
        { term: "Acknowledgement event", definition: "An appended event against a movement, carrying who confirmed it and when. It is evidence that a human corroborated a movement that already happened. It changes no state and it is never deleted." },
        { term: "Separation of duties", definition: "The approver and the executor of a handover are never the only people who confirm it happened. On this screen the manager approved, the IT desk executed, and the holder acknowledges." },
        { term: "Movement", definition: "A row in the append-only movement log recording an asset changing hands or state, with its kind, its actors and its timestamp. Corrections are superseding rows, never edits." },
        { term: "Movement kind", definition: "The reason recorded on the movement row. A loan movement and a permanent issue movement both land in 0120 Issued to person, so the kind is what tells them apart, and a loan's return by date lives on that same row." },
        { term: "0120 Issued to person", definition: "Custody flow 01, state 20. The asset is held by a live person." },
        { term: "0190 Pending inspection", definition: "Custody flow 01, state 90. Returned and awaiting check and wipe. Waiting for inspection is waiting, not an issue, so it is grey with its word." },
        { term: "0260 Issued", definition: "Request flow 02, state 60. The request has been fulfilled and the asset has been handed over. The acknowledgement does not change it." },
        { term: "Acknowledgement pending", definition: "No acknowledgement event exists against this movement yet. Waiting on a person is not an issue, so it is grey with its word. No age or count is derived for it, because the work has not happened." },
        { term: "Serial mismatch", definition: "The holder states the machine in their hands is not the one on the record. That is a real error in the register and somebody has to correct it, so it carries red. It appends a refusal event and changes no state: the record stands until the IT desk appends a correcting movement." },
        { term: "Return by date", definition: "The date a loaned asset is due back, held on the loan movement row rather than on the asset, because one asset can be loaned many times with different dates. An extension is a new movement row." },
        { term: "Wipe record", definition: "The data-gate step after inspection, recorded against the asset with the operator and the timestamp. It belongs to the disposal and data gate flow 05, whose state integers are set in the LLD, so no code is printed on this screen." },
        { term: "Slice", definition: "The records this screen reads: the one movement awaiting this person's acknowledgement, at the stated as-at date." }
      ],
      defsNotes: "Red on this screen marks one thing only: a serial mismatch, which is a register error somebody has to correct. Acknowledgement pending, 0190 Pending inspection and a late return already recorded on the movement are grey with their word, because waiting and facts are not issues. No fleet total appears here: this is one movement.",
      defsSources: "Append-only movement log, request REQ-2026-00417, coverage contract, and handover policy version 4 effective 1 April 2026. Read at 23 August 2026, 09:40 IST."
    };
  }
}

export default S5AcknowledgeReceiptOrReturn
