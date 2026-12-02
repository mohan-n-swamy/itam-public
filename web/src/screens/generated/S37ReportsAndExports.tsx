// GENERATED from "S37 Reports And Exports.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S37 Reports And Exports"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Card, DefinitionsPanel, Input, Logo, NavRail, ThemeToggle, TopBar
import './S37ReportsAndExports.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1440,"height":4600}

class S37ReportsAndExports extends DCLogic {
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
                  {"NorthstarOps IT assets, S37"}
                </span>
                {"\n      "}
                <h1 style={{"margin":"0","font":"var(--type-h1)","color":"var(--text-heading)"}}>
                  {"Reports and exports"}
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
                    <__DS.Input icon={"search"} placeholder={"Search a report by the question it answers"} aria-label={"Search the report catalogue"} {...DcProps(R(v," searchProps "))} />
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
                    <__DS.TopBar title={"Reports and exports"} subtitle={R(v," asAt ")} {...DcProps(R(v," topBarProps "))} />
                  </div>
                  {"\n\n        "}
                  <div style={{"flex":"1 1 auto","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xl)"}}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What every figure on every report carries with it"} subtitle={R(v," stampSub ")}>
                        {"\n            "}
                        <div className={"s37-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            {Arr(R(v," stampRules ")).map((__it, __i) => { const v15 = { ...v, "s": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"flex":"1 1 300px","minWidth":"290px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {T(v15," s.which ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s37-lbl"}>
                                    {T(v15," s.name ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s37-cap"}>
                                    {T(v15," s.why ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," cadencePill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 560px","minWidth":"520px","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n                  "}
                              <span className={"s37-lbl"}>
                                {T(v," cadenceTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s37-cap"}>
                                {T(v," cadenceWhy ")}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"s37-note"}>
                            {T(v," batchNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Owned and rented are never one number"} subtitle={R(v," moneySub ")}>
                        {"\n            "}
                        <div className={"s37-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            <div style={{"flex":"1 1 440px","minWidth":"420px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                              {"\n                  "}
                              <span className={"s37-lbl"}>
                                {T(v," ownedTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s37-cap"}>
                                {T(v," ownedWhere ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n                "}
                            <div style={{"flex":"1 1 440px","minWidth":"420px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                              {"\n                  "}
                              <span className={"s37-lbl"}>
                                {T(v," rentedTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s37-cap"}>
                                {T(v," rentedWhere ")}
                              </span>
                              {"\n                "}
                            </div>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"s37-note"}>
                            {T(v," moneyNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    {Arr(R(v," blocks ")).map((__it, __i) => { const v11 = { ...v, "b": __it, $index: __i }; return (
                      <React.Fragment key={__i}>
                        {"\n            "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Card title={R(v11," b.title ")} subtitle={R(v11," b.sub ")}>
                            {"\n              "}
                            <div className={"s37-sect"}>
                              {"\n                "}
                              {Arr(R(v11," b.reports ")).map((__it, __i) => { const v16 = { ...v11, "r": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                  "}
                                  <div className={"s37-row"}>
                                    {"\n                    "}
                                    <span style={{"flex":"1 1 300px","minWidth":"280px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                      {"\n                      "}
                                      <span className={"s37-lbl"}>
                                        {T(v16," r.name ")}
                                      </span>
                                      {"\n                      "}
                                      <span className={"s37-cap"}>
                                        {T(v16," r.answers ")}
                                      </span>
                                      {"\n                    "}
                                    </span>
                                    {"\n                    "}
                                    <span style={{"flex":"1 1 260px","minWidth":"240px","display":"flex","flexWrap":"wrap","gap":"var(--space-sm)"}}>
                                      {"\n                      "}
                                      <span className={"s37-stamp"}>
                                        {"\n                        "}
                                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {"Slice"}
                                        </span>
                                        {"\n                        "}
                                        <span className={"s37-cap"}>
                                          {T(v16," r.slice ")}
                                        </span>
                                        {"\n                      "}
                                      </span>
                                      {"\n                      "}
                                      <span className={"s37-stamp"}>
                                        {"\n                        "}
                                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {"As at"}
                                        </span>
                                        {"\n                        "}
                                        <span className={"s37-cap s37-num"}>
                                          {T(v16," r.asAt ")}
                                        </span>
                                        {"\n                      "}
                                      </span>
                                      {"\n                      "}
                                      <span className={"s37-stamp"}>
                                        {"\n                        "}
                                        <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                          {"Computed at"}
                                        </span>
                                        {"\n                        "}
                                        <span className={"s37-cap s37-num"}>
                                          {T(v16," r.computed ")}
                                        </span>
                                        {"\n                      "}
                                      </span>
                                      {"\n                    "}
                                    </span>
                                    {"\n                    "}
                                    <span style={{"flex":"1 1 300px","minWidth":"280px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                                      {"\n                      "}
                                      <span>
                                        {T(v16," r.pill ")}
                                      </span>
                                      {"\n                      "}
                                      <span className={"s37-cap"}>
                                        {T(v16," r.note ")}
                                      </span>
                                      {"\n                    "}
                                    </span>
                                    {"\n                    "}
                                    <span style={{"flex":"0 0 auto"}}>
                                      {T(v16," r.actions ")}
                                    </span>
                                    {"\n                  "}
                                  </div>
                                  {"\n                "}
                                </React.Fragment>
                              ) })}
                              {"\n                "}
                              {R(v11," b.footnote ") ? (<>
                                {"\n                  "}
                                <div className={"s37-note"}>
                                  {T(v11," b.footnote ")}
                                </div>
                                {"\n                "}
                              </>) : null}
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </__DS.Card>
                        </div>
                        {"\n          "}
                      </React.Fragment>
                    ) })}
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Saved slices"} subtitle={R(v," savedSub ")}>
                        {"\n            "}
                        <div className={"s37-sect"}>
                          {"\n              "}
                          {Arr(R(v," saved ")).map((__it, __i) => { const v14 = { ...v, "s": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s37-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 280px","minWidth":"260px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s37-lbl"}>
                                    {T(v14," s.name ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s37-cap"}>
                                    {T(v14," s.owner ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s37-cap"} style={{"flex":"1 1 300px","minWidth":"280px"}}>
                                  {T(v14," s.slice ")}
                                </span>
                                {"\n                  "}
                                <span className={"s37-cap"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                                  {T(v14," s.on ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 auto"}}>
                                  {T(v14," s.actions ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s37-note"}>
                            {T(v," savedNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Scheduled delivery"} subtitle={R(v," schedSub ")}>
                        {"\n            "}
                        <div className={"s37-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s37-cap"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                              {"Report and slice"}
                            </span>
                            {"\n                "}
                            <span className={"s37-cap"} style={{"flex":"0 0 200px"}}>
                              {"Schedule"}
                            </span>
                            {"\n                "}
                            <span className={"s37-cap"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                              {"Recipients"}
                            </span>
                            {"\n                "}
                            <span className={"s37-cap"} style={{"flex":"0 0 150px"}}>
                              {"Last send"}
                            </span>
                            {"\n                "}
                            <span className={"s37-cap"} style={{"flex":"0 0 auto"}}>
                              {"Format"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," schedules ")).map((__it, __i) => { const v14 = { ...v, "s": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s37-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 280px","minWidth":"260px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s37-lbl"}>
                                    {T(v14," s.report ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s37-cap"}>
                                    {T(v14," s.slice ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s37-cap"} style={{"flex":"0 0 200px"}}>
                                  {T(v14," s.when ")}
                                </span>
                                {"\n                  "}
                                <span className={"s37-cap"} style={{"flex":"1 1 280px","minWidth":"260px"}}>
                                  {T(v14," s.to ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 150px"}}>
                                  {T(v14," s.pill ")}
                                </span>
                                {"\n                  "}
                                <span className={"s37-cap"} style={{"flex":"0 0 auto"}}>
                                  {T(v14," s.format ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s37-note"}>
                            {T(v," schedNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Export"} subtitle={R(v," exportSub ")}>
                        {"\n            "}
                        <div className={"s37-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)"}}>
                            {"\n                "}
                            {Arr(R(v," exports ")).map((__it, __i) => { const v15 = { ...v, "e": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"flex":"1 1 440px","minWidth":"420px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                                  {"\n                    "}
                                  <span style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-sm)","alignItems":"center"}}>
                                    {"\n                      "}
                                    <span className={"s37-lbl"}>
                                      {T(v15," e.format ")}
                                    </span>
                                    {"\n                      "}
                                    <span>
                                      {T(v15," e.action ")}
                                    </span>
                                    {"\n                    "}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s37-cap"}>
                                    {T(v15," e.carries ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s37-cap"}>
                                    {T(v15," e.why ")}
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
                      <__DS.DefinitionsPanel title={"Definitions, formulas and sources"} items={R(v," definitions ")} />
                    </div>
                    {"\n\n          "}
                    <span className={"s37-cap"}>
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
      omitted: { icon: "do_not_disturb_on", colour: "var(--text-heading)", bg: "transparent", border: "var(--border-strong)" },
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
    return this.el("span", { style: { display: "inline-flex", flexDirection: "column", gap: 2, maxWidth: 280 } },
      this.el("span", { key: "b" }, inner),
      this.el("span", { key: "r", style: { font: "var(--type-caption)", color: "var(--text-muted)" } }, disabledReason)
    );
  }

  acts(...nodes) {
    return this.el("span", { style: { display: "inline-flex", flexWrap: "wrap", gap: "var(--space-sm)", alignItems: "flex-start" } },
      ...nodes.map((n, i) => this.el("span", { key: i }, n))
    );
  }

  open() { return this.acts(this.btn("Open", "secondary"), this.btn("PNG", "secondary"), this.btn("CSV", "secondary")); }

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
    const BLR = "Bengaluru, all locations";
    const ALL = "All cities, all locations";
    const C0300 = "23 Aug 2026, 03:00 IST";
    const C0320 = "23 Aug 2026, 03:20 IST";
    const C0340 = "23 Aug 2026, 03:40 IST";
    const M0400 = "1 Aug 2026, 04:00 IST";
    const ok = this.pill("Computed", "ok");

    const r = (name, answers, slice, asAt, computed, pill, note) => ({
      name: name, answers: answers, slice: slice, asAt: asAt, computed: computed,
      pill: pill || ok, note: note || "", actions: this.open()
    });

    return {
      navMain: { groups: this.groups(), active: "reports", style: railStyle },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: railStyle },
      topBarProps: { actions: [], style: { flexWrap: "wrap", height: "auto", paddingTop: "var(--space-md)", paddingBottom: "var(--space-md)" } },
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },

      intro: "The catalogue. 31 reports, grouped by the question each one answers rather than by which team asked for it, because a person arrives here with a question and not with a department. This screen writes nothing: a report surface that writes is wrong by construction, and there is no control anywhere on it that changes a record.",
      asAt: "As at 23 August 2026, 12:05 IST. 31 reports, 30 computed and 1 omitted with its reason stated.",

      stampSub: "Three stamps, on every figure, on the screen and inside every export.",
      stampRules: [
        { which: "Stamp 1 of 3", name: "Its slice", why: "Which city, which locations, which departments and which classes this figure covers. Two people quoting the same number for two different slices is how the old spreadsheet lied, and both of them were certain they were right." },
        { which: "Stamp 2 of 3", name: "Its as-at date", why: "The moment the world it describes was true. Distinct from when it was worked out, and the two are routinely hours or days apart." },
        { which: "Stamp 3 of 3", name: "When it was computed", why: "These aggregates are a scheduled batch and never live. The computed-at timestamp sits visibly next to the figure, not in a footer, because a person who has to go looking for it will not." }
      ],
      cadencePill: this.pill("Not yet set", "waiting"),
      cadenceTitle: "Compute cadence: not yet set",
      cadenceWhy: "The label is on the surface because a person reading a batch figure needs to know how often it refreshes, and its absence would be invisible. Its value is not shown, and the reason is stated: the cadence is genuinely undecided. Printing nightly or hourly here would be inventing a fact about a schedule nobody has agreed, and the invented version would be believed and planned against long before anybody checked. Timestamps below are what the last actual run produced, and are not evidence of a cadence.",
      batchNote: "A number that cannot be computed is omitted with its reason stated, never estimated and never filled with a plausible-looking figure. An estimate on a report is indistinguishable from a measurement the moment it is exported and forwarded, and by then nobody remembers which it was. The obsolescence report below is in exactly that state today.",

      moneySub: "The rule every money tile on this screen obeys, without exception.",
      ownedTitle: "Owned, which is capital",
      ownedWhere: "Belongs in capital held, book value, depreciation and the capex forecast. It is money spent once and carried on the balance sheet as it depreciates.",
      rentedTitle: "Rented, which is opex",
      rentedWhere: "Belongs in run rate and cost per head, and is excluded from capital held, book value, depreciation and the capex forecast. It is money leaving every month and it never appears on the balance sheet.",
      moneyNote: "No tile anywhere on this screen blends the two. They answer different questions and a blended number answers neither: it inflates the capital position with money that was never capitalised, and it hides the monthly outflow inside a figure finance reads as a one-time spend. Every report below that touches money states which of the two it is counting, on the report itself and inside its export.",

      blocks: [
        {
          title: "What we hold", sub: "4 reports. Position questions, answered against the register with its coverage stated.",
          reports: [
            r("Portfolio", "What we hold by class and by product, held, issued and free, with owned and rented split on every count.", BLR, "23 Aug 2026, 00:00 IST", C0300, null, "No fleet total is printed on it, because reconciliation is open and the register count is unverified."),
            r("Stock position", "What is free and where it sits, by location and by class. The pool the next request reads before finance is asked.", ALL, "23 Aug 2026, 00:00 IST", C0300),
            r("Holdings by person", "Who is holding what, hardware and seats together, with the custody state on every line.", ALL, "23 Aug 2026, 00:00 IST", C0300, null, "Carries the people-sync staleness on its face: the employee master last succeeded 19 hours ago, so leavers since then are not reflected."),
            r("Holdings by location", "What each location holds in its own name rather than in a person's, which is where CCTV, printers and shared equipment live.", ALL, "23 Aug 2026, 00:00 IST", C0300)
          ],
          footnote: "Every report in this block inherits the register coverage of its slice, and states it. A position report from a register that is 91 percent walked is a 91 percent answer, and saying so is the difference between a useful number and a misleading one."
        },
        {
          title: "What is coming", sub: "6 reports. Forward-looking, and the block where blending two waves or two funding types does the most damage.",
          reports: [
            r("Ageing profile", "How old the estate is, in 0 to 1, 1 to 3, 3 to 5 and 5 plus year buckets, from the capitalisation date.", ALL, "23 Aug 2026, 00:00 IST", C0320),
            r("Obsolescence below the spec bar", "Which machines are under 16 GB or on Intel silicon, and which of those models can take more memory.", ALL, "Not computed", "Not computed", this.pill("Omitted, with reason", "omitted"), "Omitted rather than estimated. The figure needs a current configuration for every machine, and there is no MDM in this estate: configuration comes from point-in-time scans, and 148 machines in this slice have no scan inside 90 days. An estimate extrapolated from the rest would be a guess about the exact machines that are hardest to guess about, and it would be exported and quoted as a measurement within a week. The report will compute when the scan backlog clears. Owner: Rohit Menon."),
            r("Capex forecast, replacement wave", "What replacing the machines that age out or lose platform support will cost, quarter by quarter.", ALL, "31 Jul 2026, 23:59 IST", M0400, null, "Labelled and counted separately from the joiner wave, and never blended with it."),
            r("Capex forecast, joiner wave", "What equipping expected new joiners will cost, quarter by quarter, from the hiring plan.", ALL, "31 Jul 2026, 23:59 IST", M0400, null, "Labelled and counted separately from the replacement wave, and never blended with it."),
            r("Renewals due", "Which contracts and subscriptions fall due inside the next 90, 180 and 365 days, with notice periods.", ALL, "23 Aug 2026, 00:00 IST", C0320),
            r("Budget versus actual versus committed", "Three columns, kept as three. Actual is money gone, committed is money promised on an open purchase order.", ALL, "31 Jul 2026, 23:59 IST", M0400, null, "Actual and committed are never summed. Adding them produces a number that is neither what has been spent nor what will be, and reads as overspend on every line with an open order.")
          ],
          footnote: "The two capex waves are separate reports rather than one report with a breakdown, because a breakdown gets collapsed the first time somebody needs a single figure for a slide. They are driven by different inputs, they move independently, and cutting hiring changes one and not the other. Blended, the forecast cannot answer the only question anybody asks of it: which half is discretionary."
        },
        {
          title: "How well it runs", sub: "12 reports. Whether the process works, and whether this system paid for itself.",
          reports: [
            r("Register accuracy per cycle", "What share of records matched the object found, per reconciliation cycle, over time.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Exception ageing", "How long open exceptions have been open, by queue and by owner.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Request cycle time", "How long a request takes from raised to fulfilled, split by the route it took.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Failure patterns by model", "Which models break, and how often, against how many of each we hold.", ALL, "23 Aug 2026, 00:00 IST", C0340, null, "Rated per hundred units held, never as a raw count. A raw count makes the most common model look like the worst one."),
            r("Failure patterns by location", "Where machines break, rated the same way, which surfaces a bad power supply or a hot room rather than a bad batch.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Licence utilisation", "Assigned against contracted per product, and the inactive seats inside the assigned figure.", ALL, "23 Aug 2026, 00:00 IST", C0340, null, "Poolable lanes only. OEM bundled products read Not applicable rather than zero."),
            r("Recovery performance on exit", "What share of devices and seats came back inside the recovery clock, and what is still out.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Vendor performance", "Turnaround against commitment, per vendor, on repairs and on new supply.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Profile distribution against role distribution", "Whether the machines people hold match the profiles their roles call for, and where the two have drifted apart.", ALL, "23 Aug 2026, 00:00 IST", C0340, null, "Drift is grey, not red. A mismatch is usually a role that changed after the machine was issued, which is nobody's fault and still worth seeing."),
            r("Exception rate", "What share of all transactions land on an exception queue, by queue and over time. The measure of whether the rules fit the work.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Purchases avoided, and by which route", "How many purchases the free pool, a transfer, a repair or a memory upgrade prevented, and what each route saved.", ALL, "31 Jul 2026, 23:59 IST", M0400, null, "The number that shows whether this system paid for itself. Split by route because the routes cost wildly different amounts to run, and an aggregate saving hides which one is worth investing in."),
            r("Cost per head", "Run rate divided by headcount, over time. Rentals and subscriptions only.", ALL, "31 Jul 2026, 23:59 IST", M0400, null, "Opex only. Capital held is not in it, because a machine bought three years ago is not this month's cost.")
          ],
          footnote: null
        },
        {
          title: "Compliance and history", sub: "9 reports. What we can prove, and what we kept.",
          reports: [
            r("Wipe and disposal evidence", "The certificate, method and witness for every disposed device, with the gaps listed rather than skipped.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Access review", "Who holds which seats and which system access, for the periodic review sign-off.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Audit extract", "Every audited action inside a chosen window, actor by actor, including the named service identities.", ALL, "23 Aug 2026, 00:00 IST", C0340, null, "Append-only source. The extract is a read of the log and never a rewrite of it."),
            r("Archive", "Records past their retention anchor and eligible to archive, by entity and by retention class.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Disposal register", "Every device disposed, when, by which route, and what it realised.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Data gate outcomes", "Which devices cleared the data gate before disposal, which were refused, and why.", ALL, "23 Aug 2026, 00:00 IST", C0340, null, "A refusal is shown as a dark-outline decision and never as red. The gate refusing is the gate working."),
            r("Policy version history", "Every policy version, its effective date, what changed and who published it.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Transfer history", "Every movement between people, locations and cities, with the reason on each.", ALL, "23 Aug 2026, 00:00 IST", C0340),
            r("Sponsored people register", "Non-employees holding assets, who sponsors each of them, and when that sponsorship expires.", ALL, "23 Aug 2026, 00:00 IST", C0340)
          ],
          footnote: null
        }
      ],

      savedSub: "A slice, saved with a name. It saves the question, never the answer.",
      saved: [
        { name: "Bengaluru lab estate", owner: "Saved by Rohit Menon, 14 July 2026", slice: "Bengaluru, lab locations only, all classes, held or issued", on: "Applies to 11 reports", actions: this.acts(this.btn("Apply", "secondary"), this.btn("Edit", "secondary")) },
        { name: "Engineering, owned only", owner: "Saved by Rohit Menon, 2 August 2026", slice: "All cities, engineering department, owned funding only", on: "Applies to 9 reports", actions: this.acts(this.btn("Apply", "secondary"), this.btn("Edit", "secondary")) },
        { name: "Field collections, all cities", owner: "Saved by Priya Rangan, 28 July 2026", slice: "All cities, field collections, tablets and phones", on: "Applies to 7 reports", actions: this.acts(this.btn("Apply", "secondary"), this.btn("Edit", "secondary")) },
        { name: "Renewals inside 90 days", owner: "Saved by the finance controller, 3 August 2026", slice: "All cities, subscription and rental contracts, due inside 90 days", on: "Applies to 3 reports", actions: this.acts(this.btn("Apply", "secondary"), this.btn("Edit", "secondary")) }
      ],
      savedNote: "A saved slice stores the question and not the answer, so applying one always recomputes against the latest batch rather than reopening a figure from the day it was saved. This is why saving a slice is not a write in the sense this screen forbids: nothing about the estate changes, and the same slice applied tomorrow gives tomorrow's numbers with tomorrow's computed-at stamp.",

      schedSub: "A saved slice, a report and a delivery time. Send history for these lives on the integrations screen alongside the digests.",
      schedules: [
        { report: "Budget versus actual versus committed", slice: "All cities", when: "Monthly, first working day, 10:00 IST", to: "Finance controller, IT lead", pill: this.pill("Sent", "ok"), format: "PNG and CSV" },
        { report: "Exception ageing", slice: "All cities", when: "Weekly, Mondays 09:00 IST", to: "IT leads, city IT owners", pill: this.pill("Sent", "ok"), format: "PNG" },
        { report: "Recovery performance on exit", slice: "All cities", when: "Weekly, Mondays 09:00 IST", to: "People team, IT lead", pill: this.pill("Sent", "ok"), format: "CSV" },
        { report: "Vendor performance", slice: "All cities", when: "Weekly, Fridays 16:00 IST", to: "Procurement", pill: this.pill("Failed", "issue"), format: "PNG and CSV" }
      ],
      schedNote: "The vendor performance schedule has failed for two weeks on an unresolvable recipient group, and nobody reported it missing, which is why send failures are surfaced here and on the integrations screen rather than only in a log. A report that silently stops arriving is indistinguishable from one that arrived and said nothing was wrong.",

      exportSub: "Two formats. Both carry the three stamps, because an export is where context is most easily lost.",
      exports: [
        { format: "PNG", action: this.btn("Export PNG", "secondary"), carries: "The slice, the as-at date and the computed-at timestamp are rendered into the image itself, not attached beside it.", why: "A PNG gets pasted into a deck, forwarded and screenshotted again. Every step strips whatever was around it, so the context has to be inside the pixels or it is gone by the second forward, and a forwarded export with no context becomes the next unverified fact somebody quotes in a meeting." },
        { format: "CSV", action: this.btn("Export CSV", "secondary"), carries: "The same three stamps are written as header rows above the data, and repeated as columns on every row.", why: "Header rows survive a human opening the file, and per-row columns survive the far more common case: somebody selecting the data range, pasting it into another sheet, and leaving the headers behind. Both are needed, because each one covers the other's failure." }
      ],

      definitions: [
        { k: "Slice", v: "Which city, locations, departments, cost centres and classes a figure covers. Stated on every figure, on screen and inside every export." },
        { k: "As-at date", v: "The moment the world the figure describes was true. Distinct from when it was computed." },
        { k: "Computed at", v: "When the batch actually worked the figure out. These aggregates are never live, so this sits visibly adjacent to the number rather than in a footer." },
        { k: "Compute cadence", v: "How often the batch runs. Genuinely undecided, so its value is shown as not yet set with that stated as the reason rather than a plausible schedule being printed." },
        { k: "Omitted with a reason", v: "A figure that cannot be computed is left out and its reason stated. It is never estimated, because an estimate becomes a measurement the moment it is exported." },
        { k: "Owned", v: "Capital. Belongs in capital held, book value, depreciation and the capex forecast." },
        { k: "Rented", v: "Opex. Belongs in run rate and cost per head, and is excluded from capital held, book value, depreciation and the capex forecast." },
        { k: "Replacement wave", v: "Capex driven by machines ageing out or losing platform support. A separate report from the joiner wave, never blended with it." },
        { k: "Joiner wave", v: "Capex driven by expected new joiners, from the hiring plan. A separate report from the replacement wave, never blended with it." },
        { k: "Committed", v: "Money promised on an open purchase order but not yet gone. Never summed with actual: the total is neither what has been spent nor what will be." },
        { k: "Purchases avoided", v: "Purchases prevented by the free pool, a transfer, a repair or a memory upgrade, split by route. The measure of whether this system paid for itself." },
        { k: "Exception rate", v: "The share of all transactions landing on an exception queue. The measure of whether the rules fit the work people actually do." },
        { k: "Register coverage", v: "The share of a slice's records walked in the open reconciliation cycle. Every position report inherits it and states it." }
      ],
      footer: "This screen writes nothing and holds no control that could. Saving a slice stores a question rather than an answer, and scheduling a delivery changes no record. Every figure carries its slice, its as-at date and its computed-at timestamp, on screen and inside both export formats. Owned and rented are never one number anywhere on this surface. Money is stored as integer paise and rendered in rupees."
    };
  }
}

export default S37ReportsAndExports
