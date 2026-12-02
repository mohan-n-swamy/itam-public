// GENERATED from "S23 Integrations And Sync Health.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S23 Integrations And Sync Health"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Card, DefinitionsPanel, Input, Logo, NavRail, ThemeToggle, TopBar
import './S23IntegrationsAndSyncHealth.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1440,"height":3400}

class S23IntegrationsAndSyncHealth extends DCLogic {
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
                  {"NorthstarOps IT assets, S23, governance"}
                </span>
                {"\n      "}
                <h1 style={{"margin":"0","font":"var(--type-h1)","color":"var(--text-heading)"}}>
                  {"Integrations and sync health"}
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
                    <__DS.Input icon={"search"} placeholder={"Search an integration, a service identity or a run reference"} aria-label={"Search integrations"} {...DcProps(R(v," searchProps "))} />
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
                    <__DS.TopBar title={"Integrations and sync health"} subtitle={R(v," asAt ")} {...DcProps(R(v," topBarProps "))} />
                  </div>
                  {"\n\n        "}
                  <div style={{"flex":"1 1 auto","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xl)"}}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"How freshness is measured here"} subtitle={R(v," freshSub ")}>
                        {"\n            "}
                        <div className={"s23-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div style={{"flex":"1 1 420px","minWidth":"400px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-accent)","borderRadius":"var(--radius-md)","background":"var(--surface-accent-soft)"}}>
                              {"\n                  "}
                              <span className={"s23-lbl"}>
                                {T(v," freshRuleTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s23-cap"}>
                                {T(v," freshRuleBody ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div style={{"flex":"1 1 420px","minWidth":"400px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                              {"\n                  "}
                              <span className={"s23-lbl"}>
                                {T(v," credRuleTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s23-cap"}>
                                {T(v," credRuleBody ")}
                              </span>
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
                      <__DS.Card title={"The integrations"} subtitle={R(v," integrationsSub ")}>
                        {"\n            "}
                        <div className={"s23-sect"}>
                          {"\n              "}
                          {Arr(R(v," integrations ")).map((__it, __i) => { const v14 = { ...v, "g": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div style={S(Rs(v14,["display:flex;flex-direction:column;gap:var(--space-md);padding:var(--space-lg);border:1px solid "," g.border ",";border-radius:var(--radius-md);background:var(--surface-card)"]))}>
                                {"\n\n                  "}
                                <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start"}}>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 320px","minWidth":"300px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-h3)","color":"var(--text-heading)"}}>
                                      {T(v14," g.system ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-cap"}>
                                      {T(v14," g.capability ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"0 0 auto","display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","alignItems":"center"}}>
                                    {"\n                      "}
                                    <span>
                                      {T(v14," g.healthPill ")}
                                    </span>
                                    {"\n                      "}
                                    <span>
                                      {T(v14," g.breakerPill ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n\n                  "}
                                <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 210px","minWidth":"200px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Staleness limit"}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-lbl s23-num"}>
                                      {T(v14," g.limit ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-cap"}>
                                      {T(v14," g.limitNote ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 260px","minWidth":"240px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Last successful run"}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-lbl s23-num"} style={S(Rs(v14,["color:"," g.lastGoodColour ",""]))}>
                                      {T(v14," g.lastGood ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-cap"}>
                                      {T(v14," g.lastAttempt ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 190px","minWidth":"180px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Consecutive failures"}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-lbl s23-num"} style={S(Rs(v14,["color:"," g.failColour ",""]))}>
                                      {T(v14," g.fails ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-cap"}>
                                      {T(v14," g.failNote ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"1 1 260px","minWidth":"240px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {"\n                      "}
                                    <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                      {"Credential, by reference"}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-lbl"}>
                                      {T(v14," g.credName ")}
                                    </span>
                                    {"\n                      "}
                                    <span className={"s23-cap"}>
                                      {T(v14," g.credWhere ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n\n                  "}
                                <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"center","paddingTop":"var(--space-sm)","borderTop":"1px solid var(--border-subtle)"}}>
                                  {"\n                    "}
                                  <span className={"s23-cap"} style={{"flex":"1 1 420px","minWidth":"400px"}}>
                                    {T(v14," g.state ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"flex":"0 0 auto","display":"flex","flexWrap":"wrap","gap":"var(--space-sm)"}}>
                                    {T(v14," g.actions ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n\n                  "}
                                {R(v14," g.detail ") ? (<>
                                  {"\n                    "}
                                  <div className={"s23-note"}>
                                    {T(v14," g.detail ")}
                                  </div>
                                  {"\n                  "}
                                </>) : null}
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
                      <__DS.Card title={"Run history, and the one thing it is for"} subtitle={R(v," runSub ")}>
                        {"\n            "}
                        <div className={"s23-sect"}>
                          {"\n              "}
                          <div className={"s23-cap"}>
                            {T(v," runWhy ")}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"0 0 190px"}}>
                              {"Run reference"}
                            </span>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"0 0 200px"}}>
                              {"Started"}
                            </span>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"0 0 130px"}}>
                              {"Outcome"}
                            </span>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                              {"Records written"}
                            </span>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"1 1 340px","minWidth":"320px"}}>
                              {"What it did, and whether it needs correcting"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," runs ")).map((__it, __i) => { const v14 = { ...v, "r": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s23-row"}>
                                {"\n                  "}
                                <span className={"s23-lbl s23-num"} style={{"flex":"0 0 190px"}}>
                                  {T(v14," r.ref ")}
                                </span>
                                {"\n                  "}
                                <span className={"s23-cap"} style={{"flex":"0 0 200px"}}>
                                  {T(v14," r.started ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 130px"}}>
                                  {T(v14," r.pill ")}
                                </span>
                                {"\n                  "}
                                <span className={"s23-lbl s23-num"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                                  {T(v14," r.written ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"1 1 340px","minWidth":"320px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                                  {"\n                    "}
                                  <span className={"s23-cap"}>
                                    {T(v14," r.what ")}
                                  </span>
                                  {"\n                    "}
                                  <span>
                                    {T(v14," r.action ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s23-note"}>
                            {T(v," runNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Named service identities"} subtitle={R(v," svcSub ")}>
                        {"\n            "}
                        <div className={"s23-sect"}>
                          {"\n              "}
                          {Arr(R(v," services ")).map((__it, __i) => { const v14 = { ...v, "s": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s23-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 260px","minWidth":"240px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s23-lbl"}>
                                    {T(v14," s.name ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s23-cap"}>
                                    {T(v14," s.does ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 auto"}}>
                                  {T(v14," s.pill ")}
                                </span>
                                {"\n                  "}
                                <span className={"s23-cap"} style={{"flex":"1 1 300px","minWidth":"280px"}}>
                                  {T(v14," s.audit ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 auto"}}>
                                  {T(v14," s.action ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," mdmPill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 560px","minWidth":"520px","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n                  "}
                              <span className={"s23-lbl"}>
                                {T(v," mdmTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s23-cap"}>
                                {T(v," mdmWhy ")}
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
                      <__DS.Card title={"Deadman check"} subtitle={R(v," deadmanSub ")}>
                        {"\n            "}
                        <div className={"s23-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"var(--border-width-thick) dashed var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," deadmanPill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 560px","minWidth":"520px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                              {"\n                  "}
                              <span className={"s23-lbl"}>
                                {T(v," deadmanTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s23-lbl s23-num"}>
                                {T(v," deadmanBeat ")}
                              </span>
                              {"\n                  "}
                              <span className={"s23-cap"}>
                                {T(v," deadmanWhy ")}
                              </span>
                              {"\n                  "}
                              <span className={"s23-cap"}>
                                {T(v," deadmanNotAlarm ")}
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
                      <__DS.Card title={"Digest send history"} subtitle={R(v," digestSub ")}>
                        {"\n            "}
                        <div className={"s23-sect"}>
                          {"\n              "}
                          <div className={"s23-cap"}>
                            {T(v," digestWhy ")}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"1 1 250px","minWidth":"230px"}}>
                              {"Digest"}
                            </span>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"0 0 210px"}}>
                              {"Last sent"}
                            </span>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"0 0 130px"}}>
                              {"Outcome"}
                            </span>
                            {"\n                "}
                            <span className={"s23-cap"} style={{"flex":"1 1 380px","minWidth":"360px"}}>
                              {"What it contained"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," digests ")).map((__it, __i) => { const v14 = { ...v, "d": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s23-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 250px","minWidth":"230px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s23-lbl"}>
                                    {T(v14," d.name ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s23-cap"}>
                                    {T(v14," d.to ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s23-lbl s23-num"} style={{"flex":"0 0 210px"}}>
                                  {T(v14," d.when ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 130px"}}>
                                  {T(v14," d.pill ")}
                                </span>
                                {"\n                  "}
                                <span className={"s23-cap"} style={{"flex":"1 1 380px","minWidth":"360px"}}>
                                  {T(v14," d.contained ")}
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
                    <span className={"s23-cap"}>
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

  acts(...nodes) {
    return this.el("span", { style: { display: "inline-flex", flexWrap: "wrap", gap: "var(--space-sm)", alignItems: "flex-start" } },
      ...nodes.map((n, i) => this.el("span", { key: i }, n))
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
    const muted = "var(--text-muted)";
    const danger = "var(--text-danger)";
    const heading = "var(--text-heading)";

    return {
      navMain: { groups: this.groups(), active: null, style: railStyle },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], active: "sync", style: railStyle },
      topBarProps: { actions: [], style: { flexWrap: "wrap", height: "auto", paddingTop: "var(--space-md)", paddingBottom: "var(--space-md)" } },
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },

      intro: "Every feed this system reads from, with how fresh it is required to be and how fresh it actually is. This screen turns off a feed, trips or resets a breaker, and identifies a bad run for somebody else to correct. It corrects nothing itself.",
      asAt: "As at 23 August 2026, 12:05 IST. 10 integrations and 4 named service identities. 1 breaker tripped, 1 degraded.",

      freshSub: "Two rules decide what this screen is allowed to show. Both exist because the obvious version of this screen lies.",
      freshRuleTitle: "Staleness is measured from the last good run, never from the last attempt",
      freshRuleBody: "A job retrying every minute and failing every minute is not fresh, and a screen that reads last run: 1 minute ago for it is lying in the most damaging way available: it looks healthiest exactly when it is most broken. Every row below shows the last successful run as its headline figure, and the last attempt underneath it in smaller type, so a retry storm reads as the failure it is.",
      credRuleTitle: "Credentials appear by reference only, and there is no reveal control on this screen",
      credRuleBody: "Each integration names its credential and where that credential lives. No value is rendered, no field is masked with dots that a control could unmask, and no reveal affordance exists anywhere on this surface, because a control that can show a secret will eventually show it to the wrong person over a shared screen. Rotation is a change of reference: point the integration at a new credential name, which is an audited write like any other.",

      integrationsSub: "Sorted by how much attention each needs. Staleness limits are integration attributes and are read-only here; they are set on the admin configuration screen.",
      integrations: [
        {
          system: "hrms employee master", capability: "Our own sync. Full-snapshot diff on every run, because hrms exposes no incremental endpoint.",
          border: "var(--text-danger)",
          healthPill: this.pill("Degraded", "issue"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "6 hours", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "19 hours ago, 22 August 17:02 IST", lastGoodColour: danger,
          lastAttempt: "Last attempt 4 minutes ago, and it failed. It has attempted every 15 minutes since, so the last-attempt clock is meaningless and is not the headline.",
          fails: "76", failColour: danger, failNote: "Since 22 August 17:17 IST",
          credName: "hrms-api-oauth-client", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "Past its 6-hour limit by 13 hours. Joiner and leaver events are not arriving, so onboarding and recovery are both working from a stale people list.",
          actions: this.acts(this.btn("View failing runs", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: 6 surfaces still read this feed.")),
          detail: "Red here is correct and is not decoration: somebody has to act. This is the feed the whole people model rests on, and every screen that shows a person's name or a person's holdings is now showing a picture from yesterday evening. The failure is HTTP 401 on token exchange, which usually means the client secret was rotated at the hrms end without the reference here being repointed."
        },
        {
          system: "Adobe Creative Cloud", capability: "Seat assignment and last-launch activity for the licence pool.",
          border: "var(--text-danger)",
          healthPill: this.pill("Not running", "issue"), breakerPill: this.pill("Breaker tripped", "issue"),
          limit: "24 hours", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "3 days ago, 20 August 06:00 IST", lastGoodColour: danger,
          lastAttempt: "No attempt since the breaker tripped at 21 August 06:11 IST. The breaker stops the retry, so there is no attempt clock to read.",
          fails: "5", failColour: danger, failNote: "Threshold is 5, which is what tripped it",
          credName: "adobe-umapi-service-account", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "The breaker tripped deliberately after 5 consecutive failures, to stop a broken job writing wrong seat data across the whole Adobe pool every hour for three days.",
          actions: this.acts(this.btn("Reset breaker, with cause", "primary"), this.btn("View failing runs", "secondary"), this.btn("Disable", "secondary")),
          detail: "Reset is a deliberate act and requires a recorded cause, because a breaker reset without one is a refresh button, and a refresh button in front of a breaker means the breaker never protects anything: whoever is annoyed by the red simply clicks until it goes away. The reset writes who reset it, when, and the stated reason into the audit log, and the audit entry is what a later reader uses to tell a fixed integration from a repeatedly cleared one."
        },
        {
          system: "ServiceHub master sheet watcher", capability: "Watches the ServiceHub master spreadsheet for new and changed collection centres.",
          border: "var(--border-default)",
          healthPill: this.pill("Waiting on a change", "waiting"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "24 hours", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "41 minutes ago, 23 August 11:24 IST", lastGoodColour: heading,
          lastAttempt: "Last attempt 41 minutes ago, and it succeeded. Attempt and success are the same run here.",
          fails: "0", failColour: heading, failNote: "No failure in the last 30 days",
          credName: "occ-sheet-reader-service-account", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "A watched spreadsheet, treated as a feed exactly like an API. It reads only, it never writes back to the sheet, and its last run found no change.",
          actions: this.acts(this.btn("View run history", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: locations and cities still reads this feed.")),
          detail: "A spreadsheet is a fragile thing to depend on, so it is given the same staleness limit, the same breaker and the same run history as a real API rather than being trusted because it is convenient. Somebody inserting a column is a feed schema change, and it will fail here rather than quietly writing nonsense into the location list."
        },
        {
          system: "Google Workspace", capability: "Seat assignment, sign-in activity, and suspension on exit.",
          border: "var(--border-default)",
          healthPill: this.pill("Healthy", "ok"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "6 hours", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "52 minutes ago, 23 August 11:13 IST", lastGoodColour: heading,
          lastAttempt: "Last attempt 52 minutes ago, and it succeeded.",
          fails: "0", failColour: heading, failNote: "No failure in the last 30 days",
          credName: "gws-directory-service-account", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "Inside its 6-hour limit. 340 seats read on the last run, 9 of them showing no sign-in inside the activity window.",
          actions: this.acts(this.btn("View run history", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: 4 surfaces still read this feed.")),
          detail: null
        },
        {
          system: "Microsoft 365", capability: "Seat assignment and sign-in activity for the E3 pool.",
          border: "var(--border-default)",
          healthPill: this.pill("Healthy", "ok"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "6 hours", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "1 hour 8 minutes ago, 23 August 10:57 IST", lastGoodColour: heading,
          lastAttempt: "Last attempt 1 hour 8 minutes ago, and it succeeded.",
          fails: "0", failColour: heading, failNote: "No failure in the last 30 days",
          credName: "m365-graph-app-registration", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "Inside its 6-hour limit. 120 seats read on the last run.",
          actions: this.acts(this.btn("View run history", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: 3 surfaces still read this feed.")),
          detail: null
        },
        {
          system: "Dell warranty API", capability: "Warranty end date and coverage level, looked up by service tag.",
          border: "var(--border-default)",
          healthPill: this.pill("Healthy", "ok"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "7 days", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "2 days ago, 21 August 03:00 IST", lastGoodColour: heading,
          lastAttempt: "Last attempt 2 days ago, and it succeeded. This one runs weekly, so 2 days is well inside its limit.",
          fails: "0", failColour: heading, failNote: "No failure in the last 30 days",
          credName: "dell-techdirect-api-key", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "Inside its 7-day limit. Warranty facts move slowly, which is why the limit is days rather than hours.",
          actions: this.acts(this.btn("View run history", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: 2 surfaces still read this feed.")),
          detail: null
        },
        {
          system: "Apple coverage", capability: "Coverage end date, looked up by serial number.",
          border: "var(--border-default)",
          healthPill: this.pill("Healthy", "ok"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "7 days", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "2 days ago, 21 August 03:20 IST", lastGoodColour: heading,
          lastAttempt: "Last attempt 2 days ago, and it succeeded.",
          fails: "0", failColour: heading, failNote: "No failure in the last 30 days",
          credName: "apple-gsx-certificate", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "Inside its 7-day limit.",
          actions: this.acts(this.btn("View run history", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: 2 surfaces still read this feed.")),
          detail: null
        },
        {
          system: "Slack", capability: "Notification delivery for reminders and digests.",
          border: "var(--border-default)",
          healthPill: this.pill("Healthy", "ok"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "1 hour", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "6 minutes ago, 23 August 11:59 IST", lastGoodColour: heading,
          lastAttempt: "Last attempt 6 minutes ago, and it succeeded.",
          fails: "0", failColour: heading, failNote: "No failure in the last 30 days",
          credName: "slack-bot-token-itam", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "Inside its 1-hour limit. This is a delivery path rather than a data feed, so its limit is the tightest on the screen.",
          actions: this.acts(this.btn("View run history", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: the reminder engine and 4 digests still deliver through this feed.")),
          detail: null
        },
        {
          system: "DeepSeek triage", capability: "Suggests a category and a likely owner on a free-text request. Suggestion only, never a decision.",
          border: "var(--border-default)",
          healthPill: this.pill("Healthy", "ok"), breakerPill: this.pill("Breaker closed", "ok"),
          limit: "1 hour", limitNote: "Set on admin configuration. Read-only here.",
          lastGood: "11 minutes ago, 23 August 11:54 IST", lastGoodColour: heading,
          lastAttempt: "Last attempt 11 minutes ago, and it succeeded.",
          fails: "0", failColour: heading, failNote: "2 failures in the last 30 days, neither consecutive",
          credName: "deepseek-api-key", credWhere: "Secrets manager, production namespace. Reference only.",
          state: "Inside its 1-hour limit. If it stops entirely, requests still route: they land unsuggested on the triage queue for a person to categorise, which is what happened during both failures this month.",
          actions: this.acts(this.btn("View run history", "secondary"), this.btn("Disable", "secondary"), this.btn("Decommission", "secondary", "Refused: the request register still reads this feed.")),
          detail: "This is the only integration on the screen whose output is a suggestion rather than a fact, and it is the only one whose complete failure is survivable without a queue backing up. Disabling it degrades the request screen to manual categorisation and breaks nothing."
        },
        {
          system: "Freshservice ticket bridge", capability: "Formerly mirrored asset tickets into the old helpdesk.",
          border: "var(--border-default)",
          healthPill: this.pill("Decommissioned", "absent"), breakerPill: this.pill("Not applicable", "absent"),
          limit: "Not applicable", limitNote: "A decommissioned feed has no freshness to require.",
          lastGood: "Not applicable", lastGoodColour: muted,
          lastAttempt: "Decommissioned on 14 July 2026 by Rohit Menon. Nothing has read it since.",
          fails: "Not applicable", failColour: muted, failNote: "Not running",
          credName: "Reference removed on decommission", credWhere: "The credential was revoked at the Freshservice end on the same day.",
          state: "Kept on the screen rather than deleted, because a feed that vanishes silently looks like a feed nobody thought about. It is grey and worded, not red: a deliberate decommission is a decision, not a fault.",
          actions: this.acts(this.btn("View decommission record", "secondary")),
          detail: "It passed the still-reads guard when it was decommissioned: the guard listed every surface reading the bridge, found zero, and allowed it. Had anything still been reading it, the guard would have refused and named what, rather than letting the feed go quiet while a dependent screen carried on showing its last values as though they were current."
        }
      ],

      runSub: "Every run of every integration, kept so a bad one can be found by reference and handed on.",
      runWhy: "Run history exists for exactly one job: selecting a bad run. When a sync writes a wrong result across the whole fleet, somebody has to name which run did it, and a timestamp is not a name. Each run carries a reference, and that reference is what gets handed to the corrections screen, which builds its own reviewed bulk operation with a dry-run diff before anything is written back. This screen identifies the run. It does not correct it, and it holds no control that would.",
      runs: [
        { ref: "RUN-GWS-88214", started: "22 August 2026, 09:00 IST", pill: this.pill("Wrong result", "issue"), written: "318", what: "Marked 318 Google Workspace seats inactive in a single pass, after an upstream activity-window change was read as no sign-in for every seat. The seats were live. The written values are still in place.", action: this.btn("Hand this run to corrections", "primary") },
        { ref: "RUN-DBX-91103", started: "23 August 2026, 11:47 IST", pill: this.pill("Failed", "issue"), written: "0", what: "HTTP 401 on token exchange. Wrote nothing, which is the correct behaviour: a snapshot diff that cannot read the snapshot must write nothing rather than diff against an empty set and mark everybody a leaver.", action: this.btn("Hand this run to corrections", "secondary", "Nothing to correct: this run wrote no records.") },
        { ref: "RUN-ADB-77420", started: "21 August 2026, 06:11 IST", pill: this.pill("Failed", "issue"), written: "0", what: "Fifth consecutive failure, which tripped the breaker. Wrote nothing.", action: this.btn("Hand this run to corrections", "secondary", "Nothing to correct: this run wrote no records.") },
        { ref: "RUN-ServiceHub-33017", started: "23 August 2026, 11:24 IST", pill: this.pill("Succeeded", "ok"), written: "0", what: "Read the ServiceHub master sheet and found no change since the previous run. Zero written is the right answer here and not a fault.", action: this.btn("Hand this run to corrections", "secondary", "Nothing to correct: this run wrote no records.") },
        { ref: "RUN-DELL-10882", started: "21 August 2026, 03:00 IST", pill: this.pill("Succeeded", "ok"), written: "214", what: "Refreshed warranty end dates for 214 Dell service tags. 6 of them moved into the expired-warranty band.", action: this.btn("Hand this run to corrections", "secondary") }
      ],
      runNote: "A run that wrote nothing cannot be corrected, so its hand-over control is refused with that reason stated rather than offered and then failing. The refusal is a dark outline and never red: there is nothing wrong here, the action simply does not apply.",

      svcSub: "Actors in the audit log. They are records with a lifecycle, and they are decommissioned here the same way an integration is.",
      services: [
        { name: "hrms-sync", does: "Runs the employee master snapshot diff and writes joiner and leaver events.", pill: this.pill("Enabled", "ok"), audit: "Appears as the actor on 2,481 audit entries in the last 30 days. Every people record it touches names it rather than a person.", action: this.btn("Decommission", "secondary", "Refused: onboarding and recovery still depend on this identity.") },
        { name: "license-engine", does: "Runs the pool check, assigns seats from free pools, and reclaims on exit.", pill: this.pill("Enabled", "ok"), audit: "Appears as the actor on 604 audit entries in the last 30 days.", action: this.btn("Decommission", "secondary", "Refused: licence pools and onboarding still depend on this identity.") },
        { name: "reminder-engine", does: "Fires reminders and escalations on the cadences set in admin configuration, and sends the scheduled digests.", pill: this.pill("Enabled", "ok"), audit: "Appears as the actor on 1,127 audit entries in the last 30 days. It is the thing the deadman check below is watching.", action: this.btn("Decommission", "secondary", "Refused: 11 escalation ladders and 4 digests still depend on this identity.") },
        { name: "deepseek-triage", does: "Writes a suggested category and owner onto a new free-text request. Suggestion only.", pill: this.pill("Enabled", "ok"), audit: "Appears as the actor on 389 audit entries in the last 30 days, all of them suggestions and none of them decisions.", action: this.btn("Decommission", "secondary") }
      ],
      mdmPill: this.pill("Deliberately absent", "absent"),
      mdmTitle: "There is no mdm-sync identity, and none can be created",
      mdmWhy: "The system it would sync does not exist: there is no MDM deployed anywhere in the estate. No record may be drawn for it, not even a disabled one, because a disabled record for a thing that was never built reads as something switched off and waiting to be switched on, and somebody will eventually switch it on. Every config fact in this product is therefore a point-in-time scan with a captured-on date, and no screen anywhere may present a config value as continuously verified.",

      deadmanSub: "Hosted outside this product. What appears here is a mirror of it, and nothing more.",
      deadmanPill: this.pill("Mirror of an external check", "mirror"),
      deadmanTitle: "Deadman heartbeat, last received",
      deadmanBeat: "4 minutes ago, 23 August 2026, 12:01 IST",
      deadmanWhy: "The failure this exists for is the reminder engine stopping while nothing on any screen looks broken. A stopped engine does not raise an error: it simply stops firing, every queue stays quiet, every clock stops advancing, and the product looks calm right up until somebody notices that nothing has escalated in a week. So a check outside this service watches for the heartbeat and shouts when it stops arriving.",
      deadmanNotAlarm: "This panel is a labelled mirror and is explicitly not the alert path. If the deadman fires, it fires outside this product, through a channel this product cannot take down. A screen that renders the mirror as the alarm has rebuilt the original failure one level up: the whole point is that when this service is dead, this service cannot be the thing that tells you.",

      digestSub: "When each scheduled digest last went, what it carried, and whether it failed.",
      digestWhy: "A digest that silently stops arriving is the same class of problem as a dead sync, and it is harder to notice: nobody files a ticket about an email they did not receive. It lives on this screen for that reason.",
      digests: [
        { name: "Daily exception digest", to: "To the IT leads, 08:00 IST daily", when: "23 August, 08:00 IST", pill: this.pill("Sent", "ok"), contained: "14 open exceptions, 3 of them past their escalation clock. The hrms degradation was the top line." },
        { name: "Weekly recovery digest", to: "To the People team and the IT leads, Mondays 09:00 IST", when: "18 August, 09:00 IST", pill: this.pill("Sent", "ok"), contained: "9 exits in the week, 7 fully recovered, 2 still holding a device past the recovery clock." },
        { name: "Monthly finance digest", to: "To finance, first working day 10:00 IST", when: "3 August, 10:00 IST", pill: this.pill("Sent", "ok"), contained: "July close: capital held, run rate, committed spend and the renewals falling due inside 90 days." },
        { name: "Weekly vendor digest", to: "To procurement, Fridays 16:00 IST", when: "8 August, 16:00 IST", pill: this.pill("Failed", "issue"), contained: "It has not sent for two weeks. The 15 August and 22 August sends both failed on an unresolvable recipient group, and nobody reported it missing, which is precisely why this table exists." }
      ],

      definitions: [
        { k: "Staleness limit", v: "How old this feed's data is allowed to be before it counts as stale. It is an integration attribute set on the admin configuration screen and mirrored read-only here, not a policy dial owned by this screen." },
        { k: "Last successful run", v: "The last run that completed and wrote its result. This is the only clock freshness is measured from." },
        { k: "Last attempt", v: "The last time the job ran, whether or not it worked. Shown in smaller type underneath, never as the headline, because a failing retry loop makes it read as freshest when it is most broken." },
        { k: "Breaker", v: "An automatic stop after a threshold of consecutive failures, so a broken job cannot keep writing wrong data fleet-wide. Closed means running, tripped means stopped." },
        { k: "Breaker reset", v: "A deliberate act requiring a recorded cause, written to the audit log with who, when and why. It is never a refresh button: without the recorded cause, a breaker protects nothing." },
        { k: "Still-reads guard", v: "Decommission names every surface still reading this feed and refuses while any does. Without it, a feed goes quiet and dependent screens keep showing its last values as current." },
        { k: "Credential by reference", v: "A name and a location, never a value. There is no reveal control on this screen. Rotation means repointing the integration at a new reference, which is an audited write." },
        { k: "Named service identity", v: "A non-human actor that appears in the audit log by name. It has the same lifecycle as an integration and is decommissioned here." },
        { k: "Run reference", v: "The identifier of one run. It is how a bad run is named when it is handed to the corrections screen, because a timestamp is not a name." },
        { k: "Deadman check", v: "A check hosted outside this service that watches for the reminder engine's heartbeat. This screen mirrors its last heartbeat and is never the alert path." },
        { k: "Full-snapshot diff", v: "hrms exposes no incremental endpoint, so every run pulls the whole employee list and diffs it. A run that cannot read the snapshot writes nothing, rather than diffing against an empty set and marking everybody a leaver." }
      ],
      footer: "This screen enables, disables and decommissions a feed, trips and resets a breaker with a recorded cause, and identifies a bad run to hand on. It corrects no data and holds no control that could. Staleness limits shown here are read-only mirrors of integration attributes, not policy dials. No credential value appears anywhere on this surface and no control exists that could reveal one."
    };
  }
}

export default S23IntegrationsAndSyncHealth
