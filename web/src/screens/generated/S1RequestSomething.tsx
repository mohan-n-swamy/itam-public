// GENERATED from "S1 Request Something.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S1 Request Something"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import './S1RequestSomething.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "currentMachine": "Below the bar, 2019 and 8 GB",
  "poolOutcome": "Auto",
  "slowNetwork": false,
  "startTheme": "Follow the last choice",
  "showReviewTools": true
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":402,"height":874}

class S1RequestSomething extends DCLogic {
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
          <div data-theme={R(v," theme ")} style={{"minHeight":"100dvh","background":"var(--surface-page)","display":"flex","justifyContent":"center"}}>
            <div style={{"width":"100%","maxWidth":"440px","height":"100dvh","display":"flex","flexDirection":"column","background":"var(--surface-page)","borderInline":"1px solid var(--border-subtle)","overflow":"hidden"}}>
              <header style={{"flex":"0 0 auto","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)"}}>
                <div style={{"display":"flex","alignItems":"center","gap":"10px","padding":"11px 16px 9px"}}>
                  {R(v," isLight ") ? (<>
                    <img src={"_ds/NorthstarOps-design-system-DESIGN_SYSTEM_PROJECT_ID/assets/logo-horizontal-colour.png"} alt={"Northstar Operations"} style={{"height":"19px","width":"auto","display":"block"}} />
                  </>) : null}
                  {R(v," isDark ") ? (<>
                    <img src={"_ds/NorthstarOps-design-system-DESIGN_SYSTEM_PROJECT_ID/assets/logo-horizontal-white.png"} alt={"Northstar Operations"} style={{"height":"19px","width":"auto","display":"block"}} />
                  </>) : null}
                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"2px 6px","whiteSpace":"nowrap"}}>
                    {"Sample record"}
                  </span>
                  <span style={{"flex":"1"}} />
                  <button type={"button"} onClick={R(v," toggleTheme ")} aria-label={R(v," themeLabel ")} title={R(v," themeLabel ")} style={{"width":"44px","height":"44px","margin":"-8px -10px -8px 0","display":"flex","alignItems":"center","justifyContent":"center","color":"var(--text-muted)","borderRadius":"6px","cursor":"pointer"}} className={"scp0 scp1"}>
                    <i className={Rs(v,["ph "," themeIcon ",""])} style={{"fontSize":"19px"}} />
                  </button>
                </div>
                <div style={{"display":"flex","alignItems":"center","gap":"10px","padding":"0 16px 11px","minHeight":"34px"}}>
                  {R(v," canGoBack ") ? (<>
                    <button type={"button"} onClick={R(v," goBack ")} aria-label={"Go back one step"} style={{"width":"44px","height":"34px","marginLeft":"-12px","display":"flex","alignItems":"center","color":"var(--text-muted)","borderRadius":"6px","cursor":"pointer"}} className={"scp2 scp3"}>
                      <i className={"ph ph-arrow-left"} style={{"fontSize":"17px"}} />
                    </button>
                  </>) : null}
                  <div style={{"flex":"1","minWidth":"0"}}>
                    <div style={{"fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em"}}>
                      {"Request something"}
                    </div>
                  </div>
                  <div style={{"fontSize":"var(--text-xs)","fontWeight":"600","color":"var(--text-faint)","whiteSpace":"nowrap"}}>
                    {T(v," stepMeta ")}
                  </div>
                </div>
                <div style={{"display":"flex","height":"4px","background":"var(--border-subtle)"}}>
                  <div style={S(Rs(v,["flex:0 0 auto;background:var(--accent);transition:width .3s ease;width:"," progressW ",""]))} />
                </div>
              </header>
              <main style={{"flex":"1","minHeight":"0","overflowY":"auto","overflowX":"hidden","padding":"18px 16px 24px","display":"flex","flexDirection":"column","gap":"18px"}}>
                {R(v," s0 ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"14px","animation":"ui-rise .18s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                      <h1 style={{"margin":"0","fontSize":"var(--text-lg)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                        {"Confirm who you are"}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"This comes from your HR record. The form does not ask you to type it."}
                      </p>
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Name"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {"Ananya Rao"}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Role"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {"Lab Operations Executive"}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Team"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {"Bengaluru ServiceHub"}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Manager"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {"Ravi Teja"}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"12px 14px"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Location"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {"Metro Central, Bengaluru"}
                        </span>
                      </div>
                    </div>
                    <div style={{"display":"flex","flexDirection":"column","gap":"9px","padding":"12px 14px","background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"10px"}}>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"Something wrong here? Ask HR to correct the record. IT reads it and does not edit it."}
                      </p>
                      <button type={"button"} onClick={R(v," noop ")} style={{"alignSelf":"flex-start","minHeight":"44px","display":"inline-flex","alignItems":"center","gap":"7px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","cursor":"pointer","textDecoration":"underline","textDecorationColor":"var(--border-default)","textUnderlineOffset":"3px"}} className={"scp4 scp5"}>
                        <i className={"ph ph-arrow-square-out"} style={{"fontSize":"15px","color":"var(--text-muted)"}} />
                        {"Report a mistake to HR"}
                      </button>
                    </div>
                  </section>
                </>) : null}
                {R(v," s1 ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"14px","animation":"ui-rise .18s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                      <h1 style={{"margin":"0","fontSize":"var(--text-lg)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                        {"What do you need"}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"One choice. You can change it before you submit."}
                      </p>
                    </div>
                    <div role={"radiogroup"} aria-label={"What do you need"} onKeyDown={R(v," onGroupKey ")} style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
                      {Arr(R(v," whatOptions ")).map((__it, __i) => { const v12 = { ...v, "o": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <button type={"button"} role={"radio"} aria-checked={R(v12," o.checked ")} onClick={R(v12," o.select ")} style={S(Rs(v12,["display:flex;align-items:flex-start;gap:12px;width:100%;min-height:44px;padding:13px 14px;text-align:left;background:var(--surface-card);border:1px solid var(--border-subtle);border-radius:10px;cursor:pointer;transition:border-color .14s ease,background .14s ease;border-color:"," o.line ",";background:"," o.bg ",""]))} className={"scp6 scp7"}>
                            <span style={S(Rs(v12,["flex:0 0 auto;width:18px;height:18px;margin-top:1px;border-radius:50%;border:1.5px solid var(--border-default);display:flex;align-items:center;justify-content:center;border-color:"," o.dotLine ",""]))}>
                              <span style={S(Rs(v12,["width:9px;height:9px;border-radius:50%;background:"," o.dot ",""]))} />
                            </span>
                            <span style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"3px"}}>
                              <span style={{"fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"var(--lh-tight)"}}>
                                {T(v12," o.k ")}
                              </span>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                {T(v12," o.desc ")}
                              </span>
                            </span>
                            <i className={Rs(v12,["ph "," o.icon ",""])} style={{"flex":"0 0 auto","fontSize":"19px","color":"var(--text-faint)","marginTop":"2px"}} />
                          </button>
                        </React.Fragment>
                      ) })}
                    </div>
                  </section>
                </>) : null}
                {R(v," s2 ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"14px","animation":"ui-rise .18s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                      <h1 style={{"margin":"0","fontSize":"var(--text-lg)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                        {"Why now"}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"Five triggers. This list is policy, so a request outside it does not pass."}
                      </p>
                    </div>
                    {R(v," showCurrent ") ? (<>
                      <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"12px 14px","display":"flex","flexDirection":"column","gap":"7px"}}>
                        <div style={{"display":"flex","alignItems":"center","gap":"8px"}}>
                          <i className={"ph ph-laptop"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-muted)"}} />
                          <span style={{"flex":"1","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The machine you hold today"}
                          </span>
                        </div>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.3"}}>
                          {T(v," current.model ")}
                        </span>
                        <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap"}}>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                            {T(v," current.idLine ")}
                          </span>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                            {"sample"}
                          </span>
                        </div>
                        {R(v," current.belowBar ") ? (<>
                          <span style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"6px","padding":"3px 9px","border":"1px solid var(--border-default)","borderRadius":"999px","background":"var(--surface-inset)","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)"}}>
                            <i className={"ph ph-info"} style={{"fontSize":"12px","color":"var(--text-muted)"}} />
                            {"Below the minimum bar"}
                          </span>
                        </>) : null}
                        <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {T(v," current.verdict ")}
                        </p>
                      </div>
                    </>) : null}
                    <div role={"radiogroup"} aria-label={"Why now"} onKeyDown={R(v," onGroupKey ")} style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
                      {Arr(R(v," whyOptions ")).map((__it, __i) => { const v12 = { ...v, "o": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={S(Rs(v12,["background:var(--surface-card);border:1px solid var(--border-subtle);border-radius:10px;overflow:hidden;transition:border-color .14s ease;border-color:"," o.line ",";background:"," o.bg ",""]))}>
                            <button type={"button"} role={"radio"} aria-checked={R(v12," o.checked ")} onClick={R(v12," o.select ")} style={{"display":"flex","alignItems":"flex-start","gap":"12px","width":"100%","minHeight":"44px","padding":"13px 14px","textAlign":"left","cursor":"pointer"}} className={"scp7"}>
                              <span style={S(Rs(v12,["flex:0 0 auto;width:18px;height:18px;margin-top:1px;border-radius:50%;border:1.5px solid var(--border-default);display:flex;align-items:center;justify-content:center;border-color:"," o.dotLine ",""]))}>
                                <span style={S(Rs(v12,["width:9px;height:9px;border-radius:50%;background:"," o.dot ",""]))} />
                              </span>
                              <span style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"3px"}}>
                                <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                                  {T(v12," o.k ")}
                                </span>
                                <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.42","textWrap":"pretty"}}>
                                  {T(v12," o.title ")}
                                </span>
                              </span>
                            </button>
                            {R(v12," o.checked ") ? (<>
                              <div style={{"display":"flex","gap":"9px","padding":"11px 14px","borderTop":"1px solid var(--border-subtle)","background":"var(--surface-sunken)"}}>
                                <i className={"ph ph-info"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-muted)","marginTop":"1px"}} />
                                <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                  {T(v12," o.note ")}
                                </p>
                              </div>
                            </>) : null}
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <button type={"button"} onClick={R(v," toggleBoundary ")} aria-expanded={R(v," boundaryOpen ")} style={{"display":"flex","alignItems":"center","gap":"10px","width":"100%","minHeight":"48px","padding":"13px 14px","textAlign":"left","cursor":"pointer"}} className={"scp8 scp9"}>
                        <i className={"ph ph-scales"} style={{"flex":"0 0 auto","fontSize":"17px","color":"var(--text-muted)"}} />
                        <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)"}}>
                          {"What does not qualify"}
                        </span>
                        <i className={Rs(v,["ph "," boundaryIcon ",""])} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-faint)"}} />
                      </button>
                      {R(v," boundaryOpen ") ? (<>
                        <div style={{"padding":"4px 14px 14px","borderTop":"1px solid var(--border-subtle)","display":"flex","flexDirection":"column","gap":"2px"}}>
                          {Arr(R(v," nonTriggers ")).map((__it, __i) => { const v14 = { ...v, "n": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <div style={{"display":"flex","gap":"9px","padding":"8px 0","borderBottom":"1px solid var(--border-subtle)"}}>
                                <i className={"ph ph-x"} style={{"flex":"0 0 auto","fontSize":"13px","color":"var(--text-faint)","marginTop":"3px"}} />
                                <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                  {T(v14," n ")}
                                </span>
                              </div>
                            </React.Fragment>
                          ) })}
                          <p style={{"margin":"12px 0 0","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {"Feeling slow is not a trigger. IT-measured memory pressure is."}
                          </p>
                        </div>
                      </>) : null}
                    </div>
                    <button type={"button"} onClick={R(v," goRejected ")} style={{"alignSelf":"flex-start","minHeight":"44px","display":"inline-flex","alignItems":"center","gap":"7px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","textDecoration":"underline","textDecorationColor":"var(--border-default)","textUnderlineOffset":"3px"}} className={"scpa scp5"}>
                      {"None of these applies to me"}
                    </button>
                  </section>
                </>) : null}
                {R(v," s3 ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"14px","animation":"ui-rise .18s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
                      <h1 style={{"margin":"0","fontSize":"var(--text-lg)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                        {"Before you submit"}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"Two things decide the outcome. Read both, they may change your answer."}
                      </p>
                    </div>
                    <div style={{"display":"flex","alignItems":"center","gap":"10px","padding":"11px 14px","background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"10px"}}>
                      <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"3px"}}>
                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Your request"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {T(v," summary ")}
                        </span>
                      </div>
                      <button type={"button"} onClick={R(v," goEdit ")} style={{"flex":"0 0 auto","minHeight":"44px","padding":"0 10px","display":"inline-flex","alignItems":"center","gap":"6px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","borderRadius":"6px","cursor":"pointer"}} className={"scp8 scpb"}>
                        <i className={"ph ph-pencil-simple"} style={{"fontSize":"14px","color":"var(--text-muted)"}} />
                        {"Change"}
                      </button>
                    </div>
                    <div aria-live={"polite"} style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"display":"flex","alignItems":"center","gap":"10px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <i className={"ph ph-package"} style={{"fontSize":"17px","color":"var(--text-muted)"}} />
                        <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                          {"Pool check"}
                        </span>
                        {R(v," poolChip ") ? (<>
                          <span style={S(Rs(v,["display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;font-size:var(--text-xs);font-weight:700;letter-spacing:.02em;color:var(--text-heading);background:"," poolChipBg ",""]))}>
                            <span style={S(Rs(v,["width:6px;height:6px;border-radius:50%;background:"," poolChipDot ",""]))} />
                            {T(v," poolChip ")}
                          </span>
                        </>) : null}
                      </div>
                      {R(v," poolLoading ") ? (<>
                        <div style={{"display":"flex","alignItems":"center","gap":"10px","padding":"14px"}}>
                          <i className={"ph ph-circle-notch"} style={{"fontSize":"17px","color":"var(--text-muted)","animation":"ui-spin .9s linear infinite","display":"block"}} />
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                            {"Checking the pool in Bengaluru."}
                          </span>
                        </div>
                      </>) : null}
                      {R(v," poolFound ") ? (<>
                        <div style={{"padding":"14px","display":"flex","flexDirection":"column","gap":"11px","background":"var(--surface-success-soft)"}}>
                          <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","textWrap":"pretty"}}>
                            {T(v," poolFoundTitle ")}
                          </p>
                          {R(v," poolIsMachine ") ? (<>
                            <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap","marginTop":"-4px"}}>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                {T(v," poolIdLine ")}
                              </span>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                {"sample"}
                              </span>
                            </div>
                          </>) : null}
                          <div style={{"display":"flex","flexDirection":"column","gap":"0","background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"8px","overflow":"hidden"}}>
                            {Arr(R(v," poolFacts ")).map((__it, __i) => { const v15 = { ...v, "f": __it, $index: __i }; return (
                              <React.Fragment key={__i}>
                                <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"10px","padding":"10px 12px","borderBottom":"1px solid var(--border-subtle)"}}>
                                  <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                                    {T(v15," f.k ")}
                                  </span>
                                  <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","textAlign":"right"}}>
                                    <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)"}}>
                                      {T(v15," f.v ")}
                                    </span>
                                    <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                      {"sample"}
                                    </span>
                                  </span>
                                </div>
                              </React.Fragment>
                            ) })}
                          </div>
                          <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," poolFoundRule ")}
                          </p>
                        </div>
                      </>) : null}
                      {R(v," poolNone ") ? (<>
                        <div style={{"padding":"14px","display":"flex","flexDirection":"column","gap":"7px"}}>
                          <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","textWrap":"pretty"}}>
                            {"No healthy loaner in Bengaluru."}
                          </p>
                          <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {"The pool is empty for your city, so this request continues as a purchase. IT sees the same result."}
                          </p>
                        </div>
                      </>) : null}
                      {R(v," poolError ") ? (<>
                        <div style={{"padding":"14px","display":"flex","flexDirection":"column","gap":"11px","background":"var(--surface-inset)"}}>
                          <div style={{"display":"flex","gap":"9px"}}>
                            <i className={"ph ph-wifi-slash"} style={{"flex":"0 0 auto","fontSize":"17px","color":"var(--text-heading)","marginTop":"2px"}} />
                            <div style={{"display":"flex","flexDirection":"column","gap":"5px"}}>
                              <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","textWrap":"pretty"}}>
                                {"The pool check did not finish."}
                              </p>
                              <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                {"Slow wifi does this. Nothing is submitted and nothing is lost. Run it again before you submit."}
                              </p>
                            </div>
                          </div>
                          <button type={"button"} onClick={R(v," runPool ")} style={{"alignSelf":"flex-start","minHeight":"44px","padding":"0 16px","display":"inline-flex","alignItems":"center","gap":"8px","background":"var(--surface-card)","border":"1px solid var(--text-heading)","borderRadius":"8px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scpc scp5"}>
                            <i className={"ph ph-arrows-clockwise"} style={{"fontSize":"15px"}} />
                            {"Run the check again"}
                          </button>
                        </div>
                      </>) : null}
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"display":"flex","alignItems":"center","gap":"10px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <i className={"ph ph-shield-check"} style={{"fontSize":"17px","color":"var(--text-muted)"}} />
                        <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                          {"What resolves from your role"}
                        </span>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","padding":"4px 9px","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".02em","color":"var(--text-heading)","background":"var(--surface-inset)"}}>
                          <span style={{"width":"6px","height":"6px","borderRadius":"50%","background":"var(--text-muted)"}} />
                          {"Policy resolved"}
                        </span>
                      </div>
                      <div style={{"padding":"14px","display":"flex","flexDirection":"column","gap":"11px"}}>
                        <div style={{"display":"flex","alignItems":"flex-start","gap":"12px"}}>
                          <i className={"ph ph-laptop"} style={{"flex":"0 0 auto","fontSize":"24px","color":"var(--text-muted)","marginTop":"1px"}} />
                          <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"4px"}}>
                            <span style={{"fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.3"}}>
                              {T(v," resolvedModel ")}
                            </span>
                            {R(v," resolvedIsMachine ") ? (<>
                              <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap"}}>
                                <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums"}}>
                                  {T(v," resolvedSpec ")}
                                </span>
                                <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                  {"sample"}
                                </span>
                              </div>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.45","textWrap":"pretty"}}>
                                {"Serial and purchase year land on the record once the asset is allocated to you."}
                              </span>
                            </>) : null}
                            {R(v," resolvedIsSeat ") ? (<>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px","alignSelf":"flex-start"}}>
                                {"sample"}
                              </span>
                            </>) : null}
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                              {T(v," resolvedFor ")}
                            </span>
                          </div>
                        </div>
                        {R(v," showCompare ") ? (<>
                          <div style={{"display":"flex","flexDirection":"column","gap":"4px","paddingTop":"11px","borderTop":"1px dashed var(--border-subtle)"}}>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"What you hold today"}
                            </span>
                            <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap"}}>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                                {T(v," current.idLine ")}
                              </span>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                {"sample"}
                              </span>
                            </div>
                            {R(v," current.belowBar ") ? (<>
                              <span style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"6px","marginTop":"2px","padding":"3px 9px","border":"1px solid var(--border-default)","borderRadius":"999px","background":"var(--surface-inset)","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)"}}>
                                <i className={"ph ph-info"} style={{"fontSize":"12px","color":"var(--text-muted)"}} />
                                {"Below the minimum bar"}
                              </span>
                            </>) : null}
                          </div>
                        </>) : null}
                        <p style={{"margin":"0","paddingTop":"11px","borderTop":"1px solid var(--border-subtle)","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {"Your role resolves the model. The request does not choose it. Anything else needs your manager and IT together, on a separate note."}
                        </p>
                      </div>
                    </div>
                    {R(v," declined ") ? (<>
                      <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"14px","display":"flex","flexDirection":"column","gap":"9px","animation":"ui-rise .18s ease both"}}>
                        <label htmlFor={"ui-note"} style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                          {"Say what the pool device does not cover"}
                        </label>
                        <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {"One line about the work, not the model. IT reads this against the trigger."}
                        </p>
                        <textarea id={"ui-note"} rows={"3"} value={(R(v," note ")) ?? ''} onChange={R(v," onNote ")} placeholder={"For example, the workload that the pool machine cannot run."} style={S(Rs(v,["width:100%;min-height:88px;padding:11px 12px;background:var(--surface-sunken);border:1px solid var(--border-default);border-radius:8px;font-size:var(--text-sm);font-weight:400;color:var(--text-heading);line-height:var(--lh);resize:vertical;border-color:"," noteLine ",""]))} className={"scpd"} />
                        {R(v," noteError ") ? (<>
                          <div style={{"display":"flex","alignItems":"flex-start","gap":"8px"}}>
                            <i className={"ph ph-warning-circle"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-heading)","marginTop":"2px"}} />
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                              {"Write one line before you submit. A blank note comes back to you."}
                            </span>
                          </div>
                        </>) : null}
                      </div>
                    </>) : null}
                  </section>
                </>) : null}
                {R(v," tSubmitted ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"16px","animation":"ui-rise .2s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"10px"}}>
                      <i className={"ph-fill ph-check-circle"} style={{"fontSize":"38px","color":"var(--text-success)","lineHeight":"1"}} />
                      <h1 style={{"margin":"0","fontSize":"var(--text-xl)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.015em","textWrap":"pretty"}}>
                        {"Request submitted"}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                        {"It sits with ItOpsLead N in IT. You do not need to chase it."}
                      </p>
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"What happens next"}
                      </div>
                      {Arr(R(v," nextSteps ")).map((__it, __i) => { const v12 = { ...v, "n": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={{"display":"flex","gap":"11px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                            <span style={{"flex":"0 0 auto","width":"20px","height":"20px","borderRadius":"50%","background":"var(--surface-inset)","display":"flex","alignItems":"center","justifyContent":"center","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)"}}>
                              {T(v12," n.i ")}
                            </span>
                            <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                              {T(v12," n.t ")}
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"10px","padding":"12px 14px","background":"var(--surface-sunken)"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Reference"}
                        </span>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"6px"}}>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                            {"REQ 4182"}
                          </span>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                            {"sample"}
                          </span>
                        </span>
                      </div>
                    </div>
                    <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
                      <button type={"button"} onClick={R(v," noop ")} style={{"width":"100%","minHeight":"48px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--surface-card)","border":"1px solid var(--text-heading)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scpc scp5"}>
                        <i className={"ph ph-clock-counter-clockwise"} style={{"fontSize":"17px"}} />
                        {"Track this request"}
                      </button>
                      <button type={"button"} onClick={R(v," reset ")} style={{"width":"100%","minHeight":"44px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","borderRadius":"8px"}} className={"scp2 scp5"}>
                        {"Back to the start"}
                      </button>
                    </div>
                  </section>
                </>) : null}
                {R(v," tLoaner ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"16px","animation":"ui-rise .2s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"10px"}}>
                      <i className={"ph-fill ph-check-circle"} style={{"fontSize":"38px","color":"var(--text-success)","lineHeight":"1"}} />
                      <h1 style={{"margin":"0","fontSize":"var(--text-xl)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.015em","textWrap":"pretty"}}>
                        {T(v," loanerTitle ")}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                        {T(v," loanerBody ")}
                      </p>
                      {R(v," loanerIsMachine ") ? (<>
                        <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap"}}>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                            {T(v," poolIdLine ")}
                          </span>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                            {"sample"}
                          </span>
                        </div>
                      </>) : null}
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      {Arr(R(v," loanerFacts ")).map((__it, __i) => { const v12 = { ...v, "f": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"10px","padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                              {T(v12," f.k ")}
                            </span>
                            <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","textAlign":"right"}}>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)"}}>
                                {T(v12," f.v ")}
                              </span>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                {"sample"}
                              </span>
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                      <div style={{"display":"flex","gap":"9px","padding":"12px 14px","background":"var(--surface-sunken)"}}>
                        <i className={"ph ph-info"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-muted)","marginTop":"2px"}} />
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {T(v," loanerRule ")}
                        </span>
                      </div>
                    </div>
                    <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
                      <button type={"button"} onClick={R(v," noop ")} style={{"width":"100%","minHeight":"48px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--surface-card)","border":"1px solid var(--text-heading)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scpc scp5"}>
                        <i className={"ph ph-calendar-plus"} style={{"fontSize":"17px"}} />
                        {T(v," loanerAction ")}
                      </button>
                      <button type={"button"} onClick={R(v," reset ")} style={{"width":"100%","minHeight":"44px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","borderRadius":"8px"}} className={"scp2 scp5"}>
                        {"Back to the start"}
                      </button>
                    </div>
                  </section>
                </>) : null}
                {R(v," tRejected ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"16px","animation":"ui-rise .2s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"10px"}}>
                      <i className={"ph ph-scales"} style={{"fontSize":"34px","color":"var(--text-heading)","lineHeight":"1"}} />
                      <h1 style={{"margin":"0","fontSize":"var(--text-xl)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.015em","textWrap":"pretty"}}>
                        {"This does not qualify yet"}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                        {"Nothing was submitted. Here is the rule, so you can tell whether it will change."}
                      </p>
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"A request needs one of these five"}
                      </div>
                      {Arr(R(v," whyTitles ")).map((__it, __i) => { const v12 = { ...v, "t": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={{"display":"flex","gap":"9px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                            <i className={"ph ph-dot-outline"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-faint)","marginTop":"2px"}} />
                            <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                              {T(v12," t ")}
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                    <div style={{"background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"10px","padding":"14px","display":"flex","flexDirection":"column","gap":"9px"}}>
                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"The way back in"}
                      </span>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"If IT measures memory pressure and swap on your machine across one week, Outgrown applies and you can come back to this form. Ask IT to start the reading."}
                      </p>
                    </div>
                    <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
                      <button type={"button"} onClick={R(v," noop ")} style={{"width":"100%","minHeight":"48px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--surface-card)","border":"1px solid var(--text-heading)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scpc scp5"}>
                        <i className={"ph ph-chat-circle-text"} style={{"fontSize":"17px"}} />
                        {"Ask IT about my machine"}
                      </button>
                      <button type={"button"} onClick={R(v," reset ")} style={{"width":"100%","minHeight":"48px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--accent)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-on-accent)","cursor":"pointer"}} className={"scpe scp5"}>
                        {"Start again"}
                      </button>
                    </div>
                  </section>
                </>) : null}
                <div style={{"marginTop":"auto","display":"flex","flexDirection":"column","gap":"9px","paddingTop":"6px"}}>
                  <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","background":"var(--surface-card)","overflow":"hidden"}}>
                    <button type={"button"} onClick={R(v," toggleDefs ")} aria-expanded={R(v," defsOpen ")} style={{"display":"flex","alignItems":"center","gap":"10px","width":"100%","minHeight":"48px","padding":"13px 14px","textAlign":"left","cursor":"pointer"}} className={"scp8 scp9"}>
                      <i className={"ph ph-book-open-text"} style={{"flex":"0 0 auto","fontSize":"16px","color":"var(--text-faint)"}} />
                      <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)"}}>
                        {"Definitions and policy"}
                      </span>
                      <i className={Rs(v,["ph "," defsIcon ",""])} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-faint)"}} />
                    </button>
                    {R(v," defsOpen ") ? (<>
                      <div style={{"borderTop":"1px solid var(--border-subtle)","padding":"4px 14px 14px"}}>
                        {Arr(R(v," definitions ")).map((__it, __i) => { const v13 = { ...v, "d": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div style={{"padding":"10px 0","borderBottom":"1px solid var(--border-subtle)","display":"flex","flexDirection":"column","gap":"3px"}}>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                                {T(v13," d.k ")}
                              </span>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                {T(v13," d.v ")}
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                        <p style={{"margin":"12px 0 0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.6","textWrap":"pretty"}}>
                          {"Sources. IT asset policy, draft of August 2026. HR record read from hrms. Pool state read from the asset register. Every figure on this screen is sample data for design review."}
                        </p>
                      </div>
                    </>) : null}
                  </div>
                  {R(v," reviewTools ") ? (<>
                    <div style={{"border":"1px dashed var(--border-default)","borderRadius":"10px","background":"transparent","overflow":"hidden"}}>
                      <button type={"button"} onClick={R(v," toggleStates ")} aria-expanded={R(v," statesOpen ")} style={{"display":"flex","alignItems":"center","gap":"10px","width":"100%","minHeight":"44px","padding":"11px 14px","textAlign":"left","cursor":"pointer"}} className={"scp8"}>
                        <i className={"ph ph-squares-four"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-faint)"}} />
                        <span style={{"flex":"1","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                          {"Prototype states, review only"}
                        </span>
                        <i className={Rs(v,["ph "," statesIcon ",""])} style={{"flex":"0 0 auto","fontSize":"14px","color":"var(--text-faint)"}} />
                      </button>
                      {R(v," statesOpen ") ? (<>
                        <div style={{"borderTop":"1px dashed var(--border-default)","padding":"12px 14px","display":"flex","flexWrap":"wrap","gap":"7px"}}>
                          {Arr(R(v," stateJumps ")).map((__it, __i) => { const v14 = { ...v, "j": __it, $index: __i }; return (
                            <React.Fragment key={__i}>
                              <button type={"button"} onClick={R(v14," j.go ")} style={{"minHeight":"34px","padding":"0 11px","border":"1px solid var(--border-default)","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","background":"var(--surface-card)"}} className={"scpf scp5"}>
                                {T(v14," j.label ")}
                              </button>
                            </React.Fragment>
                          ) })}
                        </div>
                      </>) : null}
                    </div>
                  </>) : null}
                </div>
              </main>
              {R(v," showFooter ") ? (<>
                <footer style={{"flex":"0 0 auto","background":"var(--surface-card)","borderTop":"1px solid var(--border-subtle)","padding":"11px 16px calc(11px + env(safe-area-inset-bottom))","display":"flex","flexDirection":"column","gap":"9px"}}>
                  {R(v," submitError ") ? (<>
                    <div style={{"display":"flex","gap":"9px","padding":"11px 12px","background":"var(--surface-inset)","borderRadius":"8px"}}>
                      <i className={"ph ph-wifi-slash"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-heading)","marginTop":"2px"}} />
                      <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        <span style={{"fontWeight":"700","color":"var(--text-heading)"}}>
                          {"Not sent."}
                        </span>
                        {" The request did not reach IT and nothing was lost. Try again when the wifi settles."}
                      </span>
                    </div>
                  </>) : null}
                  {R(v," secondary ") ? (<>
                    <button type={"button"} onClick={R(v," onSecondary ")} style={{"width":"100%","minHeight":"44px","display":"inline-flex","alignItems":"center","justifyContent":"center","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","borderRadius":"8px","cursor":"pointer","textDecoration":"underline","textDecorationColor":"var(--border-default)","textUnderlineOffset":"3px"}} className={"scpa scp5"}>
                      {T(v," secondary ")}
                    </button>
                  </>) : null}
                  {R(v," s0 ") ? (<>
                    <button type={"button"} onClick={R(v," onPrimary ")} style={{"width":"100%","minHeight":"50px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"9px","background":"var(--accent)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-on-accent)","cursor":"pointer","transition":"filter .14s ease"}} className={"scpe scpg"}>
                      {"Yes, this is me"}
                      <i className={"ph ph-arrow-right"} style={{"fontSize":"16px"}} />
                    </button>
                  </>) : null}
                  {R(v," pReady ") ? (<>
                    <button type={"button"} onClick={R(v," onPrimary ")} style={{"width":"100%","minHeight":"50px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"9px","background":"var(--accent)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-on-accent)","cursor":"pointer","transition":"filter .14s ease"}} className={"scpe scpg"}>
                      {T(v," primaryLabel ")}
                      <i className={Rs(v,["ph "," primaryIcon ",""])} style={{"fontSize":"16px"}} />
                    </button>
                  </>) : null}
                  {R(v," pBusy ") ? (<>
                    <button type={"button"} disabled={R(v," true ")} style={{"width":"100%","minHeight":"50px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"9px","background":"var(--accent)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-on-accent)","cursor":"progress","filter":"saturate(.85)"}}>
                      <i className={"ph ph-circle-notch"} style={{"fontSize":"16px","animation":"ui-spin .9s linear infinite","display":"block"}} />
                      {T(v," busyLabel ")}
                    </button>
                  </>) : null}
                  {R(v," pOff ") ? (<>
                    <button type={"button"} disabled={R(v," true ")} aria-disabled={"true"} style={{"width":"100%","minHeight":"50px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"9px","background":"var(--surface-inset)","border":"1px solid var(--border-subtle)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-faint)","cursor":"not-allowed"}}>
                      {T(v," primaryLabel ")}
                    </button>
                  </>) : null}
                  {R(v," pOffHint ") ? (<>
                    <span style={{"textAlign":"center","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)"}}>
                      {T(v," pOffHint ")}
                    </span>
                  </>) : null}
                </footer>
              </>) : null}
            </div>
          </div>
        </div>
      </div>
    )
  }

  state = {
    theme: 'light', step: 0, what: null, why: null, note: '', declined: false,
    pool: 'idle', submit: 'idle', terminal: null,
    defsOpen: false, statesOpen: false, boundaryOpen: false, touched: false
  };

  componentDidMount() {
    let t = this.props.startTheme;
    if (!t || t === 'Follow the last choice') {
      try { t = localStorage.getItem('ui-s1-theme'); } catch (e) { t = null; }
    }
    if (t === 'dark' || t === 'Dark') this.setState({ theme: 'dark' });
  }
  componentWillUnmount() { clearTimeout(this._t); }

  latency() { return this.props.slowNetwork ? 2800 : 950; }

  toggleTheme = () => {
    const next = this.state.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('ui-s1-theme', next); } catch (e) {}
    this.setState({ theme: next });
  };

  poolOutcome() {
    const forced = this.props.poolOutcome;
    if (forced === 'Loaner available') return 'loaner';
    if (forced === 'Free seat') return 'seat';
    if (forced === 'Nothing in the pool') return 'none';
    if (forced === 'Check fails') return 'error';
    if (this.state.what === 'Software licence') return 'seat';
    if (this.state.why === 'New joiner' || this.state.what === 'Re-allocation') return 'loaner';
    return 'none';
  }

  runPool = () => {
    clearTimeout(this._t);
    this.setState({ pool: 'loading' });
    this._t = setTimeout(() => this.setState({ pool: this.poolOutcome() }), this.latency());
  };

  goTo(step) {
    this.setState({ step, terminal: null, submit: 'idle', touched: false });
    if (step === 3) this.runPool();
  }

  onPrimary = () => {
    const st = this.state;
    if (st.terminal) return;
    if (st.step < 3) return this.goTo(st.step + 1);
    const takingPool = (st.pool === 'loaner' || st.pool === 'seat') && !st.declined;
    if (takingPool) return this.setState({ terminal: 'loaner' });
    if (st.declined && st.note.trim().length < 10) return this.setState({ touched: true });
    clearTimeout(this._t);
    this.setState({ submit: 'loading' });
    this._t = setTimeout(() => {
      if (this.props.poolOutcome === 'Check fails') this.setState({ submit: 'error' });
      else this.setState({ submit: 'idle', terminal: 'submitted' });
    }, this.latency());
  };

  onSecondary = () => {
    const st = this.state;
    if (st.step === 3 && (st.pool === 'loaner' || st.pool === 'seat') && !st.declined) {
      return this.setState({ declined: true });
    }
    if (st.step === 3 && st.declined) return this.setState({ declined: false, note: '', touched: false });
  };

  onGroupKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const nodes = Array.from(e.currentTarget.querySelectorAll('[role="radio"]'));
    if (!nodes.length) return;
    e.preventDefault();
    const at = nodes.indexOf(document.activeElement.closest('[role="radio"]'));
    const next = nodes[(at < 0 ? 0 : at + (e.key === 'ArrowDown' ? 1 : nodes.length - 1)) % nodes.length];
    next.focus();
    next.click();
  };

  reset = () => this.setState({
    step: 0, what: null, why: null, note: '', declined: false,
    pool: 'idle', submit: 'idle', terminal: null, touched: false
  });

  renderVals() {
    const st = this.state;
    const sel = { line: 'var(--text-heading)', bg: 'var(--surface-sunken)', dotLine: 'var(--text-heading)', dot: 'var(--text-heading)' };
    const off = { line: 'var(--border-subtle)', bg: 'var(--surface-card)', dotLine: 'var(--border-default)', dot: 'transparent' };

    const DOT = ' \u00b7 ';
    const belowBar = this.props.currentMachine !== 'At the bar, 2024 and 16 GB';
    const machine = belowBar
      ? { model: 'Dell Latitude 3420, Windows 10', serial: '5CD9241KQ7', year: '2019', ram: '8 GB RAM', storage: '256 GB SSD' }
      : { model: 'Dell Latitude 5440, Windows 11', serial: '7XK4183BQ2', year: '2024', ram: '16 GB RAM', storage: '512 GB SSD' };
    machine.belowBar = belowBar;
    machine.idLine = machine.serial + DOT + machine.year + DOT + machine.ram + DOT + machine.storage;
    let verdict = 'These four facts are what the EOL and Outgrown triggers get judged on. Read them before you pick.';
    if (st.why === 'EOL') verdict = belowBar
      ? 'This machine reads 2019 and Windows 10, so EOL applies. IT confirms the purchase date and the OS from the register.'
      : 'This machine reads 2024 and Windows 11, so EOL does not apply to it yet. Picking EOL here comes back to you.';
    else if (st.why === 'Outgrown') verdict = 'These four facts do not prove Outgrown on their own. IT measures memory pressure and swap across one week first.';
    else if (st.why === 'Died') verdict = 'Died reads off the repair history and the remaining value, not off these four facts.';
    else if (st.why === 'Role change') verdict = 'Role change reads off your grade in the HR record, not off this machine.';
    const poolIdLine = '5CG3417NPT' + DOT + '2023' + DOT + '16 GB RAM' + DOT + '512 GB SSD';

    const whats = [
      ['New device', 'ph-laptop', 'You have no working device for the role you are in.'],
      ['Upgrade', 'ph-arrow-circle-up', 'You have a device and it no longer meets the work.'],
      ['Re-allocation', 'ph-arrows-left-right', 'A device that already exists moves to you.'],
      ['Software licence', 'ph-key', 'You need a paid seat on a tool.']
    ];
    const whys = [
      ['EOL', 'EOL: Windows 10, Intel Mac, or 5 years old', 'IT confirms the OS and the purchase date from the register. You do not need to prove it.'],
      ['Died', 'Died: repair is 50% or more of remaining value, or third repair in 12 months', 'IT attaches the repair history and the remaining value. Bring the machine to the IT desk.'],
      ['New joiner', 'New joiner: and no healthy loaner in the city', 'The pool check runs next. If a healthy loaner sits in your city, you get that instead of a purchase.'],
      ['Role change', 'Role change: became a developer, or promoted to GM and above and chose Mac', 'Your manager confirms the change. A Mac needs GM and above, so IT checks the grade first.'],
      ['Outgrown', 'Outgrown: IT-verified memory pressure and swap over one week, with a real workload behind it', 'Feeling slow is not a trigger. IT-measured memory pressure is. IT attaches a one week reading before this moves.']
    ];

    const pool = st.pool, taking = (pool === 'loaner' || pool === 'seat') && !st.declined;
    const noteShort = st.note.trim().length < 10;
    const busy = st.submit === 'loading';
    const disabled = (st.step === 1 && !st.what) || (st.step === 2 && !st.why) || (st.step === 3 && pool === 'loading');

    let primaryLabel = 'Continue', primaryIcon = 'ph-arrow-right';
    if (st.step === 3) {
      if (pool === 'loaner' && !st.declined) { primaryLabel = 'Take this loaner'; primaryIcon = 'ph-check'; }
      else if (pool === 'seat' && !st.declined) { primaryLabel = 'Take this seat'; primaryIcon = 'ph-check'; }
      else if (st.submit === 'error') { primaryLabel = 'Try again'; primaryIcon = 'ph-arrows-clockwise'; }
      else { primaryLabel = 'Submit request'; primaryIcon = 'ph-paper-plane-tilt'; }
    }
    let pOffHint = '';
    if (st.step === 1 && !st.what) pOffHint = 'Pick one to continue.';
    if (st.step === 2 && !st.why) pOffHint = 'Pick the trigger that matches.';
    if (st.step === 3 && pool === 'loading') pOffHint = 'The pool check has to finish first.';

    const stepNames = ['Who you are', 'What you need', 'Why now', 'Before you submit'];
    const jump = (fn) => () => { clearTimeout(this._t); fn(); };

    return {
      theme: st.theme, isDark: st.theme === 'dark', isLight: st.theme !== 'dark',
      themeIcon: st.theme === 'dark' ? 'ph-sun' : 'ph-moon-stars',
      themeLabel: st.theme === 'dark' ? 'Switch to light' : 'Switch to dark',
      toggleTheme: this.toggleTheme,
      noop: () => {},

      s0: !st.terminal && st.step === 0, s1: !st.terminal && st.step === 1,
      s2: !st.terminal && st.step === 2, s3: !st.terminal && st.step === 3,
      tSubmitted: st.terminal === 'submitted', tLoaner: st.terminal === 'loaner',
      tRejected: st.terminal === 'rejected',
      canGoBack: !st.terminal && st.step > 0,
      goBack: () => this.goTo(st.step - 1),
      goEdit: () => this.goTo(1),
      goRejected: () => this.setState({ terminal: 'rejected' }),
      reset: this.reset,
      stepMeta: st.terminal ? 'Done' : 'Step ' + (st.step + 1) + ' of 4 \u00b7 ' + stepNames[st.step],
      progressW: st.terminal ? '100%' : (25 * (st.step + 1)) + '%',

      whatOptions: whats.map(([k, icon, desc]) => {
        const on = st.what === k, s = on ? sel : off;
        return { k, icon, desc, checked: on, select: () => this.setState({ what: k }), ...s };
      }),
      whyOptions: whys.map(([k, title, note]) => {
        const on = st.why === k, s = on ? sel : off;
        return { k, title, note, checked: on, select: () => this.setState({ why: k }), ...s };
      }),
      whyTitles: whys.map((w) => w[1]),
      nonTriggers: [
        'The policy going live.',
        'Wrong RAM or wrong OS on a machine that runs fine.',
        'Wanting a Mac.',
        'Standardising the fleet this quarter.'
      ],
      boundaryOpen: st.boundaryOpen,
      boundaryIcon: st.boundaryOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleBoundary: () => this.setState({ boundaryOpen: !st.boundaryOpen }),

      summary: (st.what || 'Not chosen') + ' \u00b7 ' + (st.why || 'No trigger'),
      poolLoading: pool === 'loading',
      poolFound: pool === 'loaner' || pool === 'seat',
      poolNone: pool === 'none',
      poolError: pool === 'error',
      poolChip: pool === 'loading' ? 'Checking' : pool === 'loaner' || pool === 'seat' ? 'Available'
        : pool === 'none' ? 'None available' : pool === 'error' ? 'Not completed' : '',
      poolChipBg: pool === 'loaner' || pool === 'seat' ? 'var(--surface-success-soft)' : 'var(--surface-inset)',
      poolChipDot: pool === 'loaner' || pool === 'seat' ? 'var(--text-success)' : 'var(--text-muted)',
      poolFoundTitle: pool === 'seat'
        ? 'A free seat already exists on this tool.'
        : 'A healthy loaner is sitting in the Bengaluru office.',
      poolFoundRule: pool === 'seat'
        ? 'Policy reclaims a free seat before it buys one. Taking it costs nothing and starts today.'
        : 'Policy assigns a healthy loaner before it buys a device. Taking it means no purchase is raised.',
      poolFacts: pool === 'seat'
        ? [{ k: 'Product', v: 'Acrobat Pro' }, { k: 'Seats free', v: '2 of 40' }, { k: 'Freed from', v: 'A leaver, 6 Aug' }]
        : [{ k: 'Model', v: 'HP ProBook 450' }, { k: 'Condition', v: 'Healthy, wiped' }, { k: 'Ready', v: 'Today, IT desk' }],
      current: Object.assign({}, machine, { verdict }),
      showCurrent: st.what !== 'Software licence' && st.why !== 'New joiner',
      showCompare: st.what !== 'Software licence' && st.why !== 'New joiner',
      poolIsMachine: pool === 'loaner',
      poolIdLine,
      loanerIsMachine: st.what !== 'Software licence',
      resolvedIsMachine: st.what !== 'Software licence',
      resolvedIsSeat: st.what === 'Software licence',
      resolvedSpec: '16 GB RAM' + DOT + '512 GB SSD',
      resolvedModel: st.what === 'Software licence' ? 'Acrobat Pro, standard seat' : 'Windows laptop, i5, Windows 11',
      resolvedFor: st.what === 'Software licence'
        ? 'The standard seat for Lab Operations Executive. A higher tier needs a written case.'
        : 'The standard build for Lab Operations Executive. Developers and GM and above resolve differently.',
      runPool: this.runPool,

      declined: st.declined, note: st.note,
      onNote: (e) => this.setState({ note: e.target.value }),
      noteError: st.declined && st.touched && noteShort,
      noteLine: st.declined && st.touched && noteShort ? 'var(--text-heading)' : 'var(--border-default)',

      showFooter: !st.terminal,
      onPrimary: this.onPrimary,
      primaryLabel, primaryIcon,
      busyLabel: taking ? 'Assigning' : 'Sending to IT',
      pReady: !st.terminal && st.step > 0 && !disabled && !busy,
      pBusy: busy, pOff: !st.terminal && disabled && !busy,
      pOffHint: busy ? '' : pOffHint,
      submitError: st.submit === 'error',
      secondary: st.step === 3 && !busy
        ? (taking ? 'This does not fit the work I do' : st.declined ? 'Go back to the pool device' : '')
        : '',
      onSecondary: this.onSecondary,

      nextSteps: [
        { i: '1', t: 'IT checks the trigger against the asset register. No form filling comes back to you.' },
        { i: '2', t: 'Your manager sees it only where policy needs an approval.' },
        { i: '3', t: 'You get one update in chat when it moves. Nothing to chase in between.' }
      ],
      loanerTitle: st.what === 'Software licence' ? 'Seat assigned, not bought' : 'Loaner assigned, not bought',
      loanerBody: st.what === 'Software licence'
        ? 'The pool had a free seat, so policy reclaims it. No purchase is raised.'
        : 'The pool had a healthy machine, so policy assigns it. No purchase is raised.',
      loanerFacts: st.what === 'Software licence'
        ? [{ k: 'Product', v: 'Acrobat Pro' }, { k: 'Active from', v: 'Today' }, { k: 'Renews', v: '1 Sep 2026' }]
        : [{ k: 'Model', v: 'HP ProBook 450' }, { k: 'Collect from', v: 'IT desk, Metro Central' }, { k: 'Return by', v: '20 Sep 2026' }],
      loanerRule: st.what === 'Software licence'
        ? 'A seat with no live holder shows up on the IT orphan queue and gets reclaimed. Tell IT when you stop using it.'
        : 'Return it by the date. Past that date it shows up on the IT overdue queue with your name on it.',
      loanerAction: st.what === 'Software licence' ? 'Open the tool' : 'Add the return date to my calendar',

      definitions: [
        { k: 'EOL', v: 'End of life. Windows 10, an Intel Mac, or a machine five years past purchase.' },
        { k: 'Memory pressure', v: 'Measured by IT on the machine across one week. Swap use under a real workload, not a feeling.' },
        { k: 'Pool', v: 'Devices NorthstarOps already owns, healthy and free to assign, counted by city.' },
        { k: 'Orphan seat', v: 'A paid software seat with no live holder. Policy reclaims it before buying a new one.' },
        { k: 'Policy resolved', v: 'The model your role gets. Set by IT policy, not by the request or the requester.' },
        { k: 'Trigger', v: 'The one of five reasons that makes a request valid. Anything else is declined at entry.' },
        { k: 'Asset identity line', v: 'Serial, purchase year, RAM, storage. The same four facts in the same order wherever a machine appears, so what is on screen matches the object in your hand.' },
        { k: 'Serial number', v: 'The lookup key printed on the machine itself. Two identical models are otherwise impossible to tell apart.' },
        { k: 'Minimum specification bar', v: 'Core i3, 8 GB, Windows 10, or an Intel Mac reads below the bar. Below the bar is a fact about the machine, not a rule being broken, so it is never marked in red.' }
      ],
      defsOpen: st.defsOpen, defsIcon: st.defsOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleDefs: () => this.setState({ defsOpen: !st.defsOpen }),

      reviewTools: this.props.showReviewTools !== false,
      statesOpen: st.statesOpen, statesIcon: st.statesOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleStates: () => this.setState({ statesOpen: !st.statesOpen }),
      stateJumps: [
        { label: 'Who you are', go: jump(() => this.setState({ step: 0, terminal: null })) },
        { label: 'What you need', go: jump(() => this.setState({ step: 1, terminal: null })) },
        { label: 'Why now', go: jump(() => this.setState({ step: 2, terminal: null, why: null })) },
        { label: 'Pool: loaner found', go: jump(() => this.setState({ step: 3, terminal: null, what: 'New device', why: 'New joiner', declined: false, pool: 'loaner', submit: 'idle' })) },
        { label: 'Pool: empty', go: jump(() => this.setState({ step: 3, terminal: null, what: 'New device', why: 'EOL', declined: false, pool: 'none', submit: 'idle' })) },
        { label: 'Pool: check fails', go: jump(() => this.setState({ step: 3, terminal: null, what: 'New device', why: 'EOL', declined: false, pool: 'error', submit: 'idle' })) },
        { label: 'Loading', go: jump(() => this.setState({ step: 3, terminal: null, what: 'New device', why: 'EOL', pool: 'loading', submit: 'idle' })) },
        { label: 'Note required', go: jump(() => this.setState({ step: 3, terminal: null, what: 'New device', why: 'New joiner', pool: 'loaner', declined: true, note: '', touched: true })) },
        { label: 'Send failed', go: jump(() => this.setState({ step: 3, terminal: null, what: 'New device', why: 'EOL', pool: 'none', declined: false, submit: 'error' })) },
        { label: 'Submitted', go: jump(() => this.setState({ terminal: 'submitted', what: 'New device', why: 'EOL', submit: 'idle' })) },
        { label: 'Loaner assigned', go: jump(() => this.setState({ terminal: 'loaner', what: 'New device', why: 'New joiner', submit: 'idle' })) },
        { label: 'Not a trigger', go: jump(() => this.setState({ terminal: 'rejected', submit: 'idle' })) }
      ]
    };
  }
}

export default S1RequestSomething
