// GENERATED from "S27 Portfolio Summary.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S27 Portfolio Summary"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Card, DefinitionsPanel, Input, Logo, NavRail, ThemeToggle, TopBar
import './S27PortfolioSummary.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1440,"height":2600}

class S27PortfolioSummary extends DCLogic {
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
                  {"NorthstarOps IT assets, S27"}
                </span>
                {"\n      "}
                <h1 style={{"margin":"0","font":"var(--type-h1)","color":"var(--text-heading)"}}>
                  {"Portfolio summary"}
                </h1>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-body)","color":"var(--text-body)"}}>
                  {T(v," intro ")}
                </p>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                  {T(v," slice ")}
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
                    <__DS.Input icon={"search"} placeholder={"Search a model, a class, a product or a location"} aria-label={"Search the portfolio"} {...DcProps(R(v," searchProps "))} />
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
                    <__DS.TopBar title={"Portfolio summary"} subtitle={R(v," slice ")} {...DcProps(R(v," topBarProps "))} />
                  </div>
                  {"\n\n        "}
                  <div style={{"flex":"1 1 auto","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xl)"}}>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"The slice you are looking at"} subtitle={R(v," sliceCardSub ")}>
                        {"\n            "}
                        <div className={"s27-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)"}}>
                            {"\n                "}
                            {Arr(R(v," sliceControls ")).map((__it, __i) => { const v15 = { ...v, "s": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <span style={S(Rs(v15,["display:inline-flex;flex-direction:column;gap:2px;padding:var(--space-md);border:1px solid "," s.border ",";border-radius:var(--radius-md);background:"," s.bg ",";min-width:170px;flex:1 1 170px"]))}>
                                  {"\n                    "}
                                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {T(v15," s.dimension ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-lbl"}>
                                    {T(v15," s.value ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                            {"\n                "}
                            <span className={"s27-lbl"}>
                              {T(v," sliceStatement ")}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"}>
                              {T(v," asAt ")}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"s27-note"}>
                            {T(v," sliceNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"No fleet total appears on this screen"} subtitle={R(v," noTotalSub ")}>
                        {"\n            "}
                        <div className={"s27-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"flex-start","padding":"var(--space-lg)","border":"1px dashed var(--border-strong)","borderRadius":"var(--radius-md)","background":"var(--surface-inset)"}}>
                            {"\n                "}
                            <span style={{"flex":"0 0 auto"}}>
                              {T(v," noTotalPill ")}
                            </span>
                            {"\n                "}
                            <span style={{"flex":"1 1 520px","minWidth":"480px","display":"flex","flexDirection":"column","gap":"2px"}}>
                              {"\n                  "}
                              <span className={"s27-lbl"}>
                                {T(v," noTotalTitle ")}
                              </span>
                              {"\n                  "}
                              <span className={"s27-cap"}>
                                {T(v," noTotalWhy ")}
                              </span>
                              {"\n                  "}
                              <span className={"s27-cap"}>
                                {T(v," noTotalWhen ")}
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
                      <__DS.Card title={"Hardware by class"} subtitle={R(v," hwSub ")}>
                        {"\n            "}
                        <div className={"s27-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"1 1 220px","minWidth":"200px"}}>
                              {"Class"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                              {"Held"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                              {"Issued"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                              {"Free"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 130px","textAlign":"right"}}>
                              {"Utilisation"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"1 1 220px","minWidth":"200px"}}>
                              {"Owned and rented, never combined"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," hardware ")).map((__it, __i) => { const v14 = { ...v, "h": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s27-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 220px","minWidth":"200px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s27-lbl"}>
                                    {T(v14," h.klass ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v14," h.note ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                                  {T(v14," h.held ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                                  {T(v14," h.issued ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 150px","textAlign":"right"}}>
                                  {T(v14," h.free ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 130px","textAlign":"right","display":"flex","flexDirection":"column","gap":"2px","alignItems":"flex-end"}}>
                                  {"\n                    "}
                                  <span className={"s27-lbl s27-num"}>
                                    {T(v14," h.util ")}
                                  </span>
                                  {"\n                    "}
                                  <span style={{"display":"block","width":"96px","height":"4px","borderRadius":"var(--radius-pill)","background":"var(--surface-inset)","overflow":"hidden"}}>
                                    {"\n                      "}
                                    <span style={S(Rs(v14,["display:block;height:4px;border-radius:var(--radius-pill);"," h.meter ",""]))} />
                                    {"\n                    "}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"1 1 220px","minWidth":"200px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v14," h.owned ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v14," h.rented ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s27-note"}>
                            {T(v," ownedRentedNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Software by product"} subtitle={R(v," swSub ")}>
                        {"\n            "}
                        <div className={"s27-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"1 1 240px","minWidth":"220px"}}>
                              {"Product"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                              {"Contracted"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                              {"Assigned"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                              {"Free"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                              {"Inactive"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"1 1 260px","minWidth":"240px"}}>
                              {"What inactive means here"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," software ")).map((__it, __i) => { const v14 = { ...v, "p": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s27-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 240px","minWidth":"220px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s27-lbl"}>
                                    {T(v14," p.product ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v14," p.lane ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                                  {T(v14," p.contracted ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                                  {T(v14," p.assigned ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                                  {T(v14," p.free ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 140px","textAlign":"right"}}>
                                  {T(v14," p.inactive ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-cap"} style={{"flex":"1 1 260px","minWidth":"240px"}}>
                                  {T(v14," p.inactiveMeans ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s27-note"}>
                            {T(v," seatNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"The cost of the free pool"} subtitle={R(v," freeSub ")}>
                        {"\n            "}
                        <div className={"s27-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-xl)"}}>
                            {"\n                "}
                            {Arr(R(v," freePool ")).map((__it, __i) => { const v15 = { ...v, "f": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                {"\n                  "}
                                <div style={{"flex":"1 1 300px","minWidth":"280px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","padding":"var(--space-lg)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-md)","background":"var(--surface-card)"}}>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v15," f.what ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-num"} style={S(Rs(v15,["font:var(--type-h2);color:"," f.colour ",""]))}>
                                    {T(v15," f.amount ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-lbl"}>
                                    {T(v15," f.label ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v15," f.basis ")}
                                  </span>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </React.Fragment>
                            ) })}
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div className={"s27-note"}>
                            {T(v," freeNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Undeployed capital sitting in store-new"} subtitle={R(v," undeployedSub ")}>
                        {"\n            "}
                        <div className={"s27-sect"}>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-md)","alignItems":"baseline","paddingBottom":"var(--space-sm)","borderBottom":"var(--border-width-thick) solid var(--border-default)"}}>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"1 1 200px","minWidth":"180px"}}>
                              {"City"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 130px","textAlign":"right"}}>
                              {"Units"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"0 0 180px","textAlign":"right"}}>
                              {"Capital held"}
                            </span>
                            {"\n                "}
                            <span className={"s27-cap"} style={{"flex":"1 1 420px","minWidth":"380px"}}>
                              {"Age of the stock, by how long it has sat unissued"}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          {Arr(R(v," undeployed ")).map((__it, __i) => { const v14 = { ...v, "u": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s27-row"}>
                                {"\n                  "}
                                <span className={"s27-lbl"} style={{"flex":"1 1 200px","minWidth":"180px"}}>
                                  {T(v14," u.city ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 130px","textAlign":"right"}}>
                                  {T(v14," u.units ")}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 180px","textAlign":"right"}}>
                                  {T(v14," u.capital ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"1 1 420px","minWidth":"380px","display":"flex","flexWrap":"wrap","gap":"var(--space-sm)"}}>
                                  {"\n                    "}
                                  {Arr(R(v14," u.buckets ")).map((__it, __i) => { const v18 = { ...v14, "b": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      {"\n                      "}
                                      <span style={{"display":"inline-flex","flexDirection":"column","gap":"1px","padding":"var(--space-2xs) var(--space-sm)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-sm)","background":"var(--surface-inset)","minWidth":"110px"}}>
                                        {"\n                        "}
                                        <span className={"s27-cap"}>
                                          {T(v18," b.bucket ")}
                                        </span>
                                        {"\n                        "}
                                        <span className={"s27-lbl s27-num"} style={S(Rs(v18,["color:"," b.colour ",""]))}>
                                          {T(v18," b.units ")}
                                        </span>
                                        {"\n                      "}
                                      </span>
                                      {"\n                    "}
                                    </React.Fragment>
                                  ) })}
                                  {"\n                  "}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s27-note"}>
                            {T(v," undeployedNote ")}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Upgradeable: which machines can take more memory"} subtitle={R(v," upgradeSub ")}>
                        {"\n            "}
                        <div className={"s27-sect"}>
                          {"\n              "}
                          <div className={"s27-cap"}>
                            {T(v," upgradeWhy ")}
                          </div>
                          {"\n              "}
                          {Arr(R(v," upgradeable ")).map((__it, __i) => { const v14 = { ...v, "m": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              {"\n                "}
                              <div className={"s27-row"}>
                                {"\n                  "}
                                <span style={{"flex":"1 1 300px","minWidth":"280px","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s27-lbl"}>
                                    {T(v14," m.model ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v14," m.config ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s27-lbl s27-num"} style={{"flex":"0 0 120px","textAlign":"right"}}>
                                  {T(v14," m.units ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 auto"}}>
                                  {T(v14," m.pill ")}
                                </span>
                                {"\n                  "}
                                <span style={{"flex":"0 0 170px","textAlign":"right","display":"flex","flexDirection":"column","gap":"2px"}}>
                                  {"\n                    "}
                                  <span className={"s27-lbl s27-num"}>
                                    {T(v14," m.upgradeCost ")}
                                  </span>
                                  {"\n                    "}
                                  <span className={"s27-cap"}>
                                    {T(v14," m.vsReplace ")}
                                  </span>
                                  {"\n                  "}
                                </span>
                                {"\n                  "}
                                <span className={"s27-cap"} style={{"flex":"1 1 300px","minWidth":"280px"}}>
                                  {T(v14," m.note ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </React.Fragment>
                          ) })}
                          {"\n              "}
                          <div className={"s27-note"}>
                            {T(v," upgradeNote ")}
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
                    <span className={"s27-cap"}>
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
    const inr = (paise) => "₹" + Math.round(paise / 100).toLocaleString("en-IN");
    const railStyle = { border: "none", background: "transparent" };

    return {
      navMain: { groups: this.groups(), active: "portfolio", style: railStyle },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: railStyle },
      topBarProps: { actions: [], style: { flexWrap: "wrap", height: "auto", paddingTop: "var(--space-md)", paddingBottom: "var(--space-md)" } },
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },

      intro: "What we hold, answered per city, per location and per department. This screen writes nothing: it reads the register, the licence pools and the purchase records, and every number on it drills to the rows it came from.",
      slice: "Slice: Bengaluru, all locations, all departments, hardware and software, status held or issued. As at 23 August 2026, 12:05 IST. Counts are of records in the register, not of objects verified in a room.",

      sliceCardSub: "Every control composes freely with every other. The statement below is the exact question these numbers answer.",
      sliceControls: [
        { dimension: "City", value: "Bengaluru", border: "var(--border-accent)", bg: "var(--surface-accent-soft)" },
        { dimension: "Location", value: "All 6 locations", border: "var(--border-subtle)", bg: "var(--surface-inset)" },
        { dimension: "Department", value: "All departments", border: "var(--border-subtle)", bg: "var(--surface-inset)" },
        { dimension: "Cost centre", value: "All cost centres", border: "var(--border-subtle)", bg: "var(--surface-inset)" },
        { dimension: "Class", value: "All classes", border: "var(--border-subtle)", bg: "var(--surface-inset)" },
        { dimension: "Model", value: "All models", border: "var(--border-subtle)", bg: "var(--surface-inset)" },
        { dimension: "Status", value: "Held or issued", border: "var(--border-accent)", bg: "var(--surface-accent-soft)" }
      ],
      sliceStatement: "Showing: everything held or issued in Bengaluru, across all 6 locations, all departments and all cost centres, for every class and model.",
      asAt: "As at 23 August 2026, 12:05 IST. Register coverage for this slice is 91.4 percent (306 of 335 records walked in the open reconciliation cycle).",
      sliceNote: "Every count and every cost on this screen states which slice it is showing and its as-at date, visibly and next to the number rather than in a footer. A number without where-and-when is exactly how the old spreadsheet lied: two people quoted the same figure for two different questions and both believed they were right.",

      noTotalSub: "The one number this screen deliberately refuses to print.",
      noTotalPill: this.pill("Not printed, and here is why", "absent"),
      noTotalTitle: "There is no fleet total anywhere on this screen",
      noTotalWhy: "The register count is unverified. The reconciliation drive is open and the people sync is degraded, so the register holds rows nobody has yet stood next to and is missing objects nobody has yet found. A fleet total printed today would be a count of records, presented as a count of machines, and the two are not the same number.",
      noTotalWhen: "The absence resolves when reconciliation cycle REC-2026-Q3 closes. It is 91.4 percent walked for this slice. Owner: Rohit Menon, IT lead. Until then every figure below states its slice and its coverage instead.",

      hwSub: "Held, issued and free per class, with owned and rented shown separately on every row. Bengaluru, all locations, as at 23 August 2026, 12:05 IST.",
      hardware: [
        { klass: "Laptops", note: "End-user devices, all models", held: "214", issued: "186", free: "28", util: "86.9 percent", meter: "width:86.9%;background:var(--chart-2)", owned: "Owned: 191 held, 168 issued, 23 free", rented: "Rented: 23 held, 18 issued, 5 free" },
        { klass: "Desktops", note: "Fixed workstations, lab and reception", held: "64", issued: "58", free: "6", util: "90.6 percent", meter: "width:90.6%;background:var(--chart-2)", owned: "Owned: 64 held, 58 issued, 6 free", rented: "Rented: none in this class" },
        { klass: "Monitors", note: "External displays", held: "178", issued: "149", free: "29", util: "83.7 percent", meter: "width:83.7%;background:var(--chart-2)", owned: "Owned: 178 held, 149 issued, 29 free", rented: "Rented: none in this class" },
        { klass: "Printers", note: "Shared, location-held", held: "22", issued: "22", free: "0", util: "100 percent", meter: "width:100%;background:var(--chart-2)", owned: "Owned: 16 held, 16 issued", rented: "Rented: 6 held, 6 issued" },
        { klass: "Tablets", note: "Field and phlebotomy", held: "91", issued: "79", free: "12", util: "86.8 percent", meter: "width:86.8%;background:var(--chart-2)", owned: "Owned: 91 held, 79 issued, 12 free", rented: "Rented: none in this class" },
        { klass: "Phones", note: "Handsets. The connection itself is a separate master list.", held: "58", issued: "52", free: "6", util: "89.7 percent", meter: "width:89.7%;background:var(--chart-2)", owned: "Owned: 58 held, 52 issued, 6 free", rented: "Rented: none in this class" },
        { klass: "CCTV", note: "Location-held, never issued to a person", held: "147", issued: "147", free: "0", util: "100 percent", meter: "width:100%;background:var(--chart-2)", owned: "Owned: 147 held, 147 issued", rented: "Rented: none in this class" },
        { klass: "Everything else", note: "Docks, keyboards, scanners, label printers, UPS units", held: "312", issued: "268", free: "44", util: "85.9 percent", meter: "width:85.9%;background:var(--chart-2)", owned: "Owned: 312 held, 268 issued, 44 free", rented: "Rented: none in this class" }
      ],
      ownedRentedNote: "Owned and rented are shown split on every row and are never combined into a single count. What we hold and what we own are different numbers: a rented laptop is in someone's hands and is not on our balance sheet, so a combined figure answers the custody question and the capital question with the same number, and gets one of them wrong. The utilisation column is computed across both, because utilisation is a question about machines in hands and does not care who owns them.",

      swSub: "Seats by product. Bengaluru holders only, as at 23 August 2026, 12:05 IST.",
      software: [
        { product: "Google Workspace", lane: "Subscription, poolable", contracted: "340", assigned: "318", free: "22", inactive: "9", inactiveMeans: "Assigned, with no sign-in in 60 days. Still billing. Grey, because a quiet seat is a fact to check and not yet a fault." },
        { product: "Microsoft 365 E3", lane: "Subscription, poolable", contracted: "120", assigned: "104", free: "16", inactive: "7", inactiveMeans: "Activity-based, and it can name a live employee who simply has not signed in. Every such seat shows its signal and offers Keep the seat." },
        { product: "Adobe Creative Cloud", lane: "Subscription, poolable", contracted: "14", assigned: "11", free: "3", inactive: "2", inactiveMeans: "Assigned, no launch in 60 days." },
        { product: "Windows 11 Pro", lane: "OEM bundled, not poolable", contracted: "Not applicable", assigned: "64", free: "Not applicable", inactive: "Not applicable", inactiveMeans: "Bound to the machine for its life. There is no seat to pool, no free count and no transfer, so those columns read Not applicable rather than zero." },
        { product: "Tally Prime", lane: "Bought outright, perpetual", contracted: "6", assigned: "5", free: "1", inactive: "0", inactiveMeans: "Nothing expires and no monthly bill runs behind it, so an idle seat here costs nothing and none is flagged." }
      ],
      seatNote: "Software seats are counted here and are not on the Connections and Services list, because a seat pools between people and a connection does not. The lane a product sits in decides which columns are even meaningful: an OEM bundled licence has no free seats to count, so those cells read Not applicable rather than zero, which would wrongly suggest a pool that had run dry.",

      freeSub: "Money already spent on machines nobody is using. Bengaluru, as at 23 August 2026, 12:05 IST.",
      freePool: [
        { what: "Hardware standing free", amount: inr(38640000), colour: "var(--text-heading)", label: "book value of the 125 free units above", basis: "Owned units only, at book value under policy version 4. Rented free units are not capital and are counted separately below." },
        { what: "Rented and standing free", amount: inr(1176000), colour: "var(--text-danger)", label: "per month, for 10 rented units nobody holds", basis: "This is money leaving every month for machines in nobody's hands. Red, because somebody has to either deploy them or end the rental." },
        { what: "Free software seats", amount: inr(2184000), colour: "var(--text-heading)", label: "per month, for 41 contracted seats nobody holds", basis: "Poolable lanes only. These are the seats the pool check hands out before finance is ever asked, so they are headroom rather than waste." }
      ],
      freeNote: "A free owned unit is capital already spent and not yet earning, which is a fact worth seeing but not a fault: it is also the pool that stops the next purchase. A free rented unit is different in kind, because the money is still leaving every month for nothing, and that is why it is the only figure in this card carrying red.",

      undeployedSub: "Units in store-new that have never been issued, by city and by how long they have sat. As at 23 August 2026, 12:05 IST.",
      undeployed: [
        { city: "Bengaluru", units: "31", capital: inr(41820000), buckets: [
          { bucket: "Under 30 days", units: "18", colour: "var(--text-heading)" },
          { bucket: "30 to 90 days", units: "9", colour: "var(--text-heading)" },
          { bucket: "90 to 180 days", units: "3", colour: "var(--text-muted)" },
          { bucket: "Over 180 days", units: "1", colour: "var(--text-muted)" }
        ]},
        { city: "Hyderabad", units: "14", capital: inr(18760000), buckets: [
          { bucket: "Under 30 days", units: "6", colour: "var(--text-heading)" },
          { bucket: "30 to 90 days", units: "5", colour: "var(--text-heading)" },
          { bucket: "90 to 180 days", units: "3", colour: "var(--text-muted)" },
          { bucket: "Over 180 days", units: "0", colour: "var(--text-muted)" }
        ]},
        { city: "Delhi", units: "7", capital: inr(9310000), buckets: [
          { bucket: "Under 30 days", units: "4", colour: "var(--text-heading)" },
          { bucket: "30 to 90 days", units: "3", colour: "var(--text-heading)" },
          { bucket: "90 to 180 days", units: "0", colour: "var(--text-muted)" },
          { bucket: "Over 180 days", units: "0", colour: "var(--text-muted)" }
        ]},
        { city: "Noida", units: "4", capital: inr(5320000), buckets: [
          { bucket: "Under 30 days", units: "4", colour: "var(--text-heading)" },
          { bucket: "30 to 90 days", units: "0", colour: "var(--text-muted)" },
          { bucket: "90 to 180 days", units: "0", colour: "var(--text-muted)" },
          { bucket: "Over 180 days", units: "0", colour: "var(--text-muted)" }
        ]}
      ],
      undeployedNote: "Old stock is grey and never red. A machine that has sat in store-new for 200 days is ageing capital, which is a fact and not a fault: nobody has broken a rule and no clock has been breached. It is shown by age because the age is the argument for moving it, and because a unit bought for a joiner who never started is the cheapest machine the next request can be given.",

      upgradeSub: "Owned machines below the 16 GB spec bar whose model can take more memory. Bengaluru, as at 23 August 2026, 12:05 IST.",
      upgradeWhy: "This is a procurement question worth asking once a year, and without it the cheapest rung on the fulfilment ladder cannot be evaluated at all. A machine that can take another 8 GB for a fifth of a new laptop's price is a fix, not a replacement, and it never reaches the capex forecast.",
      upgradeable: [
        { model: "ThinkPad L14 Gen 3", config: "8 GB, 256 GB, purchased 2023. Two SODIMM slots, one free.", units: "19", pill: this.pill("Upgradeable", "ok"), upgradeCost: inr(420000), vsReplace: "per unit, against ₹68,000 to replace", note: "The cheapest rung on the ladder for these 19 machines. Config captured on scan dates between 28 July and 19 August 2026." },
        { model: "ThinkPad E14 Gen 4", config: "8 GB, 512 GB, purchased 2023. One SODIMM slot, occupied, plus 8 GB soldered.", units: "11", pill: this.pill("Upgradeable", "ok"), upgradeCost: inr(420000), vsReplace: "per unit, against ₹62,000 to replace", note: "The occupied slot is swapped rather than filled, so the gain is 8 GB and not 16 GB. The figure above is the correct part." },
        { model: "MacBook Air M1", config: "8 GB unified, 256 GB, purchased 2021. Memory is on the package.", units: "23", pill: this.pill("Cannot be upgraded", "absent"), upgradeCost: "Not applicable", vsReplace: "replacement is the only route", note: "Unified memory is part of the system on a chip and cannot be changed at all. These 23 units skip the upgrade rung entirely and go to the replacement wave. Grey and worded: a machine that cannot take more memory is a fact about the model, not a fault in the machine." },
        { model: "OptiPlex 3090 Micro", config: "8 GB, 256 GB, purchased 2022. Two SODIMM slots, one free.", units: "7", pill: this.pill("Upgradeable", "ok"), upgradeCost: inr(380000), vsReplace: "per unit, against ₹54,000 to replace", note: "Lab reception desktops. All 7 are in daily use and none is on the replacement wave." }
      ],
      upgradeNote: "Upgradeable is decided from the model's memory architecture and the scan that recorded free slots, never from the machine's age and never from a name match. A model whose memory is soldered or on the package reads Cannot be upgraded, with the reason stated, rather than being quietly dropped from the list, because a machine missing from this table looks like a machine nobody checked.",

      definitions: [
        { k: "Held", v: "Records in the register for this slice, whoever owns them. It is a count of records, not of objects verified in a room, and it inherits the register coverage stated at the top of the screen." },
        { k: "Issued", v: "Held by a live person or by a location. Custody states 0120 issued to person and 0130 issued to location." },
        { k: "Free", v: "Healthy and available to assign. Custody state 0110 available, central stock. It is the pool the pool check reads before finance is ever asked." },
        { k: "Utilisation", v: "Issued divided by held, across owned and rented together, because utilisation asks how many machines are in hands and does not care who owns them." },
        { k: "Owned and rented", v: "Split on every count and never combined. What we hold and what we own are different numbers: a rented machine is in someone's hands and is not on the balance sheet." },
        { k: "Contracted seats", v: "Seats the contract entitles us to, per product. Meaningful only in poolable lanes." },
        { k: "Inactive seat", v: "A seat still assigned with no sign-in inside the product's activity window. It is still billing. Grey, because it may name a live employee who simply has not signed in." },
        { k: "OEM bundled", v: "A licence pre-installed with a machine and bound to it for life. Not poolable, no free count, no transfer. Those columns read Not applicable rather than zero." },
        { k: "Cost of the free pool", v: "Money already spent on machines nobody is using. Owned free units at book value, rented free units as money per month, and free seats as money per month." },
        { k: "Undeployed capital", v: "Units in store-new that have never been issued, shown by city and by how long they have sat unissued." },
        { k: "Upgradeable", v: "A machine below the spec bar whose model can physically take more memory, decided from the memory architecture and the scan that recorded free slots." },
        { k: "Register coverage", v: "The share of this slice's records walked in the open reconciliation cycle. Every count inherits it, which is why it is stated beside the slice and not in a footer." },
        { k: "Config captured-on", v: "There is no MDM, so every config fact is a point-in-time scan. A config-based figure is only as current as the last scan of each machine." }
      ],
      footer: "This screen writes nothing. It reads the register, the licence pools and the purchase records. No fleet total appears anywhere on it, and no count here is presented without the slice it covers and the date it was taken. Money is stored as integer paise and rendered in rupees."
    };
  }
}

export default S27PortfolioSummary
