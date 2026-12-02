// GENERATED from "S9 Asset Register.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S9 Asset Register"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import './S9AssetRegister.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "status": "loading",
  "errorTitle": "The register did not load.",
  "freshness": "",
  "orderDescription": "",
  "rows": [],
  "filterGroups": [],
  "activeFilters": [],
  "pageId": "",
  "pageIndex": null,
  "pageCount": null,
  "hasPrev": false,
  "hasNext": false,
  "onPage": null,
  "onFilter": null,
  "onClearFilters": null,
  "onSearch": null,
  "onOpenAsset": null,
  "onBulkAction": null,
  "onExport": null,
  "onRetry": null
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1200,"height":860}

/*
 * S9 Page Recovery Candidate. Copied from "S9 Content Candidate" without modifying that
 * source. UNLOCKED. One change, in the ERROR posture only: when the host supplies
 * hasPrev=true, a "Previous page" control sits under Retry and calls the existing
 * onPage('prev'). Without hasPrev it does not render. With hasPrev but no callable
 * onPage it renders disabled with a plain title and never pretends to navigate. No page
 * history is held locally; the host owns paging. Every non-error pixel is unchanged.
 *
 * S9 Content Candidate. Content only, mounted inside the single application shell.
 * Unlocked review candidate. Nothing here is locked or implemented.
 *
 * The screen owns no data. Everything below arrives as a prop. No sample record exists
 * in this file. With no status supplied the default render is LOADING, never all clear.
 *
 * STATUS
 *   status          "loading" | "error" | "ready"    Default "loading". Missing or
 *                                                     unrecognised values fall back to
 *                                                     loading. Ready-empty renders only
 *                                                     when the host supplies "ready" with
 *                                                     an empty rows array.
 *   errorTitle      string                            Plain words for the error heading.
 *   freshness       string                            Optional freshness line, host worded.
 *   orderDescription string                           Optional. The host names its own
 *                                                     ordering key here. Blank means no
 *                                                     ordering is claimed; rows are shown
 *                                                     exactly as supplied, never sorted here.
 *
 * ROWS (the page the host has already fetched; never a fleet total)
 *   rows: Array<{
 *     id: string,
 *     model?: string,
 *     tag?: string,               the asset tag as recorded; never generated here
 *     sn?: string, year?: number|string, ram?: string, storage?: string,
 *     belowBar?: boolean,
 *     state?: string,             display words supplied by the host, rendered neutrally
 *     stateVerdict?: "settled" | "breach",   optional explicit semantic verdict; only this
 *                                 turns the state green (settled) or red (breach). A label
 *                                 string alone is never read for meaning.
 *     breach?: string,            plain words shown under the state when supplied
 *     holder?: string, holderSub?: string,
 *     age?: string,               supplied display words for age; never derived here
 *     configCapturedOn?: string,  the date the configuration was captured, as supplied
 *     configNote?: string,        optional supplied words about the capture
 *     scanVerifiedOn?: string,    the date a scan was recorded, as supplied
 *     scanNote?: string,          optional supplied words about the scan
 *     lastMovement?: string, lastMovementBy?: string
 *   }>
 *   Every missing value renders the word "Unavailable". No wording about why it is
 *   missing is invented; the host supplies configNote or scanNote if it has that fact.
 *   Malformed entries (not an object, or no string id) are dropped rather than thrown.
 *
 * PAGING (host owns the page; the screen shows only what it was given)
 *   pageId                 opaque string identifying the page; selection clears when
 *                          it changes, or when the rows collection changes at all
 *   pageIndex, pageCount   optional integers, 1 based; both absent means no page line
 *   hasPrev, hasNext       booleans; a missing onPage callback disables both controls
 *   onPage(direction)      direction: "prev" | "next"
 *
 * FILTERS (host owns both the choices and the filtering)
 *   filterGroups           Array<{ id: string, label: string,
 *                                  options: Array<{ value: string, label: string, disabled?: boolean }> }>
 *                          Only groups and options supplied here render as enabled.
 *                          The six group headings below render as layout when the host
 *                          supplies nothing, every chip disabled.
 *   activeFilters          Array<{ group: string, value: string }> currently applied,
 *                          matched on the opaque option value
 *   onFilter(groupId, value, on)   with no supplied options this enables nothing
 *   onClearFilters()               absent means no clear control is offered
 *   onSearch(text)                 absent means the search field is disabled
 *
 * ACTIONS (every action is a callback; none is simulated)
 *   onOpenAsset(rowId)
 *   onBulkAction(kind, rowIds)   kind: "export" | "stocktake" | "move"
 *   onExport(rowIds)             the selection, or every row on this page when nothing is selected
 *   onRetry()                    optional; absent hides the retry control and says so
 *
 * CUSTODY is a display label supplied by the host. The screen holds no vocabulary and
 * infers nothing from the words. Colour follows stateVerdict only: "settled" is green,
 * "breach" is red, anything else is neutral grey.
 *
 * SELECTION is local and page scoped. It clears whenever pageId changes or the rows
 * collection is a different object, even if every row id is identical. It never implies
 * selection on another page.
 */
class S9AssetRegister extends DCLogic {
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
          <section data-ui-s9={"true"} aria-labelledby={"ui-s9-title"} style={{"display":"flex","flexDirection":"column","minHeight":"100%","background":"var(--s-page)","color":"var(--t-2)"}}>
            <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--sp-4)","flexWrap":"wrap","padding":"var(--sp-4) 0 var(--sp-3)","borderBottom":"var(--hair) solid var(--s-line)"}}>
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                <h1 id={"ui-s9-title"} style={{"fontSize":"var(--ft-3)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                  {"Asset register"}
                </h1>
                <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                  {"Every machine on the register, one row each, shown as the register supplies them."}
                </p>
                {R(v," orderDescription ") ? (<>
                  <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                    {T(v," orderDescription ")}
                  </p>
                </>) : null}
              </div>
              <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-2)","flexWrap":"wrap"}}>
                {R(v," freshness ") ? (<>
                  <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","whiteSpace":"nowrap"}}>
                    {T(v," freshness ")}
                  </span>
                </>) : null}
                <button type={"button"} onClick={R(v," exportAct ")} disabled={R(v," exportOff ")} aria-disabled={R(v," exportAria ")} title={R(v," exportTip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                  <i className={"ph ph-download-simple"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","color":"var(--t-2)"}} />
                  {"Export"}
                </button>
              </div>
            </div>
            {R(v," isLoading ") ? (<>
              <div aria-busy={"true"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)","padding":"var(--sp-4) 0"}}>
                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-3)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)"}}>
                  <i className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","animation":"ui-s9-spin .9s linear infinite","display":"block"}} />
                  {"Loading the register."}
                </span>
                {Arr(R(v," skeletons ")).map((__it, __i) => { const v9 = { ...v, "s": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    <div data-ui-grid={"true"} style={{"minHeight":"var(--ctl)","padding":"var(--sp-2) 0","borderBottom":"var(--hair) solid var(--s-line)","animation":"ui-s9-pulse 1.4s ease-in-out infinite"}}>
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                    </div>
                  </React.Fragment>
                ) })}
              </div>
            </>) : null}
            {R(v," isError ") ? (<>
              <div role={"alert"} style={{"display":"flex","gap":"var(--sp-3)","padding":"var(--sp-4) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                <i className={"ph ph-wifi-slash"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-1)","marginTop":"var(--sp-0)"}} />
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                  <h2 style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                    {T(v," errorTitle ")}
                  </h2>
                  <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                    {"Nothing was changed and nothing was lost. Anything still on screen is from the last successful read and should be treated as stale until this loads."}
                  </p>
                  {R(v," canRetry ") ? (<>
                    <button type={"button"} onClick={R(v," retry ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer","background":"var(--s-card)"}} className={"scp0"}>
                      <i className={"ph ph-arrows-clockwise"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                      {"Load the register again"}
                    </button>
                  </>) : null}
                  {R(v," noRetry ") ? (<>
                    <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                      {"Retry is not available from this screen yet."}
                    </span>
                  </>) : null}
                  {R(v," errorPrevShown ") ? (<>
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","paddingTop":"var(--sp-2)","borderTop":"var(--hair) solid var(--s-line)"}}>
                      <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                        {"The page you were on before is still available."}
                      </span>
                      <button type={"button"} data-ui-error-prev={"true"} onClick={R(v," prevPage ")} disabled={R(v," prevOff ")} aria-disabled={R(v," prevAria ")} title={R(v," errorPrevTip ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer","background":"transparent"}} className={"scp1"}>
                        <i className={"ph ph-arrow-left"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                        {"Previous page"}
                      </button>
                    </div>
                  </>) : null}
                </div>
              </div>
            </>) : null}
            {R(v," isReady ") ? (<>
              <div data-ui-frame={"true"} style={{"display":"flex","flex":"1","minHeight":"0"}}>
                <nav data-ui-filters={"true"} aria-label={"Filters"} style={{"flex":"0 0 var(--ft-12)","width":"var(--ft-12)","display":"flex","flexDirection":"column","gap":"var(--sp-3)","padding":"var(--sp-3) var(--sp-3) var(--sp-3) 0","borderRight":"var(--hair) solid var(--s-line)"}}>
                  <label style={{"display":"flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","background":"var(--s-card)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)"}}>
                    <i className={"ph ph-magnifying-glass"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-2)","color":"var(--t-3)"}} />
                    <input value={(R(v," search ")) ?? ''} onChange={R(v," onSearchChange ")} onKeyDown={R(v," onSearchKey ")} disabled={R(v," searchOff ")} placeholder={"Serial first, then tag or model"} aria-label={"Search the register by serial, tag or model"} title={R(v," searchTip ")} style={{"flex":"1","minWidth":"0","height":"100%","fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-1)","outline":"none"}} />
                  </label>
                  <div data-ui-filter-groups={"true"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)"}}>
                    {Arr(R(v," filterGroups ")).map((__it, __i) => { const v11 = { ...v, "g": __it, $index: __i }; return (
                      <React.Fragment key={__i}>
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)"}}>
                          <span style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                            {T(v11," g.name ")}
                          </span>
                          <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--sp-1)"}}>
                            {Arr(R(v11," g.options ")).map((__it, __i) => { const v15 = { ...v11, "o": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <button type={"button"} onClick={R(v15," o.toggle ")} disabled={R(v15," o.off ")} aria-pressed={R(v15," o.on ")} title={R(v15," o.tip ")} style={S(Rs(v15,["display:inline-flex;align-items:center;min-height:var(--ft-4);padding:0 var(--sp-3);border:var(--hair) solid;border-radius:var(--r-2);font-size:var(--ft-1);font-weight:600;cursor:pointer;line-height:var(--lh-body);border-color:"," o.line ",";background:"," o.bg ",";color:"," o.fg ",""]))} className={"scp2"}>
                                  {T(v15," o.label ")}
                                </button>
                              </React.Fragment>
                            ) })}
                          </div>
                        </div>
                      </React.Fragment>
                    ) })}
                  </div>
                  {R(v," filtersOn ") ? (<>
                    <button type={"button"} onClick={R(v," clearFilters ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer","background":"var(--s-card)"}} className={"scp0"}>
                      <i className={"ph ph-x"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                      {"Clear every filter"}
                    </button>
                  </>) : null}
                  {R(v," filtersLocked ") ? (<>
                    <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                      {"Filter choices and search are not available on this screen yet."}
                    </span>
                  </>) : null}
                </nav>
                <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column"}}>
                  {R(v," hasSelection ") ? (<>
                    <div role={"region"} aria-label={"Selected rows"} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","flexWrap":"wrap","padding":"var(--sp-3) 0 var(--sp-3) var(--sp-3)","borderBottom":"var(--hair) solid var(--s-line)","background":"var(--s-card)"}}>
                      <span style={{"fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                        {T(v," selectionLine ")}
                      </span>
                      <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                        {"Only rows on this page. Nothing on another page is selected."}
                      </span>
                      <span style={{"flex":"1"}} />
                      {Arr(R(v," bulkActions ")).map((__it, __i) => { const v12 = { ...v, "b": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <button type={"button"} onClick={R(v12," b.act ")} disabled={R(v12," b.off ")} aria-disabled={R(v12," b.aria ")} title={R(v12," b.tip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer","background":"var(--s-card)"}} className={"scp0"}>
                            <i className={Rs(v12,["ph "," b.icon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","color":"var(--t-2)"}} />
                            {T(v12," b.label ")}
                          </button>
                        </React.Fragment>
                      ) })}
                      <button type={"button"} onClick={R(v," clearSelection ")} style={{"height":"var(--ctl)","padding":"0 var(--sp-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)","cursor":"pointer","textDecoration":"underline","textDecorationColor":"var(--s-line-2)","textUnderlineOffset":"var(--sp-1)"}} className={"scp3"}>
                        {"Clear selection"}
                      </button>
                    </div>
                  </>) : null}
                  {R(v," hasRows ") ? (<>
                    <div role={"grid"} aria-label={"Asset register rows"} aria-rowcount={R(v," rowCount ")} style={{"display":"flex","flexDirection":"column"}}>
                      <div data-ui-thead={"true"} data-ui-grid={"true"} role={"row"} style={{"padding":"var(--sp-2) 0 var(--sp-2) var(--sp-3)","borderBottom":"var(--hair) solid var(--s-line-2)"}}>
                        <button type={"button"} data-ui-check={"true"} onClick={R(v," toggleAll ")} role={"checkbox"} aria-checked={R(v," allOn ")} aria-label={"Select every row on this page"} title={"Select every row on this page"} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl)","height":"var(--ctl)","borderRadius":"var(--r-2)","cursor":"pointer"}} className={"scp0"}>
                          <i className={Rs(v,["ph "," allIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                        </button>
                        {Arr(R(v," headers ")).map((__it, __i) => { const v13 = { ...v, "h": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <span role={"columnheader"} style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)","alignSelf":"center"}}>
                              {T(v13," h ")}
                            </span>
                          </React.Fragment>
                        ) })}
                      </div>
                      {Arr(R(v," rows ")).map((__it, __i) => { const v12 = { ...v, "r": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div data-ui-row={"true"} data-ui-grid={"true"} role={"row"} aria-selected={R(v12," r.on ")} style={S(Rs(v12,["padding:var(--sp-3) 0 var(--sp-3) var(--sp-3);border-bottom:var(--hair) solid var(--s-line);background:"," r.rowBg ",""]))}>
                            <button type={"button"} data-ui-check={"true"} onClick={R(v12," r.toggle ")} role={"checkbox"} aria-checked={R(v12," r.on ")} aria-label={R(v12," r.selectLabel ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl)","height":"var(--ctl)","borderRadius":"var(--r-2)","cursor":"pointer"}} className={"scp0"}>
                              <i className={Rs(v12,["ph "," r.checkIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                            </button>
                            <span data-ui-cell={"asset"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              <button type={"button"} onClick={R(v12," r.open ")} disabled={R(v12," r.openOff ")} title={R(v12," r.openTip ")} style={{"alignSelf":"flex-start","textAlign":"left","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","cursor":"pointer","textWrap":"pretty","minHeight":"var(--ft-4)"}} className={"scp4"}>
                                {T(v12," r.model ")}
                              </button>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.identity ")}
                              </span>
                              {R(v12," r.belowBar ") ? (<>
                                <span title={"Core i3, 8 GB, Windows 10, or an Intel Mac. A fact about age, not a rule being broken."} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-1)","alignSelf":"flex-start","padding":"0 var(--sp-2)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-0)","fontWeight":"700","color":"var(--t-2)","lineHeight":"var(--lh-loose)"}}>
                                  <i className={"ph ph-arrow-fat-line-down"} aria-hidden={"true"} style={{"fontSize":"var(--ft-0)"}} />
                                  {"Below the spec bar"}
                                </span>
                              </>) : null}
                            </span>
                            <span data-ui-cell={"state"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              <span data-ui-label={"true"} style={{"display":"none","fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," fields.state ")}
                              </span>
                              <span style={S(Rs(v12,["display:inline-flex;align-items:center;gap:var(--sp-2);font-size:var(--ft-1);font-weight:700;line-height:var(--lh-body);text-wrap:pretty;color:"," r.stateFg ",""]))}>
                                <span aria-hidden={"true"} style={S(Rs(v12,["flex:0 0 auto;width:var(--sp-2);height:var(--sp-2);border-radius:50%;background:"," r.stateDot ",""]))} />
                                {T(v12," r.state ")}
                              </span>
                              {R(v12," r.breach ") ? (<>
                                <span style={{"fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--c-red)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                  {T(v12," r.breach ")}
                                </span>
                              </>) : null}
                            </span>
                            <span data-ui-cell={"holder"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              <span data-ui-label={"true"} style={{"display":"none","fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," fields.holder ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.holder ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.holderSub ")}
                              </span>
                            </span>
                            <span data-ui-cell={"age"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              <span data-ui-label={"true"} style={{"display":"none","fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," fields.age ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," r.age ")}
                              </span>
                            </span>
                            <span data-ui-cell={"config"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              <span data-ui-label={"true"} style={{"display":"none","fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," fields.config ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," r.config ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-0)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.configSub ")}
                              </span>
                            </span>
                            <span data-ui-cell={"scan"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              <span data-ui-label={"true"} style={{"display":"none","fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," fields.scan ")}
                              </span>
                              <span style={S(Rs(v12,["font-size:var(--ft-1);font-weight:400;line-height:var(--lh-body);color:"," r.scanFg ",""]))}>
                                {T(v12," r.scan ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-0)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," r.scanSub ")}
                              </span>
                            </span>
                            <span data-ui-cell={"move"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              <span data-ui-label={"true"} style={{"display":"none","fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                {T(v12," fields.move ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.moveWhat ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-0)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.moveWho ")}
                              </span>
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                    <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--sp-3)","flexWrap":"wrap","padding":"var(--sp-3) 0 var(--sp-3) var(--sp-3)"}}>
                      <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                        {T(v," pageLine ")}
                      </span>
                      <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-2)"}}>
                        <button type={"button"} onClick={R(v," prevPage ")} disabled={R(v," prevOff ")} aria-disabled={R(v," prevAria ")} title={R(v," prevTip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                          <i className={"ph ph-caret-left"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                          {"Previous"}
                        </button>
                        <button type={"button"} onClick={R(v," nextPage ")} disabled={R(v," nextOff ")} aria-disabled={R(v," nextAria ")} title={R(v," nextTip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                          {"Next"}
                          <i className={"ph ph-caret-right"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                        </button>
                      </div>
                    </div>
                  </>) : null}
                  {R(v," isFilteredEmpty ") ? (<>
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)","padding":"var(--sp-5) 0 var(--sp-5) var(--sp-3)","alignItems":"flex-start"}}>
                      <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)"}}>
                        <i className={"ph ph-funnel-x"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                        {"No asset matches these filters"}
                      </span>
                      <p style={{"maxWidth":"560px","fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                        {"The register is not empty. Nothing in it matches this combination, which is a different thing. Active: "}
                        {T(v," activeFilterLine ")}
                        {"."}
                      </p>
                      {R(v," canClearFilters ") ? (<>
                        <button type={"button"} onClick={R(v," clearFilters ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer","background":"var(--s-card)"}} className={"scp0"}>
                          <i className={"ph ph-x"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                          {"Clear every filter"}
                        </button>
                      </>) : null}
                    </div>
                  </>) : null}
                  {R(v," isRegisterEmpty ") ? (<>
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)","padding":"var(--sp-5) 0 var(--sp-5) var(--sp-3)","maxWidth":"640px"}}>
                      <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)"}}>
                        <i className={"ph ph-flag-checkered"} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)"}} />
                        {"The beginning"}
                      </span>
                      <h2 style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                        {"The register is empty, and that is the honest starting state"}
                      </h2>
                      <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                        {"Nothing has been scanned in yet. Every row here is put in by intake and scan capture, one machine at a time, with its serial, purchase year, RAM and storage recorded as a dated capture. Once the reconciliation drive starts, rows land here as they are physically tagged."}
                      </p>
                      <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                        {"There is no fleet total on this screen, before or after. The count is unproven until every unit has been scanned, and an unproven number gets quoted."}
                      </p>
                    </div>
                  </>) : null}
                </div>
              </div>
              <footer style={{"marginTop":"auto","borderTop":"var(--hair) solid var(--s-line)"}}>
                <button type={"button"} onClick={R(v," toggleDefs ")} aria-expanded={R(v," defsOpen ")} style={{"display":"flex","alignItems":"center","gap":"var(--sp-2)","width":"100%","minHeight":"var(--ctl)","padding":"var(--sp-2) 0","textAlign":"left","cursor":"pointer"}} className={"scp0"}>
                  <i className={"ph ph-book-open-text"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","color":"var(--t-3)"}} />
                  <span style={{"flex":"1","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)"}}>
                    {"Definitions and sources"}
                  </span>
                  <i className={Rs(v,["ph "," defsIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)","color":"var(--t-3)"}} />
                </button>
                {R(v," defsOpen ") ? (<>
                  <div style={{"padding":"0 0 var(--sp-4)","borderTop":"var(--hair) solid var(--s-line)"}}>
                    <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit,minmax(var(--ft-14),1fr))","gap":"0 var(--sp-5)"}}>
                      {Arr(R(v," definitions ")).map((__it, __i) => { const v12 = { ...v, "d": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-0)","padding":"var(--sp-3) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                            <span style={{"fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                              {T(v12," d.k ")}
                            </span>
                            <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                              {T(v12," d.v ")}
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                    <p style={{"marginTop":"var(--sp-3)","fontSize":"var(--ft-0)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                      {"Sources. Tag, model, serial, purchase year, RAM and storage read from intake, captured on a date and never streamed. Custody words derived from the last movement in the append only log. Holder read from the HR record. Scan dates read from the reconciliation drive. Every figure on this screen arrives from the register; this screen holds no data of its own and works nothing out."}
                    </p>
                  </div>
                </>) : null}
              </footer>
            </>) : null}
          </section>
        </div>
      </div>
    )
  }

  GROUP_LAYOUT = [
    { id: 'custody', label: 'Custody state' },
    { id: 'age', label: 'Age' },
    { id: 'spec', label: 'Specification' },
    { id: 'holder', label: 'Holder' },
    { id: 'condition', label: 'Condition' },
    { id: 'scan', label: 'Scan' }
  ];

  /* One set of field labels governs the desktop column headings and the compact-row
     labels. Wide layout shows the heading row and hides per-cell labels; narrow layout
     hides the heading row and shows per-cell labels, so every value stays identifiable. */
  FIELDS = { asset: 'Asset', state: 'Custody', holder: 'Holder or location', age: 'Age', config: 'Config captured', scan: 'Scan recorded', move: 'Last movement' };

  state = { selected: {}, search: '', defsOpen: false };

  safeRows(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = {};
    for (const r of raw) {
      if (!r || typeof r !== 'object') continue;
      const id = typeof r.id === 'string' ? r.id : (typeof r.id === 'number' && isFinite(r.id) ? String(r.id) : null);
      if (!id || seen[id]) continue;
      seen[id] = true;
      out.push(Object.assign({}, r, { id }));
    }
    return out;
  }

  /* Selection clears only when the host changes pageId or hands over a different rows
     array. Previous props are compared, never local state, so the first click on a
     freshly mounted component selects rather than being wiped by a null baseline. */
  pageKeyOf(p) { return typeof p.pageId === 'string' || typeof p.pageId === 'number' ? String(p.pageId) : null; }
  rowsRefOf(p) { return Array.isArray(p.rows) ? p.rows : null; }

  componentDidUpdate(prevProps) {
    const prev = prevProps || {};
    const pageChanged = this.pageKeyOf(prev) !== this.pageKeyOf(this.props);
    const rowsChanged = this.rowsRefOf(prev) !== this.rowsRefOf(this.props);
    if ((pageChanged || rowsChanged) && Object.keys(this.state.selected).length) {
      this.setState({ selected: {} });
    }
  }

  val(v) { return v === undefined || v === null || v === '' ? 'Unavailable' : String(v); }
  str(v) { return typeof v === 'string' && v !== '' ? v : ''; }

  renderVals() {
    const p = this.props;
    const st = this.state;
    const status = p.status === 'ready' ? 'ready' : p.status === 'error' ? 'error' : 'loading';
    const rows = this.safeRows(p.rows);
    const active = Array.isArray(p.activeFilters) ? p.activeFilters.filter(a => a && typeof a === 'object') : [];
    const isActive = (g, v) => active.some(a => a.group === g && a.value === v);
    const filtersOn = active.length > 0;
    const suppliedGroups = Array.isArray(p.filterGroups) ? p.filterGroups.filter(g => g && typeof g === 'object' && typeof g.id === 'string') : [];
    const groupById = {};
    suppliedGroups.forEach(g => { groupById[g.id] = g; });

    const selIds = rows.map(r => r.id).filter(id => st.selected[id]);
    const selCount = selIds.length;
    const allOn = rows.length > 0 && selCount === rows.length;
    const someOn = selCount > 0 && !allOn;

    const has = (fn) => typeof fn === 'function';
    const off = (fn, why) => ({ off: !has(fn), aria: has(fn) ? 'false' : 'true', tip: has(fn) ? '' : why });

    const notWired = 'Not connected on this screen yet.';

    const bulkBase = off(p.onBulkAction, notWired);
    const bulk = (kind, label, icon, tipOn) => ({
      label, icon,
      act: has(p.onBulkAction) ? () => p.onBulkAction(kind, selIds) : () => {},
      off: bulkBase.off || selCount === 0,
      aria: bulkBase.off || selCount === 0 ? 'true' : 'false',
      tip: bulkBase.off ? notWired : selCount === 0 ? 'Select at least one row.' : tipOn
    });

    const noChoices = 'No choices supplied for this filter yet.';
    const filterGroups = this.GROUP_LAYOUT.map(layout => {
      const g = groupById[layout.id];
      const label = g && typeof g.label === 'string' && g.label ? g.label : layout.label;
      const opts = g && Array.isArray(g.options) ? g.options.filter(o => o && typeof o === 'object' && typeof o.value === 'string') : [];
      const options = opts.length
        ? opts.map(o => {
          const on = isActive(layout.id, o.value);
          const off = !has(p.onFilter) || o.disabled === true;
          return {
            label: typeof o.label === 'string' && o.label ? o.label : o.value,
            on: on ? 'true' : 'false', off,
            tip: !has(p.onFilter) ? notWired : o.disabled === true ? 'This choice is not available right now.' : on ? 'Remove this filter' : 'Apply this filter',
            toggle: off ? () => {} : () => p.onFilter(layout.id, o.value, !on),
            line: on ? 'var(--t-1)' : 'var(--s-line-2)',
            bg: on ? 'var(--tint-grey)' : 'transparent',
            fg: on ? 'var(--t-1)' : 'var(--t-2)'
          };
        })
        : [{ label: 'Unavailable', on: 'false', off: true, tip: noChoices, toggle: () => {}, line: 'var(--s-line-2)', bg: 'transparent', fg: 'var(--t-3)' }];
      return { name: label, options };
    });
    const anyChoices = suppliedGroups.some(g => Array.isArray(g.options) && g.options.length > 0);

    const outRows = rows.map(r => {
      const on = !!st.selected[r.id];
      const idParts = [
        this.str(r.tag) ? 'Tag ' + r.tag : 'Tag unavailable',
        this.str(r.sn) ? 'SN ' + r.sn : 'SN unavailable',
        r.year !== undefined && r.year !== null && r.year !== '' ? 'Bought ' + r.year : 'Year unavailable',
        this.str(r.ram) || 'RAM unavailable',
        this.str(r.storage) || 'Storage unavailable'
      ];
      const verdict = r.stateVerdict === 'settled' ? 'settled' : r.stateVerdict === 'breach' ? 'breach' : 'neutral';
      const breach = this.str(r.breach);
      return {
        id: r.id, on: on ? 'true' : 'false',
        checkIcon: on ? 'ph-check-square' : 'ph-square',
        selectLabel: (on ? 'Deselect ' : 'Select ') + this.val(r.model),
        rowBg: on ? 'var(--tint-grey)' : 'transparent',
        toggle: () => { const s = Object.assign({}, this.state.selected); if (s[r.id]) delete s[r.id]; else s[r.id] = true; this.setState({ selected: s }); },
        model: this.val(r.model),
        identity: idParts.join(' \u00b7 '),
        belowBar: !!r.belowBar,
        open: has(p.onOpenAsset) ? () => p.onOpenAsset(r.id) : () => {},
        openOff: !has(p.onOpenAsset),
        openTip: has(p.onOpenAsset) ? 'Open this asset' : notWired,
        state: this.val(r.state),
        stateFg: verdict === 'breach' ? 'var(--c-red)' : 'var(--t-1)',
        stateDot: verdict === 'breach' ? 'var(--c-red)' : verdict === 'settled' ? 'var(--c-green)' : 'var(--c-grey)',
        breach,
        holder: this.val(r.holder), holderSub: this.str(r.holderSub),
        age: this.val(r.age),
        config: this.val(r.configCapturedOn),
        configSub: this.str(r.configNote),
        scan: this.val(r.scanVerifiedOn),
        scanFg: 'var(--t-2)',
        scanSub: this.str(r.scanNote),
        moveWhat: this.val(r.lastMovement),
        moveWho: this.str(r.lastMovementBy)
      };
    });

    const pageIndex = Number.isInteger(p.pageIndex) && p.pageIndex > 0 ? p.pageIndex : null;
    const pageCount = Number.isInteger(p.pageCount) && p.pageCount > 0 ? p.pageCount : null;
    const pageLine = rows.length
      ? (rows.length === 1 ? '1 row on this page' : rows.length + ' rows on this page') + (pageIndex && pageCount ? ', page ' + pageIndex + ' of ' + pageCount : '')
      : '';
    const pageWired = has(p.onPage);
    const prevOff = !pageWired || !p.hasPrev;
    const nextOff = !pageWired || !p.hasNext;

    const exportRows = selCount > 0 ? selIds : rows.map(r => r.id);
    const exportOff = !has(p.onExport) || rows.length === 0;

    return {
      isLoading: status === 'loading', isError: status === 'error', isReady: status === 'ready',
      skeletons: [1, 2, 3, 4, 5, 6, 7, 8],
      errorTitle: p.errorTitle ? String(p.errorTitle) : 'The register did not load.',
      freshness: p.freshness ? String(p.freshness) : '',
      orderDescription: typeof p.orderDescription === 'string' ? p.orderDescription.trim() : '',
      canRetry: has(p.onRetry), noRetry: !has(p.onRetry),
      retry: has(p.onRetry) ? () => p.onRetry() : () => {},
      errorPrevShown: p.hasPrev === true,
      errorPrevTip: !pageWired ? notWired : 'Go back to the previous page',

      exportAct: has(p.onExport) ? () => p.onExport(exportRows) : () => {},
      exportOff, exportAria: exportOff ? 'true' : 'false',
      exportTip: !has(p.onExport) ? notWired : rows.length === 0 ? 'Nothing on this page to export.' : selCount > 0 ? 'Export the selected rows' : 'Export every row on this page',

      search: st.search,
      onSearchChange: (e) => this.setState({ search: e.target.value }),
      onSearchKey: (e) => { if (e.key === 'Enter' && has(p.onSearch)) p.onSearch(st.search.trim()); },
      searchOff: !has(p.onSearch),
      searchTip: has(p.onSearch) ? 'Press Enter to search' : notWired,
      filterGroups,
      filtersOn: filtersOn && has(p.onClearFilters),
      filtersLocked: (!has(p.onFilter) || !anyChoices) && !has(p.onSearch),
      canClearFilters: has(p.onClearFilters),
      clearFilters: has(p.onClearFilters) ? () => p.onClearFilters() : () => {},
      activeFilterLine: active.map(a => {
        const g = groupById[a.group];
        const gl = g && typeof g.label === 'string' ? g.label : (this.GROUP_LAYOUT.find(x => x.id === a.group) || {}).label || String(a.group);
        const o = g && Array.isArray(g.options) ? g.options.find(x => x && x.value === a.value) : null;
        return gl + ': ' + (o && typeof o.label === 'string' ? o.label : String(a.value));
      }).join(', ') || 'none named',

      hasRows: rows.length > 0,
      isFilteredEmpty: rows.length === 0 && filtersOn,
      isRegisterEmpty: rows.length === 0 && !filtersOn,
      rowCount: rows.length,
      fields: this.FIELDS,
      headers: [this.FIELDS.asset, this.FIELDS.state, this.FIELDS.holder, this.FIELDS.age, this.FIELDS.config, this.FIELDS.scan, this.FIELDS.move],
      rows: outRows,
      allOn: allOn ? 'true' : someOn ? 'mixed' : 'false',
      allIcon: allOn ? 'ph-check-square' : someOn ? 'ph-minus-square' : 'ph-square',
      toggleAll: () => { const s = {}; if (!allOn) rows.forEach(r => { s[r.id] = true; }); this.setState({ selected: s }); },

      hasSelection: selCount > 0,
      selectionLine: selCount === 1 ? '1 row selected' : selCount + ' rows selected',
      clearSelection: () => this.setState({ selected: {} }),
      bulkActions: [
        bulk('export', 'Export selection', 'ph-download-simple', 'Export the selected rows'),
        bulk('stocktake', 'Mark for stocktake', 'ph-clipboard-text', 'Mark the selected rows for a stocktake'),
        bulk('move', 'Start a movement', 'ph-arrows-left-right', 'The host shows the gates before anything is committed')
      ],

      pageLine,
      prevPage: pageWired ? () => p.onPage('prev') : () => {},
      nextPage: pageWired ? () => p.onPage('next') : () => {},
      prevOff, nextOff,
      prevAria: prevOff ? 'true' : 'false', nextAria: nextOff ? 'true' : 'false',
      prevTip: !pageWired ? notWired : p.hasPrev ? 'Previous page' : 'This is the first page',
      nextTip: !pageWired ? notWired : p.hasNext ? 'Next page' : 'This is the last page',

      definitions: [
        { k: 'Custody state', v: 'The words the register supplies for where a machine sits. This screen shows them as given and reads nothing into them. Colour comes only from a separate verdict the register supplies, never from the label.' },
        { k: 'Derived, not edited', v: 'The state column is read from the last movement in the append only log. There is no status field anywhere, and this screen writes nothing.' },
        { k: 'Asset identity line', v: 'Tag, serial, purchase year, RAM, storage, in that order. A missing value reads as unavailable rather than being guessed. Tags are recorded at intake, never generated here.' },
        { k: 'Below the spec bar', v: 'Core i3, 8 GB, Windows 10, or an Intel Mac. Grey with its words, because being old is a fact and not a breach.' },
        { k: 'Config captured', v: 'The date the register holds for when this configuration was recorded. Nothing here reads a machine live. If no date is held, the cell reads unavailable and says nothing more.' },
        { k: 'Scan recorded', v: 'The date the register holds for a physical scan of this row. If no date is held, the cell reads unavailable and says nothing more.' },
        { k: 'Age', v: 'Shown only as the register supplies it. Nothing on this screen works out an age from a purchase year.' },
        { k: 'Rows on this page', v: 'Only what the host supplied for this page. There is no fleet total on this screen, because the count is unproven until every unit has been scanned.' },
        { k: 'Selection', v: 'Scoped to this page and cleared whenever the page changes or the rows are reloaded. Selecting everything selects every row you can see, never rows on a page you cannot.' },
        { k: 'Red', v: 'A deadline has passed or a rule is being broken, and the host has said so in words. Nothing is red for being old, low spec, or in the loaner pool.' },
        { k: 'Where problems go', v: 'Slack. Notifications and approvals are direct messages, and it-help-desk is the public channel.' }
      ],
      defsOpen: st.defsOpen, defsIcon: st.defsOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleDefs: () => this.setState({ defsOpen: !st.defsOpen })
    };
  }
}

export default S9AssetRegister
