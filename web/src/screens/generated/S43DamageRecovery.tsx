// GENERATED from "S43 Damage Recovery.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S43 Damage Recovery"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Accordion, Alert, Logo, ThemeToggle
import './S43DamageRecovery.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "deductionRoute": "Salary instalments",
  "instalmentMonths": 4
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":390,"height":1400}

class S43DamageRecovery extends DCLogic {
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
          <div style={{"width":"390px","margin":"0 auto","minHeight":"100vh","background":"var(--surface-page)","font":"var(--type-body)","color":"var(--text-body)","display":"flex","flexDirection":"column"}}>
            {"\n\n  "}
            <header style={{"height":"64px","padding":"0 var(--space-lg)","display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-card)"}}>
              {"\n    "}
              <div className="sc-host-x" style={{ display: "contents" }}>
                <__DS.Logo tone={R(v," logoTone ")} height={"26"} />
              </div>
              {"\n    "}
              <div className="sc-host-x" style={{ display: "contents" }}>
                <__DS.ThemeToggle compact={R(v," true ")} />
              </div>
              {"\n  "}
            </header>
            {"\n\n  "}
            <main style={{"padding":"var(--space-lg) var(--space-lg) var(--space-4xl)","display":"flex","flexDirection":"column","gap":"var(--space-xl)"}}>
              {"\n\n    "}
              <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                {"\n      "}
                <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                  {"Damage recovery, case DR-2026-0071"}
                </span>
                {"\n      "}
                <h1 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0","textWrap":"pretty"}}>
                  {"A cost recovery has been proposed on a device issued to you. It needs your decision."}
                </h1>
                {"\n      "}
                <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                  {"Ananya Krishnan, Lab operations, Bengaluru Westside. Signed in with SSO OAuth. Slice: this one case, yours only. As at 23 August 2026, 11:20 IST."}
                </p>
                {"\n      "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.Alert tone={"info"} title={"Nothing on this screen deducts anything"}>
                    {"\n        "}
                    <span>
                      {"This product records your decision as evidence and hands a list to payroll. Payroll decides and confirms. No amount moves because of anything you tap here, and nothing is taken before you have answered."}
                    </span>
                    {"\n      "}
                  </__DS.Alert>
                </div>
                {"\n    "}
              </section>
              {"\n\n    "}
              <section className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                {"\n      "}
                <div>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                    {"1. What happened"}
                  </span>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                    {"Screen cracked, reported at drop off"}
                  </h2>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Asset"}
                    </span>
                    <span style={{"color":"var(--text-heading)","textAlign":"right"}}>
                      {"MacBook Air M2, 13 inch"}
                      <span style={{"display":"block","fontVariantNumeric":"tabular-nums","color":"var(--text-body)"}}>
                        {"Tag ORG-BLR-14907, serial C0000000000"}
                      </span>
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Issued to you on"}
                    </span>
                    <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                      {"04 February 2026"}
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Damage reported on"}
                    </span>
                    <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                      {"11 August 2026, by you"}
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Custody now"}
                    </span>
                    <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                      {"0150 In repair"}
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Repair lifecycle, flow 03"}
                    </span>
                    <span style={{"color":"var(--text-heading)","textAlign":"right"}}>
                      {"Quote received"}
                      <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Stored code NEEDS_LIVE_WIRE. The flow 03 integers are set in the LLD."}
                      </span>
                    </span>
                  </div>
                  {"\n      "}
                </div>
                {"\n      "}
                <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)"}}>
                  {"What the inspection found, in the technician's words: the display panel is cracked from the lower left corner across the width, the lid closes flat, the chassis shows a matching corner impact mark. Inspected at Bengaluru Westside by Naveen Kulkarni on 12 August 2026."}
                </p>
                {"\n      "}
                <p className={"ui-card__foot"}>
                  {"Source: your custody record, the inspection note, and the movement row that moved this asset out of 0120 Issued to person on 11 August 2026. "}
                  <a href={"#"}>
                    {"Open the inspection note"}
                  </a>
                </p>
                {"\n    "}
              </section>
              {"\n\n    "}
              <section className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                {"\n      "}
                <div>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                    {"2. What it costs, and how the number was reached"}
                  </span>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                    {"A vendor quote, not an estimate and not a round figure"}
                  </h2>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Repair quote, display panel"}
                    </span>
                    <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums","fontWeight":"600"}}>
                      {"₹41,300"}
                    </span>
                  </div>
                  {"\n        "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                    {"Quoted by Sysnet Services, Bengaluru, on 14 August 2026. Quote QT-2026-0912, part and labour, GST included. Stored as 4130000 paise. "}
                    <a href={"#"}>
                      {"Open the quote"}
                    </a>
                  </p>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"The two figures this is not"}
                  </span>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Purchase cost, February 2026"}
                    </span>
                    <span style={{"color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                      {"₹94,900"}
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Book value today, after depreciation"}
                    </span>
                    <span style={{"color":"var(--text-body)","fontVariantNumeric":"tabular-nums"}}>
                      {"₹79,100"}
                    </span>
                  </div>
                  {"\n        "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                    {"Purchase cost and book value are separate figures and are never added together or swapped for one another. Neither is the recovery basis here: the device is repairable, so the basis is the repair quote. Replacement cost would only apply to a device that cannot be repaired or was not recovered at all."}
                  </p>
                  {"\n      "}
                </div>
                {"\n      "}
                <p className={"ui-card__foot"}>
                  {"Source: purchase order PO-2026-0188, the depreciation schedule on this asset, and quote QT-2026-0912. As at 23 August 2026, 11:20 IST. "}
                  <a href={"#"}>
                    {"See how book value is derived"}
                  </a>
                </p>
                {"\n    "}
              </section>
              {"\n\n    "}
              <section className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                {"\n      "}
                <div>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                    {"3. What cover paid, and what remains"}
                  </span>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                    {"Recovery is only the residue"}
                  </h2>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Repair quote"}
                    </span>
                    <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                      {"₹41,300"}
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Less, manufacturer warranty"}
                    </span>
                    <span style={{"color":"var(--text-body)","fontVariantNumeric":"tabular-nums","textAlign":"right"}}>
                      {"₹0"}
                      <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"In warranty until 03 February 2029. Accidental damage is outside its terms, so nothing is claimable."}
                      </span>
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Less, asset insurance settled"}
                    </span>
                    <span style={{"color":"var(--text-success)","fontVariantNumeric":"tabular-nums","textAlign":"right","fontWeight":"600"}}>
                      {"₹26,500"}
                      <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                        {"Settled and received. Policy INS-ORG-2026-04, claim CLM-2026-0338, accidental damage cover with an excess."}
                      </span>
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","alignItems":"flex-start","borderTop":"2px solid var(--border-default)","paddingTop":"var(--space-md)"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Remains, and this is the whole of what is proposed"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-h3)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                      {"₹14,800"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                    {"₹41,300 quote, less ₹0 warranty, less ₹26,500 insurance, equals ₹14,800. Stored as 1480000 paise. Cover carried 64.2 percent (₹26,500 of ₹41,300). Green marks the amount confirmed received, which is a checked fact."}
                  </p>
                  {"\n      "}
                </div>
                {"\n      "}
                <p className={"ui-card__foot"}>
                  {"Source: quote QT-2026-0912, warranty period record on this asset, insurance settlement advice dated 19 August 2026. "}
                  <a href={"#"}>
                    {"Open the settlement advice"}
                  </a>
                </p>
                {"\n    "}
              </section>
              {"\n\n    "}
              <section className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                {"\n      "}
                <div>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                    {"4. Who decided it was recoverable from you"}
                  </span>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                    {"Negligence or fair wear is a judgement, and it carries a name"}
                  </h2>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Decided by"}
                    </span>
                    <span style={{"color":"var(--text-heading)","textAlign":"right"}}>
                      {"Kavya Raghunathan"}
                      <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"IT operations manager, Bengaluru"}
                      </span>
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Decided on"}
                    </span>
                    <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                      {"20 August 2026, 16:05 IST"}
                    </span>
                  </div>
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    <span style={{"color":"var(--text-muted)"}}>
                      {"Finding"}
                    </span>
                    <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                      {"Outside fair wear"}
                    </span>
                  </div>
                  {"\n      "}
                </div>
                {"\n      "}
                <blockquote style={{"margin":"0","padding":"var(--space-md)","background":"var(--surface-inset)","borderRadius":"var(--radius-md)","font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                  {"\"A corner impact with a cracked panel is not wear from ordinary use, and the device was carried without the issued sleeve. I have read the inspection note and the technician's photographs. I hold the residue after insurance to be recoverable, at the quoted amount and no more.\""}
                </blockquote>
                {"\n      "}
                <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                  {"A recovery proposal is a judgement, not an automatic consequence. If you read the same facts differently, that is what the disagreement path below is for, and it is not a lesser answer."}
                </p>
                {"\n      "}
                <p className={"ui-card__foot"}>
                  {"Source: the recorded decision row on case DR-2026-0071, appended 20 August 2026. It is not edited: a change of view is a superseding decision row. "}
                  <a href={"#"}>
                    {"Open the decision row"}
                  </a>
                </p>
                {"\n    "}
              </section>
              {"\n\n    "}
              <section className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                {"\n      "}
                <div>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                    {"5. The proposed route"}
                  </span>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                    {T(v," routeHeading ")}
                  </h2>
                  {"\n      "}
                </div>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                  {"\n        "}
                  {Arr(R(v," schedule ")).map((__it, __i) => { const v10 = { ...v, "row": __it, $index: __i }; return (
                    <React.Fragment key={__i}>
                      {"\n          "}
                      <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)","borderBottom":"1px solid var(--border-subtle)","paddingBottom":"var(--space-sm)"}}>
                        {"\n            "}
                        <span style={{"color":"var(--text-body)"}}>
                          {T(v10," row.when ")}
                        </span>
                        {"\n            "}
                        <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                          {T(v10," row.amount ")}
                        </span>
                        {"\n          "}
                      </div>
                      {"\n        "}
                    </React.Fragment>
                  ) })}
                  {"\n        "}
                  <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-body-sm)"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Total proposed"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                      {"₹14,800"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n        "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                    {T(v," routeNote ")}
                    {" No interest, no fee, and no amount beyond ₹14,800 is proposed on this case. Each line is a proposal to payroll, not a scheduled transaction."}
                  </p>
                  {"\n      "}
                </div>
                {"\n      "}
                <p className={"ui-card__foot"}>
                  {"Source: the recovery route recorded on case DR-2026-0071. Dates are payroll cycle dates and payroll confirms each one. "}
                  <a href={"#"}>
                    {"Open the case record"}
                  </a>
                </p>
                {"\n    "}
              </section>
              {"\n\n    "}
              <section className={"ui-card"} style={{"gap":"var(--space-lg)","borderColor":"var(--border-strong)"}}>
                {"\n      "}
                <div>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                    {"6. Your decision"}
                  </span>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                    {"Both answers are recorded the same way, and either one stops the case here until it is acted on"}
                  </h2>
                  {"\n      "}
                </div>
                {"\n\n      "}
                {R(v," undecided ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                    {"\n          "}
                    <div style={{"padding":"var(--space-md)","background":"var(--surface-inset)","borderRadius":"var(--radius-md)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                        {"Exactly what you would be agreeing to"}
                      </span>
                      {"\n            "}
                      <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                        {T(v," consentSentence ")}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <button type={"button"} className={"ui-btn ui-btn--primary"} onClick={R(v," pickAgree ")} style={{"width":"100%","minHeight":"48px","justifyContent":"center"}}>
                        {"I agree to this recovery"}
                      </button>
                      {"\n            "}
                      <button type={"button"} className={"ui-btn ui-btn--secondary"} onClick={R(v," pickDispute ")} style={{"width":"100%","minHeight":"48px","justifyContent":"center","borderColor":"var(--border-strong)","color":"var(--text-heading)"}}>
                        {"I do not agree"}
                      </button>
                      {"\n            "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                        {"Disagreeing raises a dispute with HR and holds the case in a disputed state. Nothing is sent to payroll while a case is disputed. You do not need a reason to refuse, though one sentence helps HR pick it up faster."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," agreeing ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <span className={"ui-badge"} style={{"alignSelf":"flex-start","color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                      {"Confirm before it is recorded"}
                    </span>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {T(v," consentSentence ")}
                    </p>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"Recording this adds a dated consent row in your name. It puts this case on the next list handed to payroll. It does not itself deduct anything, and you can raise a dispute with HR after consenting."}
                    </p>
                    {"\n          "}
                    <div className={"ui-field"}>
                      {"\n            "}
                      <label className={"ui-field__label"} htmlFor={"s43-note"}>
                        {"Anything you want on the record, optional"}
                      </label>
                      {"\n            "}
                      <textarea id={"s43-note"} className={"ui-input"} rows={"2"} value={(R(v," note ")) ?? ''} onChange={R(v," onNote ")} placeholder={"One sentence, in your words."} />
                      {"\n            "}
                      <span className={"ui-field__hint"}>
                        {"Your name, role, the asset, the amounts and today's date are already on the case and are not asked for again."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <button type={"button"} className={"ui-btn ui-btn--primary"} onClick={R(v," recordConsent ")} style={{"width":"100%","minHeight":"48px","justifyContent":"center"}}>
                        {"Record my consent, dated today"}
                      </button>
                      {"\n            "}
                      <button type={"button"} className={"ui-btn ui-btn--ghost"} onClick={R(v," back ")} style={{"width":"100%","minHeight":"44px","justifyContent":"center"}}>
                        {"Back to both answers"}
                      </button>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," disputing ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <span className={"ui-badge"} style={{"alignSelf":"flex-start","color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                      {"Confirm before it is recorded"}
                    </span>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"You are refusing the proposed recovery of ₹14,800 on case DR-2026-0071. The case moves to a disputed state, HR takes it up with you, and no list goes to payroll while it sits there. Refusing is a recorded answer, not a mark against you."}
                    </p>
                    {"\n          "}
                    <div className={"ui-field"}>
                      {"\n            "}
                      <label className={"ui-field__label"} htmlFor={"s43-reason"}>
                        {"What you disagree with, in one sentence, optional"}
                      </label>
                      {"\n            "}
                      <textarea id={"s43-reason"} className={"ui-input"} rows={"3"} value={(R(v," note ")) ?? ''} onChange={R(v," onNote ")} placeholder={"For example, what happened, or whether the finding matches it."} />
                      {"\n            "}
                      <span className={"ui-field__hint"}>
                        {"Everything else is already known: the case, the asset, the quote, the settlement, the decision and who you are."}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <button type={"button"} className={"ui-btn ui-btn--primary"} onClick={R(v," recordDispute ")} style={{"width":"100%","minHeight":"48px","justifyContent":"center"}}>
                        {"Raise this as a dispute with HR"}
                      </button>
                      {"\n            "}
                      <button type={"button"} className={"ui-btn ui-btn--ghost"} onClick={R(v," back ")} style={{"width":"100%","minHeight":"44px","justifyContent":"center"}}>
                        {"Back to both answers"}
                      </button>
                      {"\n          "}
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," consented ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Alert tone={"success"} title={"Consent recorded"}>
                        {"\n            "}
                        <span>
                          {"Recorded in your name on 23 August 2026 at 11:20 IST on case DR-2026-0071. A copy has gone to your email. This case joins the next list handed to payroll. Nothing has been deducted, and payroll will confirm each cycle."}
                        </span>
                        {"\n          "}
                      </__DS.Alert>
                    </div>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"If you change your mind, you can still raise a dispute with HR. The consent row stays on the case, because nothing here is edited or removed: a change of mind is a new row."}
                    </p>
                    {"\n          "}
                    <button type={"button"} className={"ui-btn ui-btn--secondary"} onClick={R(v," pickDispute ")} style={{"width":"100%","minHeight":"44px","justifyContent":"center","borderColor":"var(--border-strong)","color":"var(--text-heading)"}}>
                      {"I have changed my mind, raise a dispute"}
                    </button>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n\n      "}
                {R(v," disputed ") ? (<>
                  {"\n        "}
                  <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div style={{"padding":"var(--space-md)","background":"var(--surface-inset)","borderRadius":"var(--radius-md)","display":"flex","gap":"var(--space-sm)","alignItems":"flex-start"}}>
                      {"\n            "}
                      <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)","marginTop":"1px"}}>
                        {"pause_circle"}
                      </span>
                      {"\n            "}
                      <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                        {"\n              "}
                        <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                          {"Disputed, and with HR"}
                        </span>
                        {"\n              "}
                        <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                          {"Recorded in your name on 23 August 2026 at 11:20 IST on case DR-2026-0071. Meera Subramanian, HR business partner, Bengaluru, has it. No list goes to payroll while this case is disputed. There is no due date on this yet, because HR has not scheduled it."}
                        </span>
                        {"\n            "}
                      </span>
                      {"\n          "}
                    </div>
                    {"\n          "}
                    <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                      {"A disputed case is the system working as intended, so it is not marked as a fault anywhere in this product. It is grey with its word, like anything that is waiting on a person."}
                    </p>
                    {"\n          "}
                    <button type={"button"} className={"ui-btn ui-btn--ghost"} onClick={R(v," back ")} style={{"width":"100%","minHeight":"44px","justifyContent":"center"}}>
                      {"Back to both answers"}
                    </button>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </>) : null}
                {"\n    "}
              </section>
              {"\n\n    "}
              <section className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                {"\n      "}
                <div>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                    {"Where this case stands"}
                  </span>
                  {"\n        "}
                  <h2 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                    {T(v," statusHeading ")}
                  </h2>
                  {"\n      "}
                </div>
                {"\n      "}
                <ol style={{"listStyle":"none","margin":"0","padding":"0","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                  {"\n        "}
                  {Arr(R(v," steps ")).map((__it, __i) => { const v10 = { ...v, "step": __it, $index: __i }; return (
                    <React.Fragment key={__i}>
                      {"\n          "}
                      <li style={{"display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                        {"\n            "}
                        <span className={"ui-icon"} aria-hidden={"true"} style={S(Rs(v10,["font-size: 18px; color: "," step.tint ","; margin-top: 1px;"]))}>
                          {T(v10," step.icon ")}
                        </span>
                        {"\n            "}
                        <span style={{"display":"flex","flexDirection":"column","gap":"2px","flex":"1"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {T(v10," step.name ")}
                          </span>
                          {"\n              "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                            {T(v10," step.detail ")}
                          </span>
                          {"\n            "}
                        </span>
                        {"\n            "}
                        <span style={S(Rs(v10,["font: var(--type-caption); color: "," step.tint ","; white-space: nowrap;"]))}>
                          {T(v10," step.word ")}
                        </span>
                        {"\n          "}
                      </li>
                      {"\n        "}
                    </React.Fragment>
                  ) })}
                  {"\n      "}
                </ol>
                {"\n      "}
                <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                  {"\n        "}
                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"18px","color":"var(--text-muted)","marginTop":"1px"}}>
                    {"block"}
                  </span>
                  {"\n        "}
                  <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                    {"\n          "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Written off, a separate end"}
                    </span>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                      {"A case the company absorbs, recovering nothing. It ends here and is never folded into closed, because closed means a recovery ran to its end and written off means it never ran. Not this case: it has not been written off."}
                    </span>
                    {"\n        "}
                  </span>
                  {"\n        "}
                  <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","whiteSpace":"nowrap"}}>
                    {"Not this case"}
                  </span>
                  {"\n      "}
                </div>
                {"\n      "}
                <p className={"ui-card__foot"}>
                  {"Steps that have not happened carry no date and no amount, because there is nothing yet to report. Source: the case's own append only row history. As at 23 August 2026, 11:20 IST."}
                </p>
                {"\n    "}
              </section>
              {"\n\n    "}
              <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                {"\n      "}
                <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                  {"Nobody should learn about a deduction from a payslip. If any figure or any finding on this page does not match what you know, say so before you answer: that is what disagreeing is for."}
                </p>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                  {"\n        "}
                  <a href={"#"} style={{"font":"var(--type-body-sm)"}}>
                    {"Ask a question about this case"}
                  </a>
                  {"\n        "}
                  <a href={"#"} style={{"font":"var(--type-body-sm)"}}>
                    {"Email yourself this page and its evidence"}
                  </a>
                  {"\n      "}
                </div>
                {"\n    "}
              </section>
              {"\n\n    "}
              <div className="sc-host-x" style={{ display: "contents" }}>
                <__DS.Accordion title={"Definitions and how each figure was worked out"} subtitle={"16 terms defined"}>
                  {"\n      "}
                  <dl className={"ui-defs"}>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Damage recovery"}
                      </dt>
                      <dd>
                        {"Recovering part of the cost of a damaged or lost device from an employee's pay. This product records the decision and the consent as evidence, hands a list to payroll, and waits for payroll to confirm. It never executes a deduction."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Repair quote"}
                      </dt>
                      <dd>
                        {"A named vendor's priced quote for the repair, part and labour, GST included. Here ₹41,300, quote QT-2026-0912. It is the recovery basis for a repairable device."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Purchase cost"}
                      </dt>
                      <dd>
                        {"What the company paid for the asset, from its purchase order. Here ₹94,900. Stored as an integer in paise. Never used as a recovery figure on a repairable device."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Book value"}
                      </dt>
                      <dd>
                        {"Purchase cost less depreciation to date, from the asset's own schedule. Here ₹79,100. A separate figure from purchase cost, never conflated with it and never added to it."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Replacement cost"}
                      </dt>
                      <dd>
                        {"What an equivalent device would cost today. It applies only where a device cannot be repaired or was not recovered. It does not apply on this case."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Warranty cover"}
                      </dt>
                      <dd>
                        {"What the manufacturer's warranty period record pays on this fault. Here ₹0: the asset is in warranty until 03 February 2029, and accidental damage sits outside its terms."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Insurance settled"}
                      </dt>
                      <dd>
                        {"What the asset insurer has paid and the company has received, after the policy excess. Here ₹26,500 on claim CLM-2026-0338, which is 64.2 percent (₹26,500 of ₹41,300)."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Residue"}
                      </dt>
                      <dd>
                        {"Repair quote, less warranty cover, less insurance settled. Here ₹41,300 less ₹0 less ₹26,500, equals ₹14,800. The residue is the whole of what may be proposed for recovery."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Outside fair wear"}
                      </dt>
                      <dd>
                        {"A named person's judgement that the damage did not arise from ordinary use. It is attributable, dated, and carries the reason in the decider's words. It is a judgement and can be disputed."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Deduction route"}
                      </dt>
                      <dd>
                        {"How the residue is proposed to payroll: instalments across salary cycles, or a single line on final settlement when someone is leaving. Payroll confirms each line."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Consent"}
                      </dt>
                      <dd>
                        {"An explicit, dated act by the employee against a stated amount and a stated route, recorded as an evidence row in their name. It authorises the handover to payroll, not a deduction."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Disputed"}
                      </dt>
                      <dd>
                        {"The employee has refused. The case holds in a disputed state with HR and nothing goes to payroll while it sits there. Waiting on a person is not a fault, so it is never marked red in this product."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Closed"}
                      </dt>
                      <dd>
                        {"A recovery ran to its end: the confirmed amount was deducted and the case has nothing left to do."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Written off"}
                      </dt>
                      <dd>
                        {"A terminal state of its own, for a case the company absorbs and recovers nothing on. Kept separate from closed, because closed means a recovery completed and written off means none happened."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"State codes on this screen"}
                      </dt>
                      <dd>
                        {"Four digits, xxyy: the place, then the state in that place. 0150 is place 01 custody, state 50 In repair. 0120 is place 01 custody, state 20 Issued to person. The repair lifecycle sits in flow 03 and its integers are not assigned yet, so its word alias is shown and NEEDS_LIVE_WIRE stands where the stored code goes. Damage recovery is not one of the six flows and carries no xxyy code: its states are the words above."}
                      </dd>
                    </div>
                    {"\n        "}
                    <div>
                      <dt>
                        {"Colour on this screen"}
                      </dt>
                      <dd>
                        {"Orange marks the one thing being asked of you, your decision. Green marks the insurance amount confirmed received. Grey marks facts and anything waiting on a person. Nothing on this page is red, because nothing here is a fault needing somebody to act on it."}
                      </dd>
                    </div>
                    {"\n      "}
                  </dl>
                  {"\n      "}
                  <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"var(--space-md) 0 0"}}>
                    {"Sources: case DR-2026-0071 and its append only row history, purchase order PO-2026-0188, quote QT-2026-0912, claim CLM-2026-0338, and the movement rows on asset ORG-BLR-14907. As at 23 August 2026, 11:20 IST. Every figure on this page opens the document behind it."}
                  </p>
                  {"\n    "}
                </__DS.Accordion>
              </div>
              {"\n\n  "}
            </main>
          </div>
        </div>
      </div>
    )
  }

  state = { theme: "light", stage: "undecided", note: "" };

  componentDidMount() {
    const root = document.documentElement;
    const read = () => {
      const t = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
      if (t !== this.state.theme) this.setState({ theme: t });
    };
    read();
    this._obs = new MutationObserver(read);
    this._obs.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  }

  componentWillUnmount() { if (this._obs) this._obs.disconnect(); }

  rupees(paise) {
    return "\u20B9" + Math.round(paise / 100).toLocaleString("en-IN");
  }

  renderVals() {
    const total = 1480000;
    const route = this.props.deductionRoute === "Final settlement on exit" ? "settlement" : "salary";
    const months = Math.max(1, Math.min(12, Number(this.props.instalmentMonths ?? 4)));
    const cycles = ["September 2026", "October 2026", "November 2026", "December 2026", "January 2027", "February 2027", "March 2027", "April 2027", "May 2027", "June 2027", "July 2027", "August 2027"];

    let schedule;
    if (route === "settlement") {
      schedule = [{ when: "Final settlement, on your last working day", amount: this.rupees(total) }];
    } else {
      const per = Math.floor(total / months / 100) * 100;
      schedule = [];
      for (let i = 0; i < months; i++) {
        const amt = i === months - 1 ? total - per * (months - 1) : per;
        schedule.push({ when: "Salary cycle " + (i + 1) + " of " + months + ", " + cycles[i], amount: this.rupees(amt) });
      }
    }

    const routeHeading = route === "settlement"
      ? "One line on your final settlement, \u20B914,800"
      : "Salary instalments across " + months + " cycles, \u20B914,800 in total";
    const routeNote = route === "settlement"
      ? "Proposed as a single line on final settlement because you have a recorded last working day. Payroll applies it there and confirms it back to this case."
      : "Split across " + months + " cycles so no single cycle carries the whole amount. The last cycle carries the rounding remainder so the lines add to exactly \u20B914,800.";

    const consentSentence = route === "settlement"
      ? "That \u20B914,800, the residue after \u20B926,500 of insurance on a \u20B941,300 quote, may be recovered as one line on your final settlement, and that this consent is recorded in your name and dated today."
      : "That \u20B914,800, the residue after \u20B926,500 of insurance on a \u20B941,300 quote, may be recovered across " + months + " salary cycles, and that this consent is recorded in your name and dated today.";

    const stage = this.state.stage;
    const grey = "var(--text-muted)";
    const done = { icon: "check_circle", word: "Done", tint: grey };

    const decisionStep = stage === "consented"
      ? { name: "Consented or disputed", detail: "You agreed on 23 August 2026 at 11:20 IST. The consent row is on the case.", icon: "check_circle", word: "Consented", tint: grey }
      : stage === "disputed"
        ? { name: "Consented or disputed", detail: "You refused on 23 August 2026 at 11:20 IST. With Meera Subramanian, HR business partner, Bengaluru.", icon: "pause_circle", word: "Disputed", tint: grey }
        : { name: "Consented or disputed", detail: "Waiting on your answer. Either answer is recorded the same way.", icon: "radio_button_checked", word: "You are here", tint: "var(--accent)" };

    const later = (name, detail) => ({ name, detail, icon: "radio_button_unchecked", word: "Not started", tint: "var(--text-faint)" });

    const payrollDetail = stage === "consented"
      ? "Not started. This case joins the next list handed to payroll. No date is shown because the list has not gone yet."
      : stage === "disputed"
        ? "Not started, and held. Nothing goes to payroll while a case is disputed."
        : "Not started. Nothing goes to payroll before you have answered.";

    const steps = [
      { name: "Identified", detail: "Damage recorded against asset ORG-BLR-14907 on 11 August 2026, inspected 12 August 2026.", icon: done.icon, word: done.word, tint: grey },
      { name: "Notified", detail: "Sent to you on 20 August 2026 at 16:40 IST, with the quote, the settlement and the decision attached.", icon: done.icon, word: done.word, tint: grey },
      decisionStep,
      later("Sent to payroll", payrollDetail),
      later("Confirmed deducted", "Not started. Payroll confirms each line after its cycle runs. No amount is shown here until it does."),
      later("Closed", "Not started. A case closes when the confirmed amount has been recovered in full.")
    ];

    const statusHeading = stage === "consented"
      ? "Consented, waiting on payroll"
      : stage === "disputed"
        ? "Disputed, waiting on HR"
        : "Notified, waiting on your answer";

    return {
      logoTone: this.state.theme === "dark" ? "white" : "colour",
      schedule, routeHeading, routeNote, consentSentence, steps, statusHeading,
      undecided: stage === "undecided",
      agreeing: stage === "agreeing",
      disputing: stage === "disputing",
      consented: stage === "consented",
      disputed: stage === "disputed",
      note: this.state.note,
      onNote: e => this.setState({ note: e.target.value }),
      pickAgree: () => this.setState({ stage: "agreeing" }),
      pickDispute: () => this.setState({ stage: "disputing" }),
      back: () => this.setState({ stage: "undecided" }),
      recordConsent: () => this.setState({ stage: "consented" }),
      recordDispute: () => this.setState({ stage: "disputed" })
    };
  }
}

export default S43DamageRecovery
