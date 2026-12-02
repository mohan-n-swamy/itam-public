// GENERATED from "S12 Licence Pools.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S12 Licence Pools"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Input, Logo, NavRail, ThemeToggle, TopBar
import './S12LicencePools.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "scenario": "Default, populated",
  "slowNetwork": false,
  "failReclaim": false,
  "showReviewTools": true
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1512,"height":980}

const RAIL_MAIN = [
  { label: "Today", items: [
    { id: "today", icon: "warning", label: "Exception queues" },
    { id: "mywork", icon: "assignment_turned_in", label: "My work" }
  ] },
  { label: "Assets", items: [
    { id: "register", icon: "list_alt", label: "Register" },
    { id: "intake", icon: "qr_code_scanner", label: "Intake and capture" },
    { id: "procurement", icon: "receipt_long", label: "Procurement and POs" },
    { id: "transfers", icon: "swap_horiz", label: "Transfers" },
    { id: "loaner", icon: "schedule", label: "Loaner pool" },
    { id: "returns", icon: "assignment_return", label: "Returns and disposal" },
    { id: "recon", icon: "balance", label: "Reconciliation" }
  ] },
  { label: "Software", items: [
    { id: "licences", icon: "vpn_key", label: "Licence pools" },
    { id: "products", icon: "apps", label: "Products" },
    { id: "onboarding", icon: "login", label: "Onboarding" }
  ] },
  { label: "People", items: [
    { id: "holdings", icon: "person", label: "Holdings by person" },
    { id: "sponsored", icon: "person_add", label: "Sponsored people" }
  ] },
  { label: "Places", items: [{ id: "locations", icon: "location_on", label: "Locations and cities" }] },
  { label: "Services", items: [{ id: "connections", icon: "hub", label: "Connections and services" }] },
  { label: "Money", items: [
    { id: "finance", icon: "currency_rupee", label: "Finance" },
    { id: "contracts", icon: "description", label: "Contracts and renewals" },
    { id: "vendors", icon: "store", label: "Vendors" }
  ] },
  { label: "Insight", items: [
    { id: "reports", icon: "bar_chart", label: "Reports" },
    { id: "portfolio", icon: "pie_chart", label: "Portfolio" },
    { id: "archive", icon: "inventory_2", label: "Archive" }
  ] },
  { label: "Requests", items: [{ id: "requests", icon: "fact_check", label: "Request register" }] }
];
const RAIL_GOVERNANCE = [
  { id: "security", icon: "shield", label: "Security console" },
  { id: "rbac", icon: "lock", label: "RBAC and roles" },
  { id: "admin", icon: "settings", label: "Admin configuration" },
  { id: "sync", icon: "sync", label: "Sync health" },
  { id: "audit", icon: "history", label: "Audit log" },
  { id: "bulk", icon: "layers", label: "Bulk jobs" },
  { id: "policy", icon: "policy", label: "IT policy" }
];
const RAIL_STYLE = { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" };
const GOV_STYLE  = { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" };

class S12LicencePools extends DCLogic {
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
          <div style={{"position":"relative","height":"100dvh","minHeight":"760px","display":"flex","flexDirection":"column","background":"var(--surface-page)","color":"var(--text-heading)","overflow":"hidden"}}>
            <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","overflowX":"auto","overflowY":"hidden","background":"var(--surface-card)","boxShadow":"var(--shadow-sm)"}}>
              {"\n\n  "}
              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-lg)","height":"var(--header-height)","padding":"0 var(--space-xl)","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-card)","minWidth":"1280px"}}>
                {"\n    "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flex":"0 0 auto"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo height={"22"} assetPath={"assets"} />
                  </div>
                  {"\n      "}
                  <span style={{"width":"1px","height":"24px","background":"var(--border-subtle)"}} />
                  {"\n      "}
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"IT assets"}
                  </span>
                  {"\n    "}
                </div>
                {"\n    "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"1 1 auto","minWidth":"0","maxWidth":"560px"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Input icon={"search"} placeholder={"Scan a tag, or type a serial, or REQ-2026-00417"} aria-label={"Search assets, serials and requests"} {...DcProps(R(v," searchProps "))} />
                  </div>
                  {"\n      "}
                  <span style={{"display":"flex","gap":"var(--space-3xs)","flex":"0 0 auto"}}>
                    {"\n        "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"Ctrl"}
                    </span>
                    {"\n        "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"K"}
                    </span>
                    {"\n      "}
                  </span>
                  {"\n    "}
                </div>
                {"\n    "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto","marginLeft":"auto","paddingLeft":"var(--space-md)","borderLeft":"1px solid var(--border-subtle)"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.ThemeToggle storageKey={"s12-theme"} />
                  </div>
                  {"\n      "}
                  <span style={{"width":"32px","height":"32px","borderRadius":"var(--radius-circle)","background":"var(--surface-inset)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--type-label)","color":"var(--text-muted)","flex":"0 0 auto"}}>
                    {"RM"}
                  </span>
                  {"\n      "}
                  <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                    {"\n        "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Rohit Menon"}
                    </span>
                    {"\n        "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-faint)"}}>
                      {"IT lead, Bengaluru, signed in with SSO OAuth"}
                    </span>
                    {"\n      "}
                  </span>
                  {"\n    "}
                </div>
                {"\n  "}
              </div>
              {"\n\n  "}
              <div style={{"display":"flex","alignItems":"stretch","minWidth":"1280px"}}>
                {"\n\n    "}
                <div style={{"flex":"0 0 var(--rail-width)","display":"flex","flexDirection":"column","borderRight":"1px solid var(--border-subtle)","background":"var(--surface-card)"}}>
                  {"\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.NavRail {...DcProps(R(v," navMain "))} />
                  </div>
                  {"\n      "}
                  <div style={{"marginTop":"auto","borderTop":"var(--border-width-thick) solid var(--border-default)","background":"var(--surface-inset)"}}>
                    {"\n        "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.NavRail {...DcProps(R(v," navGovernance "))} />
                    </div>
                    {"\n      "}
                  </div>
                  {"\n    "}
                </div>
                {"\n\n    "}
                <div style={{"flex":"1 1 auto","minWidth":"1044px","display":"flex","flexDirection":"column","background":"var(--surface-sunken)"}}>
                  {"\n\n      "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.TopBar title={"Licence pools and seats"} subtitle={"ItOpsLead N and finance"} {...DcProps(R(v," topBarProps "))} />
                  </div>
                  {"\n\n      "}
                  <div style={{"flex":"1 1 auto","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-2xl)"}}>
                    <div style={{"display":"flex","alignItems":"center","flexWrap":"wrap","gap":"10px 16px"}}>
                      <div style={{"display":"flex","alignItems":"center","flexWrap":"wrap","gap":"8px 12px","flex":"1 1 auto","minWidth":"0"}}>
                        <div style={{"display":"flex","alignItems":"baseline","gap":"9px","flex":"0 0 auto"}}>
                          <h1 style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","letterSpacing":"-.01em","lineHeight":"var(--lh-tight)","whiteSpace":"nowrap"}}>
                            {"Licence pools"}
                          </h1>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","whiteSpace":"nowrap"}}>
                            {"ItOpsLead N and finance"}
                          </span>
                        </div>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","flex":"0 0 auto","padding":"3px 8px","border":"1px dashed var(--border-default)","borderRadius":"4px","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)","whiteSpace":"nowrap"}}>
                          <i className={"ph ph-flask"} style={{"flex":"0 0 auto","fontSize":"12px"}} />
                          {"Sample data, not live"}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","gap":"10px","flex":"0 0 auto","marginLeft":"auto"}}>
                        <div style={{"position":"relative","flex":"0 0 auto"}}>
                          <button type={"button"} onClick={R(v," toggleExport ")} disabled={R(v," inputsOff ")} aria-expanded={R(v," exportOpen ")} title={"Export what is on screen"} style={S(Rs(v,["display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 12px;border:1px solid var(--border-default);border-radius:6px;font-size:var(--text-sm);font-weight:600;color:"," exportFg ",";cursor:"," exportCursor ",";white-space:nowrap"]))} className={"scp0 scp1"}>
                            <i className={Rs(v,["ph "," exportBtnIcon ",""])} style={S(Rs(v,["font-size:14px;color:var(--text-muted);"," exportSpin ",""]))} />
                            {T(v," exportWord ")}
                            <i className={Rs(v,["ph "," exportIcon ",""])} style={{"fontSize":"12px","color":"var(--text-faint)"}} />
                          </button>
                          {R(v," exportOpen ") ? (<>
                            <div role={"menu"} style={{"position":"absolute","top":"40px","right":"0","zIndex":"40","width":"300px","background":"var(--surface-card)","border":"1px solid var(--border-default)","borderRadius":"8px","boxShadow":"0 10px 28px rgba(0,0,0,.14)","overflow":"hidden","animation":"ui-fade .12s ease both"}}>
                              <button type={"button"} role={"menuitem"} onClick={R(v," doExportPng ")} style={{"display":"flex","gap":"10px","width":"100%","padding":"11px 12px","textAlign":"left","borderBottom":"1px solid var(--border-subtle)","cursor":"pointer"}} className={"scp0"}>
                                <i className={"ph ph-image"} style={{"fontSize":"15px","color":"var(--text-muted)","marginTop":"2px"}} />
                                <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                  <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)"}}>
                                    {"Download PNG"}
                                  </span>
                                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)"}}>
                                    {"What is on screen now, in this theme."}
                                  </span>
                                </span>
                              </button>
                              <button type={"button"} role={"menuitem"} onClick={R(v," doExportCsv ")} style={{"display":"flex","gap":"10px","width":"100%","padding":"11px 12px","textAlign":"left","borderBottom":"1px solid var(--border-subtle)","cursor":"pointer"}} className={"scp0"}>
                                <i className={"ph ph-table"} style={{"fontSize":"15px","color":"var(--text-muted)","marginTop":"2px"}} />
                                <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                  <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)"}}>
                                    {"Download CSV"}
                                  </span>
                                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)"}}>
                                    {"Every product row under the filters set now, with its lane."}
                                  </span>
                                </span>
                              </button>
                              <p style={{"margin":"0","padding":"9px 12px","background":"var(--surface-sunken)","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                {"Both files carry the sample data warning in the first row."}
                              </p>
                            </div>
                          </>) : null}
                        </div>
                      </div>
                    </div>
                    <div style={{"display":"flex","alignItems":"center","flexWrap":"wrap","gap":"9px 14px","padding":"9px 20px","border":"1px solid var(--border-subtle)","borderRadius":"8px","background":"var(--surface-sunken)"}}>
                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)","flex":"0 0 auto"}}>
                        {"Lane"}
                      </span>
                      <div role={"group"} aria-label={"Filter by acquisition lane"} style={{"display":"flex","alignItems":"center","gap":"5px","flexWrap":"wrap"}}>
                        {Arr(R(v," laneFilters ")).map((__it, __i) => { const v13 = { ...v, "l": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <button type={"button"} onClick={R(v13," l.toggle ")} disabled={R(v13," inputsOff ")} aria-pressed={R(v13," l.on ")} title={R(v13," l.title ")} style={S(Rs(v13,["display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:1px solid "," l.line ",";border-radius:999px;font-size:var(--text-xs);font-weight:600;background:"," l.bg ",";color:"," l.fg ",";cursor:"," l.cursor ",";white-space:nowrap"]))} className={"scp2 scp1"}>
                              <i className={Rs(v13,["ph "," l.icon ",""])} style={{"fontSize":"11px"}} />
                              {T(v13," l.label ")}
                            </button>
                          </React.Fragment>
                        ) })}
                      </div>
                      <span style={{"width":"1px","height":"20px","background":"var(--border-subtle)","flex":"0 0 auto"}} />
                      <div role={"group"} aria-label={"Filter by team or by orphan status"} style={{"display":"flex","alignItems":"center","gap":"5px","flexWrap":"wrap"}}>
                        {Arr(R(v," otherFilters ")).map((__it, __i) => { const v13 = { ...v, "f": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <button type={"button"} onClick={R(v13," f.toggle ")} disabled={R(v13," inputsOff ")} aria-pressed={R(v13," f.on ")} style={S(Rs(v13,["display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:1px solid "," f.line ",";border-radius:999px;font-size:var(--text-xs);font-weight:600;background:"," f.bg ",";color:"," f.fg ",";cursor:"," f.cursor ",";white-space:nowrap"]))} className={"scp2 scp1"}>
                              <i className={Rs(v13,["ph "," f.icon ",""])} style={{"fontSize":"11px"}} />
                              {T(v13," f.label ")}
                            </button>
                          </React.Fragment>
                        ) })}
                      </div>
                      {R(v," filtersOn ") ? (<>
                        <button type={"button"} onClick={R(v," clearFilters ")} style={{"display":"inline-flex","alignItems":"center","gap":"6px","height":"28px","padding":"0 10px","border":"1px solid var(--border-default)","borderRadius":"6px","fontSize":"var(--text-xs)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","flex":"0 0 auto"}} className={"scp3 scp1"}>
                          <i className={"ph ph-funnel-x"} style={{"fontSize":"12px"}} />
                          {"Clear the filters"}
                        </button>
                      </>) : null}
                      <span style={{"flex":"1 0 0","minWidth":"0"}} />
                      {R(v," reviewBtn ") ? (<>
                        <button type={"button"} onClick={R(v," openReview ")} style={{"display":"inline-flex","alignItems":"center","gap":"8px","height":"34px","padding":"0 14px","background":"var(--accent)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-on-accent)","cursor":"pointer","transition":"filter .14s ease","whiteSpace":"nowrap","flex":"0 0 auto"}} className={"scp4 scp5"}>
                          <i className={"ph ph-list-checks"} style={{"fontSize":"15px"}} />
                          {T(v," reviewBtn ")}
                        </button>
                      </>) : null}
                    </div>
                    {R(v," isLoading ") ? (<>
                      <div aria-busy={"true"} style={{"flex":"1","minHeight":"0","overflowY":"auto","padding":"14px 20px","display":"flex","flexDirection":"column","gap":"10px"}}>
                        <div style={{"display":"flex","alignItems":"center","gap":"9px"}}>
                          <i className={"ph ph-circle-notch"} style={{"fontSize":"15px","color":"var(--text-muted)","animation":"ui-spin .9s linear infinite","display":"block"}} />
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)"}}>
                            {"Reading seats owned, seats assigned and holder status from each licence engine. ServiceHub wifi is slow today."}
                          </span>
                        </div>
                        {Arr(R(v," skeletons ")).map((__it, __i) => { const v13 = { ...v, "s": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"8px","padding":"12px 14px","display":"flex","gap":"14px","alignItems":"center","animation":"ui-pulse 1.4s ease-in-out infinite"}}>
                              <span style={{"flex":"1 1 auto","height":"13px","borderRadius":"3px","background":"var(--surface-inset)"}} />
                              <span style={{"flex":"0 0 88px","height":"13px","borderRadius":"3px","background":"var(--surface-inset)"}} />
                              <span style={{"flex":"0 0 88px","height":"13px","borderRadius":"3px","background":"var(--surface-inset)"}} />
                              <span style={{"flex":"0 0 120px","height":"13px","borderRadius":"3px","background":"var(--surface-inset)"}} />
                            </div>
                          </React.Fragment>
                        ) })}
                      </div>
                    </>) : null}
                    {R(v," isLoadError ") ? (<>
                      <div style={{"flex":"1","minHeight":"0","overflowY":"auto","padding":"34px 20px","display":"flex","justifyContent":"center"}}>
                        <div style={{"maxWidth":"600px","display":"flex","gap":"12px","padding":"16px 18px","background":"var(--surface-inset)","border":"1px solid var(--border-default)","borderRadius":"8px","height":"fit-content"}}>
                          <i className={"ph ph-wifi-slash"} style={{"flex":"0 0 auto","fontSize":"20px","color":"var(--text-heading)","marginTop":"2px"}} />
                          <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
                            <h2 style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)"}}>
                              {"The seat counts did not load."}
                            </h2>
                            <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                              {"The licence engines did not answer, so no free seat figure can be trusted right now. Nothing was changed and nothing was lost. No reclaim was proposed and nobody lost access. Do not raise a purchase off this screen until it loads, because that is exactly how a seat we already own gets bought twice."}
                            </p>
                            <button type={"button"} onClick={R(v," retryLoad ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"8px","height":"34px","padding":"0 13px","background":"var(--surface-card)","border":"1px solid var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scp0 scp1"}>
                              <i className={"ph ph-arrows-clockwise"} style={{"fontSize":"14px"}} />
                              {"Load the pools again"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </>) : null}
                    {R(v," isReady ") ? (<>
                      <div style={{"flex":"1","minHeight":"0","overflowY":"auto"}}>
                        <section aria-label={"Vendor behaviour you must know before reclaiming"} style={{"padding":"12px 20px 13px","background":"var(--surface-card)","borderBottom":"1px solid var(--border-default)"}}>
                          <div style={{"display":"flex","alignItems":"center","gap":"9px","marginBottom":"9px","flexWrap":"wrap"}}>
                            <i className={"ph ph-warning-diamond"} style={{"fontSize":"15px","color":"var(--text-faint)"}} />
                            <h2 style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Vendor behaviour, read before you reclaim"}
                            </h2>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4","textWrap":"pretty"}}>
                              {"Each one can quietly take access from a working person or quietly overspend."}
                            </span>
                          </div>
                          <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit,minmax(300px,1fr))","gap":"9px"}}>
                            {Arr(R(v," traps ")).map((__it, __i) => { const v15 = { ...v, "t": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div style={S(Rs(v15,["display:flex;flex-direction:column;gap:5px;padding:11px 12px;border:1px solid "," t.line ",";border-radius:8px;background:"," t.bg ",""]))}>
                                  <div style={{"display":"flex","alignItems":"center","gap":"8px","flexWrap":"wrap"}}>
                                    <i className={Rs(v15,["ph "," t.icon ",""])} style={S(Rs(v15,["font-size:14px;color:"," t.accent ",""]))} />
                                    <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.3","textWrap":"pretty"}}>
                                      {T(v15," t.vendor ")}
                                    </span>
                                    <span style={S(Rs(v15,["display:inline-flex;align-items:center;gap:5px;font-size:var(--text-xs);font-weight:700;color:"," t.accent ",";line-height:1.4;white-space:nowrap"]))}>
                                      <i className={Rs(v15,["ph "," t.stateIcon ",""])} style={{"fontSize":"10px"}} />
                                      {T(v15," t.word ")}
                                    </span>
                                  </div>
                                  <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                    {T(v15," t.body ")}
                                  </span>
                                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                    {T(v15," t.why ")}
                                  </span>
                                </div>
                              </React.Fragment>
                            ) })}
                          </div>
                        </section>
                        <section style={{"padding":"13px 20px 15px","borderBottom":"1px solid var(--border-subtle)"}}>
                          <div style={{"display":"flex","alignItems":"center","gap":"10px","marginBottom":"10px","flexWrap":"wrap"}}>
                            <i className={"ph ph-squares-four"} style={{"fontSize":"15px","color":"var(--text-faint)"}} />
                            <h3 style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Products and seats"}
                            </h3>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4","textWrap":"pretty"}}>
                              {"Free seats are seats owned minus seats assigned. This is the check that runs before finance is ever asked."}
                            </span>
                          </div>
                          <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"8px","overflow":"hidden"}}>
                            <div style={{"display":"grid","gridTemplateColumns":"30px minmax(0,1.45fr) 148px 88px 88px 168px 176px 108px","gap":"10px","padding":"8px 12px","background":"var(--surface-sunken)","borderBottom":"1px solid var(--border-subtle)","position":"sticky","top":"0","zIndex":"5"}}>
                              <span style={{"display":"flex","alignItems":"center","justifyContent":"center"}}>
                                <input type={"checkbox"} checked={(R(v," allChecked ")) ?? false} onChange={R(v," toggleAll ")} aria-label={"Select every poolable row in view"} style={{"width":"14px","height":"14px","accentColor":"var(--text-muted)","cursor":"pointer"}} />
                              </span>
                              {Arr(R(v," tableHeaders ")).map((__it, __i) => { const v16 = { ...v, "h": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  <span style={S(Rs(v16,["font-size:var(--text-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--text-faint);line-height:1.35;text-align:"," h.align ",";text-wrap:pretty"]))}>
                                    {T(v16," h.label ")}
                                  </span>
                                </React.Fragment>
                              ) })}
                            </div>
                            {Arr(R(v," products ")).map((__it, __i) => { const v15 = { ...v, "p": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div style={S(Rs(v15,["display:grid;grid-template-columns:30px minmax(0,1.45fr) 148px 88px 88px 168px 176px 108px;gap:10px;padding:10px 12px;border-bottom:1px solid var(--border-subtle);align-items:center;transition:background .12s ease;background:"," p.rowBg ",""]))} className={"scp0"}>
                                  <span style={{"display":"flex","alignItems":"center","justifyContent":"center"}}>
                                    {R(v15," p.selectable ") ? (<>
                                      <input type={"checkbox"} checked={(R(v15," p.checked ")) ?? false} onChange={R(v15," p.toggle ")} aria-label={R(v15," p.selectLabel ")} style={{"width":"14px","height":"14px","accentColor":"var(--text-muted)","cursor":"pointer"}} />
                                    </>) : null}
                                    {R(v15," p.notSelectable ") ? (<>
                                      <i className={"ph ph-minus"} title={R(v15," p.notSelectableWhy ")} style={{"fontSize":"12px","color":"var(--text-faint)"}} />
                                    </>) : null}
                                  </span>
                                  <span style={{"minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                                    <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.35","textWrap":"pretty"}}>
                                      {T(v15," p.name ")}
                                    </span>
                                    {R(v15," p.identity ") ? (<>
                                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                        {T(v15," p.identity ")}
                                      </span>
                                    </>) : null}
                                    {R(v15," p.sub ") ? (<>
                                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.45","textWrap":"pretty"}}>
                                        {T(v15," p.sub ")}
                                      </span>
                                    </>) : null}
                                  </span>
                                  <span style={{"display":"flex","flexDirection":"column","gap":"3px","alignItems":"flex-start"}}>
                                    <span style={S(Rs(v15,["display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:var(--text-xs);font-weight:700;line-height:1.35;background:"," p.laneBg ",";color:"," p.laneFg ",";text-wrap:pretty"]))}>
                                      <i className={Rs(v15,["ph "," p.laneIcon ",""])} style={{"fontSize":"10px"}} />
                                      {T(v15," p.lane ")}
                                    </span>
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4","textWrap":"pretty"}}>
                                      {T(v15," p.laneNote ")}
                                    </span>
                                  </span>
                                  <span style={{"display":"flex","alignItems":"baseline","gap":"4px","justifyContent":"flex-end","flexWrap":"wrap"}}>
                                    <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v15," p.owned ")}
                                    </span>
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 3px"}}>
                                      {"sample"}
                                    </span>
                                  </span>
                                  <span style={{"display":"flex","alignItems":"baseline","gap":"4px","justifyContent":"flex-end","flexWrap":"wrap"}}>
                                    <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.4","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v15," p.assigned ")}
                                    </span>
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 3px"}}>
                                      {"sample"}
                                    </span>
                                  </span>
                                  <span style={{"display":"flex","flexDirection":"column","gap":"2px","alignItems":"flex-start"}}>
                                    <span style={{"display":"inline-flex","alignItems":"baseline","gap":"5px","flexWrap":"wrap"}}>
                                      <span style={S(Rs(v15,["font-size:var(--text-md);font-weight:700;line-height:1.25;font-variant-numeric:tabular-nums;color:"," p.freeFg ",""]))}>
                                        {T(v15," p.free ")}
                                      </span>
                                      {R(v15," p.freeSample ") ? (<>
                                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 3px"}}>
                                          {"sample"}
                                        </span>
                                      </>) : null}
                                    </span>
                                    <span style={S(Rs(v15,["display:inline-flex;align-items:center;gap:5px;font-size:var(--text-xs);font-weight:700;line-height:1.4;color:"," p.freeFg ",";text-wrap:pretty"]))}>
                                      <i className={Rs(v15,["ph "," p.freeIcon ",""])} style={{"fontSize":"10px"}} />
                                      {T(v15," p.freeWord ")}
                                    </span>
                                  </span>
                                  <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                    {R(v15," p.cost ") ? (<>
                                      <span style={{"display":"inline-flex","alignItems":"baseline","gap":"5px","flexWrap":"wrap"}}>
                                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                          {T(v15," p.cost ")}
                                        </span>
                                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 3px"}}>
                                          {"sample"}
                                        </span>
                                      </span>
                                    </>) : null}
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                      {T(v15," p.renewal ")}
                                    </span>
                                  </span>
                                  {R(v15," p.hasAction ") ? (<>
                                    <button type={"button"} onClick={R(v15," p.act ")} title={R(v15," p.actTitle ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"6px","height":"30px","padding":"0 9px","border":"1px solid var(--border-default)","borderRadius":"6px","fontSize":"var(--text-xs)","fontWeight":"600","color":"var(--text-heading)","background":"var(--surface-card)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp6 scp1"}>
                                      <i className={Rs(v15,["ph "," p.actIcon ",""])} style={{"fontSize":"12px"}} />
                                      {T(v15," p.actWord ")}
                                    </button>
                                  </>) : null}
                                  {R(v15," p.noAction ") ? (<>
                                    <span title={R(v15," p.noActionWhy ")} style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4","textAlign":"center","textWrap":"pretty"}}>
                                      {T(v15," p.noAction ")}
                                    </span>
                                  </>) : null}
                                </div>
                              </React.Fragment>
                            ) })}
                            {R(v," productsEmpty ") ? (<>
                              <div style={{"display":"flex","flexDirection":"column","gap":"8px","alignItems":"flex-start","padding":"26px 16px"}}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)"}}>
                                  <i className={"ph ph-funnel-x"} style={{"fontSize":"16px","color":"var(--text-muted)"}} />
                                  {"No product matches these filters"}
                                </span>
                                <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","maxWidth":"620px","textWrap":"pretty"}}>
                                  {"The register of products is not empty. The filters set now are hiding every row, which is a different fact from owning no seats. Clear them and the rows come back."}
                                </span>
                                <button type={"button"} onClick={R(v," clearFilters ")} style={{"display":"inline-flex","alignItems":"center","gap":"7px","height":"34px","padding":"0 12px","border":"1px solid var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scp0 scp1"}>
                                  <i className={"ph ph-funnel-x"} style={{"fontSize":"14px"}} />
                                  {"Clear the filters"}
                                </button>
                              </div>
                            </>) : null}
                          </div>
                          <p style={{"margin":"9px 0 0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {"An OEM bundled row shows no free seat count and no transfer, because that lane is bound to one machine and cannot be pooled. It is the only lane carrying hardware facts, and it carries them because a machine is genuinely on the row. Bought outright is perpetual and transferable with nothing expiring behind it. Subscription is the only lane where the renewal clock runs and the only lane where an orphan seat is costing money every month."}
                          </p>
                        </section>
                        <div style={{"display":"grid","gridTemplateColumns":"minmax(0,1.12fr) minmax(0,1fr)","gap":"0","borderBottom":"1px solid var(--border-subtle)"}}>
                          <section style={{"padding":"13px 20px 15px","borderRight":"1px solid var(--border-subtle)","minWidth":"0"}}>
                            <div style={{"display":"flex","alignItems":"center","gap":"9px","marginBottom":"10px","flexWrap":"wrap"}}>
                              <i className={"ph ph-drop-half-bottom"} style={{"fontSize":"15px","color":"var(--text-faint)"}} />
                              <h3 style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Orphan seats, the reclaim flow"}
                              </h3>
                              <a href={"#"} onClick={R(v," toS8 ")} style={{"display":"inline-flex","alignItems":"center","gap":"5px","fontSize":"var(--text-xs)","fontWeight":"600","lineHeight":"1.4","textDecoration":"underline","textUnderlineOffset":"3px","whiteSpace":"nowrap"}}>
                                {"Triage lives on the exception queues"}
                                <i className={"ph ph-arrow-up-right"} style={{"fontSize":"10px"}} />
                              </a>
                            </div>
                            {R(v," orphanBleed ") ? (<>
                              <div style={{"display":"flex","alignItems":"flex-end","gap":"20px","flexWrap":"wrap","padding":"11px 13px","background":"var(--surface-danger-soft)","border":"1px solid var(--text-danger)","borderRadius":"8px","marginBottom":"10px"}}>
                                <div style={{"display":"flex","flexDirection":"column","gap":"3px"}}>
                                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Billing into an empty chair"}
                                  </span>
                                  <span style={{"display":"flex","alignItems":"baseline","gap":"7px","flexWrap":"wrap"}}>
                                    <span style={{"fontSize":"var(--text-xl)","fontWeight":"700","lineHeight":"1.05","letterSpacing":"-.02em","color":"var(--text-danger)","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v," orphanBleed ")}
                                    </span>
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 4px"}}>
                                      {"sample"}
                                    </span>
                                  </span>
                                </div>
                                <div style={{"display":"flex","flexDirection":"column","gap":"3px"}}>
                                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                    {"Annualised if nobody reclaims"}
                                  </span>
                                  <span style={{"display":"flex","alignItems":"baseline","gap":"7px","flexWrap":"wrap"}}>
                                    <span style={{"fontSize":"var(--text-md)","fontWeight":"700","lineHeight":"1.2","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                      {T(v," orphanYear ")}
                                    </span>
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 4px"}}>
                                      {"sample"}
                                    </span>
                                  </span>
                                </div>
                              </div>
                              <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"8px","overflow":"hidden"}}>
                                {Arr(R(v," orphans ")).map((__it, __i) => { const v17 = { ...v, "o": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    <div style={S(Rs(v17,["display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-bottom:1px solid var(--border-subtle);background:"," o.rowBg ",";transition:background .12s ease"]))} className={"scp0"}>
                                      <div style={{"display":"flex","alignItems":"flex-start","gap":"10px"}}>
                                        <span style={{"display":"flex","alignItems":"center","justifyContent":"center","flex":"0 0 auto","paddingTop":"2px"}}>
                                          <input type={"checkbox"} checked={(R(v17," o.checked ")) ?? false} onChange={R(v17," o.toggle ")} disabled={R(v17," o.selectOff ")} aria-label={R(v17," o.selectLabel ")} style={S(Rs(v17,["width:14px;height:14px;accent-color:var(--text-muted);cursor:"," o.selectCursor ",""]))} />
                                        </span>
                                        <span style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.35","textWrap":"pretty"}}>
                                            {T(v17," o.product ")}
                                          </span>
                                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                                            {T(v17," o.holder ")}
                                          </span>
                                          <span style={S(Rs(v17,["display:inline-flex;align-items:center;gap:6px;align-self:flex-start;font-size:var(--text-xs);font-weight:700;line-height:1.4;color:"," o.accent ",";text-wrap:pretty"]))}>
                                            <i className={Rs(v17,["ph "," o.icon ",""])} style={{"fontSize":"11px"}} />
                                            {T(v17," o.word ")}
                                          </span>
                                        </span>
                                        <span style={{"flex":"0 0 auto","display":"flex","flexDirection":"column","gap":"2px","alignItems":"flex-end"}}>
                                          <span style={{"display":"inline-flex","alignItems":"baseline","gap":"5px","flexWrap":"wrap","justifyContent":"flex-end"}}>
                                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","fontVariantNumeric":"tabular-nums","textAlign":"right"}}>
                                              {T(v17," o.cost ")}
                                            </span>
                                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 3px"}}>
                                              {"sample"}
                                            </span>
                                          </span>
                                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4","fontVariantNumeric":"tabular-nums","textAlign":"right"}}>
                                            {T(v17," o.days ")}
                                          </span>
                                        </span>
                                      </div>
                                      <div style={{"display":"flex","alignItems":"center","gap":"8px","flexWrap":"wrap","paddingLeft":"24px"}}>
                                        {Arr(R(v17," o.ladder ")).map((__it, __i) => { const v21 = { ...v17, "s": __it, $index: __i }; return (
                                          <React.Fragment key={__i}>
                                            <span style={S(Rs(v21,["display:inline-flex;align-items:center;gap:5px;font-size:var(--text-xs);font-weight:"," s.weight ",";line-height:1.4;color:"," s.fg ",";white-space:nowrap"]))}>
                                              <i className={Rs(v21,["ph "," s.icon ",""])} style={{"fontSize":"10px"}} />
                                              {T(v21," s.label ")}
                                            </span>
                                          </React.Fragment>
                                        ) })}
                                        <span style={{"flex":"1 0 0","minWidth":"0"}} />
                                        {R(v17," o.btnWord ") ? (<>
                                          <button type={"button"} onClick={R(v17," o.act ")} disabled={R(v17," o.btnOff ")} aria-disabled={R(v17," o.btnOffAria ")} title={R(v17," o.btnTitle ")} style={S(Rs(v17,["display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 10px;border:1px solid "," o.btnLine ",";border-radius:6px;font-size:var(--text-xs);font-weight:600;color:"," o.btnFg ",";background:"," o.btnBg ",";cursor:"," o.btnCursor ",";white-space:nowrap"]))} className={"scp0 scp1"}>
                                            <i className={Rs(v17,["ph "," o.btnIcon ",""])} style={S(Rs(v17,["font-size:12px;"," o.btnSpin ",""]))} />
                                            {T(v17," o.btnWord ")}
                                          </button>
                                        </>) : null}
                                        {R(v17," o.keepWord ") ? (<>
                                          <button type={"button"} onClick={R(v17," o.keep ")} title={R(v17," o.keepTitle ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"6px","height":"30px","padding":"0 10px","border":"1px solid var(--border-default)","borderRadius":"6px","fontSize":"var(--text-xs)","fontWeight":"600","color":"var(--text-heading)","background":"var(--surface-card)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp6 scp1"}>
                                            <i className={"ph ph-hand-palm"} style={{"fontSize":"12px"}} />
                                            {T(v17," o.keepWord ")}
                                          </button>
                                        </>) : null}
                                      </div>
                                      {R(v17," o.banner ") ? (<>
                                        <div style={S(Rs(v17,["display:flex;gap:9px;margin-left:24px;padding:9px 11px;border:1px solid "," o.bannerLine ",";border-radius:7px;background:"," o.bannerBg ",""]))}>
                                          <i className={Rs(v17,["ph "," o.bannerIcon ",""])} style={S(Rs(v17,["flex:0 0 auto;font-size:14px;color:"," o.bannerAccent ",";margin-top:1px"]))} />
                                          <div style={{"display":"flex","flexDirection":"column","gap":"3px"}}>
                                            <span style={S(Rs(v17,["font-size:var(--text-xs);font-weight:700;color:"," o.bannerAccent ",";line-height:1.35;text-wrap:pretty"]))}>
                                              {T(v17," o.banner ")}
                                            </span>
                                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                              {T(v17," o.bannerBody ")}
                                            </span>
                                            {R(v17," o.bannerAction ") ? (<>
                                              <button type={"button"} onClick={R(v17," o.bannerRun ")} style={{"alignSelf":"flex-start","marginTop":"3px","display":"inline-flex","alignItems":"center","gap":"6px","height":"28px","padding":"0 10px","border":"1px solid var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","background":"var(--surface-card)","cursor":"pointer"}} className={"scp0 scp1"}>
                                                <i className={Rs(v17,["ph "," o.bannerActionIcon ",""])} style={{"fontSize":"12px"}} />
                                                {T(v17," o.bannerAction ")}
                                              </button>
                                            </>) : null}
                                          </div>
                                        </div>
                                      </>) : null}
                                    </div>
                                  </React.Fragment>
                                ) })}
                                <p style={{"margin":"0","padding":"9px 12px","background":"var(--surface-sunken)","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                  {"A seat with no live holder past thirty days has broken the rule and is red with its words. Inside thirty days it is grey, exactly as the exception queues render it. Reclaim never runs on one click anywhere on this screen: it proposes, you review who loses what, then you confirm. These rows carry no serial, no purchase year, no RAM and no storage, because a seat is not a machine."}
                                </p>
                              </div>
                            </>) : null}
                            {R(v," orphanClear ") ? (<>
                              <div style={{"display":"flex","gap":"11px","padding":"13px 14px","background":"var(--surface-success-soft)","border":"1px solid var(--text-success)","borderRadius":"8px"}}>
                                <i className={"ph-fill ph-check-circle"} style={{"flex":"0 0 auto","fontSize":"18px","color":"var(--text-success)","marginTop":"1px"}} />
                                <div style={{"display":"flex","flexDirection":"column","gap":"4px"}}>
                                  <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.35"}}>
                                    {"No seat is billing into an empty chair"}
                                  </span>
                                  <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                    {"Every seat on every product has a live holder behind it. A seat lands here when its holder leaves NorthstarOps and the seat keeps billing, and it leaves this list by being reclaimed rather than by being ignored or aged out. An empty list here is the system working and the money staying put."}
                                  </span>
                                </div>
                              </div>
                            </>) : null}
                            {R(v," orphanFiltered ") ? (<>
                              <div style={{"display":"flex","flexDirection":"column","gap":"8px","alignItems":"flex-start","padding":"20px 14px","border":"1px solid var(--border-subtle)","borderRadius":"8px"}}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"8px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                                  <i className={"ph ph-funnel-x"} style={{"fontSize":"15px","color":"var(--text-muted)"}} />
                                  {"No orphan seat matches these filters"}
                                </span>
                                <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                  {"Orphan seats exist in this period. The filters set now are hiding them, which is not the same as there being none. Clear the filters to see them again."}
                                </span>
                                <button type={"button"} onClick={R(v," clearFilters ")} style={{"display":"inline-flex","alignItems":"center","gap":"7px","height":"32px","padding":"0 11px","border":"1px solid var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scp0 scp1"}>
                                  <i className={"ph ph-funnel-x"} style={{"fontSize":"12px"}} />
                                  {"Clear the filters"}
                                </button>
                              </div>
                            </>) : null}
                          </section>
                          <section style={{"padding":"13px 20px 15px","minWidth":"0"}}>
                            <div style={{"display":"flex","alignItems":"center","gap":"9px","marginBottom":"10px","flexWrap":"wrap"}}>
                              <i className={"ph ph-users-three"} style={{"fontSize":"15px","color":"var(--text-faint)"}} />
                              <h3 style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                {"Seat cost by team"}
                              </h3>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4"}}>
                                {"Team names are sample placeholders"}
                              </span>
                            </div>
                            <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"8px","overflow":"hidden"}}>
                              <div style={{"display":"grid","gridTemplateColumns":"minmax(0,1.2fr) 76px 168px 132px","gap":"10px","padding":"8px 12px","background":"var(--surface-sunken)","borderBottom":"1px solid var(--border-subtle)"}}>
                                {Arr(R(v," teamHeaders ")).map((__it, __i) => { const v17 = { ...v, "h": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    <span style={S(Rs(v17,["font-size:var(--text-xs);font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--text-faint);line-height:1.35;text-align:"," h.align ",";text-wrap:pretty"]))}>
                                      {T(v17," h.label ")}
                                    </span>
                                  </React.Fragment>
                                ) })}
                              </div>
                              {Arr(R(v," teams ")).map((__it, __i) => { const v16 = { ...v, "t": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  <div style={{"display":"grid","gridTemplateColumns":"minmax(0,1.2fr) 76px 168px 132px","gap":"10px","padding":"9px 12px","borderBottom":"1px solid var(--border-subtle)","alignItems":"center","transition":"background .12s ease"}} className={"scp0"}>
                                    <span style={{"minWidth":"0","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.35","textWrap":"pretty"}}>
                                      {T(v16," t.name ")}
                                    </span>
                                    <span style={{"display":"inline-flex","alignItems":"baseline","gap":"4px","justifyContent":"flex-end","flexWrap":"wrap"}}>
                                      <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.4","fontVariantNumeric":"tabular-nums"}}>
                                        {T(v16," t.seats ")}
                                      </span>
                                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 3px"}}>
                                        {"sample"}
                                      </span>
                                    </span>
                                    <span style={{"display":"inline-flex","alignItems":"baseline","gap":"5px","justifyContent":"flex-end","flexWrap":"wrap"}}>
                                      <span style={S(Rs(v16,["font-size:var(--text-sm);line-height:1.4;font-variant-numeric:tabular-nums;text-align:right;font-weight:"," t.weight ",";color:"," t.fg ",";text-wrap:pretty"]))}>
                                        {T(v16," t.cost ")}
                                      </span>
                                      {R(v16," t.sample ") ? (<>
                                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"0 3px"}}>
                                          {"sample"}
                                        </span>
                                      </>) : null}
                                    </span>
                                    <span style={S(Rs(v16,["display:inline-flex;align-items:center;gap:5px;justify-content:flex-end;font-size:var(--text-xs);font-weight:700;line-height:1.4;color:"," t.orphanFg ",";text-align:right;text-wrap:pretty"]))}>
                                      <i className={Rs(v16,["ph "," t.orphanIcon ",""])} style={{"fontSize":"10px"}} />
                                      {T(v16," t.orphanWord ")}
                                    </span>
                                  </div>
                                </React.Fragment>
                              ) })}
                            </div>
                            <p style={{"margin":"9px 0 0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                              {"Central IT carries no rollup because the per team split of its shared seats is not captured yet. That line says so rather than showing a figure, because a blended number nobody can trace is worse than an honest gap. Finance reads this column and pushes IT to reclaim; the custody write itself happens on the reclaim flow beside it."}
                            </p>
                          </section>
                        </div>
                        <footer style={{"background":"var(--surface-card)"}}>
                          <div style={{"display":"flex","alignItems":"center","gap":"14px","flexWrap":"wrap","padding":"9px 20px","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-sunken)"}}>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Keys"}
                            </span>
                            {Arr(R(v," keyHints ")).map((__it, __i) => { const v15 = { ...v, "k": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.4","whiteSpace":"nowrap"}}>
                                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 5px","background":"var(--surface-card)"}}>
                                    {T(v15," k.key ")}
                                  </span>
                                  {T(v15," k.what ")}
                                </span>
                              </React.Fragment>
                            ) })}
                          </div>
                          <button type={"button"} onClick={R(v," toggleDefs ")} aria-expanded={R(v," defsOpen ")} style={{"display":"flex","alignItems":"center","gap":"9px","width":"100%","padding":"10px 20px","textAlign":"left","cursor":"pointer"}} className={"scp0 scp1"}>
                            <i className={"ph ph-book-open-text"} style={{"fontSize":"15px","color":"var(--text-faint)"}} />
                            <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)"}}>
                              {"Definitions and sources"}
                            </span>
                            <i className={Rs(v,["ph "," defsIcon ",""])} style={{"fontSize":"13px","color":"var(--text-faint)"}} />
                          </button>
                          {R(v," defsOpen ") ? (<>
                            <div style={{"padding":"2px 20px 16px","borderTop":"1px solid var(--border-subtle)"}}>
                              <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit,minmax(278px,1fr))","gap":"0 28px"}}>
                                {Arr(R(v," definitions ")).map((__it, __i) => { const v17 = { ...v, "d": __it, $index: __i }; return (
                                  <React.Fragment key={__i}>
                                    <div style={{"display":"flex","flexDirection":"column","gap":"2px","padding":"9px 0","borderBottom":"1px solid var(--border-subtle)"}}>
                                      <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.3","textWrap":"pretty"}}>
                                        {T(v17," d.k ")}
                                      </span>
                                      <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                        {T(v17," d.v ")}
                                      </span>
                                    </div>
                                  </React.Fragment>
                                ) })}
                              </div>
                            </div>
                          </>) : null}
                          <p style={{"margin":"0","padding":"11px 20px 15px","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.6","textWrap":"pretty"}}>
                            {"Sources. Seats owned read from each vendor licence engine. Seats assigned read from the same engine and matched against holders. Holder status, exit dates and team read from hrms. Costs read from the subscription invoices attached to each product. Orphan status derived from a seat still assigned with no live holder behind it. OEM bundled rows read their machine facts from intake and the vendor serial lookup, captured on a date and never streamed. Nothing on this screen enrols or configures a device. Every figure shown is sample data for design review, so none of it should be quoted as fact, and no fleet total appears anywhere because that number is not proven."}
                          </p>
                        </footer>
                      </div>
                    </>) : null}
                    {R(v," selectionBar ") ? (<>
                      <div role={"status"} style={{"flex":"0 0 auto","display":"flex","alignItems":"center","gap":"11px","flexWrap":"wrap","padding":"10px 20px","background":"var(--surface-card)","borderTop":"1px solid var(--border-default)","boxShadow":"0 -8px 22px rgba(0,0,0,.07)","animation":"ui-fade .14s ease both"}}>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"8px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","whiteSpace":"nowrap"}}>
                          <i className={"ph ph-check-square"} style={{"fontSize":"15px","color":"var(--text-muted)"}} />
                          {T(v," selectionBar ")}
                        </span>
                        <span style={{"width":"1px","height":"20px","background":"var(--border-subtle)"}} />
                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","maxWidth":"420px","textWrap":"pretty"}}>
                          {"Bulk proposes and then asks you to confirm, one review for the whole selection. It is not a faster way to skip the review."}
                        </span>
                        <span style={{"flex":"1 0 0","minWidth":"0"}} />
                        <button type={"button"} onClick={R(v," proposeBulk ")} style={{"display":"inline-flex","alignItems":"center","gap":"7px","height":"32px","padding":"0 12px","border":"1px solid var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","background":"var(--surface-card)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp0 scp1"}>
                          <i className={"ph ph-list-checks"} style={{"fontSize":"14px"}} />
                          {"Propose a reclaim for the selection"}
                        </button>
                        <button type={"button"} onClick={R(v," clearSelection ")} style={{"height":"32px","padding":"0 10px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","textDecoration":"underline","textDecorationColor":"var(--border-default)","textUnderlineOffset":"3px","whiteSpace":"nowrap"}} className={"scp7"}>
                          {"Clear the selection"}
                        </button>
                      </div>
                    </>) : null}
                    {R(v," review ") ? (<>
                      <div role={"dialog"} aria-label={"Review the proposed reclaim"} style={{"position":"absolute","top":"0","right":"0","bottom":"0","zIndex":"60","width":"452px","maxWidth":"94vw","display":"flex","flexDirection":"column","background":"var(--surface-card)","borderLeft":"1px solid var(--border-default)","boxShadow":"-14px 0 36px rgba(0,0,0,.16)","animation":"ui-slide .16s ease both"}}>
                        <div style={{"flex":"0 0 auto","display":"flex","alignItems":"flex-start","gap":"11px","padding":"13px 15px","borderBottom":"1px solid var(--border-default)"}}>
                          <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"3px"}}>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {T(v," review.step ")}
                            </span>
                            <span style={{"fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","textWrap":"pretty"}}>
                              {T(v," review.title ")}
                            </span>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                              {T(v," review.sub ")}
                            </span>
                          </div>
                          <button type={"button"} onClick={R(v," closeReview ")} aria-label={"Close without reclaiming anything"} title={"Close without reclaiming anything"} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","width":"30px","height":"30px","border":"1px solid var(--border-default)","borderRadius":"6px","color":"var(--text-muted)","cursor":"pointer"}} className={"scp8 scp1"}>
                            <i className={"ph ph-x"} style={{"fontSize":"14px"}} />
                          </button>
                        </div>
                        <div style={{"flex":"1","minHeight":"0","overflowY":"auto","padding":"13px 15px","display":"flex","flexDirection":"column","gap":"11px"}}>
                          {Arr(R(v," review.items ")).map((__it, __i) => { const v14 = { ...v, "i": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <div style={{"display":"flex","flexDirection":"column","gap":"6px","padding":"12px 13px","border":"1px solid var(--border-default)","borderRadius":"8px","background":"var(--surface-sunken)"}}>
                                <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.3","textWrap":"pretty"}}>
                                  {T(v14," i.product ")}
                                </span>
                                <div style={{"display":"flex","flexDirection":"column","gap":"4px"}}>
                                  {Arr(R(v14," i.facts ")).map((__it, __i) => { const v18 = { ...v14, "f": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      <span style={{"display":"flex","gap":"8px","alignItems":"baseline"}}>
                                        <span style={{"flex":"0 0 108px","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".04em","textTransform":"uppercase","color":"var(--text-faint)","lineHeight":"1.45","textWrap":"pretty"}}>
                                          {T(v18," f.k ")}
                                        </span>
                                        <span style={{"flex":"1","minWidth":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                          {T(v18," f.v ")}
                                        </span>
                                      </span>
                                    </React.Fragment>
                                  ) })}
                                </div>
                                {R(v14," i.caution ") ? (<>
                                  <div style={{"display":"flex","gap":"9px","padding":"9px 11px","border":"1px solid var(--border-default)","borderRadius":"7px","background":"var(--surface-inset)"}}>
                                    <i className={"ph ph-warning-circle"} style={{"flex":"0 0 auto","fontSize":"14px","color":"var(--text-heading)","marginTop":"1px"}} />
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                      {T(v14," i.caution ")}
                                    </span>
                                  </div>
                                </>) : null}
                              </div>
                            </React.Fragment>
                          ) })}
                          <p style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," review.foot ")}
                          </p>
                        </div>
                        <div style={{"flex":"0 0 auto","display":"flex","alignItems":"center","gap":"9px","flexWrap":"wrap","padding":"12px 15px","borderTop":"1px solid var(--border-default)","background":"var(--surface-card)"}}>
                          {R(v," review.confirmWord ") ? (<>
                            <button type={"button"} onClick={R(v," review.confirm ")} style={{"display":"inline-flex","alignItems":"center","gap":"8px","height":"36px","padding":"0 14px","border":"1px solid var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","background":"var(--surface-card)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp0 scp1"}>
                              <i className={"ph ph-check"} style={{"fontSize":"15px"}} />
                              {T(v," review.confirmWord ")}
                            </button>
                          </>) : null}
                          {R(v," review.busyWord ") ? (<>
                            <span style={{"display":"inline-flex","alignItems":"center","gap":"8px","height":"36px","padding":"0 14px","border":"1px solid var(--border-subtle)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-faint)","background":"var(--surface-inset)","whiteSpace":"nowrap"}}>
                              <i className={"ph ph-circle-notch"} style={{"fontSize":"14px","animation":"ui-spin .9s linear infinite","display":"block"}} />
                              {T(v," review.busyWord ")}
                            </span>
                          </>) : null}
                          {R(v," review.keepWord ") ? (<>
                            <button type={"button"} onClick={R(v," review.keep ")} style={{"display":"inline-flex","alignItems":"center","gap":"7px","height":"36px","padding":"0 12px","border":"1px solid var(--border-default)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp6 scp1"}>
                              <i className={"ph ph-hand-palm"} style={{"fontSize":"14px"}} />
                              {T(v," review.keepWord ")}
                            </button>
                          </>) : null}
                          <span style={{"flex":"1 0 0","minWidth":"0"}} />
                          <button type={"button"} onClick={R(v," closeReview ")} style={{"height":"36px","padding":"0 11px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","textDecoration":"underline","textDecorationColor":"var(--border-default)","textUnderlineOffset":"3px","whiteSpace":"nowrap"}} className={"scp7"}>
                            {"Close, reclaim nothing"}
                          </button>
                        </div>
                      </div>
                    </>) : null}
                    {R(v," reviewTools ") ? (<>
                      <div style={{"flex":"0 0 auto","borderTop":"1px dashed var(--border-default)","background":"var(--surface-inset)"}}>
                        <button type={"button"} onClick={R(v," toggleStates ")} aria-expanded={R(v," statesOpen ")} style={{"display":"flex","alignItems":"center","gap":"9px","width":"100%","padding":"8px 20px","textAlign":"left","cursor":"pointer"}} className={"scp0"}>
                          <i className={"ph ph-squares-four"} style={{"fontSize":"13px","color":"var(--text-faint)"}} />
                          <span style={{"flex":"1","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"States, review only"}
                          </span>
                          <i className={Rs(v,["ph "," statesIcon ",""])} style={{"fontSize":"12px","color":"var(--text-faint)"}} />
                        </button>
                        {R(v," statesOpen ") ? (<>
                          <div style={{"padding":"0 20px 11px","display":"flex","flexWrap":"wrap","gap":"5px"}}>
                            {Arr(R(v," stateJumps ")).map((__it, __i) => { const v15 = { ...v, "j": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <button type={"button"} onClick={R(v15," j.go ")} style={{"height":"26px","padding":"0 9px","border":"1px solid var(--border-default)","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"600","color":"var(--text-muted)","background":"var(--surface-card)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp9 scp1"}>
                                  {T(v15," j.label ")}
                                </button>
                              </React.Fragment>
                            ) })}
                          </div>
                        </>) : null}
                      </div>
                    </>) : null}
                    {R(v," toast ") ? (<>
                      <div role={"status"} aria-live={"polite"} style={S(Rs(v,["position:absolute;left:20px;bottom:18px;z-index:70;display:flex;align-items:center;gap:11px;max-width:660px;padding:11px 14px;background:var(--surface-card);border:1px solid var(--border-default);border-left:3px solid "," toastAccent ",";border-radius:8px;box-shadow:0 12px 30px rgba(0,0,0,.16);animation:ui-fade .16s ease both"]))}>
                        <i className={Rs(v,["ph-fill "," toastIcon ",""])} style={S(Rs(v,["flex:0 0 auto;font-size:17px;color:"," toastAccent ",""]))} />
                        <span style={{"display":"flex","flexDirection":"column","gap":"1px"}}>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.35","textWrap":"pretty"}}>
                            {T(v," toast ")}
                          </span>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                            {T(v," toastSub ")}
                          </span>
                        </span>
                        {R(v," toastRetry ") ? (<>
                          <button type={"button"} onClick={R(v," doRetryToast ")} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","gap":"6px","height":"30px","padding":"0 11px","border":"1px solid var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scp0 scp1"}>
                            <i className={"ph ph-arrows-clockwise"} style={{"fontSize":"12px"}} />
                            {"Try again"}
                          </button>
                        </>) : null}
                        <button type={"button"} onClick={R(v," hideToast ")} aria-label={"Dismiss this message"} title={"Dismiss this message"} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","width":"28px","height":"28px","borderRadius":"6px","color":"var(--text-faint)","cursor":"pointer"}} className={"scp8"}>
                          <i className={"ph ph-x"} style={{"fontSize":"13px"}} />
                        </button>
                      </div>
                    </>) : null}
                    {"\n\n      "}
                  </div>
                  {"\n    "}
                </div>
                {"\n  "}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  PRODUCTS = [
    { id: 'gw', name: 'Google Workspace', lane: 'sub', owned: '64', assigned: '64', free: 0, cost: '1,690 rupees a seat a month', renewal: 'Renews 1 Apr 2027', team: 'All teams' },
    { id: 'm365', name: 'Microsoft 365', lane: 'sub', owned: '48', assigned: '41', free: 7, cost: '2,100 rupees a seat a month', renewal: 'Renews 1 Jan 2027', team: 'All teams' },
    { id: 'figma', name: 'Figma', lane: 'sub', owned: '12', assigned: '12', free: 0, cost: '1,250 rupees a seat a month', renewal: 'Renews 15 Nov 2026', team: 'Marketing' },
    { id: 'atl', name: 'Atlassian', lane: 'sub', owned: '30', assigned: '26', free: 4, cost: '740 rupees a seat a month', renewal: 'Renews 1 Feb 2027', team: 'Technology' },
    { id: 'adobe', name: 'Adobe Creative Cloud', lane: 'sub', owned: '6', assigned: '6', free: 0, cost: '4,230 rupees a seat a month', renewal: 'Renews 20 Dec 2026', team: 'Marketing', adobe: true },
    { id: 'tally', name: 'Tally, perpetual licence', lane: 'bought', owned: '4', assigned: '3', free: 1, renewal: 'Nothing expires on this lane', team: 'Finance' },
    { id: 'winoem', name: 'Windows 11 Pro, OEM', lane: 'oem', owned: '1', assigned: '1', sn: 'OHL0257LN', year: 2025, ram: '16 GB RAM', ssd: '1 TB SSD', renewal: 'Bound to the machine for its life', team: 'Sales' },
    { id: 'winoem2', name: 'Windows 11 Pro, OEM', lane: 'oem', owned: '1', assigned: '1', sn: 'OHL0031AI', year: 2020, ram: '8 GB RAM', ssd: '512 GB SSD', below: true, belowWhy: 'Core i3 and 8 GB. Below the bar on both, which is about its age and not a breach.', renewal: 'Bound to the machine for its life', team: 'Operations' }
  ];

  ORPHANS = [
    { id: 'o1', product: 'Google Workspace seat', holder: 'Held by a leaver, exit date 12 May 2026, sample', days: '102 days orphaned, sample', cost: '1,690 rupees a month', broken: true, rule: 'No live holder for 102 days, past the thirty day rule', google: true, reminded: 3 },
    { id: 'o2', product: 'Microsoft 365 seat', holder: 'Held by Kavya S, Technology, still employed, sample', days: 'No sign in for 63 days, sample', cost: '2,100 rupees a month', broken: false, ms: true, rule: 'Microsoft activity based reclaim fired at roughly sixty days of no sign in', reminded: 1 },
    { id: 'o3', product: 'Figma seat', holder: 'Held by a leaver, exit date 15 Jul 2026, sample', days: '38 days orphaned, sample', cost: '1,250 rupees a month', broken: true, rule: 'No live holder for 38 days, past the thirty day rule', reminded: 2 },
    { id: 'o4', product: 'Atlassian seat', holder: 'Held by a leaver, exit date 10 Aug 2026, sample', days: '12 days orphaned, sample', cost: '740 rupees a month', broken: false, rule: 'No live holder for 12 days, inside the thirty day rule', reminded: 0 },
    { id: 'o5', product: 'Adobe Creative Cloud seat', holder: 'Held by a leaver, exit date 2 Jun 2026, sample', days: '81 days orphaned, sample', cost: '4,230 rupees a month', broken: true, rule: 'No live holder for 81 days, past the thirty day rule', reminded: 2 }
  ];

  TEAMS = [
    { name: 'Technology, sample', seats: '38', cost: '68,400 rupees a month', sampleFig: true, orphans: 1 },
    { name: 'Operations, sample', seats: '26', cost: '43,900 rupees a month', sampleFig: true, orphans: 0 },
    { name: 'Marketing, sample', seats: '14', cost: '39,600 rupees a month', sampleFig: true, orphans: 2 },
    { name: 'Sales, sample', seats: '19', cost: '32,110 rupees a month', sampleFig: true, orphans: 1 },
    { name: 'Finance, sample', seats: '9', cost: '15,210 rupees a month', sampleFig: true, orphans: 0 },
    { name: 'Central IT, shared seats', seats: '11', cost: 'Not captured per team yet', sampleFig: false, orphans: 1 }
  ];

  state = {
    scene: 'default',
    query: '', lanes: {}, flags: {},
    selected: {}, rowState: {}, review: null,
    exporting: false, exportOpen: false,
    defsOpen: false, statesOpen: false,
    toast: null, toastSub: null, toastKind: 'ok', toastRetry: null
  };

  componentDidMount() {
    const map = {
      'Default, populated': 'default', 'Loading': 'loading', 'Load failed': 'error',
      'No orphan seats': 'noOrphans', 'Filtered to nothing': 'filtered'
    };
    this.setState({ scene: map[this.props.scenario] || 'default' });
  }
  componentWillUnmount() { clearTimeout(this._t); clearTimeout(this._tt); }

  latency() { return this.props.slowNetwork ? 2600 : 900; }

  flash(msg, sub, kind, retry) {
    clearTimeout(this._tt);
    this.setState({ toast: msg, toastSub: sub, toastKind: kind || 'ok', toastRetry: retry || null });
    if (kind !== 'error') this._tt = setTimeout(() => this.setState({ toast: null }), 6500);
  }

  retryLoad = () => {
    clearTimeout(this._t);
    this.setState({ scene: 'loading', toast: null, review: null });
    this._t = setTimeout(() => this.setState({ scene: 'default' }), this.latency());
  };

  setRow(id, v) {
    const rs = Object.assign({}, this.state.rowState);
    if (v) rs[id] = v; else delete rs[id];
    this.setState({ rowState: rs });
  }

  propose = (ids) => {
    const rs = Object.assign({}, this.state.rowState);
    ids.forEach(id => { rs[id] = 'proposed'; });
    this.setState({ rowState: rs, review: { ids: ids, step: 'review' }, toast: null });
  };

  confirm = () => {
    const r = this.state.review;
    if (!r) return;
    const ids = r.ids;
    clearTimeout(this._t);
    const rs = Object.assign({}, this.state.rowState);
    ids.forEach(id => { rs[id] = 'inflight'; });
    this.setState({ rowState: rs, review: Object.assign({}, r, { step: 'inflight' }) });
    this._t = setTimeout(() => {
      const done = Object.assign({}, this.state.rowState);
      if (this.props.failReclaim) {
        ids.forEach(id => { done[id] = 'failed'; });
        this.setState({ rowState: done, review: null });
        return this.flash('The reclaim did not commit.', 'The licence engine did not answer. Nobody lost access and no seat changed hands, so nothing needs undoing. The proposal is still on the row.', 'error', 'reclaim');
      }
      ids.forEach(id => {
        const o = this.ORPHANS.filter(x => x.id === id)[0];
        done[id] = o && o.google ? 'residual' : 'done';
      });
      this.setState({ rowState: done, review: null, selected: {} });
      const anyGoogle = ids.some(id => { const o = this.ORPHANS.filter(x => x.id === id)[0]; return o && o.google; });
      this.flash(
        ids.length === 1 ? 'Seat reclaimed.' : ids.length + ' seats reclaimed.',
        anyGoogle
          ? 'One of these is a Google seat, so it is not finished. Suspension does not revoke third party tokens, and that row now carries the revocation step as the remaining work.'
          : 'Billing stops at the next cycle. Each reclaim is written as a movement carrying you, this console and the timestamp.'
      );
    }, this.latency());
  };

  keepSeat = (id) => {
    this.setRow(id, 'kept');
    this.setState({ review: null });
    this.flash('Seat kept.', 'The proposal was wrong and is recorded as declined, so the same inactivity signal will not re open it for another sixty days. Nobody lost access.');
  };

  runExport = (what) => {
    clearTimeout(this._t);
    this.setState({ exporting: true, exportOpen: false, toast: null });
    this._t = setTimeout(() => {
      this.setState({ exporting: false });
      this.flash(what + ' ready.', 'The sample data warning sits in the first row, because that is the number that ends up in a deck.');
    }, this.latency());
  };

  jump = (patch) => () => {
    clearTimeout(this._t);
    this.setState(Object.assign({
      toast: null, review: null, query: '', lanes: {}, flags: {}, selected: {}, rowState: {}, exporting: false
    }, patch));
  };

  renderVals() {
    const st = this.state;
    const sc = st.scene;
    const ready = sc !== 'loading' && sc !== 'error';
    const inputsOff = !ready;

    const pill = (on) => on
      ? { line: 'var(--text-heading)', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' }
      : { line: 'var(--border-default)', bg: 'transparent', fg: 'var(--text-muted)' };

    const LANES = {
      oem: { word: 'OEM bundled', icon: 'ph-desktop-tower', note: 'Machine bound, not poolable' },
      bought: { word: 'Bought outright', icon: 'ph-lock-key-open', note: 'Perpetual and transferable' },
      sub: { word: 'Subscription', icon: 'ph-arrows-clockwise', note: 'Recurring and poolable' }
    };

    const onLanes = Object.keys(st.lanes).filter(k => st.lanes[k]);
    const needle = st.query.trim().toLowerCase();
    let prods = this.PRODUCTS.filter(p => {
      if (onLanes.length && onLanes.indexOf(p.lane) < 0) return false;
      if (st.flags.orphanOnly) {
        const has = this.ORPHANS.some(o => o.product.indexOf(p.name.split(',')[0]) === 0);
        if (!has) return false;
      }
      if (needle) {
        const hay = (p.name + ' ' + (p.team || '') + ' ' + (p.sn || '')).toLowerCase();
        if (hay.indexOf(needle) < 0) return false;
      }
      return true;
    });
    if (sc === 'filtered') prods = [];

    let orphans = this.ORPHANS.filter(o => {
      if (onLanes.length && onLanes.indexOf('sub') < 0) return false;
      if (needle) {
        const hay = (o.product + ' ' + o.holder).toLowerCase();
        if (hay.indexOf(needle) < 0) return false;
      }
      return true;
    });
    const orphanFiltered = sc !== 'noOrphans' && orphans.length === 0;
    if (sc === 'noOrphans') orphans = [];

    const selIds = Object.keys(st.selected).filter(k => st.selected[k]);
    const proposedIds = Object.keys(st.rowState).filter(k => st.rowState[k] === 'proposed');

    const ladderFor = (o) => {
      const n = o.reminded;
      return [
        { label: 'Reminded once', on: n >= 1 },
        { label: 'Reminded twice', on: n >= 2 },
        { label: 'Escalated to the manager', on: n >= 3 }
      ].map(s => ({
        label: s.label,
        icon: s.on ? 'ph-check-circle' : 'ph-circle-dashed',
        weight: s.on ? '700' : '400',
        fg: s.on ? 'var(--text-heading)' : 'var(--text-faint)'
      })).concat(n === 0 ? [{ label: 'Nobody has chased this yet', icon: 'ph-info', weight: '700', fg: 'var(--text-heading)' }] : []);
    };

    const rv = st.review;
    const reviewItems = rv ? rv.ids.map(id => {
      const o = this.ORPHANS.filter(x => x.id === id)[0];
      if (!o) return null;
      return {
        product: o.product,
        facts: [
          { k: 'Who loses it', v: o.holder },
          { k: 'Rule that fired', v: o.rule },
          { k: 'Cost to keep', v: o.cost + ', sample' },
          { k: 'What happens', v: 'The seat returns to the free pool and billing stops at the next cycle. The change is written as a movement carrying you, this console and the timestamp.' }
        ],
        caution: o.ms
          ? 'This proposal came from an inactivity signal, not from an exit. Kavya S is still employed and may simply not have signed in. The proposal is allowed to be wrong, so keep the seat if that is the case.'
          : o.google
            ? 'Google suspension does not revoke third party OAuth tokens or downstream SSO seats. This reclaim will land as a residual state, not a finished one, and the revocation step stays on the row until someone does it.'
            : ''
      };
    }).filter(Boolean) : [];

    const rowStateOf = (id) => st.rowState[id] || '';

    return {
      searchProps: { value: st.query, onChange: (e) => this.setState({ query: e.target.value }) },

      navMain: { groups: RAIL_MAIN, active: "licences", style: RAIL_STYLE },

      navGovernance: { groups: [{ label: "Governance", items: RAIL_GOVERNANCE }], style: GOV_STYLE },

      topBarProps: { title: 'Licence pools and seats', subtitle: 'ItOpsLead N and finance' },

      isLoading: sc === 'loading', isLoadError: sc === 'error', isReady: ready,
      skeletons: [1, 2, 3, 4, 5, 6], retryLoad: this.retryLoad, inputsOff: inputsOff,

      query: st.query, onQuery: (e) => this.setState({ query: e.target.value }),

      laneFilters: [
        { key: 'oem', label: 'OEM bundled', icon: 'ph-desktop-tower', title: 'Machine bound, not poolable' },
        { key: 'bought', label: 'Bought outright', icon: 'ph-lock-key-open', title: 'Perpetual and transferable' },
        { key: 'sub', label: 'Subscription', icon: 'ph-arrows-clockwise', title: 'Recurring and poolable' }
      ].map(l => Object.assign({
        label: l.label, icon: l.icon, title: l.title,
        on: st.lanes[l.key] ? 'true' : 'false',
        cursor: inputsOff ? 'not-allowed' : 'pointer',
        toggle: () => {
          const o = Object.assign({}, st.lanes);
          if (o[l.key]) delete o[l.key]; else o[l.key] = true;
          this.setState({ lanes: o });
        }
      }, pill(!!st.lanes[l.key]))),

      otherFilters: [
        { key: 'orphanOnly', label: 'Has an orphan seat', icon: 'ph-drop-half-bottom' },
        { key: 'freeOnly', label: 'Free seats available', icon: 'ph-check-circle' },
        { key: 'noneFree', label: 'Nothing free', icon: 'ph-warning-circle' }
      ].map(f => Object.assign({
        label: f.label, icon: f.icon,
        on: st.flags[f.key] ? 'true' : 'false',
        cursor: inputsOff ? 'not-allowed' : 'pointer',
        toggle: () => {
          const o = Object.assign({}, st.flags);
          if (o[f.key]) delete o[f.key]; else o[f.key] = true;
          this.setState({ flags: o });
        }
      }, pill(!!st.flags[f.key]))),

      filtersOn: onLanes.length > 0 || Object.keys(st.flags).length > 0 || needle.length > 0 || sc === 'filtered',
      clearFilters: () => this.setState({ lanes: {}, flags: {}, query: '', scene: sc === 'filtered' ? 'default' : sc }),

      reviewBtn: proposedIds.length
        ? 'Review ' + proposedIds.length + (proposedIds.length === 1 ? ' proposed reclaim' : ' proposed reclaims')
        : '',
      openReview: () => this.setState({ review: { ids: proposedIds, step: 'review' } }),

      traps: [
        {
          vendor: 'Google Workspace', word: 'Never finished on suspension alone',
          accent: 'var(--text-heading)', bg: 'var(--surface-inset)', line: 'var(--border-default)',
          icon: 'ph-key', stateIcon: 'ph-warning-circle',
          body: 'Suspending a Google account does not revoke third party OAuth tokens or downstream SSO seats. A reclaimed Google seat therefore lands in a residual state, not a settled one.',
          why: 'Green on that row would be a lie. The revocation step stays visible on the row until a person does it.'
        },
        {
          vendor: 'Microsoft 365', word: 'Proposals can be wrong',
          accent: 'var(--text-heading)', bg: 'var(--surface-inset)', line: 'var(--border-default)',
          icon: 'ph-user-focus', stateIcon: 'ph-info',
          body: 'Activity based reclaim fires at roughly sixty days of no sign in, which can propose taking the seat of someone who is still employed and simply has not signed in.',
          why: 'Every Microsoft proposal names the holder, shows the signal that fired it, and offers Keep the seat next to the reclaim.'
        },
        {
          vendor: 'Adobe Creative Cloud', word: 'Auto assignment is off, and stays off',
          accent: 'var(--text-muted)', bg: 'transparent', line: 'var(--border-default)',
          icon: 'ph-prohibit', stateIcon: 'ph-prohibit',
          body: 'Adobe auto assignment grants a seat to anyone who opens the app, without approval, and it never reclaims. It is off at the vendor and there is no control here to turn it on.',
          why: 'It is stated here rather than buried in a settings drawer, because a passing reader flipping it would over grant seats nobody approved.'
        }
      ],

      tableHeaders: [
        { label: 'Product', align: 'left' }, { label: 'Lane', align: 'left' },
        { label: 'Owned', align: 'right' }, { label: 'Assigned', align: 'right' },
        { label: 'Free', align: 'left' }, { label: 'Cost and renewal', align: 'left' },
        { label: 'Action', align: 'center' }
      ],

      allChecked: 'false',
      toggleAll: () => this.flash('Selection is per orphan seat.', 'Bulk reclaim works on the orphan list below, not on product rows, because a product is not a person losing access.'),

      products: prods.map(p => {
        const L = LANES[p.lane];
        const poolable = p.lane !== 'oem';
        const none = poolable && p.free === 0;
        return {
          name: p.name,
          identity: p.sn ? 'SN ' + p.sn + ' \u00b7 Bought ' + p.year + ' \u00b7 ' + p.ram + ' \u00b7 ' + p.ssd + ', sample' : '',
          sub: p.lane === 'oem' ? 'Bound to one machine' : p.team ? p.team + ', sample' : '',
          lane: L.word, laneIcon: L.icon, laneNote: L.note,
          laneBg: 'var(--surface-inset)', laneFg: 'var(--text-heading)',
          owned: p.owned, assigned: p.assigned,
          free: poolable ? String(p.free) : 'Not poolable',
          freeSample: poolable,
          freeWord: !poolable
            ? 'Machine bound, no pool'
            : none ? 'Nothing free, a purchase starts here' : 'Free to hand out now',
          freeFg: !poolable ? 'var(--text-muted)' : none ? 'var(--text-danger)' : 'var(--text-success)',
          freeIcon: !poolable ? 'ph-desktop-tower' : none ? 'ph-warning-circle' : 'ph-check-circle',
          rowBg: none ? 'var(--surface-danger-soft)' : 'transparent',
          cost: p.cost || '',
          renewal: p.renewal,
          selectable: false, notSelectable: true,
          notSelectableWhy: 'Selection happens on the orphan seats below, where a named person is losing access.',
          checked: 'false', selectLabel: '', toggle: null,
          hasAction: poolable && !none && !p.adobe,
          actWord: p.lane === 'bought' ? 'Transfer a seat' : 'Assign a free seat',
          actIcon: p.lane === 'bought' ? 'ph-arrows-left-right' : 'ph-user-plus',
          actTitle: p.lane === 'bought'
            ? 'Perpetual seats move from one person to another. Nothing is bought.'
            : 'Hand out a seat we already own. This is the check that stops a purchase.',
          act: () => this.flash(
            p.lane === 'bought' ? 'Transfer opened for ' + p.name + '.' : 'Assignment opened for ' + p.name + '.',
            'Nothing is bought. A seat we already own leaves the free pool and the movement is logged.'
          ),
          noAction: poolable
            ? (p.adobe ? 'Auto assignment off' : (none ? 'Nothing free to give' : ''))
            : 'Not poolable',
          noActionWhy: poolable
            ? (p.adobe
              ? 'Adobe auto assignment is off at the vendor. Seats here are granted one at a time with approval.'
              : 'No seat is free on this product, so there is nothing to hand out. This is the state that starts a purchase.')
            : 'An OEM licence is bound to its machine for the life of the machine and cannot be pooled or transferred.'
        };
      }),
      productsEmpty: prods.length === 0,

      orphanBleed: orphans.length ? '9,270 rupees a month' : '',
      orphanYear: '1,11,240 rupees a year',
      orphanClear: sc === 'noOrphans',
      orphanFiltered: orphanFiltered,

      orphans: orphans.map(o => {
        const s = rowStateOf(o.id);
        const busy = s === 'inflight';
        const done = s === 'done';
        const residual = s === 'residual';
        const kept = s === 'kept';
        const failed = s === 'failed';
        const proposed = s === 'proposed';
        return {
          product: o.product,
          holder: o.holder,
          days: o.days, cost: o.cost,
          word: kept ? 'Kept, proposal declined'
            : done ? 'Reclaimed and settled'
            : residual ? 'Reclaimed, third party tokens not yet revoked'
            : o.ms ? 'Proposed by an inactivity signal, holder is still employed'
            : o.broken ? 'Past the thirty day rule' : 'Inside the thirty day rule',
          accent: kept ? 'var(--text-muted)'
            : done ? 'var(--text-success)'
            : residual ? 'var(--text-heading)'
            : o.ms ? 'var(--text-heading)'
            : o.broken ? 'var(--text-danger)' : 'var(--text-muted)',
          icon: kept ? 'ph-hand-palm'
            : done ? 'ph-check-circle'
            : residual ? 'ph-warning-circle'
            : o.ms ? 'ph-user-focus'
            : o.broken ? 'ph-warning-circle' : 'ph-clock',
          rowBg: o.broken && !done && !kept && !residual ? 'var(--surface-danger-soft)' : residual ? 'var(--surface-inset)' : done ? 'var(--surface-success-soft)' : 'transparent',
          ladder: ladderFor(o),
          checked: st.selected[o.id] ? 'true' : 'false',
          selectOff: (done || residual || kept || busy) ? true : false,
          selectCursor: (done || residual || kept || busy) ? 'not-allowed' : 'pointer',
          selectLabel: 'Select the ' + o.product + ' for a proposed reclaim',
          toggle: () => {
            const sel = Object.assign({}, st.selected);
            if (sel[o.id]) delete sel[o.id]; else sel[o.id] = true;
            this.setState({ selected: sel });
          },
          btnWord: done || residual || kept ? '' : busy ? 'Reclaiming' : proposed ? 'Open the review' : failed ? 'Propose again' : 'Propose a reclaim',
          btnIcon: busy ? 'ph-circle-notch' : proposed ? 'ph-list-checks' : failed ? 'ph-arrows-clockwise' : 'ph-arrow-u-up-left',
          btnSpin: busy ? 'animation:ui-spin .9s linear infinite;display:block' : '',
          btnOff: busy ? true : false,
          btnOffAria: busy ? 'true' : 'false',
          btnLine: busy ? 'var(--border-subtle)' : 'var(--border-default)',
          btnFg: busy ? 'var(--text-faint)' : 'var(--text-heading)',
          btnBg: busy ? 'var(--surface-inset)' : 'var(--surface-card)',
          btnCursor: busy ? 'not-allowed' : 'pointer',
          btnTitle: busy ? 'Committing. The control is disabled so it cannot be sent twice.' : 'Propose first. Nothing is reclaimed until you confirm on the review.',
          act: () => { if (proposed) this.setState({ review: { ids: [o.id], step: 'review' } }); else this.propose([o.id]); },
          keepWord: o.ms && !done && !kept && !busy ? 'Keep the seat' : '',
          keepTitle: 'The proposal is allowed to be wrong. Keeping it records the decline so the same signal does not reopen it.',
          keep: () => this.keepSeat(o.id),
          banner: residual ? 'Reclaimed, but not finished'
            : failed ? 'The reclaim did not commit'
            : kept ? 'Seat kept, proposal declined'
            : done ? 'Reclaimed and settled' : '',
          bannerBody: residual
            ? 'The Google account is suspended and the seat is back in the pool, but third party OAuth tokens and downstream SSO seats are still live. Until someone revokes them, this person can still reach connected tools.'
            : failed
              ? 'The licence engine did not answer. Nobody lost access and no seat changed hands, so there is nothing to undo. The proposal is still on this row.'
              : kept
                ? 'Recorded as declined against the inactivity signal that fired it, so the same signal will not reopen this row for another sixty days.'
                : done
                  ? 'The seat is back in the free pool and billing stops at the next cycle. The movement carries who did it, from where, and when.'
                  : '',
          bannerAccent: residual ? 'var(--text-heading)' : failed ? 'var(--text-heading)' : kept ? 'var(--text-muted)' : 'var(--text-success)',
          bannerBg: residual ? 'var(--surface-inset)' : failed ? 'var(--surface-inset)' : kept ? 'transparent' : 'var(--surface-success-soft)',
          bannerLine: residual ? 'var(--border-default)' : failed ? 'var(--border-default)' : kept ? 'var(--border-subtle)' : 'var(--text-success)',
          bannerIcon: residual ? 'ph-warning-circle' : failed ? 'ph-wifi-slash' : kept ? 'ph-hand-palm' : 'ph-check-circle',
          bannerAction: residual ? 'Revoke the third party tokens' : failed ? 'Open the review again' : '',
          bannerActionIcon: residual ? 'ph-key' : 'ph-list-checks',
          bannerRun: residual
            ? () => { this.setRow(o.id, 'done'); this.flash('Third party tokens revoked.', 'Downstream SSO seats are closed too, so this reclaim is now finished rather than residual.'); }
            : () => this.setState({ review: { ids: [o.id], step: 'review' } })
        };
      }),

      selectionBar: selIds.length ? selIds.length + (selIds.length === 1 ? ' seat selected' : ' seats selected') : '',
      proposeBulk: () => this.propose(selIds),
      clearSelection: () => this.setState({ selected: {} }),

      review: rv ? {
        step: rv.step === 'inflight' ? 'Committing' : 'Review before anything is committed',
        title: rv.ids.length === 1 ? 'One proposed reclaim' : rv.ids.length + ' proposed reclaims',
        sub: rv.step === 'inflight'
          ? 'Committing now. The confirm control is disabled so the decision cannot be sent twice.'
          : 'Nothing has been reclaimed yet. Read who loses what, then confirm.',
        items: reviewItems,
        foot: 'Confirming is the only place a reclaim is committed. Each one is written as a movement, so it can be traced and put back by a new movement rather than by an edit. Reclaim is never one click on this screen.',
        confirmWord: rv.step === 'inflight' ? '' : (rv.ids.length === 1 ? 'Confirm the reclaim' : 'Confirm all ' + rv.ids.length),
        busyWord: rv.step === 'inflight' ? 'Committing the reclaim' : '',
        confirm: this.confirm,
        keepWord: rv.ids.length === 1 && reviewItems[0] && reviewItems[0].caution && this.ORPHANS.filter(x => x.id === rv.ids[0])[0].ms && rv.step !== 'inflight' ? 'Keep the seat instead' : '',
        keep: () => this.keepSeat(rv.ids[0])
      } : null,
      closeReview: () => this.setState({ review: null }),

      teamHeaders: [
        { label: 'Team', align: 'left' }, { label: 'Seats', align: 'right' },
        { label: 'Monthly cost', align: 'right' }, { label: 'Orphans', align: 'right' }
      ],
      teams: this.TEAMS.map(t => ({
        name: t.name, seats: t.seats, cost: t.cost, sample: t.sampleFig,
        weight: t.sampleFig ? '600' : '700',
        fg: t.sampleFig ? 'var(--text-heading)' : 'var(--text-muted)',
        orphanWord: t.orphans === 0 ? 'None' : t.orphans + (t.orphans === 1 ? ' seat' : ' seats'),
        orphanFg: t.orphans === 0 ? 'var(--text-success)' : 'var(--text-heading)',
        orphanIcon: t.orphans === 0 ? 'ph-check-circle' : 'ph-drop-half-bottom'
      })),

      toS8: (e) => { if (e && e.preventDefault) e.preventDefault(); this.flash('The exception queues own triage.', 'This screen holds the seat economics and the propose, review, confirm flow. The queue that surfaces an orphan lives there.'); },

      keyHints: [
        { key: 'j k', what: 'move between rows' }, { key: 'x', what: 'select' },
        { key: 'p', what: 'propose a reclaim' }, { key: '/', what: 'search' }, { key: 'e', what: 'export' }
      ],

      exportOpen: st.exportOpen, exportIcon: st.exportOpen ? 'ph-caret-up' : 'ph-caret-down',
      exportWord: st.exporting ? 'Exporting' : 'Export',
      exportBtnIcon: st.exporting ? 'ph-circle-notch' : 'ph-download-simple',
      exportSpin: st.exporting ? 'animation:ui-spin .9s linear infinite;display:block' : '',
      exportFg: inputsOff ? 'var(--text-faint)' : 'var(--text-heading)',
      exportCursor: inputsOff ? 'not-allowed' : 'pointer',
      toggleExport: () => this.setState({ exportOpen: !st.exportOpen }),
      doExportPng: () => this.runExport('PNG export'),
      doExportCsv: () => this.runExport('CSV export'),

      toast: st.toast, toastSub: st.toastSub,
      toastAccent: st.toastKind === 'error' ? 'var(--text-muted)' : 'var(--text-success)',
      toastIcon: st.toastKind === 'error' ? 'ph-warning-circle' : 'ph-check-circle',
      toastRetry: st.toastRetry,
      doRetryToast: () => { const ids = Object.keys(st.rowState).filter(k => st.rowState[k] === 'failed'); this.setState({ review: { ids: ids, step: 'review' }, toast: null }); },
      hideToast: () => this.setState({ toast: null }),

      definitions: [
        { k: 'Free seats', v: 'Seats owned minus seats assigned, per product. This is the check that runs before finance is ever asked, so a seat we already own is handed out instead of bought again.' },
        { k: 'OEM bundled', v: 'Pre installed with the machine and bound to it for its life. Not poolable, no free seat count, no transfer. It is the only lane that carries hardware facts, because a machine is genuinely on the row.' },
        { k: 'Bought outright', v: 'Perpetual and transferable. A seat moves from one person to another, nothing expires, and there is no monthly bill behind it.' },
        { k: 'Subscription', v: 'Recurring and poolable. The only lane where the renewal clock runs and the only lane where an orphan seat costs money every month.' },
        { k: 'Orphan seat', v: 'A seat still assigned with no live holder behind it. Past thirty days the rule is broken and the row is red with its words. Inside thirty days it is grey, exactly as the exception queues render it.' },
        { k: 'Reclaim', v: 'Propose, review, then confirm. Never one click, in a row, in the bulk bar or on a key, because it takes access away from a real person. Confirming writes a movement rather than editing a field.' },
        { k: 'Google residual state', v: 'Suspension does not revoke third party OAuth tokens or downstream SSO seats, so a reclaimed Google seat is not finished. It stays in a residual state naming the revocation step until a person does it.' },
        { k: 'Microsoft proposal', v: 'Activity based reclaim fires at roughly sixty days of no sign in and can name a live employee who simply has not signed in. Every such row shows the signal, names the holder, and offers Keep the seat.' },
        { k: 'Adobe auto assignment', v: 'Off at the vendor and stated here rather than hidden in a drawer. It grants seats without approval and never reclaims, so there is no control on this screen to turn it on.' },
        { k: 'Where triage lives', v: 'The exception queues surface an orphan and are where triage happens. This screen holds the seat economics and the reclaim flow, and links there rather than rebuilding the queue.' },
        { k: 'Notifications', v: 'Slack. Approvals are direct messages, because a card names a person and a cost.' },
        { k: 'What is absent', v: 'No fleet total, because it is not proven. No figure on this screen is real, and none of it should be quoted as fact.' }
      ],
      defsOpen: st.defsOpen, defsIcon: st.defsOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleDefs: () => this.setState({ defsOpen: !st.defsOpen }),

      reviewTools: this.props.showReviewTools !== false,
      statesOpen: st.statesOpen, statesIcon: st.statesOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleStates: () => this.setState({ statesOpen: !st.statesOpen }),
      stateJumps: [
        { label: 'Default, populated', go: this.jump({ scene: 'default' }) },
        { label: 'Loading', go: () => { clearTimeout(this._t); this.setState({ scene: 'loading', toast: null, review: null }); } },
        { label: 'Load failed', go: () => { clearTimeout(this._t); this.setState({ scene: 'error', toast: null, review: null }); } },
        { label: 'Nothing free, purchase starts', go: this.jump({ scene: 'default', query: 'figma' }) },
        { label: 'Free seats available', go: this.jump({ scene: 'default', query: 'atlassian' }) },
        { label: 'OEM row, not poolable', go: this.jump({ scene: 'default', lanes: { oem: true } }) },
        { label: 'Proposed', go: this.jump({ scene: 'default', rowState: { o3: 'proposed' } }) },
        { label: 'Under review', go: () => { clearTimeout(this._t); this.setState({ scene: 'default', rowState: { o3: 'proposed' }, review: { ids: ['o3'], step: 'review' }, toast: null }); } },
        { label: 'Confirming, in flight', go: () => { clearTimeout(this._t); this.setState({ scene: 'default', rowState: { o3: 'inflight' }, review: { ids: ['o3'], step: 'inflight' }, toast: null }); } },
        { label: 'Reclaim succeeded', go: this.jump({ scene: 'default', rowState: { o3: 'done' } }) },
        { label: 'Google residual', go: this.jump({ scene: 'default', rowState: { o1: 'residual' } }) },
        { label: 'Reclaim failed', go: () => { clearTimeout(this._t); this.setState({ scene: 'default', rowState: { o3: 'failed' }, review: null, toast: 'The reclaim did not commit.', toastSub: 'The licence engine did not answer. Nobody lost access and no seat changed hands, so nothing needs undoing. The proposal is still on the row.', toastKind: 'error', toastRetry: 'reclaim' }); } },
        { label: 'Microsoft proposal, keep the seat', go: this.jump({ scene: 'default', rowState: { o2: 'proposed' } }) },
        { label: 'Seat kept', go: this.jump({ scene: 'default', rowState: { o2: 'kept' } }) },
        { label: 'Bulk selection', go: this.jump({ scene: 'default', selected: { o3: true, o5: true } }) },
        { label: 'No orphan seats', go: this.jump({ scene: 'noOrphans' }) },
        { label: 'Filtered to nothing', go: this.jump({ scene: 'filtered' }) }
      ]
    };
  }
}

export default S12LicencePools
