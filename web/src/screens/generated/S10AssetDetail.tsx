// GENERATED from "S10 Asset Detail.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S10 Asset Detail"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import './S10AssetDetail.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "status": "loading",
  "errorText": "",
  "notFoundText": "",
  "assetTag": "",
  "serial": "",
  "model": "",
  "classLabel": "",
  "classCode": "",
  "custodyLabel": "",
  "custodyCode": "",
  "custodyVerdict": "",
  "processor": "",
  "memory": "",
  "storage": "",
  "operatingSystem": "",
  "configCapturedText": "",
  "purchaseDateText": "",
  "warrantyDateText": "",
  "coverageDateText": "",
  "sellerText": "",
  "referenceText": "",
  "holder": null,
  "coverage": null,
  "valuation": null,
  "movements": null,
  "service": null,
  "onBack": null,
  "onRetry": null
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1280,"height":900}

/*
 * S10 Content Candidate. Content only, mounted inside the single application shell.
 * UNLOCKED review candidate. The shell owns branding, navigation, account and theme.
 *
 * The screen owns no data. Everything below arrives as a prop. No sample record exists in
 * this file. With no status supplied the default render is LOADING, never a record.
 *
 * STATUS
 *   status            "loading" | "error" | "not-found" | "ready"   Default "loading".
 *                     Unrecognised values fall back to loading.
 *   errorText         optional host wording for the error posture
 *   notFoundText      optional host wording for the not-found posture
 *
 * IDENTITY (ready only, all optional display strings, shown verbatim)
 *   assetTag, serial, model, classLabel, classCode, custodyLabel, custodyCode
 *   custodyVerdict    optional explicit semantic: "settled" renders green, "breach"
 *                     renders red. Anything else, including absence, renders neutral.
 *                     The screen never derives a verdict from the custody wording.
 *
 * CONFIGURATION (optional display strings, shown verbatim, no conversion or judgement)
 *   processor, memory, storage, operatingSystem, configCapturedText
 *
 * DATES AND PROVENANCE (optional display strings)
 *   purchaseDateText, warrantyDateText, coverageDateText, sellerText, referenceText
 *
 * INDEPENDENT SECTIONS, each { status, items | facts, errorText, note, onRetry }
 *   status            "unavailable" (default) | "loading" | "error" | "ready"
 *   holder            facts: Array<{ k, v }>           right column
 *   coverage          facts: Array<{ k, v }>           right column, current verdict only
 *   valuation         facts: Array<{ k, v }>           right column, no totals computed
 *   movements         items: Array<{ title, when, detail, meta }>   left column
 *   service           items: Array<{ title, when, detail, meta }>   left column
 *   A ready section with zero items reads "No entries were supplied for this section",
 *   which is not a claim that nothing ever happened. A failed section keeps the asset
 *   identity intact. Movements and service are distinct lists and are never merged.
 *
 * CALLBACKS
 *   onBack()          Back to register. Absent means the control is disabled with a plain
 *                     title. Present means enabled in every status.
 *   onRetry()         top-level retry, error posture only. Absent hides it and says so.
 *   <section>.onRetry()   per-section retry, that section's error posture only.
 *
 * Nothing here writes. There is no simulated success anywhere in this file.
 */
class S10AssetDetail extends DCLogic {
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
          <section data-ui-s10={"true"} aria-labelledby={"ui-s10-title"} style={{"display":"flex","flexDirection":"column","minHeight":"100%","background":"var(--s-page)","color":"var(--t-2)"}}>
            <div data-ui-head={"true"} style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--sp-4)","padding":"var(--sp-4) 0 var(--sp-3)","borderBottom":"var(--hair) solid var(--s-line)"}}>
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","minWidth":"0"}}>
                <h1 id={"ui-s10-title"} style={{"fontSize":"var(--ft-3)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","letterSpacing":"-.01em"}}>
                  {"Asset detail"}
                </h1>
                <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                  {"One recorded asset, shown as the register holds it."}
                </p>
              </div>
              <button type={"button"} data-ui-btn={"true"} onClick={R(v," back ")} disabled={R(v," backOff ")} aria-disabled={R(v," backAria ")} title={R(v," backTip ")} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"var(--sp-2)","minHeight":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                <i className={"ph ph-arrow-left"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","color":"var(--t-2)"}} />
                {"Back to register"}
              </button>
            </div>
            {R(v," isLoading ") ? (<>
              <div aria-busy={"true"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)","padding":"var(--sp-4) 0"}}>
                <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-3)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)"}}>
                  <i className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)","animation":"ui-s10-spin .9s linear infinite","display":"block"}} />
                  {"Reading this asset from the register."}
                </span>
                {Arr(R(v," skeletons ")).map((__it, __i) => { const v9 = { ...v, "s": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)","animation":"ui-s10-pulse 1.4s ease-in-out infinite"}}>
                      <span style={{"height":"var(--ft-0)","width":"30%","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","width":"70%","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                      <span style={{"height":"var(--ft-1)","width":"55%","borderRadius":"var(--r-1)","background":"var(--tint-grey)"}} />
                    </div>
                  </React.Fragment>
                ) })}
              </div>
            </>) : null}
            {R(v," isError ") ? (<>
              <div role={"alert"} style={{"display":"flex","gap":"var(--sp-3)","padding":"var(--sp-4) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                <i className={"ph ph-warning-circle"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-1)","marginTop":"var(--sp-0)"}} />
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","minWidth":"0"}}>
                  <h2 style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                    {"This asset did not load"}
                  </h2>
                  <p data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)"}}>
                    {T(v," errorText ")}
                  </p>
                  <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                    {"Nothing was changed. This screen only reads."}
                  </p>
                  {R(v," canRetry ") ? (<>
                    <button type={"button"} data-ui-btn={"true"} onClick={R(v," retry ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","minHeight":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer","background":"var(--s-card)"}} className={"scp0"}>
                      <i className={"ph ph-arrows-clockwise"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                      {"Load this asset again"}
                    </button>
                  </>) : null}
                  {R(v," noRetry ") ? (<>
                    <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                      {"Retry is not available from this screen yet."}
                    </span>
                  </>) : null}
                </div>
              </div>
            </>) : null}
            {R(v," isNotFound ") ? (<>
              <div style={{"display":"flex","gap":"var(--sp-3)","padding":"var(--sp-4) 0","borderBottom":"var(--hair) solid var(--s-line)"}}>
                <i className={"ph ph-magnifying-glass"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-2)","marginTop":"var(--sp-0)"}} />
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","minWidth":"0"}}>
                  <h2 style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                    {"No asset with this reference is on the register"}
                  </h2>
                  <p data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)"}}>
                    {T(v," notFoundText ")}
                  </p>
                  <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                    {"The read itself succeeded. This is different from the register failing to answer."}
                  </p>
                </div>
              </div>
            </>) : null}
            {R(v," isReady ") ? (<>
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-5)","padding":"var(--sp-4) 0 var(--sp-6)"}}>
                <section aria-labelledby={"ui-s10-identity"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-3)"}}>
                  <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","flexWrap":"wrap"}}>
                    <h2 id={"ui-s10-identity"} data-ui-wrap={"true"} style={{"fontSize":"var(--ft-4)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","letterSpacing":"-.01em","minWidth":"0"}}>
                      {T(v," modelText ")}
                    </h2>
                    {R(v," custodyShown ") ? (<>
                      <span style={S(Rs(v,["display:inline-flex;align-items:center;gap:var(--sp-2);min-height:var(--ft-4);padding:0 var(--sp-3);border-radius:var(--r-2);font-size:var(--ft-1);font-weight:700;line-height:var(--lh-body);border:var(--hair) solid "," custodyLine ",";background:"," custodyBg ",";color:"," custodyFg ",""]))}>
                        <span data-ui-wrap={"true"}>
                          {T(v," custodyText ")}
                        </span>
                      </span>
                    </>) : null}
                  </div>
                  <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                    {"Identity as recorded. Custody wording is shown as the register supplies it."}
                  </p>
                  <dl data-ui-facts={"true"}>
                    {Arr(R(v," identityFacts ")).map((__it, __i) => { const v11 = { ...v, "f": __it, $index: __i }; return (
                      <React.Fragment key={__i}>
                        <dt style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                          {T(v11," f.k ")}
                        </dt>
                        <dd data-ui-wrap={"true"} style={S(Rs(v11,["font-size:var(--ft-2);font-weight:"," f.weight ",";color:"," f.fg ",";line-height:var(--lh-body)"]))}>
                          {T(v11," f.v ")}
                        </dd>
                      </React.Fragment>
                    ) })}
                  </dl>
                </section>
                <div data-ui-panels={"true"}>
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-5)","minWidth":"0"}}>
                    <section aria-labelledby={"ui-s10-config"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                      <h2 id={"ui-s10-config"} style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                        {"Recorded configuration"}
                      </h2>
                      <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                        {"A dated capture, shown verbatim. Nothing here is read from the machine live."}
                      </p>
                      <dl data-ui-facts={"true"}>
                        {Arr(R(v," configFacts ")).map((__it, __i) => { const v13 = { ...v, "f": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <dt style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                              {T(v13," f.k ")}
                            </dt>
                            <dd data-ui-wrap={"true"} style={S(Rs(v13,["font-size:var(--ft-2);font-weight:"," f.weight ",";color:"," f.fg ",";line-height:var(--lh-body)"]))}>
                              {T(v13," f.v ")}
                            </dd>
                          </React.Fragment>
                        ) })}
                      </dl>
                    </section>
                    <section aria-labelledby={"ui-s10-prov"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                      <h2 id={"ui-s10-prov"} style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                        {"Recorded dates and provenance"}
                      </h2>
                      <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                        {"Dates as captured. A recorded date is not a verdict on current cover."}
                      </p>
                      <dl data-ui-facts={"true"}>
                        {Arr(R(v," provFacts ")).map((__it, __i) => { const v13 = { ...v, "f": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <dt style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                              {T(v13," f.k ")}
                            </dt>
                            <dd data-ui-wrap={"true"} style={S(Rs(v13,["font-size:var(--ft-2);font-weight:"," f.weight ",";color:"," f.fg ",";line-height:var(--lh-body)"]))}>
                              {T(v13," f.v ")}
                            </dd>
                          </React.Fragment>
                        ) })}
                      </dl>
                    </section>
                    {Arr(R(v," listSections ")).map((__it, __i) => { const v11 = { ...v, "sec": __it, $index: __i }; return (
                      <React.Fragment key={__i}>
                        <section aria-label={R(v11," sec.title ")} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--sp-3)","flexWrap":"wrap"}}>
                            <h2 style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                              {T(v11," sec.title ")}
                            </h2>
                            {R(v11," sec.note ") ? (<>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v11," sec.note ")}
                              </span>
                            </>) : null}
                          </div>
                          {R(v11," sec.loading ") ? (<>
                            <span aria-busy={"true"} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)"}}>
                              <i className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","animation":"ui-s10-spin .9s linear infinite","display":"block"}} />
                              {T(v11," sec.loadingText ")}
                            </span>
                          </>) : null}
                          {R(v11," sec.error ") ? (<>
                            <div role={"alert"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)"}}>
                              <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                                {T(v11," sec.errorText ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {"The asset identity above is unaffected by this."}
                              </span>
                              {R(v11," sec.canRetry ") ? (<>
                                <button type={"button"} data-ui-btn={"true"} onClick={R(v11," sec.retry ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","minHeight":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                                  <i className={"ph ph-arrows-clockwise"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                                  {"Load this section again"}
                                </button>
                              </>) : null}
                            </div>
                          </>) : null}
                          {R(v11," sec.unavailable ") ? (<>
                            <span style={{"display":"block","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)","fontSize":"var(--ft-2)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                              {"Unavailable"}
                            </span>
                          </>) : null}
                          {R(v11," sec.empty ") ? (<>
                            <span style={{"display":"block","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)","fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                              {T(v11," sec.emptyText ")}
                            </span>
                          </>) : null}
                          {R(v11," sec.items ") ? (<>
                            <ul>
                              {Arr(R(v11," sec.items ")).map((__it, __i) => { const v16 = { ...v11, "it": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  <li style={{"display":"flex","flexDirection":"column","gap":"var(--sp-1)","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)"}}>
                                    <span style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--sp-3)","flexWrap":"wrap"}}>
                                      <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)","minWidth":"0"}}>
                                        {T(v16," it.title ")}
                                      </span>
                                      {R(v16," it.when ") ? (<>
                                        <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                          {T(v16," it.when ")}
                                        </span>
                                      </>) : null}
                                    </span>
                                    {R(v16," it.detail ") ? (<>
                                      <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-2)","lineHeight":"var(--lh-loose)"}}>
                                        {T(v16," it.detail ")}
                                      </span>
                                    </>) : null}
                                    {R(v16," it.meta ") ? (<>
                                      <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                        {T(v16," it.meta ")}
                                      </span>
                                    </>) : null}
                                  </li>
                                </React.Fragment>
                              ) })}
                            </ul>
                          </>) : null}
                        </section>
                      </React.Fragment>
                    ) })}
                  </div>
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--sp-5)","minWidth":"0"}}>
                    {Arr(R(v," factSections ")).map((__it, __i) => { const v11 = { ...v, "sec": __it, $index: __i }; return (
                      <React.Fragment key={__i}>
                        <section aria-label={R(v11," sec.title ")} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--sp-3)","flexWrap":"wrap"}}>
                            <h2 style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                              {T(v11," sec.title ")}
                            </h2>
                            {R(v11," sec.note ") ? (<>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {T(v11," sec.note ")}
                              </span>
                            </>) : null}
                          </div>
                          {R(v11," sec.loading ") ? (<>
                            <span aria-busy={"true"} style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-2)"}}>
                              <i className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)","animation":"ui-s10-spin .9s linear infinite","display":"block"}} />
                              {T(v11," sec.loadingText ")}
                            </span>
                          </>) : null}
                          {R(v11," sec.error ") ? (<>
                            <div role={"alert"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)"}}>
                              <span data-ui-wrap={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                                {T(v11," sec.errorText ")}
                              </span>
                              <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","textWrap":"pretty"}}>
                                {"The asset identity above is unaffected by this."}
                              </span>
                              {R(v11," sec.canRetry ") ? (<>
                                <button type={"button"} data-ui-btn={"true"} onClick={R(v11," sec.retry ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","minHeight":"var(--ctl)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp0"}>
                                  <i className={"ph ph-arrows-clockwise"} aria-hidden={"true"} style={{"fontSize":"var(--ft-2)"}} />
                                  {"Load this section again"}
                                </button>
                              </>) : null}
                            </div>
                          </>) : null}
                          {R(v11," sec.unavailable ") ? (<>
                            <span style={{"display":"block","padding":"var(--sp-3) 0","borderTop":"var(--hair) solid var(--s-line)","fontSize":"var(--ft-2)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                              {"Unavailable"}
                            </span>
                          </>) : null}
                          {R(v11," sec.facts ") ? (<>
                            <dl data-ui-facts={"true"}>
                              {Arr(R(v11," sec.facts ")).map((__it, __i) => { const v16 = { ...v11, "f": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  <dt style={{"fontSize":"var(--ft-0)","fontWeight":"700","letterSpacing":".14em","textTransform":"uppercase","color":"var(--t-3)","lineHeight":"var(--lh-loose)"}}>
                                    {T(v16," f.k ")}
                                  </dt>
                                  <dd data-ui-wrap={"true"} style={S(Rs(v16,["font-size:var(--ft-2);font-weight:"," f.weight ",";color:"," f.fg ",";line-height:var(--lh-body)"]))}>
                                    {T(v16," f.v ")}
                                  </dd>
                                </React.Fragment>
                              ) })}
                            </dl>
                          </>) : null}
                        </section>
                      </React.Fragment>
                    ) })}
                    <section aria-labelledby={"ui-s10-actions"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                      <h2 id={"ui-s10-actions"} style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)"}}>
                        {"Actions"}
                      </h2>
                      <p style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                        {"This screen reads the record. Recording a movement, printing a tag, attesting a wipe and other changes are not connected here, so none of them are offered."}
                      </p>
                    </section>
                  </div>
                </div>
              </div>
            </>) : null}
            <div style={{"marginTop":"auto","padding":"var(--sp-3) 0 var(--sp-4)","borderTop":"var(--hair) solid var(--s-line)"}}>
              <p style={{"fontSize":"var(--ft-0)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-loose)","textWrap":"pretty"}}>
                {"Every value on this screen is shown exactly as the register supplies it. A field reading Unavailable was not supplied for this view, which is not a statement about the asset."}
              </p>
            </div>
          </section>
        </div>
      </div>
    )
  }

  val(v) { return v === undefined || v === null || v === '' ? 'Unavailable' : String(v); }
  fact(k, v) {
    const s = this.val(v);
    const missing = s === 'Unavailable';
    return { k, v: s, weight: missing ? '400' : '600', fg: missing ? 'var(--t-3)' : 'var(--t-1)' };
  }
  has(fn) { return typeof fn === 'function'; }

  section(raw, title, kind) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const status = s.status === 'ready' || s.status === 'loading' || s.status === 'error' ? s.status : 'unavailable';
    const note = typeof s.note === 'string' ? s.note : '';
    const out = { title, note, loading: false, error: false, unavailable: false, empty: false, items: null, facts: null, canRetry: false, retry: () => {}, loadingText: 'Loading ' + title.toLowerCase() + '.', errorText: '', emptyText: '' };
    if (status === 'loading') { out.loading = true; return out; }
    if (status === 'error') {
      out.error = true;
      out.errorText = typeof s.errorText === 'string' && s.errorText ? s.errorText : title + ' did not load.';
      out.canRetry = this.has(s.onRetry);
      out.retry = out.canRetry ? () => s.onRetry() : () => {};
      return out;
    }
    if (status === 'unavailable') { out.unavailable = true; return out; }
    if (kind === 'items') {
      const items = Array.isArray(s.items) ? s.items.filter(i => i && typeof i === 'object').map(i => ({
        title: this.val(i.title), when: typeof i.when === 'string' ? i.when : '',
        detail: typeof i.detail === 'string' ? i.detail : '', meta: typeof i.meta === 'string' ? i.meta : ''
      })) : [];
      if (!items.length) { out.empty = true; out.emptyText = 'No entries were supplied for this section. That is not a statement that nothing happened.'; return out; }
      out.items = items;
      return out;
    }
    const facts = Array.isArray(s.facts) ? s.facts.filter(f => f && typeof f === 'object' && typeof f.k === 'string' && f.k).map(f => this.fact(f.k, f.v)) : [];
    if (!facts.length) { out.unavailable = true; return out; }
    out.facts = facts;
    return out;
  }

  renderVals() {
    const p = this.props;
    const status = p.status === 'ready' ? 'ready' : p.status === 'error' ? 'error' : p.status === 'not-found' ? 'not-found' : 'loading';
    const canBack = this.has(p.onBack);
    const notWired = 'Not connected yet, so this cannot be opened from here.';

    const verdict = p.custodyVerdict === 'settled' ? 'settled' : p.custodyVerdict === 'breach' ? 'breach' : 'neutral';
    const custodyText = [p.custodyLabel, p.custodyCode].filter(x => typeof x === 'string' && x).join(', ');

    return {
      isLoading: status === 'loading', isError: status === 'error', isNotFound: status === 'not-found', isReady: status === 'ready',
      skeletons: [1, 2, 3, 4, 5],

      back: canBack ? () => p.onBack() : () => {},
      backOff: !canBack, backAria: canBack ? 'false' : 'true',
      backTip: canBack ? 'Back to the register' : notWired,

      errorText: typeof p.errorText === 'string' && p.errorText ? p.errorText : 'The register did not answer for this asset.',
      canRetry: status === 'error' && this.has(p.onRetry), noRetry: status === 'error' && !this.has(p.onRetry),
      retry: this.has(p.onRetry) ? () => p.onRetry() : () => {},
      notFoundText: typeof p.notFoundText === 'string' && p.notFoundText ? p.notFoundText : 'Check the reference and search again from the register.',

      modelText: this.val(p.model),
      custodyShown: custodyText !== '',
      custodyText,
      custodyBg: verdict === 'settled' ? 'var(--tint-green)' : verdict === 'breach' ? 'var(--tint-red)' : 'var(--tint-grey)',
      custodyFg: verdict === 'breach' ? 'var(--c-red)' : 'var(--t-1)',
      custodyLine: verdict === 'settled' ? 'var(--c-green)' : verdict === 'breach' ? 'var(--c-red)' : 'var(--s-line-2)',

      identityFacts: [
        this.fact('Asset tag', p.assetTag),
        this.fact('Serial', p.serial),
        this.fact('Class', [p.classLabel, p.classCode].filter(x => typeof x === 'string' && x).join(', ')),
        this.fact('Custody', custodyText)
      ],
      configFacts: [
        this.fact('Processor', p.processor),
        this.fact('Memory', p.memory),
        this.fact('Storage', p.storage),
        this.fact('Operating system', p.operatingSystem),
        this.fact('Captured', p.configCapturedText)
      ],
      provFacts: [
        this.fact('Purchase date', p.purchaseDateText),
        this.fact('Warranty date recorded', p.warrantyDateText),
        this.fact('Other cover date recorded', p.coverageDateText),
        this.fact('Seller', p.sellerText),
        this.fact('Reference', p.referenceText)
      ],

      listSections: [
        this.section(p.movements, 'Movement history', 'items'),
        this.section(p.service, 'Service history', 'items')
      ],
      factSections: [
        this.section(p.holder, 'Holder or location', 'facts'),
        this.section(p.coverage, 'Current cover', 'facts'),
        this.section(p.valuation, 'Valuation', 'facts')
      ]
    };
  }
}

export default S10AssetDetail
