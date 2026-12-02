// GENERATED from "S6 Request Tracker.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S6 Request Tracker"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Badge, Button, Card, DefinitionsPanel, Icon, Input, Logo, Select, ThemeToggle
import './S6RequestTracker.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultTheme": "light"
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1280,"height":900}

class S6RequestTracker extends DCLogic {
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
          <div style={{"fontFamily":"var(--font-brand)","background":"var(--surface-sunken)","color":"var(--text-body)","minHeight":"100vh","padding":"var(--space-2xl) var(--space-lg) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","textWrap":"pretty"}}>
            {"\n\n  "}
            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)","alignItems":"flex-start","justifyContent":"space-between"}}>
              {"\n    "}
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","maxWidth":"76ch","minWidth":"0"}}>
                {"\n      "}
                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                  {"NorthstarOps IT assets, S6"}
                </span>
                {"\n      "}
                <h1 style={{"margin":"0","font":"var(--type-h2)","color":"var(--text-heading)"}}>
                  {"Request tracker, one request"}
                </h1>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                  {"One request, on a phone. No rail, no tab bar, no home. Somebody arrived from a Slack DM, reads where their request is, and leaves. It serves two readings, a request of my own and a request I raised for somebody else, and it must not assume the first. Eight states are drawn because the differences between them are the whole point of the screen."}
                </p>
                {"\n      "}
                <p className={"ui-num"} style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                  {"Slice: the requests raised by or for Kavya Iyer, plus one request she raised for a joiner, and her reported issue. Visible to her and to IT. As at 23 August 2026, 09:12 IST."}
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
            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xl)","alignItems":"flex-start"}}>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 1 of 8, my own request, in flight"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"Waiting on a person, and it says which one"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Nothing is asked of the requester here, so there is no orange. Waiting is grey: the request is with QualityLead inside her window, which is not an issue."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Your reference, quote this to IT"}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"ui-num"} style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                              {"REQ-2026-00417"}
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} size={"sm"} onClick={R(v," copyRef ")}>
                                {T(v," copyLabel ")}
                              </__DS.Button>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Laptop replacement for Kavya Iyer, Diagnostics Ops, Bengaluru HQ. Raised 17 August 2026."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Where it is right now"}
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"Awaiting manager decision"}
                              </__DS.Badge>
                            </div>
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"0220"}
                            </span>
                            {" manager approval pending, the stored state behind that word"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                            {"Waiting on your manager, QualityLead, since Tuesday 18 August, 14:20 IST."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Stage"}
                              </span>
                              <span>
                                {"Manager decision, stage 2 of 6"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"With"}
                              </span>
                              <span>
                                {"QualityLead, your manager"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Sitting there"}
                              </span>
                              <span className={"ui-num"}>
                                {"5 days, reminder sent 21 August"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Decision due"}
                              </span>
                              <span className={"ui-num"}>
                                {"25 August 2026, 18:00 IST"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What happens next"}>
                        {"\n            "}
                        <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          {"If QualityLead approves, the loaner pool is checked the same day and IT issues from stock in Bengaluru. You do not need to do anything until then."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Stage trail, every stamp kept"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column"}}>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Submitted"}
                              </span>
                              {"\n                  "}
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"17 August 2026, 11:04 IST, by you"}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"3px solid var(--text-muted)","background":"var(--surface-card)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Manager decision"}
                              </span>
                              {"\n                  "}
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Open since 18 August 2026, 14:20 IST, QualityLead"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                                {"Here now"}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Pool check"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Finance decision"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet. Skipped entirely if IT issues from stock"}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Executing"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Issued"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <p className={"ui-num"} style={{"margin":"var(--space-sm) 0 0","font":"var(--type-caption)","color":"var(--text-muted)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"Stored states for these stages, in order: 0210 submitted, 0220 manager approval pending, 0230 pool check, 0240 finance approval pending, 0250 executing, 0260 issued. Security review, 0225, is not in this trail because this request did not need one. A stamp is never removed once written, and a correction arrives as a further row."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Your interim loaner"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Dell Latitude 5440, serial 8KQ2LM3"}
                          </span>
                          {"\n              "}
                          <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Issued 12 August 2026 from the Bengaluru loaner pool to cover you until this request lands."}
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"On loan"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"due back 25 August 2026, inside its window"}
                            </span>
                            {"\n              "}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"0120"}
                            </span>
                            {" issued to person, because you are holding it. A loaner in somebody's hands is never 0140: that is where a loaner sits while nobody holds it. The loan, and this due date, are carried on the movement row that put it in your hands."}
                          </span>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"secondary"}>
                              {"Ask to keep it longer"}
                            </__DS.Button>
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Extending needs one sentence of reason and goes to the pool owner, Jordan Taylor. The serial, the site and the due date are already known."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"No longer need this"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"secondary"}>
                              {"Withdraw this request"}
                            </__DS.Button>
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Withdrawing is yours to do until execution starts. It records as "}
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"0285"}
                            </span>
                            {" cancelled by requester, which is not a rejection, 0280, and is counted as one nowhere."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 2 of 8, raised for somebody else"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"A joiner request, tracked by whoever raised it"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"The joiner has no account yet, so the person watching this is the one who raised it. Both people are named, and the approval chain in play is the raiser's, never the joiner's."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Your reference, quote this to IT"}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"ui-num"} style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                              {"REQ-2026-00431"}
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} size={"sm"} onClick={R(v," copyRef3 ")}>
                                {T(v," copyLabel3 ")}
                              </__DS.Button>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Laptop for a joiner starting on 1 September 2026, at Hyderabad."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Raised by"}
                              </span>
                              <span>
                                {"You, Kavya Iyer, Diagnostics Ops"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"For"}
                              </span>
                              <span>
                                {"Sana Fernandes, lab technician, Lab Ops"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Their site"}
                              </span>
                              <span>
                                {"Hyderabad"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Their start date"}
                              </span>
                              <span className={"ui-num"}>
                                {"1 September 2026"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Company email"}
                              </span>
                              <span>
                                {"Issued on day one"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Tracked by"}
                              </span>
                              <span>
                                {"You. Sana has no account until day one"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-2xs)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"Beneficiary provisional"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"HR record not landed yet"}
                            </span>
                            {"\n              "}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Sana's name, role, site and start date came from the offer record. They become the real person record when the HR feed lands, and the request follows automatically. Grey, not red: a feed that has not run yet is waiting, and waiting is not an issue."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"There is no company address to print yet, so the field says when there will be rather than going missing. IT provisions the mailbox on day one, and this screen never asks you for a personal address because the form does not capture one."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Where it is right now"}
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"Awaiting manager decision"}
                              </__DS.Badge>
                            </div>
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"0220"}
                            </span>
                            {" manager approval pending, the stored state behind that word"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                            {"Waiting on your manager, QualityLead, since Thursday 21 August, 10:05 IST."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Stage"}
                              </span>
                              <span>
                                {"Manager decision, stage 2 of 6"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"With"}
                              </span>
                              <span>
                                {"QualityLead, your manager"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Sitting there"}
                              </span>
                              <span className={"ui-num"}>
                                {"2 days, no reminder due yet"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Decision due"}
                              </span>
                              <span className={"ui-num"}>
                                {"28 August 2026, 18:00 IST"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"It is your chain that approves this, because you raised it. Sana's future manager, Imran Shaikh, is told when the machine is issued and is not an approver on it."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What happens next"}>
                        {"\n            "}
                        <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          {"If QualityLead approves, the Hyderabad pool is checked and a unit is reserved against Sana's start date, so a machine is waiting on her first morning. Nothing is needed from you."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Stage trail, every stamp kept"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column"}}>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Submitted"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"21 August 2026, 10:05 IST, by you for Sana Fernandes"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"3px solid var(--text-muted)","background":"var(--surface-card)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Manager decision"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Open since 21 August 2026, 10:05 IST, QualityLead"}
                              </span>
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                                {"Here now"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Pool check, Hyderabad"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Finance decision"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet. Skipped entirely if a pool unit is free"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Reserved against her start date"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Issued to Sana on day one"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <p className={"ui-num"} style={{"margin":"var(--space-sm) 0 0","font":"var(--type-caption)","color":"var(--text-muted)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"Stored states in order: 0210 submitted, 0220 manager approval pending, 0230 pool check, 0240 finance approval pending, then 0260 issued. Reserving the unit is a custody state on the machine, 0160 reserved for an upcoming hire, not a request state, and it clears to 0120 issued to person on the morning Sana takes it."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"No longer need this"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"secondary"}>
                              {"Withdraw this request"}
                            </__DS.Button>
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Yours to withdraw because you raised it, until execution starts. It records as "}
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"0285"}
                            </span>
                            {" cancelled by requester and is counted as a rejection nowhere."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"If the joiner does not start, withdraw this rather than leaving it to lapse. A withdrawn request says somebody decided; an expired one says nobody did."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 3 of 8, executing"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"Withdraw is refused, and it says why"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Past execution the exit is a return, not a cancellation. The affordance stays visible and states its own refusal rather than disappearing."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Your reference, quote this to IT"}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"ui-num"} style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                              {"REQ-2026-00392"}
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"secondary"} size={"sm"} onClick={R(v," copyRef2 ")}>
                                {T(v," copyLabel2 ")}
                              </__DS.Button>
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Second monitor for Kavya Iyer, Bengaluru HQ. Raised 6 August 2026."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Where it is right now"}
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"success"} dot={R(v," true ")}>
                                {"Approved by everyone"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"PO raised, awaiting delivery"}
                              </__DS.Badge>
                            </div>
                            {"\n              "}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"0270"}
                            </span>
                            {" PO raised. Still open, not an ending: it returns to 0250 executing when the monitor is invoiced and received, and reaches 0260 issued when it is tagged to you."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                            {"With procurement, Sneha Raghavan, since Wednesday 19 August, 10:35 IST."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Next: the vendor confirms a despatch date, then IT tags the monitor to you at Bengaluru HQ. Nothing is needed from you."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Green for the approvals, which are confirmed. Grey for the wait on the vendor, which is not an issue."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Money on this request"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Committed"}
                            </span>
                            {"\n                "}
                            <span className={"ui-num"} style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                              {"₹18,400"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"PO-2026-0338 raised 19 August 2026. "}
                              <a href={"#"}>
                                {"See the PO"}
                              </a>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Actual"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-muted)"}}>
                              {"Nothing yet"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"No invoice has been received, so there is no actual figure to show."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Committed and actual are separate facts and are never added together. As at 23 August 2026, 09:12 IST."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Stage trail, every stamp kept"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column"}}>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Submitted"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"6 August 2026, 09:48 IST, by you"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Manager approved"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"7 August 2026, 16:12 IST, QualityLead"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Pool checked, none free"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"11 August 2026, 12:30 IST, Jordan Taylor, Bengaluru pool"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Finance approved"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"18 August 2026, 15:02 IST, Meera Subramanian"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"3px solid var(--text-success)","background":"var(--surface-card)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Executing, then PO raised"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"0250 executing from 19 August 2026, 09:10 IST, then 0270 PO raised at 10:35 IST, Sneha Raghavan"}
                              </span>
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                                {"Here now"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Issued"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"border":"var(--border-width-thick) solid var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"No longer need this"}
                      </span>
                      {"\n            "}
                      <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Icon name={"lock"} size={"16"} />
                        </div>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Withdraw closed on 19 August"}
                        </span>
                        {"\n            "}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                        {"A purchase order has been placed with the vendor, so this can no longer be cancelled. If you do not want the monitor once it arrives, raise a return instead and IT takes it back into the pool."}
                      </span>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"}>
                          {"Message Sneha about this PO"}
                        </__DS.Button>
                      </div>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 4 of 8, terminal, rejected"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"A refusal that shows the way through"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Not red: a refusal is a decision that was made, not something broken awaiting action. The last part of the policy working is the most important thing on the screen."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Your reference, quote this to IT"}
                          </span>
                          {"\n              "}
                          <span className={"ui-num"} style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                            {"REQ-2026-00311"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Personal 4G dongle for Kavya Iyer, Bengaluru HQ. Raised 21 July 2026."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"border":"var(--border-width-thick) solid var(--text-heading)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Icon name={"do_not_disturb_on"} size={"18"} />
                        </div>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                          {"Not approved"}
                        </span>
                        {"\n            "}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                          {"0280"}
                        </span>
                        {" rejected, reached from 0225 security approval pending"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"Refused by security review, Vikram Desai, on 24 July 2026, 17:20 IST. Closed since then."}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                        {"Somebody looked at this and said no. That is a different fact from a request nobody answered. Dark outline, not red: a rule holding somebody back is the system working."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"How this was decided"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"What was decided"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Refused. No personal mobile broadband device is issued for a desk based role at a site with wired network coverage."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"The rule that decided it"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Connectivity rule 4.2: mobile broadband is issued only for field roles, or where a named site has no wired coverage, or on a lab continuity exception signed by the service line owner."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"The inputs it used"}
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Role"}
                              </span>
                              <span>
                                {"Diagnostics Ops analyst, desk based"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Primary site"}
                              </span>
                              <span>
                                {"Bengaluru HQ, wired coverage present"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Field days logged"}
                              </span>
                              <span className={"ui-num"}>
                                {"0 in the last 90 days"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Exception on file"}
                              </span>
                              <span>
                                {"None"}
                              </span>
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"All four came from records the system already holds. You were not asked for any of them."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Policy version"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"IT policy v4.2, effective 1 April 2026. "}
                              <a href={"#"}>
                                {"Read the version that decided this"}
                              </a>
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"A later version does not reopen a decision already stamped. A new decision needs a new request."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-sm)","background":"var(--surface-inset)","padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                              {"What would change this"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Any one of these three, and the same rule approves it:"}
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","gap":"var(--space-2xs)","font":"var(--type-caption)","color":"var(--text-body)"}}>
                              <span style={{"flex":"0 0 auto","color":"var(--text-faint)"}}>
                                {"1"}
                              </span>
                              <span>
                                {"Your role record shows field days, which happens automatically once your manager marks you on a collection route."}
                              </span>
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","gap":"var(--space-2xs)","font":"var(--type-caption)","color":"var(--text-body)"}}>
                              <span style={{"flex":"0 0 auto","color":"var(--text-faint)"}}>
                                {"2"}
                              </span>
                              <span>
                                {"Your primary site is a location with no wired coverage. Ask IT to correct your site if Bengaluru HQ is wrong."}
                              </span>
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","gap":"var(--space-2xs)","font":"var(--type-caption)","color":"var(--text-body)"}}>
                              <span style={{"flex":"0 0 auto","color":"var(--text-faint)"}}>
                                {"3"}
                              </span>
                              <span>
                                {"A lab continuity exception signed by your service line owner, Ananya Bhat, is on file."}
                              </span>
                            </span>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Button variant={"primary"}>
                                {"Raise a new request with an exception"}
                              </__DS.Button>
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"One choice and one sentence from you. Everything else is carried over from this request."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Stage trail, every stamp kept"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column"}}>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Submitted"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"21 July 2026, 10:02 IST, by you"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Manager approved"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"22 July 2026, 09:15 IST, QualityLead"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-heading)","width":"12px","height":"12px"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Security refused, closed here"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"0225 security approval pending from 22 July, then 0280 rejected on 24 July 2026, 17:20 IST, Vikram Desai"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Pool check, finance and issue were never reached and carry no dates."}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 5 of 8, terminal, cancelled"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"Cancelled is not a rejection"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Different word, different mark, lighter weight. Nobody refused anything: the requester changed their mind and said so."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Your reference, quote this to IT"}
                          </span>
                          {"\n              "}
                          <span className={"ui-num"} style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                            {"REQ-2026-00358"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Docking station for Kavya Iyer, Bengaluru HQ. Raised 3 August 2026."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Icon name={"cancel"} size={"18"} />
                        </div>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Cancelled by requester"}
                        </span>
                        {"\n            "}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                          {"0285"}
                        </span>
                        {" cancelled, which is a different stored state from 0280 rejected and from 0290 expired"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"You withdrew this on 9 August 2026, 11:40 IST, while it was with QualityLead."}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                        {"Your reason, kept as you wrote it: \"Moved to the shared desk setup, no longer need my own dock.\""}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Nobody refused this. It is not counted as a rejection in any report, and QualityLead's decision record is unaffected."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What happens next"}>
                        {"\n            "}
                        <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          {"Nothing. This request is closed and no dock is coming. If you need one later, raise a new request; this one stays in the log exactly as it was."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Stage trail, every stamp kept"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column"}}>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Submitted"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"3 August 2026, 15:26 IST, by you"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"3px solid var(--text-muted)","background":"var(--surface-card)"}} />
                              <span className={"ui-line"} style={{"background":"var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Manager decision, open 6 days"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"4 August 2026, 08:10 IST to 9 August 2026, 11:40 IST, QualityLead, no decision recorded"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"3px solid var(--text-muted)","background":"var(--surface-inset)","width":"12px","height":"12px"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Cancelled by you, closed here"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"9 August 2026, 11:40 IST"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 6 of 8, terminal, expired"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"Nobody acted, and the chasing is shown"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Worse than a refusal and a different fact. The reminder ladder is printed so the death is accounted for rather than silent."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Your reference, quote this to IT"}
                          </span>
                          {"\n              "}
                          <span className={"ui-num"} style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                            {"REQ-2026-00204"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Acrobat Pro seat for Kavya Iyer, Bengaluru HQ. Raised 2 June 2026."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"border":"var(--border-width-thick) dashed var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Icon name={"hourglass_disabled"} size={"18"} />
                        </div>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Expired, nobody decided"}
                        </span>
                        {"\n            "}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                          {"0290"}
                        </span>
                        {" expired, reached only from an approval pending state, here 0220 manager approval pending"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"This ran out of time with QualityLead on 17 June 2026, 00:05 IST, after 15 days awaiting her decision."}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                        {"Expiry is not a refusal and not a cancellation. It means the request was never answered, which is the worse of the three outcomes because nothing was ever weighed."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"It was chased before it was allowed to die"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Only a request sitting at an approval stage can expire, and only after the full reminder ladder has run."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Reminder 1, to QualityLead"}
                              </span>
                              <span className={"ui-num"}>
                                {"5 June 2026, 09:00 IST"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Reminder 2, to QualityLead"}
                              </span>
                              <span className={"ui-num"}>
                                {"9 June 2026, 09:00 IST"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Escalated to her manager"}
                              </span>
                              <span className={"ui-num"}>
                                {"13 June 2026, 09:00 IST"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Final notice to you both"}
                              </span>
                              <span className={"ui-num"}>
                                {"16 June 2026, 09:00 IST"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What happens next"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Nothing moves on its own. Resubmitting sends it back to QualityLead with the clock reset and this history attached, so she can see it lapsed once."}
                          </span>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Button variant={"primary"}>
                              {"Send it back to QualityLead"}
                            </__DS.Button>
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Nothing to fill in. The seat, the site and the approval chain are all carried over."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Stage trail, every stamp kept"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column"}}>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Submitted"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"2 June 2026, 13:41 IST, by you"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"3px solid var(--text-muted)","background":"var(--surface-card)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Manager decision, never made"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Open 2 June 2026, 13:41 IST to 17 June 2026, 00:05 IST, QualityLead"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--text-muted)","width":"12px","height":"12px"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Expired, closed here"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"17 June 2026, 00:05 IST, by the clock and not by a person"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Pool check, finance and issue were never reached and carry no dates."}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 7 of 8, a reported issue"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"A fault you reported, same shape, no reference"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Tracked like a request, but an issue holds no permanent quotable reference, so none is printed. Read only here: this screen changes nothing about it."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The fault you reported"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                            {"MacBook Pro 14, 2024, serial C0000000000"}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Your words, kept as you wrote them: \"Screen flickers and goes black when I move the lid past halfway.\""}
                          </span>
                          {"\n              "}
                          <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Reported 14 August 2026, 09:30 IST, from Bengaluru HQ."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"No reference to quote. An issue has none, and printing one would show you a fact the system does not hold. Quote the serial, or your loaner's serial, when you call IT."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"Where it is right now"}
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex"}}>
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"Awaiting parts"}
                              </__DS.Badge>
                            </div>
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"NEEDS_LIVE_WIRE"}
                            </span>
                            {" repair flow, band 03. The word alias is what you read here. The integers for the repair lifecycle are set in the LLD, and this screen prints no number for them rather than borrowing 0150, which is a custody state and means something else."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                            {"With the vendor, Applewood Service Centre, since Monday 18 August, 11:15 IST."}
                          </span>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Severity"}
                              </span>
                              <span>
                                {"Standard. Below the rung that pages anyone"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"With"}
                              </span>
                              <span>
                                {"Applewood Service Centre, Bengaluru"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Sitting there"}
                              </span>
                              <span className={"ui-num"}>
                                {"5 days, inside the 10 day window"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Display panel expected"}
                              </span>
                              <span className={"ui-num"}>
                                {"27 August 2026"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Grey and not red. A repair waiting on a part inside its window is waiting, and waiting is not an issue."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What happens next"}>
                        {"\n            "}
                        <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          {"The vendor fits the panel when it arrives, IT tests the machine for a day, then you swap the loaner back for your own. Nothing is needed from you."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Stage trail, every stamp kept"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column"}}>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Reported"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"14 August 2026, 09:30 IST, by you"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Triaged"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"14 August 2026, 14:05 IST, Jordan Taylor, IT"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Reproduced on the bench. Loaner issued the same afternoon."}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"background":"var(--text-success)"}} />
                              <span className={"ui-line"} style={{"background":"var(--text-success)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Sent to vendor"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"18 August 2026, 11:15 IST, Applewood Service Centre"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"3px solid var(--text-muted)","background":"var(--surface-card)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Awaiting parts"}
                              </span>
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Since 19 August 2026, 16:40 IST"}
                              </span>
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                                {"Here now"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                              <span className={"ui-line"} style={{"borderLeft":"2px dotted var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px","paddingBottom":"var(--space-md)"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Resolved"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet, so there is no date to show"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"ui-step"}>
                            {"\n                "}
                            <span className={"ui-gut"}>
                              <span className={"ui-dot"} style={{"border":"2px dashed var(--border-default)"}} />
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"font":"var(--type-label)","color":"var(--text-muted)"}}>
                                {"Closed"}
                              </span>
                              <span style={{"font":"var(--type-caption)","color":"var(--text-faint)"}}>
                                {"Not reached yet. Closes when you have your own machine back"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <p style={{"margin":"var(--space-sm) 0 0","font":"var(--type-caption)","color":"var(--text-muted)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"These stages belong to the repair flow, band 03, and their stored integers are NEEDS_LIVE_WIRE, set in the LLD. Only the word alias is shown, because a made up number is the part an engineer copies."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"The loaner issued against this issue"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Dell Latitude 5440, serial 8KQ2LP4"}
                          </span>
                          {"\n              "}
                          <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Issued 14 August 2026 from the Bengaluru loaner pool while your machine is with the vendor."}
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                {"On loan"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"return by 1 September 2026, inside its window"}
                            </span>
                            {"\n              "}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                              {"0120"}
                            </span>
                            {" issued to person, exactly as a permanent machine would be. The state cannot tell a loan from a permanent issue, so nothing tries: the loan and this return by date live on the movement row that handed it to you, and the same unit can be loaned again later with a different date."}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"The return by date moves with the repair. If the vendor slips past 1 September, IT extends it and you are told; you do not have to ask."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div className={"ui-phone"}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"State 8 of 8, draft"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"A draft is not a request"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"No reference, no stage trail, nobody waiting. It exists only for its author and can be deleted without leaving a trace."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div className={"ui-frame ui-frame--draft"}>
                  {"\n        "}
                  <div className={"ui-brandbar"}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <div className={"ui-body"}>
                    {"\n\n          "}
                    <div style={{"border":"var(--border-width-thick) dashed var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Icon name={"draft"} size={"18"} />
                        </div>
                        {"\n              "}
                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                          {"Draft, not submitted"}
                        </span>
                        {"\n            "}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        <span className={"ui-num"} style={{"fontWeight":"var(--font-weight-semibold)","color":"var(--text-heading)"}}>
                          {"0205"}
                        </span>
                        {" draft. It is a state in the request flow, but it is not a request: submitting moves it to 0210 and issues the reference."}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"No reference yet. A reference is issued when you submit, because until then there is nothing for IT to track."}
                      </span>
                      {"\n            "}
                      <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Saved 20 August 2026, 18:52 IST. Only you can see this. QualityLead has not been told, and it appears in no queue and no report."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What the system already knows"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"You"}
                              </span>
                              <span>
                                {"Kavya Iyer, Diagnostics Ops"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Site"}
                              </span>
                              <span>
                                {"Bengaluru HQ"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Approver"}
                              </span>
                              <span>
                                {"QualityLead, your manager"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Current laptop"}
                              </span>
                              <span>
                                {"MacBook Pro 14, 2024, serial C0000000000"}
                              </span>
                            </span>
                            {"\n                "}
                            <span className={"ui-kv"}>
                              <span>
                                {"Coverage"}
                              </span>
                              <span className={"ui-num"}>
                                {"In coverage to 11 February 2027"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"None of this is a field. It is printed so you can see what QualityLead will see."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What only you can tell us"}>
                        {"\n            "}
                        <div className={"ui-stack"}>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Select label={"What you need"} value={"dock"} {...DcProps(R(v," needProps "))} />
                          </div>
                          {"\n              "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.Input label={"Why, in one sentence"} multiline={R(v," true ")} rows={"3"} value={"Running two monitors for slide review and my laptop only drives one."} />
                          </div>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Two answers, and both are genuinely new. Nothing else is asked."}
                          </span>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className={"ui-stack"}>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"primary"} size={"lg"}>
                          {"Submit to QualityLead"}
                        </__DS.Button>
                      </div>
                      {"\n            "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Button variant={"secondary"}>
                          {"Delete this draft"}
                        </__DS.Button>
                      </div>
                      {"\n            "}
                      <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                        {"Deleting a draft removes it outright. There is nothing to keep: it was never a request, so it leaves no row in the movement log and counts in no funnel."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n  "}
            </div>
            {"\n\n  "}
            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-2xl)"}}>
              {"\n    "}
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                {"\n      "}
                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                  {"The four terminal outcomes, plus the two things that are not requests"}
                </span>
                {"\n      "}
                <h2 style={{"margin":"0","font":"var(--type-h3)","color":"var(--text-heading)"}}>
                  {"Four endings, four treatments"}
                </h2>
                {"\n      "}
                <p style={{"margin":"0","maxWidth":"92ch","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                  {"None of the four shares a colour, a word or a mark with another. Red appears nowhere among them, because none of them is something that needs acting on: three are settled and one is closed. Red in this product marks an issue."}
                </p>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"stretch"}}>
                {"\n      "}
                <div style={{"flex":"1 1 210px","minWidth":"0","border":"1px solid var(--text-success)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","boxShadow":"var(--shadow-sm)"}}>
                  {"\n        "}
                  <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Icon name={"check_circle"} size={"16"} />
                    </div>
                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-success)"}}>
                      {"Issued"}
                    </span>
                  </span>
                  {"\n        "}
                  <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                    {"0260 issued. The person has the thing and the movement log says so. Solid green tick. PO raised, 0270, is not an ending: it is still open and returns to 0250 executing on delivery."}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"flex":"1 1 210px","minWidth":"0","border":"var(--border-width-thick) solid var(--text-heading)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","boxShadow":"var(--shadow-sm)"}}>
                  {"\n        "}
                  <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Icon name={"do_not_disturb_on"} size={"16"} />
                    </div>
                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                      {"Not approved"}
                    </span>
                  </span>
                  {"\n        "}
                  <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                    {"0280 rejected. Somebody weighed it and said no, with the rule and the working attached. Heavy dark outline, bar mark, never red."}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"flex":"1 1 210px","minWidth":"0","border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                  {"\n        "}
                  <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Icon name={"cancel"} size={"16"} />
                    </div>
                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Cancelled by requester"}
                    </span>
                  </span>
                  {"\n        "}
                  <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                    {"0285 cancelled. The requester no longer needed it. Never counted as a rejection, or the rejection rate would measure changed minds too."}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"flex":"1 1 210px","minWidth":"0","border":"var(--border-width-thick) dashed var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                  {"\n        "}
                  <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Icon name={"hourglass_disabled"} size={"16"} />
                    </div>
                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Expired, nobody decided"}
                    </span>
                  </span>
                  {"\n        "}
                  <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                    {"0290 expired. Fires only from 0220, 0225 or 0240, and only after the reminder ladder has chased. Dashed everything, because nothing was ever settled."}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"flex":"1 1 210px","minWidth":"0","border":"1px dashed var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                  {"\n        "}
                  <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Icon name={"draft"} size={"16"} />
                    </div>
                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Draft, not a request"}
                    </span>
                  </span>
                  {"\n        "}
                  <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                    {"0205 draft. Not a fifth ending. It never entered the process, holds no reference, and deleting it leaves no trace."}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"flex":"1 1 210px","minWidth":"0","border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","boxShadow":"var(--shadow-sm)"}}>
                  {"\n        "}
                  <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Icon name={"build_circle"} size={"16"} />
                    </div>
                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-muted)"}}>
                      {"Reported issue, not a request"}
                    </span>
                  </span>
                  {"\n        "}
                  <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                    {"Its own ladder in band 03: triaged, awaiting parts, with vendor, resolved, closed, integers NEEDS_LIVE_WIRE. No quotable reference, because the system holds none."}
                  </span>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n  "}
            </div>
            {"\n\n  "}
            <div className="sc-host-x" style={{ display: "contents" }}>
              <__DS.DefinitionsPanel title={"Definitions, formulas and sources"} {...DcProps(R(v," definitions "))} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  state = { copied: false, copied2: false, copied3: false };

  copy(ref, key) {
    try { navigator.clipboard.writeText(ref); } catch (e) {}
    this.setState({ [key]: true });
    clearTimeout(this["t_" + key]);
    this["t_" + key] = setTimeout(() => this.setState({ [key]: false }), 1800);
  }

  renderVals() {
    return {
      copyRef: () => this.copy("REQ-2026-00417", "copied"),
      copyRef2: () => this.copy("REQ-2026-00392", "copied2"),
      copyRef3: () => this.copy("REQ-2026-00431", "copied3"),
      copyLabel: this.state.copied ? "Copied" : "Copy",
      copyLabel2: this.state.copied2 ? "Copied" : "Copy",
      copyLabel3: this.state.copied3 ? "Copied" : "Copy",
      needProps: {
        options: [
          { value: "dock", label: "Docking station, dual monitor" },
          { value: "monitor", label: "Monitor, 24 inch" },
          { value: "headset", label: "Headset" },
          { value: "licence", label: "Software access" }
        ]
      },
      definitions: {
        items: [
          { term: "Status is three facts, never one", definition: "Where it is, who it is with, and since when. A bare word like pending is the reason people phone IT, so it is never shown alone." },
          { term: "Not reached yet", definition: "A stage with no stamp is drawn dashed and says it has no date. It is never given a guessed date or a greyed out fake one, and a stage the request will skip says so." },
          { term: "Waiting is not an issue", definition: "Awaiting a manager, awaiting parts, on loan inside its window: all grey with their word alias. A request or a repair sitting inside its window is working as designed, so it is never red." },
          { term: "Raised by, and for whom", definition: "A request has a raiser and a beneficiary, and they are not always the same person. A joiner has no account until day one, so the request is tracked by whoever raised it, usually the hiring manager or the IT manager. Both names are printed on the card so neither reading is assumed." },
          { term: "Beneficiary provisional", definition: "The person a request is for exists only as an offer record, because the HR feed has not yet landed their real person record. Their name, role, site and start date are read from the offer and become the real record when the feed runs. Grey, not red: a feed that has not run yet is waiting." },
          { term: "Whose chain approves", definition: "The raiser's, always. A joiner request goes to the raiser's manager, because the joiner has no manager relationship in the system yet. The joiner's future manager is told when the machine is issued and is never an approver on it." },
          { term: "Withdraw", definition: "Available to the requester until execution starts, then refused in place with the reason stated. It records as cancelled by requester, which is excluded from rejection counts everywhere. Without it, the only exit from an unwanted request is a rejection nobody actually intended." },
          { term: "Expired", definition: "Fires only from an approval pending stage, and only after the reminder ladder has run to its final notice. Distinct from rejected, which means somebody decided, and from cancelled, which means the requester withdrew." },
          { term: "Reminder ladder", definition: "Reminder at day 3, reminder at day 7, escalation to the approver's manager at day 11, final notice at day 14, expiry at day 15. A request is chased before it is allowed to die." },
          { term: "Policy working", definition: "Five parts: what was decided, the rule that decided it, the inputs it used, the policy version with its effective date, and what would change it. The stamped version governs; a later policy version does not reopen a closed decision." },
          { term: "Reported issue", definition: "A fault on an asset, reported by its holder. It has its own state ladder: triaged, awaiting parts, with vendor, resolved, closed. It is tracked in the same shape as a request and it is read only on this screen." },
          { term: "Why an issue has no reference", definition: "Permanent quotable references belong to requests. An issue holds none, so none is printed: inventing one would show a fact the system does not hold. Quote the asset serial instead." },
          { term: "Severity", definition: "The rung that decides whether an issue pages anyone. Standard sits below that rung. Red would only appear on an issue at a severity that needs attention, or one past its repair window." },
          { term: "State alias", definition: "States are stored as integers with editable word aliases. The human reads the alias, and the alias always travels with the colour and the mark. Corrections arrive as superseding rows; the movement log is append only and is never deleted." },
          { term: "State code shape, xxyy", definition: "Every stored state is four digits. xx names the place the state lives in, yy names the state inside that place, so the same yy in a different place is a different state and the code says which. A bare two digit state is never printed on this screen.", formula: "state code = place (xx) followed by state within that place (yy)" },
          { term: "The places", definition: "01 custody, 02 request, 03 repair, 04 transfer, 05 disposal and data gate, 06 reconciliation drive. A state never borrows a code from another place." },
          { term: "The request states, place 02", definition: "0205 draft, 0210 submitted, 0220 manager approval pending, 0225 security approval pending, 0230 pool check, 0240 finance approval pending, 0250 executing, 0260 issued, 0270 PO raised, 0280 rejected, 0285 cancelled, 0290 expired. Four of these are terminal: 0260, 0280, 0285 and 0290. 0270 is not, and 0205 is not a request at all." },
          { term: "0120 Issued to person", definition: "A custody state, place 01. Both loaners on this screen sit in it, because somebody is holding them. A loan and a permanent issue land in the same state, so the state alone cannot tell them apart and nothing tries." },
          { term: "Why a loaner is never 0140", definition: "0140 loaner pool is where a loaner sits while nobody holds it. Nothing person held is ever in 0140, so a view of overdue loaners that keys on 0140 returns no rows for ever and reads as an empty pool rather than a broken query. The loan is marked by the movement kind on the row that moved the asset into 0120, and the return by date lives on that same row, because one machine can be loaned many times with different dates." },
          { term: "0160 Reserved for an upcoming hire", definition: "A custody state, place 01. It holds a unit against a joiner's start date and clears to 0120 issued to person on the morning they take it. Reserving is a movement on the machine, not a state of the request." },
          { term: "NEEDS_LIVE_WIRE", definition: "Written wherever a stored code would naturally appear but the integers for that flow are not yet assigned. The repair lifecycle, band 03, is one: its word aliases are shown and no number is printed, because borrowing 0150 would print a custody state that means something else, and a made up integer is the part an engineer copies." },
          { term: "Company email on a provisional person", definition: "Printed as a field with a stated reason where the address would go, because the mailbox is issued on day one. Not omitted, because a missing field reads as an oversight and the reader cannot tell whether IT already holds an address. Not invented, and never asked for: the form does not capture a personal address. This is the same treatment an unreached stage gets when it says it has no date." },
          { term: "Committed and actual", definition: "Committed is a purchase order raised and not yet invoiced. Actual is invoiced and matched. Separate lines, never summed. Held as integer paise and shown as rupees with the symbol on every figure. Every figure links to its evidence, here the purchase order." },
          { term: "Why no navigation", definition: "The requester arrived from a Slack DM to read one thing. A rail or a tab bar would imply somewhere else to go, and there is not." }
        ],
        notes: "This screen carries no chart, so no chart title, legend or source line is due, and it offers no export. It writes nothing about the reported issue: the repair is progressed by IT and the vendor, not from here. Red appears nowhere on this screen, and that is deliberate: nothing drawn here is a breach, an overdue clock or a fault at a severity that needs attention. The refusal, the cancellation and the expiry are all decisions or closures, so they carry dark outline, dashed outline and grey with their words instead.",
        sources: "Stage stamps and the reminder ladder from the request movement log. Issue stamps from the issue movement log. Approval chain, role and site from SSO OAuth and the HRMS people feed. Loaner serials and return by dates from the loaner pool ledger. Committed figure from PO-2026-0338. Coverage dates from the warranty register."
      }
    };
  }
}

export default S6RequestTracker
