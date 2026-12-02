// GENERATED from "S8 Exception Queues.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S8 Exception Queues"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import './S8ExceptionQueues.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "status": "loading",
  "errorTitle": "The queues did not load.",
  "freshness": "",
  "queues": {},
  "onRetry": null,
  "onRowAction": null,
  "onSnooze": null,
  "onOpenAsset": null,
  "onBulkAction": null,
  "onExport": null
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1160,"height":900}

/*
 * S8 Content Candidate
 * UNLOCKED REVIEW CANDIDATE. Content-only version of "S8 Exception Queues" for insertion
 * into the single-shell content slot. It carries no header, rail, identity, theme toggle,
 * export menu or review-state panel: the shell owns those. Nothing here is approved.
 *
 * ---------------------------------------------------------------------------
 * RUNTIME HANDOFF CONTRACT
 * ---------------------------------------------------------------------------
 * The screen owns no data. Everything below arrives as a prop. No sample record exists
 * in this file. With no status supplied the default render is LOADING, never all clear:
 * a zero count or an all-clear line before a read would be an invented fact.
 *
 * STATUS
 *   status          "loading" | "error" | "ready"    Default "loading". Missing or
 *                                                     unrecognised values fall back to
 *                                                     loading. Ready-empty renders only
 *                                                     when the host explicitly supplies
 *                                                     "ready" with empty queues.
 *   errorTitle      string                            Shown in the error state.
 *   onRetry         () => void                        Absent: retry is not offered.
 *   freshness       string  ""                        A plain line such as a read time,
 *                                                     supplied by the host and shown
 *                                                     beside the title. Never invented.
 *
 * DATA
 *   queues          Record<QueueId, Row[]>   Default {}. QueueId is one of:
 *                   syncs, overdue, retrieval, seats, wipe, security. A missing key is an
 *                   empty queue. Triage order is derived: queues with rows past their
 *                   rule first (sev "red"), then by row count.
 *   Row {
 *     id            string    required, unique
 *     a1, a2        string    first column, primary and secondary line
 *     b1, b2        string    second column, primary and secondary line
 *     identity      string    the asset identity line, only for machine rows:
 *                             "SN x · Bought yyyy · n GB RAM · n GB SSD"
 *     belowBar      string    reason text when the machine fails the spec bar; grey
 *     num, unit     string    the measure, e.g. "13", "days"
 *     word          string    the measure's word alias, e.g. "past the exit date"
 *     sev           "red" | "grey"   red only when a rule is broken or a deadline passed
 *     ladder        number | null    0..3 chases; null hides the pips
 *     ladderWord    string    e.g. "Reminded twice"
 *     ladderSub     string    e.g. "Last chase on ..."
 *     primaryLabel  string    the row action verb; absent hides the button
 *     primaryIcon   string    Phosphor class name
 *     secondTitle   string    optional second action; absent hides it
 *     secondIcon    string
 *     blockedWhy    string    when set, the primary action is disabled with this reason
 *   }
 *
 * CALLBACKS (absent callback means a disabled control, never pretend success)
 *   onRowAction(queueId, rowId, kind)     kind: "primary" | "second". Governs only
 *                                          the primary and second row controls.
 *   onSnooze(queueId, rowIds)             the host owns the reason picker and the write.
 *                                          Governs row Snooze and bulk Snooze on its own;
 *                                          it is independent of onRowAction and
 *                                          onBulkAction in both directions.
 *   onOpenAsset(queueId, rowId)           hands off to the asset record
 *   onBulkAction(queueId, rowIds)         the queue's bulk verb across the selection
 *   onExport(queueId, rowIds | null)      null means the whole visible queue
 *   Selection and the text filter are local UI state; nothing is written by this file.
 *
 * THEME
 *   Inherited. Tokens are scoped to [data-ui-s8] and re-resolve under an ancestor
 *   [data-theme="dark"]. No body, html or :root rule is declared here.
 *
 * SIZING
 *   Golden ratio ladder as in the S40 candidate: 16 / 12.6 / 9.9px type, 20.4px glyphs,
 *   41.9px controls, 1px hairlines and the 1.5px tick. Structure by hairline, no cards.
 *   Below a 1000px container the five-column row stacks into two columns with the
 *   measure leading, the queue nav becomes a horizontal strip, and the header row hides.
 */
class S8ExceptionQueues extends DCLogic {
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
          <section data-ui-s8={"true"} aria-labelledby={"ui-s8-title"} style={{"display":"flex","flexDirection":"column","minHeight":"100%","background":"var(--s-page)","color":"var(--t-2)"}}>
            <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--sp-4)","flexWrap":"wrap","padding":"var(--sp-4) 0 var(--sp-3)","borderBottom":"var(--hair) solid var(--s-line)"}}>
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                <h1 id={"ui-s8-title"} style={{"fontSize":"var(--ft-3)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                  {"Exception queues"}
                </h1>
                <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                  {"What needs you today, in the order it needs you. Ordered by rows past their rule, then by age."}
                </p>
              </div>
              {R(v," freshness ") ? (<>
                <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","whiteSpace":"nowrap"}}>
                  {T(v," freshness ")}
                </span>
              </>) : null}
            </div>
            {R(v," isLoading ") ? (<>
              <div aria-busy={"true"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)","padding":"var(--sp-4) 0"}}>
                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-3)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)"}}>
                  <i className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","animation":"ui-s8-spin .9s linear infinite","display":"block"}} />
                  {"Loading the six queues."}
                </span>
                {Arr(R(v," skeletons ")).map((__it, __i) => { const v9 = { ...v, "s": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    <div data-ui-grid={"true"} style={{"minHeight":"var(--ctl)","padding":"var(--sp-2) 0","borderBottom":"var(--hair) solid var(--s-line)","animation":"ui-s8-pulse 1.4s ease-in-out infinite"}}>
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
                    <button type={"button"} onClick={R(v," retry ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-3)","height":"var(--ctl)","padding":"0 var(--sp-4)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer"}} className={"scp0 scp1"}>
                      <i className={"ph ph-arrows-clockwise"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                      {"Load the queues again"}
                    </button>
                  </>) : null}
                  {R(v," noRetry ") ? (<>
                    <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                      {"Retry is not available from here."}
                    </p>
                  </>) : null}
                </div>
              </div>
            </>) : null}
            {R(v," isReady ") ? (<>
              <section data-ui-triage={"true"} aria-label={"Triage"} style={{"display":"grid","gridTemplateColumns":"minmax(0,1fr) minmax(0,1.4fr)","gap":"var(--sp-4)","padding":"var(--sp-4) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                {R(v," lead ") ? (<>
                  <article style={S(Rs(v,["display:flex;flex-direction:column;gap:var(--sp-2);padding-left:var(--sp-3);border-left:var(--tick) solid "," lead.accent ",""]))}>
                    <span style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","flexWrap":"wrap"}}>
                      <span style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)"}}>
                        {"First"}
                      </span>
                      <span style={{"fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)"}}>
                        {T(v," lead.queueName ")}
                      </span>
                      <span style={S(Rs(v,["display:inline-flex;align-items:center;gap:var(--sp-1);font-size:var(--ft-1);font-weight:700;color:"," lead.accent ",""]))}>
                        <i className={Rs(v,["ph-fill "," lead.icon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)"}} />
                        {T(v," lead.stateWord ")}
                      </span>
                    </span>
                    <span style={{"display":"flex","alignItems":"baseline","gap":"var(--sp-3)"}}>
                      <span style={S(Rs(v,["font-size:var(--ft-6);font-weight:700;line-height:var(--lh-tight);letter-spacing:-.02em;color:"," lead.accent ",""]))}>
                        {T(v," lead.count ")}
                      </span>
                      <span style={{"fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                        {T(v," lead.unit ")}
                      </span>
                    </span>
                    <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                      {T(v," lead.rule ")}
                    </p>
                    <button type={"button"} onClick={R(v," lead.open ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-3)","height":"var(--ctl)","padding":"0 var(--sp-4)","background":"var(--c-orange)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--on-orange)","cursor":"pointer"}} className={"scp2 scp3"}>
                      {"Open "}
                      {T(v," lead.queueLower ")}
                      <i className={"ph ph-arrow-right"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                    </button>
                  </article>
                </>) : null}
                {R(v," drained ") ? (<>
                  <article style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","paddingLeft":"var(--sp-3)","borderLeft":"var(--tick) solid var(--c-green)"}}>
                    <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-1)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--c-green)"}}>
                      <i className={"ph-fill ph-check-circle"} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)"}} />
                      {"All clear"}
                    </span>
                    <h2 style={{"fontSize":"var(--ft-3)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                      {"Nothing needs you today"}
                    </h2>
                    <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                      {"Every loaner is inside its return date, every returned machine is wiped, every leaver's device is back, every paid seat has a holder, nothing is barred, and every sync ran. That is the system working, not an empty screen."}
                    </p>
                  </article>
                </>) : null}
                <ul aria-label={"Queues in priority order"} style={{"display":"flex","flexDirection":"column","gap":"0"}}>
                  {Arr(R(v," ranked ")).map((__it, __i) => { const v10 = { ...v, "r": __it, $index: __i }; return (
                    <React.Fragment key={__i}>
                      <li>
                        <button type={"button"} onClick={R(v10," r.open ")} aria-current={R(v10," r.current ")} style={{"display":"grid","gridTemplateColumns":"var(--sp-5) minmax(0,1fr) auto","alignItems":"center","gap":"var(--sp-3)","width":"100%","minHeight":"var(--ctl)","padding":"var(--sp-2) 0","textAlign":"left","borderBottom":"var(--hair) solid var(--s-line)","cursor":"pointer"}} className={"scp0"}>
                          <span style={{"fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-3)"}}>
                            {T(v10," r.rank ")}
                          </span>
                          <span style={{"display":"flex","flexDirection":"column","gap":"var(--sp-0)","minWidth":"0"}}>
                            <span style={S(Rs(v10,["font-size:var(--ft-2);line-height:var(--lh-body);text-wrap:pretty;font-weight:"," r.weight ",";color:"," r.fg ",""]))}>
                              {T(v10," r.name ")}
                            </span>
                            <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                              {T(v10," r.sub ")}
                            </span>
                          </span>
                          <span style={{"display":"inline-flex","alignItems":"baseline","gap":"var(--sp-2)","whiteSpace":"nowrap"}}>
                            <span style={S(Rs(v10,["font-size:var(--ft-3);font-weight:700;line-height:var(--lh-tight);color:"," r.numFg ",""]))}>
                              {T(v10," r.count ")}
                            </span>
                            <span style={S(Rs(v10,["font-size:var(--ft-1);font-weight:600;color:"," r.numFg ",""]))}>
                              {T(v10," r.word ")}
                            </span>
                          </span>
                        </button>
                      </li>
                    </React.Fragment>
                  ) })}
                </ul>
              </section>
              <div data-ui-frame={"true"} style={{"flex":"1","minHeight":"0","display":"flex","gap":"0"}}>
                <nav data-ui-queues={"true"} aria-label={"Queues"} style={{"flex":"0 0 auto","display":"flex","flexDirection":"column","gap":"0","padding":"var(--sp-3) 0","borderRight":"var(--hair) solid var(--s-line)","minWidth":"0"}}>
                  {Arr(R(v," queueNav ")).map((__it, __i) => { const v10 = { ...v, "q": __it, $index: __i }; return (
                    <React.Fragment key={__i}>
                      <button type={"button"} onClick={R(v10," q.select ")} aria-current={R(v10," q.current ")} style={S(Rs(v10,["display:flex;align-items:center;gap:var(--sp-3);min-height:var(--ctl);padding:0 var(--sp-4) 0 var(--sp-3);text-align:left;cursor:pointer;border-left:var(--tick) solid "," q.edge ",";background:"," q.bg ",""]))} className={"scp0"}>
                        <i className={Rs(v10,["ph "," q.icon ",""])} aria-hidden={"true"} style={S(Rs(v10,["flex:0 0 auto;font-size:var(--ft-3);color:"," q.fg ",""]))} />
                        <span style={S(Rs(v10,["flex:1;min-width:0;font-size:var(--ft-2);line-height:var(--lh-body);text-wrap:pretty;font-weight:"," q.weight ",";color:"," q.fg ",""]))}>
                          {T(v10," q.name ")}
                        </span>
                        <span style={S(Rs(v10,["font-size:var(--ft-1);font-weight:700;color:"," q.countFg ",""]))}>
                          {T(v10," q.count ")}
                        </span>
                      </button>
                    </React.Fragment>
                  ) })}
                </nav>
                <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"0"}}>
                  <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","flexWrap":"wrap","padding":"var(--sp-3) 0 var(--sp-3) var(--sp-4)","borderBottom":"var(--hair) solid var(--s-line)"}}>
                    <h2 style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                      {T(v," q.name ")}
                    </h2>
                    <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                      {T(v," q.countLine ")}
                    </span>
                    <span style={{"flex":"1"}} />
                    <label style={{"display":"flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","flex":"1 1 var(--ft-12)","minWidth":"0","maxWidth":"var(--ft-14)"}}>
                      <i className={"ph ph-magnifying-glass"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-3)"}} />
                      <input value={(R(v," query ")) ?? ''} onChange={R(v," onQuery ")} placeholder={"Filter this queue"} aria-label={"Filter the rows in this queue"} style={{"flex":"1","minWidth":"0","height":"100%","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","color":"var(--t-1)","outline":"none"}} />
                    </label>
                    <button type={"button"} onClick={R(v," onExport ")} disabled={R(v," exportOff ")} aria-disabled={R(v," exportAria ")} title={R(v," exportTip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-4)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                      <i className={"ph ph-download-simple"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                      {"Export"}
                    </button>
                  </div>
                  <p style={{"padding":"var(--sp-3) 0 var(--sp-3) var(--sp-4)","fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty","borderBottom":"var(--hair) solid var(--s-line)"}}>
                    {T(v," q.rule ")}
                  </p>
                  {R(v," hasRows ") ? (<>
                    <div role={"grid"} aria-label={R(v," q.name ")} style={{"display":"flex","flexDirection":"column","gap":"0","paddingLeft":"var(--sp-4)"}}>
                      <div data-ui-thead={"true"} data-ui-grid={"true"} role={"row"} style={{"minHeight":"var(--ctl)","borderBottom":"var(--hair) solid var(--s-line-2)"}}>
                        <button type={"button"} onClick={R(v," toggleAll ")} role={"checkbox"} aria-checked={R(v," allOn ")} aria-label={"Select every row in view"} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl)","height":"var(--ctl)","cursor":"pointer","color":"var(--t-2)"}} className={"scp4"}>
                          <i className={Rs(v,["ph "," allIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                        </button>
                        {Arr(R(v," q.headers ")).map((__it, __i) => { const v13 = { ...v, "h": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <span role={"columnheader"} style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                              {T(v13," h ")}
                            </span>
                          </React.Fragment>
                        ) })}
                      </div>
                      {Arr(R(v," rows ")).map((__it, __i) => { const v12 = { ...v, "r": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div data-ui-row={"true"} data-ui-grid={"true"} role={"row"} style={{"minHeight":"var(--ft-7)","padding":"var(--sp-2) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                            <button type={"button"} data-ui-check={"true"} onClick={R(v12," r.toggle ")} role={"checkbox"} aria-checked={R(v12," r.on ")} aria-label={R(v12," r.selectLabel ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl)","height":"var(--ctl)","cursor":"pointer","color":"var(--t-2)"}} className={"scp4"}>
                              <i className={Rs(v12,["ph "," r.checkIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                            </button>
                            <span data-ui-cell={"who"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-0)","minWidth":"0"}}>
                              <span style={{"fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.a1 ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.a2 ")}
                              </span>
                            </span>
                            <span data-ui-cell={"what"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-0)","minWidth":"0"}}>
                              <span style={{"fontSize":"var(--ft-2)","fontWeight":"400","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.b1 ")}
                              </span>
                              {R(v12," r.identity ") ? (<>
                                <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                  {T(v12," r.identity ")}
                                </span>
                              </>) : null}
                              {R(v12," r.belowBar ") ? (<>
                                <span title={R(v12," r.belowBar ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-1)","alignSelf":"flex-start","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-2)","lineHeight":"var(--lh-body)"}}>
                                  <i className={"ph ph-arrow-fat-line-down"} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)"}} />
                                  {"Below the spec bar"}
                                </span>
                              </>) : null}
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.b2 ")}
                              </span>
                            </span>
                            <span data-ui-cell={"measure"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-0)"}}>
                              <span style={{"display":"inline-flex","alignItems":"baseline","gap":"var(--sp-1)"}}>
                                <span style={S(Rs(v12,["font-size:var(--ft-3);font-weight:700;line-height:var(--lh-tight);color:"," r.numFg ",""]))}>
                                  {T(v12," r.num ")}
                                </span>
                                <span style={S(Rs(v12,["font-size:var(--ft-1);font-weight:600;color:"," r.numFg ",""]))}>
                                  {T(v12," r.unit ")}
                                </span>
                              </span>
                              <span style={S(Rs(v12,["font-size:var(--ft-1);font-weight:400;line-height:var(--lh-body);text-wrap:pretty;color:"," r.numFg ",""]))}>
                                {T(v12," r.word ")}
                              </span>
                            </span>
                            <span data-ui-cell={"ladder"} role={"gridcell"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                              {R(v12," r.hasPips ") ? (<>
                                <span aria-hidden={"true"} style={{"display":"flex","gap":"var(--sp-1)"}}>
                                  {Arr(R(v12," r.pips ")).map((__it, __i) => { const v18 = { ...v12, "p": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      <span style={S(Rs(v18,["width:var(--sp-4);height:var(--sp-1);border-radius:var(--r-1);background:"," p ",""]))} />
                                    </React.Fragment>
                                  ) })}
                                </span>
                              </>) : null}
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.ladderWord ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v12," r.ladderSub ")}
                              </span>
                            </span>
                            <span data-ui-cell={"actions"} role={"gridcell"} style={{"display":"flex","alignItems":"center","justifyContent":"flex-end","gap":"var(--sp-2)","flexWrap":"wrap"}}>
                              {R(v12," r.primaryLabel ") ? (<>
                                <button type={"button"} onClick={R(v12," r.primary ")} disabled={R(v12," r.primaryOff ")} aria-disabled={R(v12," r.primaryAria ")} title={R(v12," r.primaryTip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp5"}>
                                  <i className={Rs(v12,["ph "," r.primaryIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                                  {T(v12," r.primaryLabel ")}
                                </button>
                              </>) : null}
                              {R(v12," r.secondTitle ") ? (<>
                                <button type={"button"} onClick={R(v12," r.second ")} disabled={R(v12," r.actOff ")} aria-disabled={R(v12," r.actAria ")} title={R(v12," r.secondTip ")} aria-label={R(v12," r.secondTip ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl)","height":"var(--ctl)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-2)","cursor":"pointer"}} className={"scp6"}>
                                  <i className={Rs(v12,["ph "," r.secondIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                                </button>
                              </>) : null}
                              <button type={"button"} onClick={R(v12," r.snooze ")} disabled={R(v12," r.snoozeOff ")} aria-disabled={R(v12," r.snoozeAria ")} title={R(v12," r.snoozeTip ")} aria-label={R(v12," r.snoozeTip ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl)","height":"var(--ctl)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-2)","cursor":"pointer"}} className={"scp6"}>
                                <i className={"ph ph-alarm"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                              </button>
                              <button type={"button"} onClick={R(v12," r.open ")} disabled={R(v12," r.openOff ")} aria-disabled={R(v12," r.openAria ")} title={R(v12," r.openTip ")} aria-label={R(v12," r.openTip ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl)","height":"var(--ctl)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-2)","cursor":"pointer"}} className={"scp6"}>
                                <i className={"ph ph-arrow-square-out"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                              </button>
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                  </>) : null}
                  {R(v," filteredEmpty ") ? (<>
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","padding":"var(--sp-5) 0 var(--sp-5) var(--sp-4)"}}>
                      <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)"}}>
                        <i className={"ph ph-funnel-x"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                        {"No row matches this filter"}
                      </span>
                      <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                        {T(v," filteredNote ")}
                      </p>
                      <button type={"button"} onClick={R(v," clearQuery ")} style={{"alignSelf":"flex-start","height":"var(--ctl)","padding":"0 var(--sp-4)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                        {"Clear the filter"}
                      </button>
                    </div>
                  </>) : null}
                  {R(v," queueEmpty ") ? (<>
                    <div style={{"display":"grid","gridTemplateColumns":"minmax(0,1.2fr) minmax(0,1fr)","gap":"var(--sp-5)","padding":"var(--sp-5) 0 var(--sp-5) var(--sp-4)"}}>
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--c-green)"}}>
                          <i className={"ph-fill ph-check-circle"} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)"}} />
                          {"Clear"}
                        </span>
                        <h3 style={{"fontSize":"var(--ft-3)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                          {T(v," q.emptyTitle ")}
                        </h3>
                        <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                          {T(v," q.emptyBody ")}
                        </p>
                      </div>
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                        <span style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)"}}>
                          {"How a row lands here"}
                        </span>
                        <ol style={{"margin":"0","paddingLeft":"var(--sp-4)","display":"flex","flexDirection":"column","gap":"var(--sp-1)"}}>
                          {Arr(R(v," q.emptyHow ")).map((__it, __i) => { const v14 = { ...v, "h": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <li style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                                {T(v14," h ")}
                              </li>
                            </React.Fragment>
                          ) })}
                        </ol>
                      </div>
                    </div>
                  </>) : null}
                  {R(v," selCount ") ? (<>
                    <div role={"region"} aria-label={"Bulk actions"} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","flexWrap":"wrap","padding":"var(--sp-3) 0 var(--sp-3) var(--sp-4)","borderTop":"var(--hair) solid var(--s-line-2)","background":"var(--s-card)"}}>
                      <span style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)"}}>
                        {T(v," selLine ")}
                      </span>
                      <span style={{"flex":"1"}} />
                      <button type={"button"} onClick={R(v," bulkPrimary ")} disabled={R(v," bulkOff ")} aria-disabled={R(v," bulkAria ")} title={R(v," bulkTip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-4)","background":"var(--c-orange)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--on-orange)","cursor":"pointer"}} className={"scp2 scp3"}>
                        <i className={Rs(v,["ph "," q.bulkIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                        {T(v," q.bulkLabel ")}
                        {" "}
                        {T(v," selCount ")}
                      </button>
                      <button type={"button"} onClick={R(v," bulkSnooze ")} disabled={R(v," bulkSnoozeOff ")} aria-disabled={R(v," bulkSnoozeAria ")} title={R(v," bulkSnoozeTip ")} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","height":"var(--ctl)","padding":"0 var(--sp-4)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                        <i className={"ph ph-alarm"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                        {"Snooze"}
                      </button>
                      <button type={"button"} onClick={R(v," clearSel ")} style={{"height":"var(--ctl)","padding":"0 var(--sp-3)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)","cursor":"pointer","textDecoration":"underline","textUnderlineOffset":"var(--sp-0)"}} className={"scp4"}>
                        {"Clear selection"}
                      </button>
                    </div>
                  </>) : null}
                </div>
              </div>
              <details style={{"marginTop":"auto","borderTop":"var(--hair) solid var(--s-line)"}}>
                <summary style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","minHeight":"var(--ctl)","padding":"0","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)","cursor":"pointer","listStyle":"none"}}>
                  <i className={"ph ph-book-open-text"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","color":"var(--t-3)"}} />
                  {"Definitions and sources"}
                </summary>
                <div style={{"display":"grid","gridTemplateColumns":"repeat(auto-fit,minmax(var(--ft-14),1fr))","gap":"0 var(--sp-5)","padding":"0 0 var(--sp-4)"}}>
                  {Arr(R(v," definitions ")).map((__it, __i) => { const v10 = { ...v, "d": __it, $index: __i }; return (
                    <React.Fragment key={__i}>
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-0)","padding":"var(--sp-3) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                        <span style={{"fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                          {T(v10," d.k ")}
                        </span>
                        <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                          {T(v10," d.v ")}
                        </span>
                      </div>
                    </React.Fragment>
                  ) })}
                </div>
                <p style={{"padding":"0 0 var(--sp-4)","fontSize":"var(--ft-0)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                  {"Sources. Holders, teams and exit dates from hrms. Assets, custody and the movement log from the asset register. Seats and billing from the licence engines. Sync health from each connector's last run. Every row on this screen is supplied by the host; this design carries no data of its own."}
                </p>
              </details>
            </>) : null}
          </section>
        </div>
      </div>
    )
  }

  QUEUES = [
    { id: 'overdue', name: 'Overdue loaners', icon: 'ph-laptop',
      headers: ['Holder and team', 'Asset and return date', 'Days overdue', 'Chase ladder', 'Actions'],
      bulkLabel: 'Chase', bulkIcon: 'ph-paper-plane-tilt', unit: 'overdue',
      rule: 'Rule: a loaner is overdue the day after its return by date. The ladder moves one step per chase, then to the manager.',
      emptyTitle: 'No overdue loaners.',
      emptyBody: 'Every loaner out on issue is inside its return by date. Nobody needs chasing today.',
      emptyHow: ['A loaner passes its return by date.', 'The reminder engine chases the holder, then the manager.', 'It stays here until the device is marked recovered.'] },
    { id: 'wipe', name: 'Wipe pending', icon: 'ph-eraser',
      headers: ['Asset and model', 'Source and date in', 'Days waiting', 'Evidence and block', 'Actions'],
      bulkLabel: 'Assign', bulkIcon: 'ph-user-check', unit: 'waiting',
      rule: 'Rule: backup then wipe, evidenced within three working days. No re-issue and no e-waste handover happens before that.',
      emptyTitle: 'Nothing waiting on a wipe.',
      emptyBody: 'Every returned and recovered machine has backup and wipe evidence on the record, so the re-issue and e-waste paths are open.',
      emptyHow: ['A device is returned or recovered.', 'It waits here until backup and wipe are both evidenced.', 'Only then can it be re-issued or handed to e-waste.'] },
    { id: 'retrieval', name: 'Pending retrieval', icon: 'ph-user-minus',
      headers: ['Leaver and team', 'Asset and exit date', 'Days since exit', 'Chase ladder', 'Actions'],
      bulkLabel: 'Chase', bulkIcon: 'ph-paper-plane-tilt', unit: 'not back',
      rule: 'Rule: a device comes back within three days of the exit date. Past that the manager is on the chase.',
      emptyTitle: 'No devices pending retrieval.',
      emptyBody: 'Everyone who has left NorthstarOps returned their device inside the three day window.',
      emptyHow: ['The HR sync reports an exit date.', 'The device stays on the leaver record until it is recovered.', 'It appears here the day the exit lands.'] },
    { id: 'seats', name: 'Orphan seats', icon: 'ph-key',
      headers: ['Product and seat', 'Last holder', 'Days orphaned', 'Billing state', 'Actions'],
      bulkLabel: 'Reclaim', bulkIcon: 'ph-arrow-u-up-left', unit: 'billing',
      rule: 'Rule: a paid seat with no live holder is reclaimed within thirty days. Past that it is money leaving with nothing behind it.',
      emptyTitle: 'No orphan seats.',
      emptyBody: 'Every paid seat has a live holder against it, so nothing is billing into an empty chair.',
      emptyHow: ['A holder exits or goes inactive in the HR sync.', 'The licence engine still reports the seat as paid.', 'The seat lands here with its monthly cost attached.'] },
    { id: 'security', name: 'Security forced replacements', icon: 'ph-shield-warning',
      headers: ['Asset and holder', 'Flag and raised by', 'Days open', 'Re-issue bar', 'Actions'],
      bulkLabel: 'Start replacement', bulkIcon: 'ph-swap', unit: 'flagged',
      rule: 'Rule: an asset security has flagged cannot be re-issued until the replacement is closed out.',
      emptyTitle: 'No security forced replacements.',
      emptyBody: 'Security has not flagged any asset for replacement and nothing is barred from re-issue.',
      emptyHow: ['Security flags an asset or bars it from re-issue.', 'The replacement runs through the normal approval path.', 'It stays here until the replacement is closed out.'] },
    { id: 'syncs', name: 'Failed syncs', icon: 'ph-arrows-clockwise',
      headers: ['Source and owner', 'Last successful run', 'Staleness', 'Breaker and attempts', 'Actions'],
      bulkLabel: 'Retry', bulkIcon: 'ph-arrows-clockwise', unit: 'stale',
      rule: 'Rule: every sync runs once a day. A source past that is stale, and the breaker trips after five failed attempts.',
      emptyTitle: 'Every sync ran on time.',
      emptyBody: 'hrms, the licence engines and the reminder engine all completed inside their daily rule. Nothing reading from them is stale.',
      emptyHow: ['A source misses its daily run.', 'Five failed attempts in a row trip the breaker and stop the retries.', 'Anything that reads from that source is marked as stale until it recovers.'] }
  ];

  state = { queue: null, sel: {}, query: '' };

  fn(name) { return typeof this.props[name] === 'function' ? this.props[name] : null; }

  rowsFor(id) {
    const q = this.props.queues;
    if (!q || typeof q !== 'object') return [];
    const rows = q[id];
    return Array.isArray(rows) ? rows.filter(r => r && r.id) : [];
  }

  renderVals() {
    const st = this.state;
    const p = this.props;
    const status = p.status === 'ready' ? 'ready' : p.status === 'error' ? 'error' : 'loading';

    const onRowAction = this.fn('onRowAction');
    const onSnooze = this.fn('onSnooze');
    const onOpenAsset = this.fn('onOpenAsset');
    const onBulkAction = this.fn('onBulkAction');
    const onExport = this.fn('onExport');
    const onRetry = this.fn('onRetry');

    // Triage order: queues with a broken rule first, then by row count, then defined order.
    const stats = this.QUEUES.map((q, i) => {
      const rows = this.rowsFor(q.id);
      const red = rows.filter(r => r.sev === 'red').length;
      return { q, rows, count: rows.length, red, i };
    });
    const ordered = stats.slice().sort((a, b) => (b.red - a.red) || (b.count - a.count) || (a.i - b.i));
    const totalOpen = stats.reduce((s, x) => s + x.count, 0);
    const drained = totalOpen === 0;

    const activeId = st.queue || ordered[0].q.id;
    const active = stats.find(x => x.q.id === activeId) || ordered[0];
    const q = active.q;

    const needle = st.query.trim().toLowerCase();
    const visible = active.rows.filter(r => {
      if (!needle) return true;
      const hay = [r.a1, r.a2, r.b1, r.b2, r.identity, r.word, r.ladderWord].filter(Boolean).join(' ').toLowerCase();
      return hay.indexOf(needle) >= 0;
    });
    const selIds = Object.keys(st.sel).filter(k => st.sel[k] && visible.some(r => r.id === k));
    const selCount = selIds.length;
    const allOn = visible.length > 0 && selIds.length === visible.length;

    const lead = ordered[0].count > 0 ? {
      queueName: ordered[0].q.name,
      queueLower: ordered[0].q.name.toLowerCase(),
      count: String(ordered[0].count),
      unit: ordered[0].q.unit,
      stateWord: ordered[0].red > 0 ? ordered[0].red + ' past the rule' : 'Inside the rule',
      accent: ordered[0].red > 0 ? 'var(--c-red)' : 'var(--t-1)',
      icon: ordered[0].red > 0 ? 'ph-warning-circle' : 'ph-clock',
      rule: ordered[0].q.rule,
      open: () => this.setState({ queue: ordered[0].q.id, sel: {}, query: '' })
    } : null;

    const pipColor = (n, i) => {
      if (n === null || n === undefined) return 'var(--s-line-2)';
      if (i < n) return n >= 3 ? 'var(--c-red)' : 'var(--t-2)';
      return 'var(--s-line-2)';
    };

    return {
      isLoading: status === 'loading', isError: status === 'error', isReady: status === 'ready',
      skeletons: [1, 2, 3, 4, 5, 6],
      errorTitle: p.errorTitle || 'The queues did not load.',
      canRetry: status === 'error' && !!onRetry,
      noRetry: status === 'error' && !onRetry,
      retry: onRetry || (() => {}),
      freshness: typeof p.freshness === 'string' ? p.freshness : '',

      drained, lead,
      ranked: ordered.map((x, i) => {
        const cur = x.q.id === q.id;
        const zero = x.count === 0;
        return {
          rank: String(i + 1), name: x.q.name,
          sub: zero ? 'Clear' : x.red > 0 ? x.red + ' past the rule' : 'All inside the rule',
          count: zero ? '0' : String(x.count),
          word: zero ? '' : x.q.unit,
          weight: cur ? '700' : zero ? '400' : '600',
          fg: zero ? 'var(--t-3)' : 'var(--t-1)',
          numFg: zero ? 'var(--t-3)' : x.red > 0 ? 'var(--c-red)' : 'var(--t-1)',
          current: cur ? 'true' : 'false',
          open: () => this.setState({ queue: x.q.id, sel: {}, query: '' })
        };
      }),
      queueNav: stats.map(x => {
        const cur = x.q.id === q.id;
        const zero = x.count === 0;
        return {
          name: x.q.name, icon: x.q.icon, count: String(x.count),
          current: cur ? 'page' : 'false',
          edge: cur ? 'var(--t-1)' : 'transparent',
          bg: cur ? 'var(--s-card)' : 'transparent',
          fg: zero && !cur ? 'var(--t-3)' : cur ? 'var(--t-1)' : 'var(--t-2)',
          weight: cur ? '700' : '400',
          countFg: zero ? 'var(--t-3)' : x.red > 0 ? 'var(--c-red)' : 'var(--t-1)',
          select: () => this.setState({ queue: x.q.id, sel: {}, query: '' })
        };
      }),

      q: {
        name: q.name, headers: q.headers, rule: q.rule,
        bulkLabel: q.bulkLabel, bulkIcon: q.bulkIcon,
        emptyTitle: q.emptyTitle, emptyBody: q.emptyBody, emptyHow: q.emptyHow,
        countLine: active.count === 0 ? 'Clear' : active.count + ' open, ' + active.red + ' past the rule'
      },
      query: st.query,
      onQuery: (e) => this.setState({ query: e.target.value }),
      clearQuery: () => this.setState({ query: '' }),
      onExport: onExport ? () => onExport(q.id, selCount ? selIds : null) : () => {},
      exportOff: !onExport, exportAria: onExport ? 'false' : 'true',
      exportTip: onExport
        ? (selCount ? 'Export the ' + selCount + ' selected rows as PNG or CSV' : 'Export this queue as PNG or CSV')
        : 'Export is not connected yet.',

      hasRows: visible.length > 0,
      filteredEmpty: active.count > 0 && visible.length === 0,
      filteredNote: 'This queue has ' + active.count + ' open. The filter is hiding all of them.',
      queueEmpty: active.count === 0,

      allOn: allOn ? 'true' : 'false',
      allIcon: allOn ? 'ph-check-square' : selCount ? 'ph-minus-square' : 'ph-square',
      toggleAll: () => {
        const sel = {};
        if (!allOn) visible.forEach(r => { sel[r.id] = true; });
        this.setState({ sel });
      },
      rows: visible.map(r => {
        const on = !!st.sel[r.id];
        const red = r.sev === 'red';
        const blocked = !!r.blockedWhy;
        const hasLadder = typeof r.ladder === 'number';
        return {
          a1: r.a1 || '', a2: r.a2 || '', b1: r.b1 || '', b2: r.b2 || '',
          identity: r.identity || '', belowBar: r.belowBar || '',
          num: r.num || '', unit: r.unit || '', word: r.word || '',
          numFg: red ? 'var(--c-red)' : 'var(--t-1)',
          hasPips: hasLadder,
          pips: hasLadder ? [0, 1, 2].map(i => pipColor(r.ladder, i)) : [],
          ladderWord: r.ladderWord || '', ladderSub: r.ladderSub || '',
          on: on ? 'true' : 'false',
          checkIcon: on ? 'ph-check-square' : 'ph-square',
          selectLabel: (on ? 'Deselect ' : 'Select ') + (r.a1 || 'this row'),
          toggle: () => { const sel = Object.assign({}, st.sel); if (sel[r.id]) delete sel[r.id]; else sel[r.id] = true; this.setState({ sel }); },
          primaryLabel: r.primaryLabel || '', primaryIcon: r.primaryIcon || 'ph-arrow-right',
          primary: onRowAction && !blocked ? () => onRowAction(q.id, r.id, 'primary') : () => {},
          primaryOff: !onRowAction || blocked,
          primaryAria: (!onRowAction || blocked) ? 'true' : 'false',
          primaryTip: blocked ? r.blockedWhy : onRowAction ? (r.primaryLabel || '') : 'Row actions are not connected yet.',
          secondTitle: r.secondTitle || '', secondIcon: r.secondIcon || 'ph-dots-three',
          second: onRowAction ? () => onRowAction(q.id, r.id, 'second') : () => {},
          secondTip: onRowAction ? (r.secondTitle || '') : (r.secondTitle || '') + '. Not connected yet.',
          actOff: !onRowAction, actAria: onRowAction ? 'false' : 'true',
          snooze: onSnooze ? () => onSnooze(q.id, [r.id]) : () => {},
          snoozeOff: !onSnooze, snoozeAria: onSnooze ? 'false' : 'true',
          snoozeTip: onSnooze ? 'Snooze with a reason' : 'Snooze is not connected yet.',
          open: onOpenAsset ? () => onOpenAsset(q.id, r.id) : () => {},
          openOff: !onOpenAsset, openAria: onOpenAsset ? 'false' : 'true',
          openTip: onOpenAsset ? 'Open the record' : 'Opening a record is not connected yet.'
        };
      }),

      selCount: selCount ? String(selCount) : '',
      selLine: selCount + (selCount === 1 ? ' row selected' : ' rows selected'),
      bulkPrimary: onBulkAction ? () => onBulkAction(q.id, selIds) : () => {},
      bulkOff: !onBulkAction, bulkAria: onBulkAction ? 'false' : 'true',
      bulkTip: onBulkAction ? q.bulkLabel + ' every selected row' : 'Bulk actions are not connected yet.',
      bulkSnooze: onSnooze ? () => onSnooze(q.id, selIds) : () => {},
      bulkSnoozeOff: !onSnooze || selCount === 0, bulkSnoozeAria: onSnooze && selCount > 0 ? 'false' : 'true',
      bulkSnoozeTip: onSnooze ? (selCount > 0 ? 'Snooze the selection with one reason' : 'Select at least one row to snooze.') : 'Snooze is not connected yet.',
      clearSel: () => this.setState({ sel: {} }),

      definitions: [
        { k: 'Past the rule', v: 'A row whose deadline has passed or whose rule is being broken. Red, with its word, and ranked first.' },
        { k: 'Inside the rule', v: 'Open work that is not yet late. Grey. It still needs a human, just not first.' },
        { k: 'Chase ladder', v: 'Reminded once, twice, then escalated to the manager. A row nobody has chased and a row chased three times are different problems.' },
        { k: 'Snooze', v: 'Takes a row out of the queue for a stated period with a stated reason. The reason is recorded on the row.' },
        { k: 'Asset identity line', v: 'Serial, purchase year, RAM, storage. The same four facts in the same order wherever a machine appears. Seats and syncs carry none of them.' },
        { k: 'Below the spec bar', v: 'Core i3, 8 GB, Windows 10, or an Intel Mac. A fact about age, not a breach, so it is never red.' },
        { k: 'The gates', v: 'Backup is confirmed before a wipe. No re-issue and no e-waste handover until the wipe is evidenced by a named person.' },
        { k: 'Orphan seat', v: 'A paid seat with no live holder. Reclaimed within thirty days; past that it is money leaving with nothing behind it.' },
        { k: 'Stale', v: 'A sync that has not run inside its daily rule. Everything reading from it inherits that staleness until it recovers.' },
        { k: 'Where notifications go', v: 'Slack. Chases and approvals are direct messages, and it-help-desk is the public channel for reporting a problem.' }
      ]
    };
  }
}

export default S8ExceptionQueues
