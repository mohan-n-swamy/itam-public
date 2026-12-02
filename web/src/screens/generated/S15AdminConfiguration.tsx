// GENERATED from "S15 Admin Configuration.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S15 Admin Configuration"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Card, DefinitionsPanel, Input, Logo, NavRail, ThemeToggle, TopBar
import './S15AdminConfiguration.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1440,"height":4200}

class S15AdminConfiguration extends DCLogic {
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
                  {"NorthstarOps IT assets, S15, governance"}
                </span>
                {"\n      "}
                <h1 style={{"margin":"0","font":"var(--type-h1)","color":"var(--text-heading)"}}>
                  {"Admin configuration"}
                </h1>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-body)","color":"var(--text-body)"}}>
                  {T(v," intro ")}
                </p>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                  {T(v," asAt ")}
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
                    <__DS.Input icon={"search"} placeholder={"Search a dial, a class, a designation or a retention class"} aria-label={"Search the dials"} {...DcProps(R(v," searchProps "))} />
                  </div>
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
                      {"IT lead, sysadmin role, signed in with SSO OAuth"}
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
                    <__DS.TopBar title={"Admin configuration"} subtitle={R(v," asAt ")} {...DcProps(R(v," topBarProps "))} />
                  </div>
                  {"\n\n        "}
                  <div style={{"flex":"1 1 auto","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xl)"}}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Publishing a change and changing the enforced rule are one action"} subtitle={R(v," oneActSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px solid var(--border-accent)","borderRadius":"var(--radius-md)","background":"var(--surface-accent-soft)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," oneActPill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 560px","minWidth":"520px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                              {"\n                  "}
                              <span className={"s15-lbl"}>
                                {T(v," oneActTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"}>
                                {T(v," oneActBody ")}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"s15-note"}>
                            {T(v," auditNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Unset dials"} subtitle={R(v," unsetSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div className={"s15-cap"}>
                            {T(v," unsetWhy ")}
                          </div>
                          {"\n              "}
                          {Arr(R(v," unset ")).map((__it, __i) => { const v14 = { ...v, "u": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                                {"\n                  "}
                                <span style={{"flex":"0 0 auto"}}>
                                  {T(v14," u.pill ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"1 1 460px","minWidth":"440px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s15-lbl"}>
                                    {T(v14," u.dial ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v14," u.question ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v14," u.consequence ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 220px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Waiting on"}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-lbl"}>
                                    {T(v14," u.owner ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v14," u.since ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"The loaner dials, which are three numbers and never one"} subtitle={R(v," loanerSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div className={"s15-cap"}>
                            {T(v," loanerWhy ")}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            {Arr(R(v," loanerDials ")).map((__it, __i) => { const v15 = { ...v, "d": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div className={"s15-dial"} style={{"flex":"1 1 320px","minWidth":"300px"}}>
                                  {"\n                    "}
                                  <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {T(v15," d.which ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s15-lbl"}>
                                      {T(v15," d.name ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                                    {"\n                      "}
                                    <span className={"s15-num"} style={{"font":"var(--type-h2)","color":"var(--text-heading)"}}>
                                      {T(v15," d.value ")}
                                    </span>
                                    {"\n                      "}
                                    <span>
                                      {T(v15," d.edit ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v15," d.means ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-hist"}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Change history"}
                                    </span>
                                    {"\n                      "}
                                    {Arr(R(v15," d.history ")).map((__it, __i) => { const v19 = { ...v15, "h": __it, $index: __i }; return (
                                      <React.Fragment key={__i}>
                                        {"\n                        "}
                                        <span className={"s15-cap"}>
                                          {T(v19," h ")}
                                        </span>
                                        {"\n                      "}
                                      </React.Fragment>
                                    ) })}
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
                          <div className={"s15-note"}>
                            {T(v," loanerNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Depreciation, three dials, all set, all editable here"} subtitle={R(v," deprSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            {Arr(R(v," deprDials ")).map((__it, __i) => { const v15 = { ...v, "d": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div className={"s15-dial"} style={{"flex":"1 1 320px","minWidth":"300px"}}>
                                  {"\n                    "}
                                  <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {T(v15," d.which ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s15-lbl"}>
                                      {T(v15," d.name ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                                    {"\n                      "}
                                    {Arr(R(v15," d.values ")).map((__it, __i) => { const v19 = { ...v15, "v": __it, $index: __i }; return (
                                      <React.Fragment key={__i}>
                                        {"\n                        "}
                                        <span style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","alignItems":"baseline"}}>
                                          {"\n                          "}
                                          <span className={"s15-lbl s15-num"} style={{"flex":"1 1 auto"}}>
                                            {T(v19," v.k ")}
                                          </span>
                                          {"\n                          "}
                                          <span className={"s15-lbl s15-num"}>
                                            {T(v19," v.v ")}
                                          </span>
                                          {"\n                        "}
                                        </span>
                                        {"\n                      "}
                                      </React.Fragment>
                                    ) })}
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span>
                                    {T(v15," d.edit ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v15," d.means ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-hist"}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Change history"}
                                    </span>
                                    {"\n                      "}
                                    {Arr(R(v15," d.history ")).map((__it, __i) => { const v19 = { ...v15, "h": __it, $index: __i }; return (
                                      <React.Fragment key={__i}>
                                        {"\n                        "}
                                        <span className={"s15-cap"}>
                                          {T(v19," h ")}
                                        </span>
                                        {"\n                      "}
                                      </React.Fragment>
                                    ) })}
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
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," prospectivePill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 560px","minWidth":"520px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                              {"\n                  "}
                              <span className={"s15-lbl"}>
                                {T(v," prospectiveTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"}>
                                {T(v," prospectiveBody ")}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"}>
                                {T(v," prospectiveEffective ")}
                              </span>
                              {"\n                "}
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
                      <__DS.Card title={"End of life, trigger 1a and trigger 1b, two rules with two owners"} subtitle={R(v," eolSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div className={"s15-cap"}>
                            {T(v," eolWhy ")}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","padding":"var(--space-lg)","border":"var(--border-width-thick) solid var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                            {"\n                "}
                            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline"}}>
                              {"\n                  "}
                              <span className={"s15-lbl"} style={{"flex":"1 1 420px","minWidth":"400px"}}>
                                {T(v," t1aTitle ")}
                              </span>
                              {"\n                  "}
                              <span style={{"flex":"0 0 auto"}}>
                                {T(v," t1aOwnerPill ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <span className={"s15-cap"}>
                              {T(v," t1aWhy ")}
                            </span>
                            {"\n                "}
                            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                              {"\n                  "}
                              <span className={"s15-cap"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                                {"Platform"}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"} style={{"flex":"0 0 170px"}}>
                                {"Vendor end of support"}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"} style={{"flex":"1 1 400px","minWidth":"380px"}}>
                                {"Source of the announcement"}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            {Arr(R(v," platforms ")).map((__it, __i) => { const v15 = { ...v, "p": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div className={"s15-row"}>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 280px","minWidth":"260px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span className={"s15-lbl"}>
                                      {T(v15," p.platform ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s15-cap"}>
                                      {T(v15," p.vendor ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"0 0 170px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span className={"s15-lbl s15-num"} style={S(Rs(v15,["color:"," p.colour ",""]))}>
                                      {T(v15," p.date ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s15-cap"}>
                                      {T(v15," p.when ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"} style={{"flex":"1 1 400px","minWidth":"380px"}}>
                                    {T(v15," p.source ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n                "}
                            <div className={"s15-note"}>
                              {T(v," platformNote ")}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","padding":"var(--space-lg)","border":"var(--border-width-thick) solid var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                            {"\n                "}
                            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline"}}>
                              {"\n                  "}
                              <span className={"s15-lbl"} style={{"flex":"1 1 420px","minWidth":"400px"}}>
                                {T(v," t1bTitle ")}
                              </span>
                              {"\n                  "}
                              <span style={{"flex":"0 0 auto"}}>
                                {T(v," t1bOwnerPill ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <span style={{"display":"flex","alignItems":"baseline","gap":"var(--space-sm)"}}>
                              {"\n                  "}
                              <span className={"s15-num"} style={{"font":"var(--type-h2)","color":"var(--text-heading)"}}>
                                {T(v," t1bValue ")}
                              </span>
                              {"\n                  "}
                              <span>
                                {T(v," t1bEdit ")}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"}>
                              {T(v," t1bMeans ")}
                            </span>
                            {"\n                "}
                            <span className={"s15-hist"}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Change history"}
                              </span>
                              {"\n                  "}
                              {Arr(R(v," t1bHistory ")).map((__it, __i) => { const v16 = { ...v, "h": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v16," h ")}
                                  </span>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," noSixthPill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 560px","minWidth":"520px","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n                  "}
                              <span className={"s15-lbl"}>
                                {T(v," noSixthTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"}>
                                {T(v," noSixthWhy ")}
                              </span>
                              {"\n                "}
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
                      <__DS.Card title={"Designation to level mapping"} subtitle={R(v," gradeSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start"}}>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"1 1 560px","minWidth":"520px"}}>
                              {T(v," gradeWhy ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," gradeOwnerPill ")}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                              {"Designation, as stored in hrms"}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"0 0 130px"}}>
                              {"Grade"}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"0 0 200px"}}>
                              {"Platform choice gate"}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"1 1 340px","minWidth":"320px"}}>
                              {"What the gate does with it"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," grades ")).map((__it, __i) => { const v14 = { ...v, "g": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s15-row"}>
                                {"\n                  "}
                                <span className={"s15-lbl"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                                  {T(v14," g.designation ")}
                                </span>
                                {"\n                  "}
                                <span className={"s15-lbl s15-num"} style={{"flex":"0 0 130px"}}>
                                  {T(v14," g.grade ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 200px"}}>
                                  {T(v14," g.pill ")}
                                </span>
                                {"\n                  "}
                                <span className={"s15-cap"} style={{"flex":"1 1 340px","minWidth":"320px"}}>
                                  {T(v14," g.effect ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px solid var(--text-danger)","borderRadius":"var(--radius-md)","background":"var(--surface-danger-soft)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," unmappedPill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 440px","minWidth":"420px","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n                  "}
                              <span className={"s15-lbl"}>
                                {T(v," unmappedTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"}>
                                {T(v," unmappedWhy ")}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," unmappedAction ")}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"s15-note"}>
                            {T(v," gradeNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Reminder cadences and escalation ladders"} subtitle={R(v," cadenceSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"1 1 260px","minWidth":"240px"}}>
                              {"Clock"}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"0 0 170px"}}>
                              {"Reminder cadence"}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"1 1 420px","minWidth":"400px"}}>
                              {"Escalation ladder, and who it reaches at each rung"}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"} style={{"flex":"0 0 120px"}}>
                              {"Edit"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," cadences ")).map((__it, __i) => { const v14 = { ...v, "c": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s15-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 260px","minWidth":"240px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s15-lbl"}>
                                    {T(v14," c.clock ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v14," c.starts ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s15-lbl s15-num"} style={{"flex":"0 0 170px"}}>
                                  {T(v14," c.cadence ")}
                                </span>
                                {"\n                  "}
                                <span className={"s15-cap"} style={{"flex":"1 1 420px","minWidth":"400px"}}>
                                  {T(v14," c.ladder ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 120px"}}>
                                  {T(v14," c.edit ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"The minimum spec bar"} subtitle={R(v," specSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          {Arr(R(v," specBar ")).map((__it, __i) => { const v14 = { ...v, "s": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s15-row"}>
                                {"\n                  "}
                                <span className={"s15-lbl"} style={{"flex":"1 1 260px","minWidth":"240px"}}>
                                  {T(v14," s.dimension ")}
                                </span>
                                {"\n                  "}
                                <span className={"s15-lbl s15-num"} style={{"flex":"0 0 200px"}}>
                                  {T(v14," s.value ")}
                                </span>
                                {"\n                  "}
                                <span className={"s15-cap"} style={{"flex":"1 1 460px","minWidth":"440px"}}>
                                  {T(v14," s.means ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 120px"}}>
                                  {T(v14," s.edit ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s15-note"}>
                            {T(v," specNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Finance vocabulary, retention and cost centres"} subtitle={R(v," vocabSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"s15-lbl"}>
                              {T(v," catTitle ")}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"}>
                              {T(v," catWhy ")}
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)"}}>
                              {"\n                  "}
                              {Arr(R(v," categories ")).map((__it, __i) => { const v16 = { ...v, "c": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                    "}
                                  <span style={{"display":"inline-flex","flexDirection":"column","gap":"1px","padding":"var(--space-2xs) var(--space-sm)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-sm)","background":"var(--surface-inset)"}}>
                                    {"\n                      "}
                                    <span className={"s15-lbl"}>
                                      {T(v16," c.name ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s15-cap s15-num"}>
                                      {T(v16," c.code ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                  "}
                                </React.Fragment>
                              ) })}
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"s15-lbl"}>
                              {T(v," retTitle ")}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"}>
                              {T(v," retWhy ")}
                            </span>
                            {"\n                "}
                            {Arr(R(v," retention ")).map((__it, __i) => { const v15 = { ...v, "r": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div className={"s15-row"}>
                                  {"\n                    "}
                                  <span className={"s15-lbl"} style={{"flex":"1 1 240px","minWidth":"220px"}}>
                                    {T(v15," r.entity ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-lbl s15-num"} style={{"flex":"0 0 190px"}}>
                                    {T(v15," r.period ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"} style={{"flex":"1 1 480px","minWidth":"460px"}}>
                                    {T(v15," r.basis ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"0 0 120px"}}>
                                    {T(v15," r.edit ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span className={"s15-lbl"}>
                              {T(v," ccTitle ")}
                            </span>
                            {"\n                "}
                            <span className={"s15-cap"}>
                              {T(v," ccWhy ")}
                            </span>
                            {"\n                "}
                            {Arr(R(v," costCentres ")).map((__it, __i) => { const v15 = { ...v, "c": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div className={"s15-row"}>
                                  {"\n                    "}
                                  <span className={"s15-lbl"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                                    {T(v15," c.from ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"} style={{"flex":"0 0 60px","textAlign":"center"}}>
                                    {"maps to"}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-lbl s15-num"} style={{"flex":"0 0 220px"}}>
                                    {T(v15," c.to ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"} style={{"flex":"1 1 380px","minWidth":"360px"}}>
                                    {T(v15," c.note ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Two absences, rendered as absences"} subtitle={R(v," absenceSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          {Arr(R(v," absences ")).map((__it, __i) => { const v14 = { ...v, "a": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                                {"\n                  "}
                                <span style={{"flex":"0 0 auto"}}>
                                  {T(v14," a.pill ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"1 1 620px","minWidth":"580px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s15-lbl"}>
                                    {T(v14," a.title ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s15-cap"}>
                                    {T(v14," a.why ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Integration staleness limits"} subtitle={R(v," mirrorSub ")}>
                        {"\n            "}
                        <div className={"s15-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," mirrorPill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 560px","minWidth":"520px","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n                  "}
                              <span className={"s15-lbl"}>
                                {T(v," mirrorTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s15-cap"}>
                                {T(v," mirrorWhy ")}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," mirrorAction ")}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," mirrors ")).map((__it, __i) => { const v14 = { ...v, "m": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s15-row"}>
                                {"\n                  "}
                                <span className={"s15-lbl"} style={{"flex":"1 1 300px","minWidth":"280px"}}>
                                  {T(v14," m.system ")}
                                </span>
                                {"\n                  "}
                                <span className={"s15-lbl s15-num"} style={{"flex":"0 0 170px"}}>
                                  {T(v14," m.limit ")}
                                </span>
                                {"\n                  "}
                                <span className={"s15-cap"} style={{"flex":"1 1 440px","minWidth":"420px"}}>
                                  {T(v14," m.note ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.DefinitionsPanel title={"Definitions, formulas and sources"} items={R(v," definitions ")} />
                    </div>
                    {"\n\n          "}
                    <span className={"s15-cap"}>
                      {T(v," footer ")}
                    </span>
                    {"\n\n        "}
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

  pill(word, kind) {
    const Icon = this.ns().Icon;
    const map = {
      waiting: { icon: "hourglass_top", colour: "var(--text-muted)", bg: "var(--surface-inset)", border: "var(--border-default)" },
      ok: { icon: "check_circle", colour: "var(--text-success)", bg: "var(--surface-success-soft)", border: "var(--text-success)" },
      issue: { icon: "error", colour: "var(--text-danger)", bg: "var(--surface-danger-soft)", border: "var(--text-danger)" },
      refused: { icon: "block", colour: "var(--text-heading)", bg: "transparent", border: "var(--border-strong)" },
      absent: { icon: "remove", colour: "var(--text-muted)", bg: "transparent", border: "var(--border-default)" },
      mirror: { icon: "visibility", colour: "var(--text-muted)", bg: "transparent", border: "var(--border-strong)" },
      owner: { icon: "person", colour: "var(--text-heading)", bg: "transparent", border: "var(--border-strong)" },
      set: { icon: "tune", colour: "var(--text-accent)", bg: "var(--surface-accent-soft)", border: "var(--border-accent)" },
      neutral: { icon: "info", colour: "var(--text-muted)", bg: "transparent", border: "var(--border-default)" }
    };
    const s = map[kind] || map.neutral;
    return this.el("span", {
      style: { display: "inline-flex", alignItems: "center", gap: "var(--space-2xs)", font: "var(--type-label)", color: s.colour, background: s.bg, border: "1px solid " + s.border, borderRadius: "var(--radius-pill)", padding: "3px var(--space-sm)", maxWidth: "100%" }
    },
      Icon ? this.el(Icon, { key: "i", name: s.icon, size: 14 }) : null,
      this.el("span", { key: "w" }, word)
    );
  }

  btn(label, variant, disabledReason) {
    const Button = this.ns().Button;
    const inner = Button
      ? this.el(Button, { variant: variant, size: "sm", disabled: !!disabledReason }, label)
      : this.el("span", { style: { font: "var(--type-label)", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-sm)", padding: "4px var(--space-sm)", color: "var(--text-heading)" } }, label);
    if (!disabledReason) return inner;
    return this.el("span", { style: { display: "inline-flex", flexDirection: "column", gap: 2, maxWidth: 300 } },
      this.el("span", { key: "b" }, inner),
      this.el("span", { key: "r", style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, disabledReason)
    );
  }

  redBadge(text) {
    return this.el("span", { className: "ui-badge ui-badge--dot", style: { color: "var(--text-danger)", background: "var(--surface-danger-soft)", marginLeft: "auto", flex: "0 0 auto" } }, text);
  }

  degradedLabel() {
    return this.el("span", { style: { display: "flex", flexDirection: "column", gap: 1, minWidth: 0 } },
      this.el("span", { key: "a" }, "Integrations and sync health"),
      this.el("span", { key: "b", style: { display: "flex", alignItems: "center", gap: "var(--space-3xs)", font: "var(--type-caption)", color: "var(--text-danger)" } },
        this.el("span", { key: "d", style: { width: 9, height: 9, borderRadius: "50%", border: "2px solid var(--text-danger)", flex: "0 0 auto" } }),
        this.el("span", { key: "t" }, "Degraded: hrms employee master, no success in 19 hours")
      )
    );
  }

  groups() {
    return [
      { label: "Today", items: [
        { id: "exceptions", icon: "warning", label: "Exception queues" },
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

  renderVals() {
    const railStyle = { border: "none", background: "transparent" };
    const heading = "var(--text-heading)";
    const muted = "var(--text-muted)";

    return {
      navMain: { groups: this.groups(), active: null, style: railStyle },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], active: "admin", style: railStyle },
      topBarProps: { actions: [], style: { flexWrap: "wrap", height: "auto", paddingTop: "var(--space-md)", paddingBottom: "var(--space-md)" } },
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },

      intro: "Policy dials only. This screen writes no business record: it holds no asset, opens no request, and moves nothing between people. What it changes is the rule every other screen then enforces, which is why every dial on it carries an owner, an effective date and its own change history.",
      asAt: "Policy version 4, published 12 June 2026 by Rohit Menon. As at 23 August 2026, 12:05 IST. 2 dials are unset and are waiting on a decision.",

      oneActSub: "The single behaviour this whole screen is built around.",
      oneActPill: this.pill("One action, never two", "set"),
      oneActTitle: "Publishing a policy change and changing the enforced rule are the same act",
      oneActBody: "There is no publish-then-apply here, and no draft that sits alongside a live rule waiting for somebody to remember to switch it on. Saving a dial publishes a new effective-dated policy version and repoints the engine at it in one write. A published page that has drifted from the engine is worse than no page at all: it teaches a rule out loud, people plan against it, and then the system refuses them for a reason nothing on screen explains. Every save on this surface names the version it creates and the date from which the engine reads it.",
      auditNote: "Every change here is audited: who changed it, when, and from what to what, shown inline against the dial itself rather than buried in a separate log. A policy dial quietly changed is indistinguishable from a bug, and the debugging cost of that confusion is measured in days. Revert-to-prior-value is itself a superseding write with its own entry, never an undo that erases: the history of a dial only ever grows.",

      unsetSub: "A work queue, not a configuration screen with blanks.",
      unsetWhy: "A dial with no published value has no value. It never renders a plausible default and it is never quietly filled in with the most common answer, because a plausible default is indistinguishable from a decision somebody actually made. When the engine reaches one of these, it refuses to decide rather than falling back, and says which dial it was waiting on. Each row below names the owner and the open question, so the band reads as work outstanding.",
      unset: [
        { pill: this.pill("Unset", "waiting"), dial: "Partial-year attribution", question: "When an asset is bought mid-month, does the first period take a full month of depreciation, a half month, or a day-count proportion from the capitalisation date?", consequence: "Until it is set, the depreciation schedule cannot be computed for any asset in its first period. Those assets appear on the finance screen with the figure omitted and this dial named as the reason, rather than with a guessed number.", owner: "Finance controller", since: "Open since 12 June 2026, 72 days" },
        { pill: this.pill("Unset", "waiting"), dial: "Whether total cost of ownership includes GST", question: "Is GST part of the cost we carry per asset, or is it recovered as input credit and therefore excluded from every cost figure this product prints?", consequence: "Until it is set, no total cost of ownership figure is computed anywhere in the product. Every screen that would show one omits it and names this dial, because a cost that silently includes or excludes 18 percent is the kind of wrong that survives three quarters before anybody notices.", owner: "Finance controller", since: "Open since 12 June 2026, 72 days" }
      ],

      loanerSub: "Three separate numbers, set independently, shown apart.",
      loanerWhy: "Drawing these as one dial is exactly how a substandard loaner quietly becomes somebody's permanent machine. If there is one window, extending it extends everything at once: the general window, the tolerance for an underpowered unit, and the point at which IT stops improvising and buys the right thing. Three numbers mean the second and third can bite while the first is still being extended.",
      loanerDials: [
        { which: "Dial 1 of 3", name: "General loaner window", value: "30 days", edit: this.btn("Edit", "secondary"), means: "How long any loaner may be held before the return clock starts escalating. This is the ordinary case: a correct machine, lent for a correct reason, expected back.", history: ["Changed 12 June 2026 by Rohit Menon, from 21 days to 30 days.", "Changed 3 February 2026 by Rohit Menon, from 30 days to 21 days."] },
        { which: "Dial 2 of 3", name: "Cap on a substandard unit", value: "14 days", edit: this.btn("Edit", "secondary"), means: "The hard cap when the loaner is below the spec bar: 8 GB of memory, or an Intel Mac. It is shorter than the general window on purpose, because the harm here is not that a machine is out, it is that somebody is doing their job on the wrong tool.", history: ["Changed 12 June 2026 by Rohit Menon, from 21 days to 14 days.", "Set 3 February 2026 by Rohit Menon, initial value 21 days."] },
        { which: "Dial 3 of 3", name: "Buy trigger on a substandard loaner", value: "Day 21", edit: this.btn("Edit", "secondary"), means: "The day on which IT stops extending and buys the person the correct SKU instead. It fires on its own, without anybody making a case for it, which is the whole point: the case never gets made, because extending is always the easier thing to do this week.", history: ["Set 12 June 2026 by Rohit Menon, initial value day 21."] }
      ],
      loanerNote: "The three interact and are meant to: a substandard loaner hits its 14-day cap first, and if it is still out on day 21 the buy trigger fires regardless of any extension granted against the general 30-day window. An extension on dial 1 cannot silently postpone dial 3, because they are separate values read by separate rules.",

      deprSub: "All three are set, all three are editable here, and none of them belongs in the unset band.",
      deprDials: [
        { which: "Dial 1 of 3", name: "Method", values: [{ k: "Today", v: "Straight-line" }, { k: "Also implemented", v: "Written-down value" }], edit: this.btn("Change method", "secondary"), means: "Written-down value is built and tested, not planned, so switching is a dial change and never a deploy. A method that needs an engineer is a method finance cannot actually choose.", history: ["Set 12 June 2026 by Rohit Menon, initial value straight-line."] },
        { which: "Dial 2 of 3", name: "Useful life, per class", values: [{ k: "End-user devices", v: "3 years" }, { k: "Servers and networks", v: "6 years" }], edit: this.btn("Edit per class", "secondary"), means: "Set per class rather than globally, because a laptop and a core switch do not wear out on the same schedule and a single number would be wrong for both.", history: ["Changed 12 June 2026 by Rohit Menon, servers and networks from 5 years to 6 years.", "Set 3 February 2026 by Rohit Menon, initial values 3 years and 5 years."] },
        { which: "Dial 3 of 3", name: "Residual salvage", values: [{ k: "Today", v: "5 percent" }, { k: "Accepts", v: "Any percentage, 0 included" }], edit: this.btn("Edit", "secondary"), means: "Zero is a legitimate value and is accepted as one, not treated as an empty field. A dial that refuses zero forces a fictional floor into every schedule.", history: ["Set 12 June 2026 by Rohit Menon, initial value 5 percent."] }
      ],
      prospectivePill: this.pill("Prospective only", "set"),
      prospectiveTitle: "A change to any of the three applies forward, never backward",
      prospectiveBody: "Booked periods keep the value they were booked at. An asset may therefore span two methods across its life, and that is correct rather than a defect to be smoothed over. A mid-life change spreads the remaining book value to the new salvage across the remaining life, rather than cliffing the asset to a new schedule as though it had always been on it, which would put a step change into a closed year and require finance to explain a number that was never wrong.",
      prospectiveEffective: "Effective date on the current version: 12 June 2026. The next change control will carry its own effective date on the face of the change, so the prospective rule is visible on the act itself and not left implied in a policy document nobody opens.",

      eolSub: "Two rules, two owners, shown beside each other and visibly separate.",
      eolWhy: "They are kept apart because merging them lets one owner silently set the other's rule. Security decides when a platform is no longer safe to run. Finance decides when a machine has been carried long enough. Fold them into one end-of-life setting and whoever edits it last has quietly overruled the other, with no trace that a second rule ever existed.",

      t1aTitle: "Trigger 1a, unsupported platform",
      t1aOwnerPill: this.pill("Owned by security", "owner"),
      t1aWhy: "A moving list, never a constant. An announced end-of-support date is recorded here as soon as the vendor announces it and long before it bites, so the replacement wave can be planned against a known date rather than discovered on the morning the patches stop. Dated and versioned like every other dial on this screen.",
      platforms: [
        { platform: "Windows 10", vendor: "Microsoft", date: "14 October 2025", when: "Passed, 10 months ago", colour: heading, source: "Microsoft lifecycle policy page, recorded 8 January 2024 by Priya Rangan, security." },
        { platform: "macOS 12 Monterey", vendor: "Apple", date: "16 September 2025", when: "Passed, 11 months ago", colour: heading, source: "Apple security updates page, inferred from the last dated security release, recorded 2 October 2025 by Priya Rangan, security. Apple publishes no explicit end-of-support date, and this row states that it is inferred rather than announced." },
        { platform: "macOS 13 Ventura", vendor: "Apple", date: "Expected late 2026", when: "Announced, not yet dated", colour: muted, source: "Not yet published by Apple. Recorded as expected from the vendor's own three-year pattern, and carried here without a firm date so the wave can be anticipated without a fabricated one." },
        { platform: "Ubuntu 20.04 LTS", vendor: "Canonical", date: "31 May 2025", when: "Passed, 15 months ago", colour: heading, source: "Canonical LTS release schedule, recorded 8 January 2024 by Priya Rangan, security." },
        { platform: "Windows 11 23H2", vendor: "Microsoft", date: "11 November 2025", when: "Passed, 9 months ago", colour: heading, source: "Microsoft lifecycle policy page, recorded 14 March 2025 by Priya Rangan, security." }
      ],
      platformNote: "Rows are grey, not red. A platform reaching end of support is a dated fact about a vendor, and the machines still running it are a replacement wave to plan rather than a fault somebody committed. Where a vendor has not published a date, the row says so and carries no date rather than inventing a plausible one.",

      t1bTitle: "Trigger 1b, aged out",
      t1bOwnerPill: this.pill("Owned by finance", "owner"),
      t1bValue: "5 years",
      t1bEdit: this.btn("Edit", "secondary"),
      t1bMeans: "Age from capitalisation at which a machine is considered aged out, whatever it is running. This is a separate rule from useful life, and deliberately a different number: useful life decides how the asset is depreciated, aged out decides when it is replaced. A machine can be fully depreciated and still perfectly serviceable.",
      t1bHistory: ["Changed 12 June 2026 by the finance controller, from 4 years to 5 years.", "Set 3 February 2026 by the finance controller, initial value 4 years."],

      noSixthPill: this.pill("No create affordance, by construction", "absent"),
      noSixthTitle: "There is no control anywhere here for creating a sixth trigger code",
      noSixthWhy: "The five triggers are a closed vocabulary. A sixth would break the policy and the state model at the same moment: nothing downstream knows what to do with it, no queue routes it, no report counts it, and the first person to create one would get a code that silently does nothing. Rather than offering a control that leads there, the control does not exist, and this panel says so where a person would otherwise go looking for it.",

      gradeSub: "Versioned like any other dial, and read directly by the platform choice gate.",
      gradeWhy: "It carries the hrms grade exactly as stored, which is 3A and not L3. Rewriting the vendor's own value into a tidier local format is how the mapping silently stops matching the feed: hrms changes a designation, the sync writes 3A, the tidied table holds L3, and the gate stops recognising anybody. The platform choice gate reads grade directly: grade 3 and above may choose Mac or Windows, below grade 3 is resolved for them, and grade NA does not clear the gate at all.",
      gradeOwnerPill: this.pill("Owned by PeopleLead", "owner"),
      grades: [
        { designation: "Senior Engineering Manager", grade: "5A", pill: this.pill("May choose", "ok"), effect: "Grade 5 is at or above 3, so the request offers Mac and Windows and the person picks." },
        { designation: "Engineering Manager", grade: "4A", pill: this.pill("May choose", "ok"), effect: "Grade 4 is at or above 3, so the request offers both platforms." },
        { designation: "Senior Software Engineer", grade: "3A", pill: this.pill("May choose", "ok"), effect: "Grade 3 is the boundary and clears it. The gate reads at or above 3, not above 3." },
        { designation: "Software Engineer", grade: "2B", pill: this.pill("Resolved", "waiting"), effect: "Below grade 3, so the platform is resolved from the role profile and no choice is offered. Grey and worded: this is a rule, not a refusal aimed at the person." },
        { designation: "Phlebotomist", grade: "1A", pill: this.pill("Resolved", "waiting"), effect: "Below grade 3, so the platform is resolved from the role profile." },
        { designation: "Contract QA Analyst", grade: "NA", pill: this.pill("Does not clear", "refused"), effect: "Grade NA is a real stored value and it does not clear the gate. It is not treated as missing and it is not treated as low: it is a stored answer meaning no grade applies, and the gate refuses on it. Dark outline, never red: a refusal is a decision the rule made, not an incident." }
      ],
      unmappedPill: this.pill("4 unmapped designations", "issue"),
      unmappedTitle: "An unmapped designation is an exception, never a default",
      unmappedWhy: "It resolves to no level at all. It is never silently read as the lowest band, which would quietly deny people a choice they are entitled to, and never as the highest, which would quietly hand out machines nobody approved. It lands on the exception queue for PeopleLead to map, and until he does, requests from those designations stop at the gate and say which designation is unmapped. Red is correct here: somebody has to act, and four people are currently blocked.",
      unmappedAction: this.btn("Open the mapping queue", "primary"),
      gradeNote: "The gate reads grade and nothing else. It does not read the designation string, it does not pattern-match on the word senior, and it does not infer a band from a job title it has never seen. A designation the table does not carry produces no grade, and no grade produces no decision.",

      cadenceSub: "Cadences and ladders per clock. Every change here alters what the reminder engine fires tomorrow morning.",
      cadences: [
        { clock: "Loaner return, general", starts: "Starts when the loaner is issued", cadence: "Day 21, then daily", ladder: "Rung 1 the holder. Rung 2 the holder and their manager, on day 30. Rung 3 adds the IT lead, on day 37.", edit: this.btn("Edit", "secondary") },
        { clock: "Loaner return, substandard unit", starts: "Starts when a below-spec loaner is issued", cadence: "Day 10, then daily", ladder: "Rung 1 the holder and the IT lead together, because the fix here is IT buying the right machine and not the holder returning the wrong one. Rung 2 adds the manager on day 14.", edit: this.btn("Edit", "secondary") },
        { clock: "Recovery on exit", starts: "Starts on the last working day", cadence: "Daily from day 1", ladder: "Rung 1 the leaver and their manager. Rung 2 adds the People team on day 3. Rung 3 adds the IT lead and finance on day 7.", edit: this.btn("Edit", "secondary") },
        { clock: "Repair turnaround", starts: "Starts when the unit reaches the vendor", cadence: "Every 3 days", ladder: "Rung 1 the assigned IT owner. Rung 2 adds the vendor contact on day 9. Rung 3 adds the IT lead on day 15.", edit: this.btn("Edit", "secondary") },
        { clock: "Reconciliation walk", starts: "Starts when a cycle opens", cadence: "Weekly", ladder: "Rung 1 the location owner. Rung 2 adds the city IT lead after two missed weeks.", edit: this.btn("Edit", "secondary") }
      ],

      specSub: "What counts as substandard, which decides the 14-day cap and the day-21 buy trigger above.",
      specBar: [
        { dimension: "Memory", value: "16 GB", means: "Below this is substandard. An 8 GB machine issued as a loaner is capped at 14 days and triggers a buy on day 21.", edit: this.btn("Edit", "secondary") },
        { dimension: "Processor architecture", value: "Apple silicon, or 11th generation Intel and above", means: "An Intel Mac is substandard whatever its memory, because the software estate has moved and no amount of RAM fixes it.", edit: this.btn("Edit", "secondary") },
        { dimension: "Storage", value: "256 GB", means: "Below this is substandard. It is the least common cause of a substandard flag and the cheapest to fix.", edit: this.btn("Edit", "secondary") }
      ],
      specNote: "Substandard is computed from the last scan of each machine, and the scan date travels with the flag wherever it appears. There is no MDM in this estate, so every config fact is a point-in-time capture rather than a continuously verified truth, and a machine upgraded last week still reads at its last scanned configuration until it is scanned again.",

      vocabSub: "Vocabularies taken from somewhere else, held here so the rest of the product speaks one language.",
      catTitle: "Category vocabulary, taken from the finance chart of accounts",
      catWhy: "These are not invented here and they are not editable as free text. They are the finance chart of accounts, carried across so that a category on an asset and a line in the ledger are the same word. When finance adds an account, the vocabulary is extended here to match rather than a near-enough local name being coined.",
      categories: [
        { name: "IT hardware, end-user", code: "1470-01" },
        { name: "IT hardware, infrastructure", code: "1470-02" },
        { name: "Software, subscription", code: "6310-01" },
        { name: "Software, perpetual", code: "1480-01" },
        { name: "Equipment rental", code: "6320-04" },
        { name: "Repairs and maintenance", code: "6410-02" }
      ],

      retTitle: "Retention class per entity",
      retWhy: "How long each kind of record is kept before it may be archived, and what that period is anchored on. Set per entity because a wipe certificate and a search query do not carry the same obligation.",
      retention: [
        { entity: "Asset record", period: "7 years after disposal", basis: "Anchored on the disposal date, not on the purchase date, so a machine held for six years is kept for thirteen in total.", edit: this.btn("Edit", "secondary") },
        { entity: "Wipe and disposal evidence", period: "7 years after disposal", basis: "Kept in step with the asset record, because evidence separated from the thing it is evidence of proves nothing.", edit: this.btn("Edit", "secondary") },
        { entity: "Audit log", period: "7 years", basis: "Anchored on the entry date. Append-only for its whole life and never edited in place.", edit: this.btn("Edit", "secondary") },
        { entity: "Request record", period: "3 years after close", basis: "Anchored on the close date. Shorter, because a closed request carries no continuing obligation once the asset it produced has its own record.", edit: this.btn("Edit", "secondary") }
      ],

      ccTitle: "Cost centre mapping overlay",
      ccWhy: "An overlay rather than a replacement: the department stays as the people system stores it, and this table maps it onto the cost centre finance books against. Overwriting the department with a cost centre would lose the distinction between where somebody works and where their spend lands, and those diverge more often than either team expects.",
      costCentres: [
        { from: "Engineering", to: "CC-1200", note: "One to one." },
        { from: "Lab operations, Bengaluru", to: "CC-2410", note: "City-specific, because lab spend is booked per city and not centrally." },
        { from: "Lab operations, Hyderabad", to: "CC-2420", note: "City-specific, same reason." },
        { from: "Field collections", to: "CC-2510", note: "Covers phlebotomy and logistics together, which is how finance books it even though the people system holds them separately." }
      ],

      absenceSub: "Both are rendered here rather than omitted, because a missing control is indistinguishable from one nobody built yet.",
      absences: [
        { pill: this.pill("No such field, deliberately", "absent"), title: "There is no spend threshold field, and there never will be", why: "Every purchase needs approval, whatever it costs, so there is nothing for a threshold to sit under. A threshold field would create a below-the-line band that skips approval, and the first thing anybody would do is find the number and stay under it. The absence is shown so a person looking for the setting learns that the rule is no threshold, rather than concluding the field has not been built." },
        { pill: this.pill("No create affordance", "absent"), title: "There is no control for adding a sixth trigger code", why: "The five triggers are a closed vocabulary and a sixth would break the policy and the state model together. Shown here as well as beside the end-of-life dials, because this is the other place somebody would go looking for it." }
      ],

      mirrorSub: "Integration attributes, not policy dials. Read-only here.",
      mirrorPill: this.pill("Read-only mirror", "mirror"),
      mirrorTitle: "Staleness limits belong to the integrations screen and are set there",
      mirrorWhy: "They appear here because somebody configuring policy will reasonably look for them among the dials, and finding nothing teaches the wrong lesson. They are not editable on this surface: a limit is an attribute of a specific feed and belongs with that feed's health, its breaker and its run history, where the consequence of changing it is visible.",
      mirrorAction: this.btn("Open integrations and sync health", "secondary"),
      mirrors: [
        { system: "hrms employee master", limit: "6 hours", note: "Currently past its limit by 13 hours." },
        { system: "Google Workspace", limit: "6 hours", note: "Inside its limit." },
        { system: "Dell warranty API", limit: "7 days", note: "Inside its limit. Warranty facts move slowly, which is why this one is days." },
        { system: "Slack", limit: "1 hour", note: "Inside its limit. A delivery path rather than a data feed, so the tightest limit on the list." }
      ],

      definitions: [
        { k: "Policy dial", v: "A configurable value the engine reads when it decides something. It writes no business record, and changing it changes what every other screen enforces from its effective date." },
        { k: "Effective-dated version", v: "Each save publishes a new version carrying the date from which the engine reads it. Older versions remain readable, so a past decision can be checked against the rule that was live when it was made." },
        { k: "Prospective only", v: "A change applies forward and never backward. Booked periods keep the value they were booked at, and an asset may span two methods across its life." },
        { k: "Mid-life method change", v: "The remaining book value is spread to the new salvage over the remaining life. It never cliffs the asset onto a new schedule as though it had always been on it." },
        { k: "Unset dial", v: "A dial with no published value. It has no value, renders no default, and the engine refuses to decide on it rather than falling back." },
        { k: "Trigger 1a, unsupported platform", v: "End of life because the vendor has stopped supporting the platform. Owned by security. A moving list, recorded on announcement rather than on the day it bites." },
        { k: "Trigger 1b, aged out", v: "End of life because the machine has reached the age dial, whatever it is running. Owned by finance. A separate rule from useful life and deliberately a different number." },
        { k: "Grade", v: "Carried exactly as hrms stores it, so 3A and never L3. The platform choice gate reads it directly: at or above 3 may choose, below 3 is resolved, and NA does not clear the gate." },
        { k: "Unmapped designation", v: "A designation this table does not carry. It resolves to no level, never silently to the lowest or the highest band, and lands on the exception queue." },
        { k: "Substandard unit", v: "Below the minimum spec bar: under 16 GB of memory, or an Intel Mac. It carries a 14-day loaner cap and a day-21 buy trigger, both separate from the general 30-day window." },
        { k: "Cost centre overlay", v: "A mapping from department onto the cost centre finance books against. An overlay, because the department stays as the people system stores it." },
        { k: "Retention class", v: "How long a kind of record is kept before it may be archived, and what date the period is anchored on." },
        { k: "Staleness limit", v: "An integration attribute, not a policy dial. Mirrored here read-only and set on the integrations and sync health screen." }
      ],
      footer: "This screen writes no business record. Every change publishes a new effective-dated policy version and repoints the engine at it in the same act, and is audited with who, when and from what to what. Reverting is a superseding write, never an erasure. Authentication is SSO OAuth: the sysadmin surface signs in exactly like every other surface in the product."
    };
  }
}

export default S15AdminConfiguration
