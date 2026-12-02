// GENERATED from "S4 Approve Or Reject.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S4 Approve Or Reject"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import './S4ApproveOrReject.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "poolBranch": "Pool hit",
  "showBudgetFlag": false,
  "slowNetwork": false,
  "failDecision": false,
  "showReviewTools": true
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":402,"height":874}

class S4ApproveOrReject extends DCLogic {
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
                <div style={{"display":"flex","alignItems":"center","gap":"10px","padding":"0 16px 10px"}}>
                  <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"2px"}}>
                    <div style={{"fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em"}}>
                      {"Approve or reject"}
                    </div>
                    <div style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4"}}>
                      {T(v," recordLine ")}
                    </div>
                  </div>
                  <span style={S(Rs(v,["display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;font-size:var(--text-xs);font-weight:700;white-space:nowrap;background:"," statusBg ",";color:"," statusFg ",""]))}>
                    <i className={Rs(v,["ph "," statusIcon ",""])} style={{"fontSize":"12px"}} />
                    {T(v," statusWord ")}
                  </span>
                </div>
                <div role={"tablist"} aria-label={"The same record on two surfaces"} style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"0","borderTop":"1px solid var(--border-subtle)"}}>
                  <button type={"button"} role={"tab"} aria-selected={R(v," webSel ")} onClick={R(v," showWeb ")} style={S(Rs(v,["min-height:44px;display:flex;align-items:center;justify-content:center;gap:7px;font-size:var(--text-sm);cursor:pointer;border-bottom:2px solid transparent;font-weight:"," webWeight ",";color:"," webFg ",";border-bottom-color:"," webEdge ",""]))} className={"scp2 scp3"}>
                    <i className={"ph ph-device-mobile"} style={{"fontSize":"14px"}} />
                    {"Web view"}
                  </button>
                  <button type={"button"} role={"tab"} aria-selected={R(v," slackSel ")} onClick={R(v," showSlack ")} style={S(Rs(v,["min-height:44px;display:flex;align-items:center;justify-content:center;gap:7px;font-size:var(--text-sm);cursor:pointer;border-bottom:2px solid transparent;font-weight:"," slackWeight ",";color:"," slackFg ",";border-bottom-color:"," slackEdge ",""]))} className={"scp2 scp3"}>
                    <i className={"ph ph-chat-teardrop-text"} style={{"fontSize":"14px"}} />
                    {"Slack DM"}
                  </button>
                </div>
              </header>
              <main style={{"flex":"1","minHeight":"0","overflowY":"auto","overflowX":"hidden","padding":"16px 16px 22px","display":"flex","flexDirection":"column","gap":"14px"}}>
                {R(v," sameRecord ") ? (<>
                  <div style={{"display":"flex","gap":"9px","padding":"10px 12px","background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"8px"}}>
                    <i className={"ph ph-link-simple"} style={{"flex":"0 0 auto","fontSize":"14px","color":"var(--text-faint)","marginTop":"2px"}} />
                    <p style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                      {"One record on two surfaces. Deciding on either one settles the other. "}
                      {T(v," sameRecordTail ")}
                    </p>
                  </div>
                </>) : null}
                {R(v," reminded ") ? (<>
                  <div style={{"display":"flex","gap":"10px","padding":"11px 13px","background":"var(--surface-inset)","border":"1px solid var(--border-default)","borderRadius":"8px"}}>
                    <i className={"ph ph-bell-ringing"} style={{"flex":"0 0 auto","fontSize":"16px","color":"var(--text-heading)","marginTop":"1px"}} />
                    <div style={{"display":"flex","flexDirection":"column","gap":"3px"}}>
                      <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.35"}}>
                        {"Reminded, still waiting on you"}
                      </span>
                      <span style={{"display":"flex","alignItems":"center","gap":"6px","flexWrap":"wrap"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)"}}>
                          {"Waiting 3 days"}
                        </span>
                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                          {"sample"}
                        </span>
                      </span>
                      <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"The nudge went to the same direct message. No second request was raised and nothing was duplicated."}
                      </span>
                    </div>
                  </div>
                </>) : null}
                {R(v," isEmpty ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"15px","animation":"ui-rise .2s ease both"}}>
                    <div style={{"display":"flex","flexDirection":"column","gap":"10px"}}>
                      <i className={"ph-fill ph-check-circle"} style={{"fontSize":"36px","color":"var(--text-success)","lineHeight":"1"}} />
                      <h1 style={{"margin":"0","fontSize":"var(--text-xl)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.015em","textWrap":"pretty"}}>
                        {"Nothing waiting on you"}
                      </h1>
                      <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                        {"Every request from your team has a decision on it. Nobody is held up by this queue today."}
                      </p>
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"padding":"12px 14px","borderBottom":"1px solid var(--border-subtle)","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"How a decision reaches you"}
                      </div>
                      {Arr(R(v," emptyHow ")).map((__it, __i) => { const v12 = { ...v, "h": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={{"display":"flex","gap":"10px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                            <i className={"ph ph-arrow-right"} style={{"flex":"0 0 auto","fontSize":"13px","color":"var(--text-faint)","marginTop":"3px"}} />
                            <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                              {T(v12," h ")}
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                    </div>
                  </section>
                </>) : null}
                {R(v," isSlack ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"9px","animation":"ui-rise .18s ease both"}}>
                    <div style={{"display":"flex","alignItems":"center","gap":"8px","flexWrap":"wrap"}}>
                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"The Slack DM, sample"}
                      </span>
                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.4"}}>
                        {"Direct message, never a channel post"}
                      </span>
                    </div>
                    <p style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                      {"Content blocks and field order only. Inside Slack, Slack owns the type and the colour, so nothing here is styled to our brand."}
                    </p>
                    <div style={{"border":"1px solid var(--border-default)","borderLeft":"3px solid var(--border-default)","borderRadius":"6px","background":"var(--surface-card)","overflow":"hidden"}}>
                      <div style={{"padding":"12px 13px 4px","display":"flex","flexDirection":"column","gap":"3px"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.35","textWrap":"pretty"}}>
                          {T(v," dmTitle ")}
                        </span>
                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                          {T(v," dmSub ")}
                        </span>
                      </div>
                      <div style={{"padding":"9px 13px 12px","display":"flex","flexDirection":"column","gap":"9px"}}>
                        {Arr(R(v," dmBlocks ")).map((__it, __i) => { const v13 = { ...v, "b": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.4"}}>
                                {T(v13," b.k ")}
                              </span>
                              <span style={{"display":"flex","alignItems":"baseline","gap":"6px","flexWrap":"wrap"}}>
                                <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","textWrap":"pretty"}}>
                                  {T(v13," b.v ")}
                                </span>
                                {R(v13," b.sample ") ? (<>
                                  <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                    {"sample"}
                                  </span>
                                </>) : null}
                              </span>
                              {R(v13," b.note ") ? (<>
                                <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.45","textWrap":"pretty"}}>
                                  {T(v13," b.note ")}
                                </span>
                              </>) : null}
                            </div>
                          </React.Fragment>
                        ) })}
                        <div style={{"padding":"10px 11px","background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"6px"}}>
                          <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.45","textWrap":"pretty"}}>
                            {T(v," consequence ")}
                          </p>
                        </div>
                        {R(v," dmLive ") ? (<>
                          <div style={{"display":"flex","gap":"8px","paddingTop":"2px"}}>
                            <button type={"button"} onClick={R(v," approve ")} style={{"flex":"1","minHeight":"44px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"7px","background":"var(--text-heading)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--surface-card)","cursor":"pointer"}} className={"scp4 scp3"}>
                              {"Approve"}
                            </button>
                            <button type={"button"} onClick={R(v," startReject ")} style={{"flex":"1","minHeight":"44px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"7px","border":"1px solid var(--border-default)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","cursor":"pointer"}} className={"scp2 scp3"}>
                              {"Reject"}
                            </button>
                          </div>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.45","textWrap":"pretty"}}>
                            {"Reject opens a short reason picker in the same message."}
                          </span>
                        </>) : null}
                        {R(v," dmBusy ") ? (<>
                          <div style={{"display":"flex","gap":"8px","paddingTop":"2px"}}>
                            <span style={{"flex":"1","minHeight":"44px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--surface-inset)","border":"1px solid var(--border-subtle)","borderRadius":"6px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-faint)"}}>
                              <i className={"ph ph-circle-notch"} style={{"fontSize":"14px","animation":"ui-spin .9s linear infinite","display":"block"}} />
                              {T(v," busyWord ")}
                            </span>
                          </div>
                        </>) : null}
                        {R(v," dmInert ") ? (<>
                          <div style={{"display":"flex","gap":"9px","padding":"10px 11px","background":"var(--surface-inset)","border":"1px solid var(--border-default)","borderRadius":"6px"}}>
                            <i className={"ph ph-lock-simple"} style={{"flex":"0 0 auto","fontSize":"14px","color":"var(--text-heading)","marginTop":"2px"}} />
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                              <span style={{"fontWeight":"700","color":"var(--text-heading)"}}>
                                {T(v," inertWord ")}
                              </span>
                              {" "}
                              {T(v," inertBody ")}
                            </span>
                          </div>
                        </>) : null}
                      </div>
                    </div>
                    <p style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                      {"The web view carries the same facts in the same order, plus the asset identity line and the machine held today."}
                    </p>
                  </section>
                </>) : null}
                {R(v," isWeb ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"12px","animation":"ui-rise .18s ease both"}}>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"padding":"12px 14px","display":"flex","flexDirection":"column","gap":"3px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"fontSize":"var(--text-lg)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                          {T(v," who.name ")}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.42","textWrap":"pretty"}}>
                          {T(v," who.role ")}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"10px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Team"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {T(v," who.team ")}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"10px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Location"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {T(v," who.location ")}
                        </span>
                      </div>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px","padding":"10px 14px"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)"}}>
                          {"Reporting line"}
                        </span>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","textAlign":"right"}}>
                          {"Reports to you"}
                        </span>
                      </div>
                      <p style={{"margin":"0","padding":"9px 14px","background":"var(--surface-sunken)","borderTop":"1px solid var(--border-subtle)","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {"Read from the HR record in hrms. Nothing on this card was typed by the requester or by you."}
                      </p>
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"display":"flex","alignItems":"center","gap":"9px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <i className={"ph ph-shield-check"} style={{"fontSize":"16px","color":"var(--text-muted)"}} />
                        <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                          {"What resolves for them"}
                        </span>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","padding":"3px 8px","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","background":"var(--surface-inset)"}}>
                          <span style={{"width":"6px","height":"6px","borderRadius":"50%","background":"var(--text-muted)"}} />
                          {"Policy resolved"}
                        </span>
                      </div>
                      <div style={{"padding":"12px 14px","display":"flex","flexDirection":"column","gap":"9px"}}>
                        <div style={{"display":"flex","alignItems":"flex-start","gap":"11px"}}>
                          <i className={"ph ph-laptop"} style={{"flex":"0 0 auto","fontSize":"22px","color":"var(--text-muted)","marginTop":"1px"}} />
                          <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column","gap":"3px"}}>
                            <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap"}}>
                              <span style={{"fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.3"}}>
                                {T(v," sku.model ")}
                              </span>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                {"sample"}
                              </span>
                            </div>
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.45","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                              {T(v," sku.spec ")}
                            </span>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.45","textWrap":"pretty"}}>
                              {"No serial and no purchase year yet. Those exist once a unit is assigned to them."}
                            </span>
                          </div>
                        </div>
                        <p style={{"margin":"0","paddingTop":"9px","borderTop":"1px solid var(--border-subtle)","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {"Their role resolves this model. The request did not choose it and you cannot change it here."}
                        </p>
                      </div>
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"display":"flex","alignItems":"center","gap":"9px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <i className={"ph ph-scales"} style={{"fontSize":"16px","color":"var(--text-muted)"}} />
                        <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                          {"Why now"}
                        </span>
                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","whiteSpace":"nowrap"}}>
                          {"1 of 5 triggers"}
                        </span>
                      </div>
                      <div style={{"padding":"12px 14px","display":"flex","flexDirection":"column","gap":"8px"}}>
                        <div style={{"display":"flex","alignItems":"center","gap":"9px","flexWrap":"wrap"}}>
                          <span style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","minWidth":"30px","height":"24px","padding":"0 7px","background":"var(--surface-inset)","borderRadius":"4px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," why.code ")}
                          </span>
                          <span style={{"fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.3"}}>
                            {T(v," why.alias ")}
                          </span>
                        </div>
                        <div style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The test it had to pass"}
                          </span>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," why.test ")}
                          </span>
                        </div>
                        <div style={{"display":"flex","gap":"9px","padding":"10px 11px","background":"var(--surface-sunken)","border":"1px solid var(--border-subtle)","borderRadius":"8px"}}>
                          <i className={"ph ph-check"} style={{"flex":"0 0 auto","fontSize":"14px","color":"var(--text-muted)","marginTop":"2px"}} />
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," why.evidence ")}
                          </span>
                        </div>
                      </div>
                    </div>
                    {R(v," hasCurrent ") ? (<>
                      <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                        <div style={{"display":"flex","alignItems":"center","gap":"9px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                          <i className={"ph ph-clock-counter-clockwise"} style={{"fontSize":"16px","color":"var(--text-muted)"}} />
                          <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                            {"The machine they hold today"}
                          </span>
                        </div>
                        <div style={{"padding":"12px 14px","display":"flex","flexDirection":"column","gap":"7px"}}>
                          <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap"}}>
                            <span style={{"fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.3"}}>
                              {T(v," current.model ")}
                            </span>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                              {"sample"}
                            </span>
                          </div>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.5","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                            {T(v," current.identity ")}
                          </span>
                          <span style={{"display":"inline-flex","alignItems":"center","gap":"7px","alignSelf":"flex-start","padding":"4px 9px","border":"1px solid var(--border-default)","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-muted)"}}>
                            <i className={"ph ph-arrow-fat-line-down"} style={{"fontSize":"12px"}} />
                            {T(v," current.marker ")}
                          </span>
                          <p style={{"margin":"0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," current.note ")}
                          </p>
                        </div>
                      </div>
                    </>) : null}
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"10px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"9px","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                          <i className={"ph ph-receipt"} style={{"fontSize":"16px","color":"var(--text-muted)"}} />
                          {"Cost if it is bought"}
                        </span>
                      </div>
                      <div style={{"padding":"12px 14px","display":"flex","flexDirection":"column","gap":"6px"}}>
                        <span style={{"display":"flex","alignItems":"baseline","gap":"8px","flexWrap":"wrap"}}>
                          <span style={{"fontSize":"var(--text-xl)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1","letterSpacing":"-.015em","fontVariantNumeric":"tabular-nums"}}>
                            {T(v," cost.figure ")}
                          </span>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                            {"sample"}
                          </span>
                        </span>
                        <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {T(v," cost.note ")}
                        </p>
                      </div>
                    </div>
                    {R(v," poolHit ") ? (<>
                      <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                        <div style={{"display":"flex","alignItems":"center","gap":"9px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                          <i className={"ph ph-package"} style={{"fontSize":"16px","color":"var(--text-muted)"}} />
                          <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                            {"Pool check, before finance"}
                          </span>
                          <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","padding":"3px 8px","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","background":"var(--surface-success-soft)"}}>
                            <span style={{"width":"6px","height":"6px","borderRadius":"50%","background":"var(--text-success)"}} />
                            {"Available"}
                          </span>
                        </div>
                        <div style={{"padding":"12px 14px","display":"flex","flexDirection":"column","gap":"9px","background":"var(--surface-success-soft)"}}>
                          <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","textWrap":"pretty"}}>
                            {T(v," pool.title ")}
                          </p>
                          <div style={{"padding":"11px 12px","background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"8px","display":"flex","flexDirection":"column","gap":"6px"}}>
                            <div style={{"display":"flex","alignItems":"center","gap":"7px","flexWrap":"wrap"}}>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.3"}}>
                                {T(v," pool.model ")}
                              </span>
                              <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                {"sample"}
                              </span>
                            </div>
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.5","fontVariantNumeric":"tabular-nums","textWrap":"pretty"}}>
                              {T(v," pool.identity ")}
                            </span>
                            <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","alignSelf":"flex-start","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)"}}>
                              <i className={"ph-fill ph-check-circle"} style={{"fontSize":"12px","color":"var(--text-success)"}} />
                              {T(v," pool.state ")}
                            </span>
                          </div>
                          <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," pool.rule ")}
                          </p>
                        </div>
                      </div>
                    </>) : null}
                    {R(v," poolMiss ") ? (<>
                      <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                        <div style={{"display":"flex","alignItems":"center","gap":"9px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                          <i className={"ph ph-package"} style={{"fontSize":"16px","color":"var(--text-muted)"}} />
                          <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)"}}>
                            {"Pool check, before finance"}
                          </span>
                          <span style={{"display":"inline-flex","alignItems":"center","gap":"6px","padding":"3px 8px","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"700","color":"var(--text-heading)","background":"var(--surface-inset)"}}>
                            <span style={{"width":"6px","height":"6px","borderRadius":"50%","background":"var(--text-muted)"}} />
                            {"None available"}
                          </span>
                        </div>
                        <div style={{"padding":"12px 14px","display":"flex","flexDirection":"column","gap":"6px"}}>
                          <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","textWrap":"pretty"}}>
                            {T(v," pool.title ")}
                          </p>
                          <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," pool.rule ")}
                          </p>
                        </div>
                      </div>
                    </>) : null}
                    {R(v," budgetFlag ") ? (<>
                      <div style={{"display":"flex","gap":"10px","padding":"12px 13px","background":"var(--surface-danger-soft)","border":"1px solid var(--text-danger)","borderRadius":"10px"}}>
                        <i className={"ph-fill ph-warning-circle"} style={{"flex":"0 0 auto","fontSize":"17px","color":"var(--text-danger)","marginTop":"1px"}} />
                        <div style={{"display":"flex","flexDirection":"column","gap":"4px"}}>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-danger)","lineHeight":"1.35"}}>
                            {"Breaching the quarter line"}
                          </span>
                          <span style={{"display":"flex","alignItems":"baseline","gap":"6px","flexWrap":"wrap"}}>
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"var(--lh)","fontVariantNumeric":"tabular-nums"}}>
                              {T(v," budget.figure ")}
                            </span>
                            <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                              {"sample"}
                            </span>
                          </span>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," budget.body ")}
                          </span>
                        </div>
                      </div>
                    </>) : null}
                    <div style={{"display":"flex","flexDirection":"column","gap":"8px","padding":"12px 14px","background":"var(--surface-card)","border":"1px solid var(--border-default)","borderRadius":"10px"}}>
                      <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".06em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"What approving does"}
                      </span>
                      <p style={{"margin":"0","fontSize":"var(--text-md)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","textWrap":"pretty"}}>
                        {T(v," consequence ")}
                      </p>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {T(v," consequenceNote ")}
                      </p>
                    </div>
                    <button type={"button"} onClick={R(v," noop ")} style={{"alignSelf":"flex-start","minHeight":"44px","display":"inline-flex","alignItems":"center","gap":"7px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","cursor":"pointer","textDecoration":"underline","textDecorationColor":"var(--border-default)","textUnderlineOffset":"3px"}} className={"scp5 scp3"}>
                      <i className={"ph ph-arrow-square-out"} style={{"fontSize":"15px","color":"var(--text-muted)"}} />
                      {"Open the full request"}
                    </button>
                  </section>
                </>) : null}
                {R(v," settled ") ? (<>
                  <section style={{"display":"flex","flexDirection":"column","gap":"13px","animation":"ui-rise .2s ease both"}}>
                    <div style={S(Rs(v,["display:flex;flex-direction:column;gap:9px;padding:14px;border-radius:10px;background:"," settledBg ",";border:1px solid "," settledLine ",""]))}>
                      <i className={Rs(v,["ph-fill "," settledIcon ",""])} style={S(Rs(v,["font-size:30px;line-height:1;color:"," settledAccent ",""]))} />
                      <h2 style={{"margin":"0","fontSize":"var(--text-lg)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"var(--lh-tight)","letterSpacing":"-.01em","textWrap":"pretty"}}>
                        {T(v," settledTitle ")}
                      </h2>
                      <p style={{"margin":"0","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {T(v," settledBody ")}
                      </p>
                    </div>
                    <div style={{"background":"var(--surface-card)","border":"1px solid var(--border-subtle)","borderRadius":"10px","overflow":"hidden"}}>
                      <div style={{"padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)","fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".07em","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {T(v," settledListLabel ")}
                      </div>
                      {Arr(R(v," settledFacts ")).map((__it, __i) => { const v12 = { ...v, "f": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"12px","padding":"11px 14px","borderBottom":"1px solid var(--border-subtle)"}}>
                            <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"1.4"}}>
                              {T(v12," f.k ")}
                            </span>
                            <span style={{"display":"inline-flex","alignItems":"baseline","gap":"6px","textAlign":"right","flexWrap":"wrap","justifyContent":"flex-end"}}>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","lineHeight":"1.4","textWrap":"pretty"}}>
                                {T(v12," f.v ")}
                              </span>
                              {R(v12," f.sample ") ? (<>
                                <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                                  {"sample"}
                                </span>
                              </>) : null}
                            </span>
                          </div>
                        </React.Fragment>
                      ) })}
                      <p style={{"margin":"0","padding":"11px 14px","background":"var(--surface-sunken)","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        {T(v," settledTail ")}
                      </p>
                    </div>
                    <button type={"button"} onClick={R(v," noop ")} style={{"width":"100%","minHeight":"46px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--surface-card)","border":"1px solid var(--text-heading)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scp6 scp3"}>
                      <i className={"ph ph-arrow-square-out"} style={{"fontSize":"16px"}} />
                      {"Open the full request"}
                    </button>
                  </section>
                </>) : null}
                <div style={{"marginTop":"auto","display":"flex","flexDirection":"column","gap":"9px","paddingTop":"6px"}}>
                  <div style={{"border":"1px solid var(--border-subtle)","borderRadius":"10px","background":"var(--surface-card)","overflow":"hidden"}}>
                    <button type={"button"} onClick={R(v," toggleDefs ")} aria-expanded={R(v," defsOpen ")} style={{"display":"flex","alignItems":"center","gap":"10px","width":"100%","minHeight":"48px","padding":"13px 14px","textAlign":"left","cursor":"pointer"}} className={"scp2 scp7"}>
                      <i className={"ph ph-book-open-text"} style={{"flex":"0 0 auto","fontSize":"16px","color":"var(--text-faint)"}} />
                      <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)"}}>
                        {"Definitions and policy"}
                      </span>
                      <i className={Rs(v,["ph "," defsIcon ",""])} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-faint)"}} />
                    </button>
                    {R(v," defsOpen ") ? (<>
                      <div style={{"padding":"4px 14px 14px","borderTop":"1px solid var(--border-subtle)"}}>
                        {Arr(R(v," definitions ")).map((__it, __i) => { const v13 = { ...v, "d": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <div style={{"padding":"10px 0","borderBottom":"1px solid var(--border-subtle)","display":"flex","flexDirection":"column","gap":"3px"}}>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.35","textWrap":"pretty"}}>
                                {T(v13," d.k ")}
                              </span>
                              <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                                {T(v13," d.v ")}
                              </span>
                            </div>
                          </React.Fragment>
                        ) })}
                        <p style={{"margin":"12px 0 0","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"1.6","textWrap":"pretty"}}>
                          {"Sources. Requester, role, team, location and reporting line read from hrms. Pool state read from the asset register. The cost line reads the last vendor quote held against this model. Every figure on this screen is sample data for design review, so nothing here should be quoted as fact."}
                        </p>
                      </div>
                    </>) : null}
                  </div>
                  {R(v," reviewTools ") ? (<>
                    <div style={{"border":"1px dashed var(--border-default)","borderRadius":"10px","overflow":"hidden"}}>
                      <button type={"button"} onClick={R(v," toggleStates ")} aria-expanded={R(v," statesOpen ")} style={{"display":"flex","alignItems":"center","gap":"10px","width":"100%","minHeight":"44px","padding":"11px 14px","textAlign":"left","cursor":"pointer"}} className={"scp2"}>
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
                              <button type={"button"} onClick={R(v14," j.go ")} style={{"minHeight":"34px","padding":"0 11px","border":"1px solid var(--border-default)","borderRadius":"999px","fontSize":"var(--text-xs)","fontWeight":"600","color":"var(--text-muted)","background":"var(--surface-card)","cursor":"pointer"}} className={"scp8 scp3"}>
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
                  {R(v," sendFailed ") ? (<>
                    <div style={{"display":"flex","gap":"9px","padding":"11px 12px","background":"var(--surface-inset)","borderRadius":"8px"}}>
                      <i className={"ph ph-wifi-slash"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-heading)","marginTop":"2px"}} />
                      <span style={{"flex":"1","fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                        <span style={{"fontWeight":"700","color":"var(--text-heading)"}}>
                          {"Not sent."}
                        </span>
                        {" "}
                        {T(v," failBody ")}
                        {" Nothing was decided and nothing was lost. Try again when the wifi settles."}
                      </span>
                    </div>
                  </>) : null}
                  {R(v," rejectPicking ") ? (<>
                    <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
                      <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.35"}}>
                        {"Rejecting needs a reason. Pick one."}
                      </span>
                      <div role={"radiogroup"} aria-label={"Reason for rejecting"} style={{"display":"flex","flexWrap":"wrap","gap":"7px"}}>
                        {Arr(R(v," reasons ")).map((__it, __i) => { const v13 = { ...v, "r": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <button type={"button"} role={"radio"} aria-checked={R(v13," r.on ")} onClick={R(v13," r.pick ")} style={S(Rs(v13,["min-height:44px;padding:0 12px;border:1px solid var(--border-default);border-radius:999px;font-size:var(--text-sm);font-weight:600;cursor:pointer;border-color:"," r.line ",";background:"," r.bg ",";color:"," r.fg ",""]))} className={"scp9 scp3"}>
                              {T(v13," r.label ")}
                            </button>
                          </React.Fragment>
                        ) })}
                      </div>
                      {R(v," reasonBlocked ") ? (<>
                        <div style={{"display":"flex","gap":"8px"}}>
                          <i className={"ph ph-warning-circle"} style={{"flex":"0 0 auto","fontSize":"15px","color":"var(--text-heading)","marginTop":"2px"}} />
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            <span style={{"fontWeight":"700","color":"var(--text-heading)"}}>
                              {"Blocked without a reason."}
                            </span>
                            {" "}
                            {T(v," who.first ")}
                            {" reads this line, and IT reads it on the request. A rejection with no reason comes straight back to you as a question."}
                          </span>
                        </div>
                      </>) : null}
                      {R(v," reasonReady ") ? (<>
                        <button type={"button"} onClick={R(v," confirmReject ")} style={{"width":"100%","minHeight":"48px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--surface-card)","border":"1px solid var(--text-heading)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-heading)","cursor":"pointer"}} className={"scp2 scp3"}>
                          <i className={"ph ph-paper-plane-tilt"} style={{"fontSize":"16px"}} />
                          {"Send the rejection"}
                        </button>
                      </>) : null}
                      {R(v," reasonBlocked ") ? (<>
                        <button type={"button"} disabled={R(v," true ")} aria-disabled={"true"} style={{"width":"100%","minHeight":"48px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","background":"var(--surface-inset)","border":"1px solid var(--border-subtle)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-faint)","cursor":"not-allowed"}}>
                          {"Send the rejection"}
                        </button>
                      </>) : null}
                      <button type={"button"} onClick={R(v," cancelReject ")} style={{"width":"100%","minHeight":"44px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","borderRadius":"8px"}} className={"scpa scp3"}>
                        {"Go back to the decision"}
                      </button>
                    </div>
                  </>) : null}
                  {R(v," actionsLive ") ? (<>
                    <button type={"button"} onClick={R(v," approve ")} style={{"width":"100%","minHeight":"50px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"9px","background":"var(--accent)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-on-accent)","cursor":"pointer","transition":"filter .14s ease"}} className={"scpb scpc"}>
                      {T(v," approveLabel ")}
                      <i className={"ph ph-arrow-right"} style={{"fontSize":"16px"}} />
                    </button>
                    <button type={"button"} onClick={R(v," startReject ")} style={{"width":"100%","minHeight":"46px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"8px","border":"1px solid var(--border-default)","borderRadius":"8px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-heading)","cursor":"pointer"}} className={"scpd scp3"}>
                      {"Reject with a reason"}
                    </button>
                    <span style={{"textAlign":"center","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                      {T(v," footerHint ")}
                    </span>
                  </>) : null}
                  {R(v," inFlight ") ? (<>
                    <button type={"button"} disabled={R(v," true ")} aria-disabled={"true"} style={S(Rs(v,["width:100%;min-height:50px;display:inline-flex;align-items:center;justify-content:center;gap:9px;border-radius:8px;font-size:var(--text-md);font-weight:700;cursor:progress;background:"," flightBg ",";color:"," flightFg ",";border:1px solid "," flightLine ",""]))}>
                      <i className={"ph ph-circle-notch"} style={{"fontSize":"16px","animation":"ui-spin .9s linear infinite","display":"block"}} />
                      {T(v," busyWord ")}
                    </button>
                    <span style={{"textAlign":"center","fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                      {"Both controls are off until this lands, so the decision cannot go twice."}
                    </span>
                  </>) : null}
                  {R(v," sendFailed ") ? (<>
                    <button type={"button"} onClick={R(v," retry ")} style={{"width":"100%","minHeight":"50px","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"9px","background":"var(--accent)","borderRadius":"8px","fontSize":"var(--text-md)","fontWeight":"700","color":"var(--text-on-accent)","cursor":"pointer","transition":"filter .14s ease"}} className={"scpb scpc"}>
                      <i className={"ph ph-arrows-clockwise"} style={{"fontSize":"16px"}} />
                      {T(v," retryLabel ")}
                    </button>
                    <button type={"button"} onClick={R(v," backToDecision ")} style={{"width":"100%","minHeight":"44px","fontSize":"var(--text-sm)","fontWeight":"600","color":"var(--text-muted)","cursor":"pointer","borderRadius":"8px"}} className={"scpa scp3"}>
                      {"Back to the decision"}
                    </button>
                  </>) : null}
                  {R(v," decidedElsewhere ") ? (<>
                    <div style={{"display":"flex","gap":"10px","padding":"12px 13px","background":"var(--surface-inset)","border":"1px solid var(--border-default)","borderRadius":"8px"}}>
                      <i className={"ph ph-lock-simple"} style={{"flex":"0 0 auto","fontSize":"16px","color":"var(--text-heading)","marginTop":"1px"}} />
                      <div style={{"display":"flex","flexDirection":"column","gap":"4px"}}>
                        <span style={{"fontSize":"var(--text-sm)","fontWeight":"700","color":"var(--text-heading)","lineHeight":"1.35"}}>
                          {T(v," elsewhere.title ")}
                        </span>
                        <span style={{"display":"flex","alignItems":"baseline","gap":"6px","flexWrap":"wrap"}}>
                          <span style={{"fontSize":"var(--text-sm)","fontWeight":"400","color":"var(--text-muted)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                            {T(v," elsewhere.body ")}
                          </span>
                          <span style={{"fontSize":"var(--text-xs)","fontWeight":"700","letterSpacing":".05em","textTransform":"uppercase","color":"var(--text-faint)","border":"1px solid var(--border-default)","borderRadius":"3px","padding":"1px 4px"}}>
                            {"sample"}
                          </span>
                        </span>
                        <span style={{"fontSize":"var(--text-xs)","fontWeight":"400","color":"var(--text-faint)","lineHeight":"var(--lh)","textWrap":"pretty"}}>
                          {"No live buttons here. One record, one decision, so it cannot be approved a second time."}
                        </span>
                      </div>
                    </div>
                  </>) : null}
                </footer>
              </>) : null}
            </div>
          </div>
        </div>
      </div>
    )
  }

  WHO = {
    name: 'Sneha Kulkarni', first: 'Sneha', role: 'Data Analyst, Diagnostics',
    team: 'Bengaluru ServiceHub', location: 'Metro Central, Bengaluru'
  };
  SKU = { model: 'Windows laptop, i5', spec: '16 GB RAM \u00b7 512 GB SSD' };
  CURRENT = {
    model: 'Dell Latitude 3410',
    identity: 'SN OHL4471QX \u00b7 Bought 2019 \u00b7 8 GB RAM \u00b7 256 GB SSD',
    marker: 'Below the minimum spec bar',
    note: 'Windows 10 and 8 GB, so it reads below the bar on two counts. Being old is a fact here, not a breach.'
  };
  LOANER = {
    model: 'HP ProBook 450',
    identity: 'SN OHL8820HP \u00b7 Bought 2024 \u00b7 16 GB RAM \u00b7 512 GB SSD',
    state: 'Healthy, wiped, in the Bengaluru pool'
  };
  REASONS = ['The trigger does not hold', 'A pool device covers this', 'Wait for the next quarter'];

  state = {
    theme: 'light', surface: 'web', pool: 'hit', status: 'awaiting',
    reminded: false, empty: false, budget: false,
    rejectPicking: false, reason: null, touched: false, failKind: null,
    defsOpen: false, statesOpen: false
  };

  componentDidMount() {
    let t = null;
    try { t = localStorage.getItem('ui-s4-theme'); } catch (e) {}
    const p = this.props.poolBranch;
    this.setState({
      theme: t === 'dark' ? 'dark' : 'light',
      pool: p === 'Pool miss' ? 'miss' : 'hit',
      budget: !!this.props.showBudgetFlag
    });
  }
  componentWillUnmount() { clearTimeout(this._t); }

  latency() { return this.props.slowNetwork ? 2800 : 950; }

  toggleTheme = () => {
    const next = this.state.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('ui-s4-theme', next); } catch (e) {}
    this.setState({ theme: next });
  };

  send(kind) {
    clearTimeout(this._t);
    this.setState({ status: kind === 'approve' ? 'approving' : 'rejecting', rejectPicking: false, failKind: null });
    this._t = setTimeout(() => {
      if (this.props.failDecision) this.setState({ status: 'failed', failKind: kind });
      else this.setState({ status: kind === 'approve' ? 'approved' : 'rejected' });
    }, this.latency());
  }

  approve = () => this.send('approve');
  startReject = () => this.setState({ rejectPicking: true, touched: true, reason: null });
  cancelReject = () => this.setState({ rejectPicking: false, reason: null, touched: false });
  confirmReject = () => { if (this.state.reason) this.send('reject'); };
  retry = () => this.send(this.state.failKind || 'approve');
  backToDecision = () => this.setState({ status: 'awaiting', failKind: null, rejectPicking: false });

  jump = (patch) => () => {
    clearTimeout(this._t);
    this.setState(Object.assign({
      status: 'awaiting', rejectPicking: false, reason: null, touched: false,
      failKind: null, empty: false, reminded: false
    }, patch));
  };

  renderVals() {
    const st = this.state;
    const hit = st.pool === 'hit';
    const web = st.surface === 'web' && !st.empty;
    const slack = st.surface === 'slack' && !st.empty;
    const settled = st.status === 'approved' || st.status === 'rejected';
    const decided = st.status === 'elsewhere';
    const flight = st.status === 'approving' || st.status === 'rejecting';
    const chip = (on) => on
      ? { line: 'var(--text-heading)', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' }
      : { line: 'var(--border-default)', bg: 'transparent', fg: 'var(--text-muted)' };
    const tab = (on) => ({
      weight: on ? '700' : '600',
      fg: on ? 'var(--text-heading)' : 'var(--text-faint)',
      edge: on ? 'var(--text-heading)' : 'transparent'
    });
    const w = tab(st.surface === 'web'), s = tab(st.surface === 'slack');

    const consequence = hit
      ? 'Approving assigns the loaner and logs the movement. Nothing is bought.'
      : 'Approving sends this to finance. FinanceLead approves the spend.';
    const consequenceNote = hit
      ? 'A unit leaves the Bengaluru pool the moment you approve, and the movement log records it against your name. No money moves and finance is not asked.'
      : 'You are approving the need, not the spend. The pool was checked first and had nothing, so finance is the next step and FinanceLead decides the money.';

    const statusMap = {
      awaiting: { word: st.reminded ? 'Reminded' : 'Awaiting you', icon: st.reminded ? 'ph-bell-ringing' : 'ph-hourglass-medium', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' },
      approving: { word: 'Sending', icon: 'ph-circle-notch', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' },
      rejecting: { word: 'Sending', icon: 'ph-circle-notch', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' },
      approved: { word: 'Approved', icon: 'ph-check-circle', bg: 'var(--surface-success-soft)', fg: 'var(--text-heading)' },
      rejected: { word: 'Rejected', icon: 'ph-x-circle', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' },
      elsewhere: { word: 'Already decided', icon: 'ph-lock-simple', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' },
      failed: { word: 'Not sent', icon: 'ph-wifi-slash', bg: 'var(--surface-inset)', fg: 'var(--text-heading)' }
    };
    const stat = st.empty ? { word: 'Nothing waiting', icon: 'ph-check-circle', bg: 'var(--surface-success-soft)', fg: 'var(--text-heading)' } : statusMap[st.status];

    const settledApproved = st.status === 'approved';
    const settledFacts = settledApproved
      ? (hit
        ? [
          { k: 'What moved', v: 'HP ProBook 450, SN OHL8820HP', sample: true },
          { k: 'Out of', v: 'The Bengaluru loaner pool' },
          { k: 'Logged against', v: 'Ravi Teja, today 09:12', sample: true },
          { k: 'Money', v: 'Nothing bought' }
        ]
        : [
          { k: 'Now with', v: 'Finance, FinanceLead' },
          { k: 'Approved by you', v: 'Today 09:12', sample: true },
          { k: 'Cost on the request', v: '58,400 rupees', sample: true },
          { k: 'Still to decide', v: 'The spend, not the need' }
        ])
      : [
        { k: 'Reason given', v: st.reason || 'The trigger does not hold' },
        { k: 'Rejected by you', v: 'Today 09:12', sample: true },
        { k: 'Money', v: 'Nothing bought' }
      ];

    return {
      theme: st.theme, isDark: st.theme === 'dark', isLight: st.theme !== 'dark',
      themeIcon: st.theme === 'dark' ? 'ph-sun' : 'ph-moon-stars',
      themeLabel: st.theme === 'dark' ? 'Switch to light' : 'Switch to dark',
      toggleTheme: this.toggleTheme,
      noop: () => {},

      recordLine: st.empty ? 'Your team, nothing open' : 'One request from ' + this.WHO.first + ', open on both surfaces',
      statusWord: stat.word, statusIcon: stat.icon, statusBg: stat.bg, statusFg: stat.fg,

      showWeb: () => this.setState({ surface: 'web', rejectPicking: false }),
      showSlack: () => this.setState({ surface: 'slack', rejectPicking: false }),
      webSel: st.surface === 'web' ? 'true' : 'false', slackSel: st.surface === 'slack' ? 'true' : 'false',
      webWeight: w.weight, webFg: w.fg, webEdge: w.edge,
      slackWeight: s.weight, slackFg: s.fg, slackEdge: s.edge,

      isWeb: web, isSlack: slack, isEmpty: st.empty,
      sameRecord: !st.empty,
      sameRecordTail: decided
        ? 'This one was decided on the other surface, so both are read only now.'
        : 'The Slack card and this view are the same request, not two copies of it.',
      reminded: st.reminded && st.status === 'awaiting' && !st.empty,

      who: this.WHO, sku: this.SKU,
      hasCurrent: true, current: this.CURRENT,
      why: {
        code: '10', alias: 'EOL',
        test: 'Windows 10, Intel Mac, or 5 years old.',
        evidence: 'Their machine reads 2019 and Windows 10, so the trigger holds on the record without anyone being asked.'
      },
      cost: {
        figure: '58,400 rupees',
        note: hit
          ? 'This is what a purchase would have cost. The pool covers it, so this figure is context only.'
          : 'No price is proven in this product yet, so treat this as sample. Finance works from the real quote.'
      },
      poolHit: hit, poolMiss: !hit,
      pool: hit
        ? { title: 'A healthy loaner is free in Bengaluru.', model: this.LOANER.model, identity: this.LOANER.identity, state: this.LOANER.state, rule: 'Policy assigns a free unit before it buys one, and the check runs before finance is ever asked.' }
        : { title: 'Nothing free in Bengaluru on this model.', rule: 'The pool was checked before finance so a spare unit could not have covered this. It could not, so the next step is the spend decision.' },

      budgetFlag: st.budget && !settled && !decided,
      budget: {
        figure: '4th purchase this quarter against a line of 3',
        body: 'This request takes the quarter past its line. Approving it still only approves the need. Finance sees this flag on the same record.'
      },

      consequence, consequenceNote,

      dmTitle: st.reminded ? 'Still waiting on your decision, ' + this.WHO.first + '\u2019s request' : this.WHO.first + ' needs a decision from you',
      dmSub: 'Direct message from the asset register. Approve or reject here, or open it on the web.',
      dmBlocks: [
        { k: 'Who is asking', v: this.WHO.name + ', ' + this.WHO.role + ', ' + this.WHO.team, note: 'Reports to you. Read from hrms.' },
        { k: 'What resolves for them', v: this.SKU.model + ', ' + this.SKU.spec, sample: true, note: 'Their role resolves the model. The request did not choose it.' },
        { k: 'Why', v: '10 EOL. Windows 10, Intel Mac, or 5 years old.', note: 'Their machine reads 2019 and Windows 10.' },
        { k: 'Cost if bought', v: '58,400 rupees', sample: true },
        { k: 'Pool check', v: hit ? 'Available. A healthy loaner is free in Bengaluru.' : 'None available. Nothing free in Bengaluru on this model.' },
        st.reminded ? { k: 'Waiting', v: '3 days', sample: true, note: 'Nudged on this same message. No second request was raised.' } : null
      ].filter(Boolean),
      dmLive: st.status === 'awaiting',
      dmBusy: flight,
      dmInert: settled || decided || st.status === 'failed',
      inertWord: st.status === 'failed' ? 'Not sent.' : settledApproved ? 'Approved.' : st.status === 'rejected' ? 'Rejected.' : 'Settled.',
      inertBody: st.status === 'failed'
        ? 'The decision did not leave this card. Nothing was decided and nothing was lost. Open it again to retry.'
        : 'This card is read only now, because the record was decided. The other surface shows the same outcome.',
      busyWord: st.status === 'rejecting' ? 'Sending the rejection' : 'Sending the approval',

      settled, settledTitle: settledApproved
        ? (hit ? 'Loaner assigned and logged' : 'Approved, now with finance')
        : 'Rejected, and ' + this.WHO.first + ' has been told',
      settledBody: settledApproved
        ? (hit
          ? 'A unit left the Bengaluru pool and the movement log carries it against your name. Nothing was bought and finance was not asked.'
          : 'You approved the need. FinanceLead approves the spend, and nothing is bought until she does.')
        : 'No purchase was raised and no unit moved. The reason you picked travels with the request so nobody has to ask why.',
      settledBg: settledApproved ? 'var(--surface-success-soft)' : 'var(--surface-inset)',
      settledLine: settledApproved ? 'var(--text-success)' : 'var(--border-default)',
      settledIcon: settledApproved ? 'ph-check-circle' : 'ph-x-circle',
      settledAccent: settledApproved ? 'var(--text-success)' : 'var(--text-muted)',
      settledListLabel: settledApproved ? 'What actually happened' : 'What was recorded',
      settledFacts,
      settledTail: settledApproved
        ? (hit
          ? this.WHO.first + ' collects it from the IT desk and the return date sits on the record. The Slack card is read only now.'
          : this.WHO.first + ' hears in Slack when finance decides. The Slack card is read only now.')
        : this.WHO.first + ' hears in Slack, with your reason on it. IT sees the same reason on the request. The Slack card is read only now.',

      showFooter: !st.empty && !settled,
      actionsLive: st.status === 'awaiting' && !st.rejectPicking && st.surface === 'web',
      approveLabel: hit ? 'Approve and assign the loaner' : 'Approve and send to finance',
      footerHint: hit
        ? 'Rejecting is a normal outcome. It is not a breach and it is not urgent.'
        : 'Approving the need is not approving the spend. Finance still decides the money.',
      inFlight: flight && st.surface === 'web',
      flightBg: st.status === 'rejecting' ? 'var(--surface-inset)' : 'var(--accent)',
      flightFg: st.status === 'rejecting' ? 'var(--text-faint)' : 'var(--text-on-accent)',
      flightLine: st.status === 'rejecting' ? 'var(--border-subtle)' : 'var(--accent)',

      rejectPicking: st.rejectPicking && st.status === 'awaiting',
      reasons: this.REASONS.map(label => Object.assign({
        label, on: st.reason === label ? 'true' : 'false',
        pick: () => this.setState({ reason: label })
      }, chip(st.reason === label))),
      reasonReady: !!st.reason, reasonBlocked: !st.reason,
      startReject: this.startReject, cancelReject: this.cancelReject,
      confirmReject: this.confirmReject, approve: this.approve,

      sendFailed: st.status === 'failed',
      failBody: st.failKind === 'reject'
        ? 'The rejection did not reach the record.'
        : 'The approval did not reach the record.',
      retryLabel: st.failKind === 'reject' ? 'Send the rejection again' : 'Send the approval again',
      retry: this.retry, backToDecision: this.backToDecision,

      decidedElsewhere: decided,
      elsewhere: {
        title: 'Decided in Slack, 09:12 today',
        body: 'Ravi Teja approved this on the Slack card, so this view is read only.'
      },

      emptyHow: [
        'Someone on your team submits a request and picks one of the five triggers.',
        'The pool is checked first, so a spare unit is offered before any purchase is raised.',
        'Only then does it reach you, as a direct message and here, as the same record.'
      ],

      definitions: [
        { k: 'Pool hit', v: 'A healthy unit or a free seat already exists in the requester\u2019s city. Approving assigns it and logs the movement. Nothing is bought.' },
        { k: 'Pool miss', v: 'The pool is empty. Approving approves the need and sends the request to finance, where the spend is decided.' },
        { k: 'Trigger', v: 'One of five fixed reasons. 10 EOL, 20 Died, 30 New joiner, 40 Role change, 50 Outgrown. There is no sixth, and only the trigger on this request is shown.' },
        { k: 'Role resolves the model', v: 'The model comes from the requester\u2019s role in policy, not from what they asked for. Nobody can change it on this screen.' },
        { k: 'Asset identity line', v: 'Serial, purchase year, RAM, storage. In that order, wherever a machine appears, so a row on screen matches the object in someone\u2019s hand.' },
        { k: 'Below the minimum spec bar', v: 'Core i3, 8 GB, Windows 10, or an Intel Mac. Marked in grey with its words, because being old is a fact and not a breach.' },
        { k: 'Movement log', v: 'The append only record of what moved, when, and who caused it. A pool assignment writes to it the moment you approve.' },
        { k: 'The quarter line', v: 'The purchase count the quarter was planned around. A request past it carries the breach flag in red, and finance sees the same flag.' },
        { k: 'Where approvals live', v: 'A direct message, because the card names a person and a cost. Never a channel post, and never a second record.' },
        { k: 'Sample data', v: 'Every name, figure and time on this screen is placeholder for design review. Nothing here is a proven number.' }
      ],
      defsOpen: st.defsOpen, defsIcon: st.defsOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleDefs: () => this.setState({ defsOpen: !st.defsOpen }),

      reviewTools: this.props.showReviewTools !== false,
      statesOpen: st.statesOpen, statesIcon: st.statesOpen ? 'ph-caret-up' : 'ph-caret-down',
      toggleStates: () => this.setState({ statesOpen: !st.statesOpen }),
      stateJumps: [
        { label: 'Awaiting, pool hit', go: this.jump({ surface: 'web', pool: 'hit' }) },
        { label: 'Awaiting, pool miss', go: this.jump({ surface: 'web', pool: 'miss' }) },
        { label: 'Reject reason missing', go: this.jump({ surface: 'web', rejectPicking: true, touched: true }) },
        { label: 'Approve in flight', go: this.jump({ surface: 'web', status: 'approving' }) },
        { label: 'Reject in flight', go: this.jump({ surface: 'web', status: 'rejecting', reason: this.REASONS[0] }) },
        { label: 'Approved, pool hit', go: this.jump({ surface: 'web', pool: 'hit', status: 'approved' }) },
        { label: 'Approved, pool miss', go: this.jump({ surface: 'web', pool: 'miss', status: 'approved' }) },
        { label: 'Rejected', go: this.jump({ surface: 'web', status: 'rejected', reason: this.REASONS[0] }) },
        { label: 'Decided elsewhere', go: this.jump({ surface: 'web', status: 'elsewhere' }) },
        { label: 'Send failed', go: this.jump({ surface: 'web', status: 'failed', failKind: 'approve' }) },
        { label: 'Reminded', go: this.jump({ surface: 'web', reminded: true }) },
        { label: 'The Slack DM', go: this.jump({ surface: 'slack' }) },
        { label: 'Slack card, inert', go: this.jump({ surface: 'slack', status: 'elsewhere' }) },
        { label: 'Quarter line breached', go: this.jump({ surface: 'web', pool: 'miss', budget: true }) },
        { label: 'Nothing waiting', go: this.jump({ empty: true, surface: 'web' }) }
      ]
    };
  }
}

export default S4ApproveOrReject
