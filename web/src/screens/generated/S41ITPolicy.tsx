// GENERATED from "S41 IT Policy.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S41 IT Policy"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Badge, Card, DefinitionsPanel, Logo, ThemeToggle
import './S41ITPolicy.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultTheme": "light"
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":900,"height":900}

class S41ITPolicy extends DCLogic {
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
          <div style={{"fontFamily":"var(--font-brand)","background":"var(--surface-sunken)","color":"var(--text-body)","minHeight":"100vh","padding":"var(--space-2xl) var(--space-lg) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","textWrap":"pretty"}}>
            {"\n\n  "}
            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-lg)","alignItems":"flex-start","justifyContent":"space-between"}}>
              {"\n    "}
              <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","maxWidth":"76ch","minWidth":"0"}}>
                {"\n      "}
                <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                  {"NorthstarOps IT assets, S41"}
                </span>
                {"\n      "}
                <h1 style={{"margin":"0","font":"var(--type-h2)","color":"var(--text-heading)"}}>
                  {"IT policy, employee facing"}
                </h1>
                {"\n      "}
                <p style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                  {"Read only, on a phone. No rail, no tab bar, no form. Somebody arrived from a Slack link to find out what the rule is, and leaves. Both read states are drawn below, because a version awaiting sign off must never look like one in force."}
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
            <div style={{"display":"flex","flexWrap":"wrap","gap":"var(--space-2xl)","alignItems":"flex-start"}}>
              {"\n\n    "}
              <div style={{"flex":"1 1 392px","minWidth":"0","maxWidth":"412px","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"Read state 1 of 2"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"Ratified and in force"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"What a published version looks like. Solid frame, green confirmation, the word \"in force\" spelled out."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-lg)","background":"var(--surface-sunken)","overflow":"hidden","boxShadow":"var(--shadow-md)"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","padding":"var(--space-md) var(--space-lg)","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <div style={{"padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"success"} dot={R(v," true ")}>
                                {"Ratified, in force today"}
                              </__DS.Badge>
                            </div>
                            {"\n              "}
                          </span>
                          {"\n              "}
                          <h3 style={{"margin":"0","font":"var(--type-h3)","color":"var(--text-heading)"}}>
                            {"Laptop policy v1"}
                          </h3>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                              <span style={{"color":"var(--text-faint)"}}>
                                {"Effective"}
                              </span>
                              <span className={"ui-num"} style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                                {"1 April 2026"}
                              </span>
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                              <span style={{"color":"var(--text-faint)"}}>
                                {"Ratified on"}
                              </span>
                              <span className={"ui-num"} style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                                {"24 March 2026"}
                              </span>
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                              <span style={{"color":"var(--text-faint)"}}>
                                {"Signed off by"}
                              </span>
                              <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                                {"EngineeringVP"}
                              </span>
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                              <span style={{"color":"var(--text-faint)"}}>
                                {"Owned by"}
                              </span>
                              <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                                {"Rohit Menon, IT lead"}
                              </span>
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                              <span style={{"color":"var(--text-faint)"}}>
                                {"Superseded on"}
                              </span>
                              <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                                {"not yet, v2 is still in draft"}
                              </span>
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"This is the version that decides requests today. Every decision stamp names it, so a decision taken now stays correct after v2 goes live."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"How this state reads"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Solid card border, a green confirmation capsule, and the words \"in force today\" in the first line. Nothing on the page is hedged."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"The rules read as statements: \"a repair at or above half of replacement value replaces the machine\". No \"proposed\", no \"will\"."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Still read only. Publishing, unpublishing and editing a version all happen on admin configuration, never here."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Read a previous version"} subtitle={"A decision taken in March under March's policy is not wrong because the policy changed in June."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n              "}
                          <a href={"#"} style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)","padding":"var(--space-sm) 0","borderTop":"1px solid var(--border-subtle)","color":"inherit"}}>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Laptop policy v1"}
                              </span>
                              {"\n                  "}
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"In force from 1 April 2026. Current."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-link)","flex":"0 0 auto"}}>
                              {"Reading"}
                            </span>
                            {"\n              "}
                          </a>
                          {"\n              "}
                          <a href={"#"} style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)","padding":"var(--space-sm) 0","borderTop":"1px solid var(--border-subtle)","color":"inherit"}}>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Device policy v0.9"}
                              </span>
                              {"\n                  "}
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"In force 1 October 2025 to 31 March 2026. Superseded."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-link)","flex":"0 0 auto"}}>
                              {"Read"}
                            </span>
                            {"\n              "}
                          </a>
                          {"\n              "}
                          <a href={"#"} style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)","padding":"var(--space-sm) 0","borderTop":"1px solid var(--border-subtle)","color":"inherit"}}>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Device policy v0.8"}
                              </span>
                              {"\n                  "}
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"In force 1 July 2025 to 30 September 2025. Superseded."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-link)","flex":"0 0 auto"}}>
                              {"Read"}
                            </span>
                            {"\n              "}
                          </a>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"A superseded version is a closed period record, kept whole, not a mistake that was corrected. Nothing is deleted."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n\n    "}
              <div style={{"flex":"1 1 392px","minWidth":"0","maxWidth":"412px","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                {"\n      "}
                <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                  {"\n        "}
                  <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                    {"Read state 2 of 2, the policy this mock renders"}
                  </span>
                  {"\n        "}
                  <h2 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                    {"Drafted, awaiting sign off"}
                  </h2>
                  {"\n        "}
                  <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                    {"Dashed frame, grey capsule, the words \"not signed off\" on every screen of it. Grey and not red: a document waiting on a person is waiting, and waiting is not an issue."}
                  </p>
                  {"\n      "}
                </div>
                {"\n\n      "}
                <div style={{"border":"var(--border-width-thick) dashed var(--border-default)","borderRadius":"var(--radius-lg)","background":"var(--surface-sunken)","overflow":"hidden"}}>
                  {"\n        "}
                  <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","padding":"var(--space-md) var(--space-lg)","background":"var(--surface-card)","borderBottom":"1px solid var(--border-subtle)"}}>
                    {"\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Logo height={"15"} assetPath={"assets"} />
                    </div>
                    {"\n          "}
                    <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                      {"IT assets"}
                    </span>
                    {"\n        "}
                  </div>
                  {"\n\n        "}
                  <div style={{"padding":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                    {"\n\n          "}
                    <div style={{"border":"var(--border-width-thick) dashed var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n            "}
                      <span style={{"display":"flex","alignItems":"center","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                            {"Draft, not signed off"}
                          </__DS.Badge>
                        </div>
                        {"\n            "}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h3)","color":"var(--text-heading)"}}>
                        {"Laptop policy v2"}
                      </h3>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-body-sm)","color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)"}}>
                        {"This is not company policy yet. It decides nothing until EngineeringVP signs it off. Requests today are still decided by v1."}
                      </p>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                          <span style={{"color":"var(--text-faint)"}}>
                            {"Ratification state"}
                          </span>
                          <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                            {"Drafted, awaiting sign off"}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                          <span style={{"color":"var(--text-faint)"}}>
                            {"Effective date"}
                          </span>
                          <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                            {"none, and none is set until sign off"}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                          <span style={{"color":"var(--text-faint)"}}>
                            {"Sign off owed by"}
                          </span>
                          <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                            {"EngineeringVP"}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                          <span style={{"color":"var(--text-faint)"}}>
                            {"Drafted and owned by"}
                          </span>
                          <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                            {"Rohit Menon, IT lead, Bengaluru"}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                          <span style={{"color":"var(--text-faint)"}}>
                            {"Draft saved"}
                          </span>
                          <span className={"ui-num"} style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                            {"20 August 2026, 18:52 IST"}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                          <span style={{"color":"var(--text-faint)"}}>
                            {"With EngineeringVP since"}
                          </span>
                          <span className={"ui-num"} style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                            {"21 August 2026, inside its window"}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                          <span style={{"color":"var(--text-faint)"}}>
                            {"Read as at"}
                          </span>
                          <span className={"ui-num"} style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","textAlign":"right"}}>
                            {"22 August 2026, 09:12 IST"}
                          </span>
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                        {"Read only. Signing off and publishing happen on admin configuration, not on this page, so nothing here can put a policy live by accident."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What v2 proposes to change"} subtitle={"Against Laptop policy v1, effective 1 April 2026."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"End of life splits into two rules with two owners: unsupported, owned by security, and aged out at five years, owned by finance."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"The machine is resolved by role then level. The work profile no longer picks it."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Outgrown becomes a measured trigger: a week of IT readings, not a screenshot."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Nothing proposed here applies to a decision already stamped under v1."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What this policy covers"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Laptops, desktops and the accessories issued with them, for employees and sponsored people at Bengaluru, Hyderabad, Delhi and Noida."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"It does not cover lab instruments or their pinned controller machines beyond the compatibility rule below. Those sit with the service line owner."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Section 1, proposed"}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"The five replacement triggers"}
                      </h3>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"The wording below is the wording on the request form, so what you read here is what you will pick there. Each test names its owner. What does not qualify sits with it."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"1a. Unsupported"} subtitle={"Owned by security. Trigger 1 is two rules with two owners."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The test"}
                          </span>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"The vendor has stopped shipping security updates for this operating system or this silicon."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Read from a dated support table that changes whenever a vendor announces an end of support. Because it moves, this policy never prints the list of affected machines: IT reads the table on the day your request is decided, and the request records which dated table it used."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Owner: Vikram Desai, security review. A machine can be unsupported at three years or supported at six. Age is trigger 1b, not this one."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"1b. Aged out"} subtitle={"Owned by finance."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The test"}
                          </span>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Five years old, counted from the issue date on the asset record, not the purchase date."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Owner: Meera Subramanian, finance. A machine that is aged out but working is not a fault. It is a fact about the machine, and it is why this trigger exists to be claimed rather than waited for."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"2. Died"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The test"}
                          </span>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"A quoted repair costing 50 percent or more of replacement value, or a third repair inside 12 months."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Replacement value means what the replacement SKU costs today. It is never book value. A four year old machine has a low book value and a high replacement value, and using book value here would replace everything old and nothing broken."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"This page prints no rupee figure for it, because the figure moves with the SKU price list. IT quotes it on your request, and the request links to the quote that decided it."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"3. New joiner"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The test"}
                          </span>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"A person is starting and there is no healthy loaner in their city at the band their role resolves to."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"A healthy loaner in the right city beats a purchase every time. The pool is searched city by city and the result is stored on the request, so an approver reads what was found rather than a claim that it was checked."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"4. Role change"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The test"}
                          </span>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Became a developer, or was promoted to GM and above and chose Mac."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"The change must already be recorded in HR. IT reads it; nobody is asked to prove a promotion. A promotion with no platform change does not bring a replacement forward."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"5. Outgrown"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                            {"The test"}
                          </span>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"An M1 or low RAM Mac swapping under sustained memory pressure, verified by IT over a week of readings."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"A screenshot is not evidence. IT collects a week of readings from the machine and attaches them to the request, which is what the work profile carries for you."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Replaced by role, not like for like. Coming off a Mac does not put you back on a Mac: the machine is resolved again from role and level, in section 2."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Feeling slow is not this trigger. IT measured memory pressure is."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"border":"var(--border-width-thick) solid var(--border-default)","borderRadius":"var(--radius-md)","background":"var(--surface-card)","padding":"var(--space-xl)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-heading)"}}>
                        {"Not triggers"}
                      </span>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                        {"Listed rather than left out, because what does not qualify is as useful as what does."}
                      </p>
                      {"\n            "}
                      <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                        {"\n              "}
                        <span style={{"display":"flex","gap":"var(--space-2xs)","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          <span style={{"flex":"0 0 auto","color":"var(--text-faint)"}}>
                            {"1"}
                          </span>
                          <span>
                            {"The policy going live. A new policy replaces nothing on its own."}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","gap":"var(--space-2xs)","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          <span style={{"flex":"0 0 auto","color":"var(--text-faint)"}}>
                            {"2"}
                          </span>
                          <span>
                            {"Wrong RAM or OS on a machine that runs fine. That is a fact about the machine, not a fault."}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","gap":"var(--space-2xs)","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          <span style={{"flex":"0 0 auto","color":"var(--text-faint)"}}>
                            {"3"}
                          </span>
                          <span>
                            {"Wanting a Mac. Platform is resolved in section 2, and only some levels choose."}
                          </span>
                        </span>
                        {"\n              "}
                        <span style={{"display":"flex","gap":"var(--space-2xs)","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          <span style={{"flex":"0 0 auto","color":"var(--text-faint)"}}>
                            {"4"}
                          </span>
                          <span>
                            {"Standardising the fleet this quarter. A tidy fleet is not a trigger on anybody's machine."}
                          </span>
                        </span>
                        {"\n            "}
                      </div>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                        {"Feeling slow is not a trigger. IT measured memory pressure is."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Section 2, proposed"}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"How the machine is resolved: role, then level"}
                      </h3>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Three steps, in this order. The work profile is not one of them."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Step 1. Is this person a developer?"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Product managers, SDEs and engineering managers are all developers under this policy."}
                          </p>
                          {"\n              "}
                          <div style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <div className="sc-host-x" style={{ display: "contents" }}>
                              <__DS.Badge tone={"neutral"}>
                                {"Yes, a developer"}
                              </__DS.Badge>
                            </div>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Developer Mac. Mandatory, not a choice, at any level."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Mandatory in both directions: a developer does not choose Windows, and a non developer does not get the developer Mac by asking."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Step 2. Otherwise, what is their level?"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","paddingBottom":"var(--space-sm)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"L4 and above"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"GM, Director, Senior Director and up"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Choose the senior Mac or the Windows laptop, at equivalent capability."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Below L4"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"L3 is Manager and Senior Manager"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"The Windows laptop, or the Windows desktop at a fixed desk. There is no platform choice at this level, and this policy says so rather than leaving an absent option nobody knew existed."}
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
                      <__DS.Card title={"Step 3. Lab compatibility overrides both"}>
                        {"\n            "}
                        <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                          {"Where a lab or clinical instrument pins an operating system, that platform is fixed for whoever uses the machine, at any level, developer or not. A pinned OS is not negotiable, because the instrument does not care about grade and the alternative is an instrument that stops reporting results."}
                        </p>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Where level comes from"} subtitle={"Published here so nobody has to ask what their level is."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n              "}
                          <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)","paddingBottom":"var(--space-2xs)","borderBottom":"1px solid var(--border-subtle)"}}>
                            <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)"}}>
                              {"L3"}
                            </span>
                            <span style={{"color":"var(--text-body)","textAlign":"right"}}>
                              {"Manager, Senior Manager"}
                            </span>
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)","paddingBottom":"var(--space-2xs)","borderBottom":"1px solid var(--border-subtle)"}}>
                            <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)"}}>
                              {"L4"}
                            </span>
                            <span style={{"color":"var(--text-body)","textAlign":"right"}}>
                              {"GM, Director, Senior Director"}
                            </span>
                          </span>
                          {"\n              "}
                          <span style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)","font":"var(--type-caption)"}}>
                            <span style={{"color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)"}}>
                              {"L5"}
                            </span>
                            <span style={{"color":"var(--text-body)","textAlign":"right"}}>
                              {"VP and above"}
                            </span>
                          </span>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"Designation to level mapping owned by PeopleLead. Your level is read from your designation on the people record. If the designation is wrong, the record is wrong rather than the policy."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"What the work profile does, and does not do"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-heading)","fontWeight":"var(--font-weight-semibold)"}}>
                            {"It does not pick your machine. Role and level pick your machine."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"What it does: it records whether a claim is declared or evidenced, and it carries the evidence behind trigger 5. A declared claim is what you said. An evidenced claim is a week of IT readings attached to the request."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"Profiles published for that purpose: field, lab bench, desk, heavy and clinical review."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Published so nobody argues from it. A profile that resolved machines would give two answers to one question, and the answer that wins is role and level."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Section 3, proposed"}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"Choice rules, in order"}
                      </h3>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"The order is itself the rule. Each step can only narrow what the one before it left open."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"1. Profile sets the band"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"What the machine must be capable of. Not a choice, and not open to preference."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"2. Seniority may open a platform choice inside that band"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"L4 and above, meaning GM, Director and Senior Director, choose Mac or Windows at equivalent capability."}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Below L4, platform is resolved by policy and there is no choice. Stated plainly, because an option nobody was told about is worse than one that was never offered."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"3. Compatibility closes the choice, at any level"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"A lab or clinical profile pinned to vendor software on a specific operating system has no platform choice regardless of grade, because the instrument does not care about grade."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"4. Cost difference inside the band is absorbed"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Otherwise the choice is not real. A choice that needs a further approval every time is an obstacle with a friendly name."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Section 4, proposed"}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"Loaners"}
                      </h3>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"When you get one"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"While your machine is in repair, while a replacement is on order, or for a visit to a site where you cannot take your own. IT decides it from the record; you do not have to argue for it."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"For how long"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"14 working days. Extensions are granted by the pool owner and need one sentence of reason, nothing more."}
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-2xs)","paddingTop":"var(--space-3xs)"}}>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={"neutral"} dot={R(v," true ")}>
                                  {"On loan"}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Inside its window. Grey, because holding a loaner you are entitled to is not an issue."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"If it is late"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Day 1 past due, an automatic reminder. Day 3, your manager is copied. Day 7, it is marked overdue and appears on the queue IT reviews every morning. Day 14, it goes to Head of Operations as an unreturned asset."}
                            </span>
                            {"\n                "}
                            <span style={{"display":"flex","flexWrap":"wrap","alignItems":"center","gap":"var(--space-2xs)"}}>
                              {"\n                  "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Badge tone={"danger"} dot={R(v," true ")}>
                                  {"Overdue"}
                                </__DS.Badge>
                              </div>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Red, because a date has passed and somebody has to act."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"A loaner kept past the ladder blocks somebody else's repair, which is the real cost of a late return."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Section 5, proposed"}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"Your data, and a returned machine"}
                      </h3>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"The machine"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Every returned device is wiped to a certified standard before it is reissued or disposed of. The wipe is recorded against the serial with a date and the name of whoever ran it, and that record is kept for the life of the asset."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Your data"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Anything only on the local disk is gone after the wipe, permanently. Nothing is copied off first and IT cannot recover it later. Move what you need to your work drive before you hand the machine over."}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                              {"Patient and clinical data must never be on a local disk. If it is, tell IT before the return rather than after."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"Personal files"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"There is no personal file retrieval after a wipe, for anybody, at any level. That is a privacy protection as much as a process one: nobody at NorthstarOps reads through a returned machine."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Section 6, proposed"}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"Leaving NorthstarOps"}
                      </h3>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"What you return"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Everything issued to you: laptop or desktop, monitors, dock, chargers, cases, security key. Your exact list is on your holdings page with serials, so you do not have to remember it."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"By when"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"On or before your last working day, at your home site, handed to IT or the site contact named on your return note. Remote leavers get a courier pickup arranged by IT."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                              {"If something is not returned"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"It stays open against your name until it comes back or is written off by Head of Operations. Recovery on exit uses book value, not purchase cost and not replacement value. Those are three different figures and only book value applies here."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)"}}>
                      {"\n            "}
                      <span style={{"font":"var(--type-overline)","letterSpacing":"var(--tracking-caps)","textTransform":"uppercase","color":"var(--text-faint)"}}>
                        {"Section 7, proposed"}
                      </span>
                      {"\n            "}
                      <h3 style={{"margin":"0","font":"var(--type-h4)","color":"var(--text-heading)"}}>
                        {"What you may not do"}
                      </h3>
                      {"\n            "}
                      <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                        {"Three rules, each one because breaking it makes a machine untraceable. An asset nobody can locate cannot be secured, wiped or recovered."}
                      </p>
                      {"\n          "}
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Do not get a machine outside a request"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"No walking up to a vendor, no buying it yourself and claiming it, no informal arrangement with anyone in IT. A machine that arrives without a request has no owner, no warranty record and no wipe record."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingBottom":"var(--space-md)","borderBottom":"1px solid var(--border-subtle)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Do not hand your machine to a colleague"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Not for a day, not while you are on leave. Your name stays on it until a transfer is recorded, which means a security incident on that machine comes to you. A transfer takes IT about a minute."}
                            </span>
                            {"\n              "}
                          </div>
                          {"\n              "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                            {"\n                "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Do not keep a machine after you leave"}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Including one nobody chased. An unreturned asset stays open against your name and is recovered through the exit process at book value."}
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
                      <__DS.Card title={"Read a previous version"} subtitle={"v2 is a draft, so the version in force is still v1."}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                          {"\n              "}
                          <a href={"#"} style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)","padding":"var(--space-sm) 0","borderTop":"1px solid var(--border-subtle)","color":"inherit"}}>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Laptop policy v2"}
                              </span>
                              {"\n                  "}
                              <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Draft, no effective date. You are reading it."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-link)","flex":"0 0 auto"}}>
                              {"Reading"}
                            </span>
                            {"\n              "}
                          </a>
                          {"\n              "}
                          <a href={"#"} style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)","padding":"var(--space-sm) 0","borderTop":"1px solid var(--border-subtle)","color":"inherit"}}>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Laptop policy v1"}
                              </span>
                              {"\n                  "}
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"In force from 1 April 2026. This is what decides your request today."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-link)","flex":"0 0 auto"}}>
                              {"Read"}
                            </span>
                            {"\n              "}
                          </a>
                          {"\n              "}
                          <a href={"#"} style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"var(--space-sm)","padding":"var(--space-sm) 0","borderTop":"1px solid var(--border-subtle)","color":"inherit"}}>
                            {"\n                "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"1px","minWidth":"0"}}>
                              {"\n                  "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Device policy v0.9"}
                              </span>
                              {"\n                  "}
                              <span className={"ui-num"} style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"In force 1 October 2025 to 31 March 2026. Superseded."}
                              </span>
                              {"\n                "}
                            </span>
                            {"\n                "}
                            <span style={{"font":"var(--type-caption)","fontWeight":"var(--font-weight-semibold)","color":"var(--text-link)","flex":"0 0 auto"}}>
                              {"Read"}
                            </span>
                            {"\n              "}
                          </a>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-sm)"}}>
                            {"Versions before v0.9 are in the archive and IT can send you one. Nothing is deleted."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Card title={"Something here looks wrong for you"}>
                        {"\n            "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-body)"}}>
                            {"If your designation, your level, your site or your machine list does not match what you actually do, the record is wrong rather than the policy. Tell your manager and it is corrected at source, which corrects everything downstream. Corrections are added as new rows; nothing is overwritten."}
                          </p>
                          {"\n              "}
                          <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"Questions on this draft go to Rohit Menon. Sign off sits with EngineeringVP."}
                          </p>
                          {"\n            "}
                        </div>
                        {"\n          "}
                      </__DS.Card>
                    </div>
                    {"\n\n          "}
                    <p style={{"margin":"0","font":"var(--type-caption)","color":"var(--text-faint)","textAlign":"center"}}>
                      {"Laptop policy v2, draft, not signed off. Read 22 August 2026, 09:12 IST."}
                    </p>
                    {"\n        "}
                  </div>
                  {"\n      "}
                </div>
                {"\n    "}
              </div>
              {"\n  "}
            </div>
            {"\n\n  "}
            <div className="sc-host-x" style={{ display: "contents" }}>
              <__DS.DefinitionsPanel title={"Definitions, formulas and sources"} {...DcProps(R(v," definitions "))} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  renderVals() {
    return {
      definitions: {
        items: [
          { term: "Ratified", definition: "A version signed off by its sign off owner and given an effective date. Only a ratified version decides a request. Laptop policy v1 is ratified; v2, rendered here, is not." },
          { term: "Drafted, awaiting sign off", definition: "Written, saved and readable, with no effective date and no authority. Grey and dashed, never red: a document sitting with a person inside its window is waiting, and waiting is not an issue." },
          { term: "Effective date", definition: "The date a ratified version starts governing new decisions. It never applies backwards. A request decided on 15 March 2026 was decided under the version in force that day and stays that way." },
          { term: "Superseded", definition: "A ratified version that a later one replaced. A closed period record, kept whole and readable, not a mistake that was corrected." },
          { term: "Unsupported, trigger 1a", definition: "The vendor has stopped shipping security updates for the operating system or the silicon. Owned by security, read from a dated support table on the day the request is decided. Never printed as a fixed list here, because the table moves on vendor announcements." },
          { term: "Aged out, trigger 1b", definition: "Five years old, counted from the issue date on the asset record. Owned by finance.", formula: "months since issue date >= 60" },
          { term: "Died, trigger 2", definition: "A quoted repair at or above half of replacement value, or a third repair inside twelve months.", formula: "repair quote >= 50% of replacement value, OR repairs in trailing 12 months >= 3" },
          { term: "Replacement value", definition: "What the replacement SKU costs today. Never book value, and never purchase cost. A four year old machine has a low book value and a high replacement value, so using book value would replace everything old and nothing broken. No rupee figure is printed on this page because the figure moves with the SKU price list; the request links to the quote that decided it." },
          { term: "Book value and purchase cost", definition: "Purchase cost is what was paid. Book value is what the asset is worth today after depreciation. Three separate figures with replacement value, never treated as one. Recovery on exit uses book value alone." },
          { term: "New joiner, trigger 3", definition: "A person is starting and no healthy loaner exists in their city at the band their role resolves to. The pool search result is stored on the request, city by city." },
          { term: "Role change, trigger 4", definition: "Became a developer, or was promoted to GM and above and chose Mac. Read from the HR record, never asked for." },
          { term: "Outgrown, trigger 5", definition: "An M1 or low RAM Mac swapping under sustained memory pressure, verified by IT over a week of readings attached to the request. A screenshot is not evidence. Replaced by role, not like for like." },
          { term: "Developer", definition: "Product managers, SDEs and engineering managers, all three. Resolves to the developer Mac, mandatory in both directions: a developer does not choose Windows, and a non developer does not get it by asking." },
          { term: "Level", definition: "Read from your designation through a designation to level mapping owned by PeopleLead. L3 is Manager and Senior Manager. L4 is GM, Director and Senior Director. L5 is VP and above." },
          { term: "Work profile", definition: "Field, lab bench, desk, heavy or clinical review. It does not pick the machine. It records whether a claim is declared or evidenced, and it carries the evidence behind trigger 5. Role and level pick the machine." },
          { term: "Band", definition: "What the machine must be capable of, set by the profile. Not a choice. Platform sits inside the band, and only L4 and above choose it." },
          { term: "Platform choice", definition: "Open to L4 and above at equivalent capability. Closed below L4, which this policy states rather than leaving as an absent option. Closed at any level where a lab or clinical instrument pins an operating system. Cost difference inside the band is absorbed, or the choice is not real." },
          { term: "Overdue", definition: "A return date that has passed. Red, because somebody has to act. The only red on this page." },
          { term: "State alias", definition: "States are stored as integers with an editable word alias. Humans only ever see the alias, and it always travels with the colour and the mark. Corrections are superseding rows, renewals are new period records, and the movement log is append only." },
          { term: "Why no figures here", definition: "This is a rulebook, not a report. It carries no counts, no costs and no fleet total, so nothing on it can go stale between versions. Numbers live on the screens that own them, each with its slice and its as at date." }
        ],
        notes: "This screen is strictly read only. It carries no form, no submit and no publish control: signing off and publishing a version happen on admin configuration. It carries no chart, so no chart title, legend or source line is due, and it offers no export.",
        sources: "Version, ratification state, sign off owner and change list from the policy record. Support end dates behind trigger 1a from the dated vendor support table held by security. Designation to level mapping from the people record, owned by PeopleLead. Your own profile, level, site and holdings are on your holdings page, not here."
      }
    };
  }
}

export default S41ITPolicy
