// GENERATED from "S11 Intake And Scan Capture.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S11 Intake And Scan Capture"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import './S11IntakeAndScanCapture.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "view": "list",
  "title": "",
  "subtitle": "",
  "status": "idle",
  "message": "",
  "emptyMessage": "",
  "rows": [],
  "facts": [],
  "events": [],
  "sections": [],
  "actions": [],
  "onFieldChange": null,
  "onOpenRequest": null,
  "onAction": null,
  "onBack": null,
  "onRefresh": null,
  "onSubmit": null
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1280,"height":760}

/*
 * S44 Live Request Content Candidate. Content only, mounted inside the application shell.
 * UNLOCKED review candidate. The shell owns branding, navigation, account and theme.
 *
 * Generic request workspace: three host-controlled views over host-supplied data. The
 * component owns no records and performs no network work. Defaults are empty, so the
 * preview starts as an honest empty workspace.
 *
 * VIEW AND COPY
 *   view          "list" | "form" | "detail", default "list".
 *   title, subtitle, message, emptyMessage   strings, default "". Copy is host owned;
 *                 the component never infers an outcome.
 *
 * STATUS
 *   status        "idle" | "loading" | "saving" | "error" | "ready" | "success",
 *                 default "idle". loading/saving set aria-busy, disable fields and
 *                 actions, and guard every handler. Data already supplied stays visible
 *                 during saving and error. message renders with role=status, or
 *                 role=alert when status is "error". The list's explicit empty state
 *                 renders only when status is "ready" and rows is empty.
 *
 * DATA (all display strings, shown verbatim; missing values render blank)
 *   rows          [{id, reference, requester, reason, state, updated}]
 *   facts         [{label, value}]      definition list in form and detail
 *   events        [{id, label, detail, at}]   ordered activity list, only if non-empty
 *   sections      [{id, title, description, fields}]
 *     fields      [{id, label, kind, value, checked, options, help, required, readOnly}]
 *                 kind: text | textarea | select | checkbox | date | datetime-local |
 *                 number. options: [{value, label}]. Values and checked flags come from
 *                 props only; nothing is held locally, transformed or truncated.
 *   actions       [{id, label, kind, disabled}]   kind: primary | secondary
 *
 * CALLBACKS (absent means the control is disabled with a short visible reason)
 *   onFieldChange(id, value)   checkbox sends a boolean, every other control sends the
 *                              unchanged string.
 *   onOpenRequest(id)          one call per Open request press.
 *   onAction(id)               one call per action press, never while busy or disabled.
 *   onBack(), onRefresh()      rendered only when supplied; disabled while busy.
 *   onSubmit()                 form submit (Enter or a host action bound to it) prevents
 *                              navigation and calls this once, only when supplied and not
 *                              loading or saving.
 */
class S11IntakeAndScanCapture extends DCLogic {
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
          <section data-ui-s44={"true"} aria-labelledby={"ui-s44-title"} aria-busy={R(v," busyAria ")} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-5)","color":"var(--t-2)"}}>
            <div data-ui-head={"true"} style={{"padding":"var(--sp-4) 0 var(--sp-3)","borderBottom":"var(--hair) solid var(--s-line)"}}>
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                <h1 id={"ui-s44-title"} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-3)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","letterSpacing":"-.01em"}}>
                  {T(v," title ")}
                </h1>
                {R(v," subtitle ") ? (<>
                  <p data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)"}}>
                    {T(v," subtitle ")}
                  </p>
                </>) : null}
              </div>
              <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-2)","flexWrap":"wrap","flex":"0 0 auto"}}>
                {R(v," hasBack ") ? (<>
                  <button type={"button"} data-ui-btn={"true"} data-ui-back={"true"} onClick={R(v," back ")} disabled={R(v," busy ")} title={R(v," backTip ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"var(--sp-2)","minHeight":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                    <i className={"ph ph-arrow-left"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","color":"var(--t-2)"}} />
                    {"Back"}
                  </button>
                </>) : null}
                {R(v," hasRefresh ") ? (<>
                  <button type={"button"} data-ui-btn={"true"} data-ui-refresh={"true"} onClick={R(v," refresh ")} disabled={R(v," busy ")} title={R(v," refreshTip ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"var(--sp-2)","minHeight":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                    <i className={"ph ph-arrows-clockwise"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","color":"var(--t-2)"}} />
                    {"Refresh"}
                  </button>
                </>) : null}
              </div>
            </div>
            {R(v," statusLine ") ? (<>
              <div role={R(v," statusRole ")} aria-live={R(v," statusLive ")} data-ui-status={"true"} style={{"display":"flex","gap":"var(--sp-3)","alignItems":"flex-start","padding":"var(--sp-3) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                {R(v," busy ") ? (<>
                  <i className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-2)","animation":"ui-s44-spin .9s linear infinite","display":"block"}} />
                </>) : null}
                {R(v," statusIcon ") ? (<>
                  <i className={Rs(v,["ph "," statusIcon ",""])} aria-hidden={"true"} style={S(Rs(v,["flex:0 0 auto;font-size:var(--ft-3);margin-top:var(--sp-0);color:"," statusFg ",""]))} />
                </>) : null}
                <p data-ui-wrap={"true"} style={S(Rs(v,["font-size:var(--ft-2);font-weight:600;line-height:var(--lh-body);color:"," statusFg ",""]))}>
                  {T(v," statusLine ")}
                </p>
              </div>
            </>) : null}
            {R(v," isList ") ? (<>
              <div data-ui-list={"true"}>
                {R(v," hasRows ") ? (<>
                  <table data-ui-table={"true"}>
                    <thead>
                      <tr>
                        {Arr(R(v," columns ")).map((__it, __i) => { const v13 = { ...v, "c": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <th scope={"col"}>
                              {T(v13," c ")}
                            </th>
                          </React.Fragment>
                        ) })}
                        <th scope={"col"}>
                          <span style={{"position":"absolute","width":"1px","height":"1px","overflow":"hidden","clip":"rect(0 0 0 0)"}}>
                            {"Action"}
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {Arr(R(v," rows ")).map((__it, __i) => { const v12 = { ...v, "r": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <tr>
                            <td data-ui-label={"Reference"} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                              {T(v12," r.reference ")}
                            </td>
                            <td data-ui-label={"Requester"} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)"}}>
                              {T(v12," r.requester ")}
                            </td>
                            <td data-ui-label={"Reason"} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)"}}>
                              {T(v12," r.reason ")}
                            </td>
                            <td data-ui-label={"State"} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                              {T(v12," r.state ")}
                            </td>
                            <td data-ui-label={"Updated"} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                              {T(v12," r.updated ")}
                            </td>
                            <td style={{"paddingRight":"0","textAlign":"right"}}>
                              <button type={"button"} data-ui-btn={"true"} data-ui-open={R(v12," r.id ")} onClick={R(v12," r.open ")} disabled={R(v12," openOff ")} title={R(v12," openTip ")} aria-label={R(v12," r.openLabel ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"var(--sp-2)","minHeight":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer","whiteSpace":"nowrap"}} className={"scp0"}>
                                {"Open request"}
                                <i className={"ph ph-arrow-right"} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)","color":"var(--t-2)"}} />
                              </button>
                            </td>
                          </tr>
                        </React.Fragment>
                      ) })}
                    </tbody>
                  </table>
                  {R(v," openWhy ") ? (<>
                    <p style={{"paddingTop":"var(--sp-3)","fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                      {T(v," openWhy ")}
                    </p>
                  </>) : null}
                </>) : null}
                {R(v," showEmpty ") ? (<>
                  <div style={{"display":"flex","gap":"var(--sp-3)","padding":"var(--sp-4) 0"}}>
                    <i className={"ph ph-tray"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-3)","marginTop":"var(--sp-0)"}} />
                    <p data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)"}}>
                      {T(v," emptyLine ")}
                    </p>
                  </div>
                </>) : null}
                {R(v," listIdle ") ? (<>
                  <p style={{"padding":"var(--sp-4) 0","fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                    {"No requests have been read yet."}
                  </p>
                </>) : null}
              </div>
            </>) : null}
            {R(v," hasFacts ") ? (<>
              <dl data-ui-facts={"true"}>
                {Arr(R(v," facts ")).map((__it, __i) => { const v9 = { ...v, "f": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    <dt data-ui-wrap={"true"} style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                      {T(v9," f.label ")}
                    </dt>
                    <dd data-ui-wrap={"true"} style={S(Rs(v9,["font-size:var(--ft-2);line-height:var(--lh-body);font-weight:"," f.weight ",";color:"," f.fg ",""]))}>
                      {T(v9," f.value ")}
                    </dd>
                  </React.Fragment>
                ) })}
              </dl>
            </>) : null}
            {R(v," isForm ") ? (<>
              <form data-ui-form={"true"} onSubmit={R(v," submit ")} noValidate={R(v," true ")} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-5)"}}>
                {Arr(R(v," sections ")).map((__it, __i) => { const v9 = { ...v, "s": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    <fieldset style={{"margin":"0","padding":"var(--sp-4) 0 0","border":"0","borderTop":"var(--hair) solid var(--s-line)","minWidth":"0","display":"flex","flexDirection":"column","gap":"var(--sp-4)"}}>
                      <legend style={{"padding":"0 0 var(--sp-2)","fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                        {T(v9," s.title ")}
                      </legend>
                      {R(v9," s.description ") ? (<>
                        <p data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)"}}>
                          {T(v9," s.description ")}
                        </p>
                      </>) : null}
                      <div data-ui-grid={"true"}>
                        {Arr(R(v9," s.fields ")).map((__it, __i) => { const v13 = { ...v9, "f": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div data-ui-span={R(v13," f.span ")} style={S(Rs(v13,["display:flex;flex-direction:column;gap:var(--sp-2);min-width:0;grid-column:"," f.col ",""]))}>
                              {R(v13," f.isCheckbox ") ? (<>
                                <label htmlFor={R(v13," f.domId ")} style={{"display":"flex","alignItems":"flex-start","gap":"var(--sp-3)","minHeight":"var(--ctl)","padding":"var(--sp-2) 0","cursor":"pointer"}}>
                                  <input id={R(v13," f.domId ")} data-ui-check={"true"} type={"checkbox"} checked={(R(v13," f.checked ")) ?? false} onChange={R(v13," f.onCheck ")} required={R(v13," f.required ")} disabled={R(v13," f.disabled ")} aria-describedby={R(v13," f.helpId ")} style={{"marginTop":"var(--sp-0)"}} />
                                  <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                                    {T(v13," f.label ")}
                                    {T(v13," f.req ")}
                                  </span>
                                </label>
                              </>) : null}
                              {R(v13," f.notCheckbox ") ? (<>
                                <label htmlFor={R(v13," f.domId ")} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"700","letterSpacing":".08em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                  {T(v13," f.label ")}
                                  {T(v13," f.req ")}
                                </label>
                              </>) : null}
                              {R(v13," f.isText ") ? (<>
                                <input id={R(v13," f.domId ")} data-ui-ctl={"true"} type={R(v13," f.type ")} value={(R(v13," f.value ")) ?? ''} onChange={R(v13," f.onText ")} required={R(v13," f.required ")} readOnly={R(v13," f.readOnly ")} disabled={R(v13," f.disabled ")} aria-describedby={R(v13," f.helpId ")} autoComplete={"off"} />
                              </>) : null}
                              {R(v13," f.isTextarea ") ? (<>
                                <textarea id={R(v13," f.domId ")} data-ui-ctl={"true"} value={(R(v13," f.value ")) ?? ''} onChange={R(v13," f.onText ")} required={R(v13," f.required ")} readOnly={R(v13," f.readOnly ")} disabled={R(v13," f.disabled ")} aria-describedby={R(v13," f.helpId ")} rows={R(v13," 4 ")} />
                              </>) : null}
                              {R(v13," f.isSelect ") ? (<>
                                <select id={R(v13," f.domId ")} data-ui-ctl={"true"} value={(R(v13," f.value ")) ?? ''} onChange={R(v13," f.onText ")} required={R(v13," f.required ")} disabled={R(v13," f.selectDisabled ")} aria-describedby={R(v13," f.helpId ")}>
                                  <option value={""}>
                                    {"Choose"}
                                  </option>
                                  {Arr(R(v13," f.options ")).map((__it, __i) => { const v18 = { ...v13, "o": __it, $index: __i }; return (
                                    <React.Fragment key={__i}>
                                      <option value={(R(v18," o.value ")) ?? ''}>
                                        {T(v18," o.label ")}
                                      </option>
                                    </React.Fragment>
                                  ) })}
                                </select>
                              </>) : null}
                              {R(v13," f.help ") ? (<>
                                <p id={R(v13," f.helpId ")} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                                  {T(v13," f.help ")}
                                </p>
                              </>) : null}
                            </div>
                          </React.Fragment>
                        ) })}
                      </div>
                    </fieldset>
                  </React.Fragment>
                ) })}
                {R(v," hasSubmit ") ? (<>
                  <button type={"submit"} data-ui-submit={"true"} tabIndex={R(v," -1 ")} aria-hidden={"true"} style={{"position":"absolute","width":"1px","height":"1px","overflow":"hidden","clip":"rect(0 0 0 0)","border":"0","padding":"0"}}>
                    {"Submit"}
                  </button>
                </>) : null}
                {R(v," submitWhy ") ? (<>
                  <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                    {T(v," submitWhy ")}
                  </p>
                </>) : null}
              </form>
            </>) : null}
            {R(v," hasEvents ") ? (<>
              <section aria-labelledby={"ui-s44-activity"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)","paddingTop":"var(--sp-4)","borderTop":"var(--hair) solid var(--s-line)"}}>
                <h2 id={"ui-s44-activity"} style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                  {"Activity"}
                </h2>
                <ol style={{"display":"flex","flexDirection":"column"}}>
                  {Arr(R(v," events ")).map((__it, __i) => { const v10 = { ...v, "e": __it, $index: __i }; return (
                    <React.Fragment key={__i}>
                      <li style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","padding":"var(--sp-2) 0","borderTop":"var(--hair) solid var(--s-line)"}}>
                        <span style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--sp-3)","flexWrap":"wrap"}}>
                          <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                            {T(v10," e.label ")}
                          </span>
                          <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                            {T(v10," e.at ")}
                          </span>
                        </span>
                        {R(v10," e.detail ") ? (<>
                          <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)"}}>
                            {T(v10," e.detail ")}
                          </span>
                        </>) : null}
                      </li>
                    </React.Fragment>
                  ) })}
                </ol>
              </section>
            </>) : null}
            {R(v," hasActions ") ? (<>
              <div data-ui-actions={"true"} role={"group"} aria-label={"Actions"} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","flexWrap":"wrap","paddingTop":"var(--sp-4)","borderTop":"var(--hair) solid var(--s-line)"}}>
                {Arr(R(v," actions ")).map((__it, __i) => { const v9 = { ...v, "a": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    <button type={"button"} data-ui-btn={"true"} data-ui-action={R(v9," a.id ")} onClick={R(v9," a.run ")} disabled={R(v9," a.off ")} title={R(v9," a.tip ")} style={S(Rs(v9,["display:inline-flex;align-items:center;justify-content:center;min-height:var(--ctl);padding:0 var(--sp-4);border-radius:var(--r-2);font-size:var(--ft-2);line-height:var(--lh-body);cursor:pointer;font-weight:"," a.weight ",";background:"," a.bg ",";border:var(--hair) solid "," a.line ",";color:"," a.fg ",""]))} className={"scp1"}>
                      {T(v9," a.label ")}
                    </button>
                  </React.Fragment>
                ) })}
              </div>
              {R(v," actionsWhy ") ? (<>
                <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                  {T(v," actionsWhy ")}
                </p>
              </>) : null}
            </>) : null}
          </section>
        </div>
      </div>
    )
  }

  has(fn) { return typeof fn === 'function'; }
  str(v) { return typeof v === 'string' ? v : v == null ? '' : String(v); }
  arr(v) { return Array.isArray(v) ? v : []; }

  status() {
    const s = this.props.status;
    return ['idle', 'loading', 'saving', 'error', 'ready', 'success'].indexOf(s) >= 0 ? s : 'idle';
  }
  view() { const v = this.props.view; return v === 'form' || v === 'detail' ? v : 'list'; }
  busy() { const s = this.status(); return s === 'loading' || s === 'saving'; }

  submit = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (this.busy() || !this.has(this.props.onSubmit)) return;
    this.props.onSubmit();
  };

  renderVals() {
    const p = this.props;
    const st = this.status();
    const view = this.view();
    const busy = this.busy();
    const notWired = 'Not connected yet.';

    const statusIcon = st === 'error' ? 'ph-warning-circle' : st === 'success' ? 'ph-check-circle' : '';
    const statusFg = st === 'error' ? 'var(--c-red)' : st === 'success' ? 'var(--c-green)' : 'var(--t-1)';
    const message = this.str(p.message);
    const statusLine = message || (st === 'loading' ? 'Loading.' : st === 'saving' ? 'Saving.' : '');

    const rowsIn = this.arr(p.rows).filter(r => r && typeof r === 'object');
    const canOpen = this.has(p.onOpenRequest) && !busy;
    const rows = rowsIn.map(r => {
      const id = this.str(r.id);
      return {
        id, reference: this.str(r.reference), requester: this.str(r.requester), reason: this.str(r.reason),
        state: this.str(r.state), updated: this.str(r.updated),
        openLabel: 'Open request ' + (this.str(r.reference) || id),
        open: canOpen ? () => p.onOpenRequest(id) : () => {}
      };
    });

    const facts = this.arr(p.facts).filter(f => f && typeof f === 'object').map(f => {
      const v = this.str(f.value);
      return { label: this.str(f.label), value: v, weight: v ? '600' : '400', fg: v ? 'var(--t-1)' : 'var(--t-3)' };
    });

    const events = this.arr(p.events).filter(e => e && typeof e === 'object').map(e => ({
      id: this.str(e.id), label: this.str(e.label), detail: this.str(e.detail), at: this.str(e.at)
    }));

    const canChange = this.has(p.onFieldChange) && !busy;
    const sections = this.arr(p.sections).filter(s => s && typeof s === 'object').map((s, si) => ({
      id: this.str(s.id), title: this.str(s.title), description: this.str(s.description),
      fields: this.arr(s.fields).filter(f => f && typeof f === 'object').map((f, fi) => {
        const id = this.str(f.id);
        const kind = ['text', 'textarea', 'select', 'checkbox', 'date', 'datetime-local', 'number'].indexOf(f.kind) >= 0 ? f.kind : 'text';
        const domId = 'ui-s44-f-' + (id || (si + '-' + fi)).replace(/[^a-zA-Z0-9_-]/g, '-');
        const help = this.str(f.help);
        const isCheckbox = kind === 'checkbox';
        const isTextarea = kind === 'textarea';
        const isSelect = kind === 'select';
        const readOnly = f.readOnly === true;
        return {
          id, domId, label: this.str(f.label), help, helpId: help ? domId + '-help' : undefined,
          kind, type: isCheckbox || isTextarea || isSelect ? undefined : kind,
          isCheckbox, notCheckbox: !isCheckbox, isText: !isCheckbox && !isTextarea && !isSelect, isTextarea, isSelect,
          value: this.str(f.value), checked: f.checked === true,
          options: this.arr(f.options).filter(o => o && typeof o === 'object').map(o => ({ value: this.str(o.value), label: this.str(o.label) })),
          required: f.required === true, req: f.required === true ? ' *' : '',
          readOnly, disabled: busy || !this.has(p.onFieldChange),
          // A select has no readOnly; readOnly is honoured by disabling it.
          selectDisabled: busy || readOnly || !this.has(p.onFieldChange),
          span: isTextarea ? 'true' : 'false', col: isTextarea ? '1 / -1' : 'auto',
          onText: canChange && !readOnly ? (e) => p.onFieldChange(id, e.target.value) : () => {},
          onCheck: canChange && !readOnly ? (e) => p.onFieldChange(id, e.target.checked === true) : () => {}
        };
      })
    }));

    const seen = {};
    const actions = this.arr(p.actions).filter(a => a && typeof a === 'object').filter(a => {
      const id = this.str(a.id); if (!id || seen[id]) return false; seen[id] = true; return true;
    }).map(a => {
      const id = this.str(a.id);
      const primary = a.kind === 'primary';
      const off = busy || a.disabled === true || !this.has(p.onAction);
      return {
        id, label: this.str(a.label), off,
        tip: !this.has(p.onAction) ? notWired : busy ? 'Please wait.' : a.disabled === true ? 'Not available right now.' : '',
        run: off ? () => {} : () => p.onAction(id),
        weight: primary ? '700' : '600',
        bg: primary && !off ? 'var(--c-orange)' : primary ? 'var(--tint-grey)' : 'transparent',
        line: primary && !off ? 'var(--c-orange)' : 'var(--s-line-2)',
        fg: primary && !off ? 'var(--c-dark)' : 'var(--t-1)'
      };
    });

    const hasFields = sections.some(s => s.fields.length > 0);

    return {
      title: this.str(p.title) || 'Requests', subtitle: this.str(p.subtitle),
      busy, busyAria: busy ? 'true' : 'false',
      statusLine, statusIcon: busy ? '' : statusIcon, statusFg,
      statusRole: st === 'error' ? 'alert' : 'status', statusLive: st === 'error' ? 'assertive' : 'polite',

      hasBack: this.has(p.onBack), back: () => { if (!busy && this.has(p.onBack)) p.onBack(); },
      backTip: busy ? 'Please wait.' : 'Back',
      hasRefresh: this.has(p.onRefresh), refresh: () => { if (!busy && this.has(p.onRefresh)) p.onRefresh(); },
      refreshTip: busy ? 'Please wait.' : 'Refresh',

      isList: view === 'list', isForm: view === 'form', isDetail: view === 'detail',
      columns: ['Reference', 'Requester', 'Reason', 'State', 'Updated'],
      rows, hasRows: rows.length > 0,
      openOff: !canOpen, openTip: !this.has(p.onOpenRequest) ? notWired : busy ? 'Please wait.' : '',
      openWhy: rows.length > 0 && !this.has(p.onOpenRequest) ? 'Opening a request is not connected yet.' : '',
      showEmpty: view === 'list' && st === 'ready' && rows.length === 0,
      emptyLine: this.str(p.emptyMessage) || 'No requests to show.',
      listIdle: view === 'list' && st === 'idle' && rows.length === 0,

      facts, hasFacts: view !== 'list' && facts.length > 0,
      events, hasEvents: view !== 'list' && events.length > 0,
      sections, submit: this.submit,
      hasSubmit: this.has(p.onSubmit),
      submitWhy: view === 'form' && hasFields ? (!this.has(p.onFieldChange) ? 'Editing is not connected yet, so fields are read only.' : !this.has(p.onSubmit) ? 'Submitting is not connected yet.' : '') : '',

      actions, hasActions: actions.length > 0,
      actionsWhy: actions.length > 0 && !this.has(p.onAction) ? 'Actions are not connected yet.' : ''
    };
  }
}

export default S11IntakeAndScanCapture
