// GENERATED from "S36 Retention And Purge.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S36 Retention And Purge"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Accordion, ExportMenu, Input, Logo, NavRail
import './S36RetentionAndPurge.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "defaultSanctionedClass": "Class N, document content",
  "showAuditEvidence": true
}

class S36RetentionAndPurge extends DCLogic {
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
          <div style={{"minHeight":"100vh","background":"var(--surface-sunken)","font":"var(--type-body)","color":"var(--text-body)","padding":"var(--space-xl)"}}>
            <div style={{"border":"1px solid var(--border-default)","borderRadius":"var(--radius-md)","overflowX":"auto","overflowY":"hidden","background":"var(--surface-card)","boxShadow":"var(--shadow-sm)"}}>
              <div style={{"display":"flex","alignItems":"center","gap":"var(--space-lg)","height":"var(--header-height)","padding":"0 var(--space-xl)","borderBottom":"1px solid var(--border-subtle)","background":"var(--surface-card)","minWidth":"1280px"}}>
                {"\n  "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flex":"0 0 auto"}}>
                  {"\n    "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Logo height={"22"} assetPath={"assets"} />
                  </div>
                  {"\n    "}
                  <span style={{"width":"1px","height":"24px","background":"var(--border-subtle)"}} />
                  {"\n    "}
                  <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                    {"IT assets"}
                  </span>
                  {"\n  "}
                </div>
                {"\n  "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"1 1 auto","minWidth":"0","maxWidth":"560px"}}>
                  {"\n    "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Input icon={"search"} placeholder={"Scan a tag, or type a serial, or REQ-2026-00417"} aria-label={"Search assets, serials and requests"} {...DcProps(R(v," searchProps "))} />
                  </div>
                  {"\n    "}
                  <span style={{"display":"flex","gap":"var(--space-3xs)","flex":"0 0 auto"}}>
                    {"\n      "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"Ctrl"}
                    </span>
                    {"\n      "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-muted)","border":"1px solid var(--border-subtle)","borderRadius":"var(--radius-xs)","padding":"var(--space-3xs) var(--space-2xs)","background":"var(--surface-inset)"}}>
                      {"K"}
                    </span>
                    {"\n    "}
                  </span>
                  {"\n  "}
                </div>
                {"\n  "}
                <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)","flex":"0 0 auto","marginLeft":"auto","paddingLeft":"var(--space-md)","borderLeft":"1px solid var(--border-subtle)"}}>
                  {"\n    "}
                  <span style={{"width":"32px","height":"32px","borderRadius":"var(--radius-circle)","background":"var(--surface-inset)","display":"flex","alignItems":"center","justifyContent":"center","font":"var(--type-label)","color":"var(--text-muted)","flex":"0 0 auto"}}>
                    {"PN"}
                  </span>
                  {"\n    "}
                  <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                    {"\n      "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Priya Nambiar"}
                    </span>
                    {"\n      "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-faint)"}}>
                      {"Security, data protection, signed in with SSO OAuth"}
                    </span>
                    {"\n    "}
                  </span>
                  {"\n  "}
                </div>
              </div>
              <div style={{"display":"flex","alignItems":"stretch","minWidth":"1280px"}}>
                <div style={{"flex":"0 0 var(--rail-width)","display":"flex","flexDirection":"column","borderRight":"1px solid var(--border-subtle)","background":"var(--surface-card)"}}>
                  {"\n  "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.NavRail {...DcProps(R(v," navMain "))} />
                  </div>
                  {"\n  "}
                  <div style={{"marginTop":"auto","borderTop":"var(--border-width-thick) solid var(--border-default)","background":"var(--surface-inset)"}}>
                    {"\n    "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.NavRail {...DcProps(R(v," navGovernance "))} />
                    </div>
                    {"\n  "}
                  </div>
                </div>
                <div style={{"flex":"1 1 auto","minWidth":"1044px","display":"flex","flexDirection":"column","background":"var(--surface-sunken)"}}>
                  {"\n\n    "}
                  <main style={{"padding":"var(--space-3xl) var(--space-xl) var(--space-5xl)","display":"flex","flexDirection":"column","gap":"var(--space-3xl)","maxWidth":"1280px"}}>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n        "}
                      <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                        {"Governance"}
                      </span>
                      {"\n        "}
                      <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                        {"\n          "}
                        <div style={{"minWidth":"0"}}>
                          {"\n            "}
                          <h1 style={{"font":"var(--type-h2)","color":"var(--text-heading)","margin":"0"}}>
                            {"Retention and purge"}
                          </h1>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"Slice: every entity carrying a retention class in this tenant, all sites. As at 23 August 2026, 11:20 IST. No fleet total is printed anywhere in this product: the fleet count is unverified."}
                          </p>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                          {"\n            "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Export this queue"} />
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <div style={{"padding":"var(--space-lg)","background":"var(--surface-inset)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-md)","display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                        {"\n          "}
                        <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"20px","color":"var(--text-muted)","marginTop":"1px"}}>
                          {"block"}
                        </span>
                        {"\n          "}
                        <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","maxWidth":"68ch"}}>
                          {"\n            "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Nothing on this screen can be purged today"}
                          </span>
                          {"\n            "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                            {"Purge is sanctioned for two things only, and both are blocked on a rule that has not been written. Read this screen as the decision surface it will be, and as the record of what is still open. The queue, the classes and the audit evidence below are live and correct."}
                          </span>
                          {"\n          "}
                        </span>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                      {"\n        "}
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                        {"\n          "}
                        <div style={{"maxWidth":"68ch"}}>
                          {"\n            "}
                          <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                            {"At retention expiry there are two answers, and only two: retain further, or purge."}
                          </h2>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-sm) 0 0","textWrap":"pretty"}}>
                            {"Both are written as a dated decision row against the entity, in the name of whoever made it. A decision to retain further is not a delay and not a failure: it is one of the two answers, and the commonest one. Neither answer edits anything in place."}
                          </p>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","minWidth":"320px"}}>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-md)","alignItems":"baseline"}}>
                            <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)","whiteSpace":"nowrap"}}>
                              {"Retain further"}
                            </span>
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"A new retention period record. The old one is superseded, never overwritten."}
                            </span>
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-md)","alignItems":"baseline"}}>
                            <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)","whiteSpace":"nowrap"}}>
                              {"Purge"}
                            </span>
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)"}}>
                              {"Only where the class is sanctioned, only on an archived record, and only with a tombstone."}
                            </span>
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n        "}
                      <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n          "}
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                          {"The expiry queue, by entity"}
                        </h2>
                        {"\n          "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"Ordered by entity, then by retention class. It is deliberately not ordered by date: there is no date to order it by."}
                        </span>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div style={{"padding":"var(--space-lg)","background":"var(--surface-inset)","borderRadius":"var(--radius-md)","display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                        {"\n          "}
                        <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"20px","color":"var(--text-muted)","marginTop":"1px"}}>
                          {"event_busy"}
                        </span>
                        {"\n          "}
                        <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","maxWidth":"68ch"}}>
                          {"\n            "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"The expiry date is not computable today"}
                          </span>
                          {"\n            "}
                          <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                            {"What event starts the retention clock is undecided per entity, open decision D4 below. Until that event is named, no expiry date exists to print, so the date column says so on every row rather than showing a date the system cannot know. No row carries an age or a days-remaining figure either, for the same reason."}
                          </span>
                          {"\n          "}
                        </span>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className={"ui-table__scroll"}>
                        {"\n          "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","padding":"var(--space-sm) var(--space-md) 0"}}>
                          {"Slice: all entities carrying a retention class, all sites. As at 23 August 2026, 11:20 IST. Archived counts are read from each entity's archive flag. The retention class is read from the policy screen and is not editable here."}
                        </p>
                        {"\n          "}
                        <div className={"ui-table"} style={{"minWidth":"1200px"}}>
                          {"\n            "}
                          <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Entity"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Retention class, read only"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Expiry date"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"} style={{"textAlign":"right"}}>
                              {"Archived records"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Purge sanctioned"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Actor on the action"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Document content"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"Invoices, quotes, delivery notes and scans attached to records"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class N, document content"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Clock start not yet decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"1,842"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-success)","background":"var(--surface-success-soft)"}}>
                                {"Sanctioned"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Sysadmin"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Not personal data. Rohit Menon, IT operations lead."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Person reference"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"The name, email and employee number carried on historic rows"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class A, personal data"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Clock start not yet decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"214"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-success)","background":"var(--surface-success-soft)"}}>
                                {"Sanctioned, pseudonymisation only"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Security"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Personal data. Priya Nambiar, Security, data protection."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Terminal requests"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"Requests in 0280 Rejected, 0285 Cancelled and 0290 Expired"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class R, transactional record"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Clock start not yet decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"0"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"No archive run has happened, so none are archived yet."}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Not sanctioned, archive only"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Sysadmin, on archive"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Cadence not agreed, open decision D7."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Closed issues"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"Reported faults resolved and signed off"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class R, transactional record"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Clock start not yet decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"0"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"No archive run has happened, so none are archived yet."}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Not sanctioned, archive only"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Sysadmin, on archive"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Cadence not agreed, open decision D7."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Asset records"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"Assets whose disposal is complete, flow 05"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class F, financial record"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Clock start not yet decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"76"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Not sanctioned, retain"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"No purge actor"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Retain further is the only answer available."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Purchase orders and invoices"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"The financial record itself, not the attached scans"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class F, financial record"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Clock start not yet decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"311"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Not sanctioned, retain"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"No purge actor"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Statutory retention sits above this screen."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Movement rows"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"Every custody change ever recorded"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class S, append only spine"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"No clock. Retained without end."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","color":"var(--text-muted)"}}>
                              {"Not applicable"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"} style={{"borderColor":"var(--border-strong)"}}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Never purgeable"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"No actor exists"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"There is no purge verb for this entity, for anyone."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(210px, 1.2fr) minmax(190px, 1.1fr) minmax(230px, 1.2fr) minmax(120px, .7fr) minmax(160px, .9fr) minmax(200px, 1.1fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Audit rows"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)","fontWeight":"400"}}>
                                {"Who changed what, and when"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Class S, append only spine"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                <a href={"#"}>
                                  {"Set on policies and retention classes"}
                                </a>
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"No clock. Retained without end."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","color":"var(--text-muted)"}}>
                              {"Not applicable"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"} style={{"borderColor":"var(--border-strong)"}}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Never purgeable"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"No actor exists"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Read here as evidence. This screen purges none of them."}
                              </span>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                        {"Nothing in this queue is red. A retention class that does not sanction purge is a rule doing its job, and a clock start that has not been decided is a fact, not a fault. Both are grey with their word."}
                      </p>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                      {"\n        "}
                      <div>
                        {"\n          "}
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                          {"The two sanctioned classes, and everything else"}
                        </h2>
                        {"\n          "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"There is no uniform purge control on this screen, because there is no uniform purge. Purge is sanctioned for two things today: document content, and pseudonymisation of a person reference. Everything else in the queue is retain or wait."}
                        </p>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-xl)"}}>
                        {"\n          "}
                        <div className={"ui-card"} style={{"gap":"var(--space-md)","borderColor":"var(--border-strong)"}}>
                          {"\n            "}
                          <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)"}}>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                                {"Sanctioned class N"}
                              </span>
                              {"\n                "}
                              <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                                {"Purge document content"}
                              </h3>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <span className={"ui-badge"} style={{"color":"var(--text-success)","background":"var(--surface-success-soft)","whiteSpace":"nowrap"}}>
                              {"Sanctioned"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"The file bytes go. The document row stays, carrying its reference, its type, its date and its link to the record it was attached to. A reader can still see that an invoice existed and what it was attached to, and can no longer read it."}
                          </p>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","font":"var(--type-caption)"}}>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Eligible today"}
                              </span>
                              <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {"1,842 archived documents"}
                              </span>
                            </div>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Actor"}
                              </span>
                              <span style={{"color":"var(--text-heading)"}}>
                                {"Sysadmin, not personal data"}
                              </span>
                            </div>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Blocked on"}
                              </span>
                              <span style={{"color":"var(--text-heading)"}}>
                                {"The tombstone definition, D6"}
                              </span>
                            </div>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start","borderColor":"var(--border-strong)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Blocked, cannot be executed"}
                            </span>
                            {"\n              "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"Sanctioned in principle and not executable, because a purge without a tombstone is not allowed and the tombstone's shape is unwritten. The confirmation step below is drawn in full as the step that would run once D6 lands."}
                            </p>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <p className={"ui-card__foot"}>
                            {"Source: the archive flag on the document rows, read 23 August 2026, 11:20 IST. "}
                            <a href={"#"}>
                              {"Open the archived document list"}
                            </a>
                          </p>
                          {"\n          "}
                        </div>
                        {"\n\n          "}
                        <div className={"ui-card"} style={{"gap":"var(--space-md)","borderColor":"var(--border-strong)"}}>
                          {"\n            "}
                          <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)"}}>
                            {"\n              "}
                            <div>
                              {"\n                "}
                              <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                                {"Sanctioned class A"}
                              </span>
                              {"\n                "}
                              <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                                {"Pseudonymise a person reference"}
                              </h3>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <span className={"ui-badge"} style={{"color":"var(--text-success)","background":"var(--surface-success-soft)","whiteSpace":"nowrap"}}>
                              {"Sanctioned"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                            {"The person's identifying details are substituted with a stable opaque reference. The rows they appear on stay: a movement row still says who held an asset, in a form that no longer names them. Nothing is deleted to achieve this."}
                          </p>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","font":"var(--type-caption)"}}>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Eligible today"}
                              </span>
                              <span style={{"color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                                {"214 archived person records"}
                              </span>
                            </div>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Actor"}
                              </span>
                              <span style={{"color":"var(--text-heading)"}}>
                                {"Security, personal data"}
                              </span>
                            </div>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Blocked on"}
                              </span>
                              <span style={{"color":"var(--text-heading)"}}>
                                {"The pseudonymisation rule, D5"}
                              </span>
                            </div>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)","display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start","borderColor":"var(--border-strong)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Blocked, cannot be executed"}
                            </span>
                            {"\n              "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"Sanctioned in principle and not executable, exactly as document content is: what survives and what is substituted has not been written, so no run can be defined. Blocked on its rule, D5, and not on the tombstone."}
                            </p>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <p className={"ui-card__foot"}>
                            {"Source: the archive flag on the person records, read 23 August 2026, 11:20 IST. "}
                            <a href={"#"}>
                              {"Open the archived person list"}
                            </a>
                          </p>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                        {"\n          "}
                        <div>
                          {"\n            "}
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Unsanctioned classes"}
                          </span>
                          {"\n            "}
                          <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                            {"Everything else in the queue is retain or wait, and carries no purge control at all"}
                          </h3>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <div style={{"display":"grid","gridTemplateColumns":"repeat(4, minmax(0, 1fr))","gap":"var(--space-xl)"}}>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Class R, archive only"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Terminal requests and closed issues"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"They are archived on a cadence, then retained. Archiving is not purging: the record stays readable, out of the working set."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Class F, retain"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Financial records"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"Purchase orders, invoices and disposed asset records. Statutory retention sits above this screen, so retain further is the only answer offered."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start","borderColor":"var(--border-strong)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Class S, never"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Movement rows and audit rows"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"The append only spine. No purge verb exists for it, for any actor, at any expiry. This is a permanent refusal and not a pending one."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Any class, if active"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Anything still active"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"An active record has no purge path whatever its class. Only archived records are ever eligible, and archiving is a separate act."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n        "}
                      <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                        {"Four refusals, and they hold whatever the class says"}
                      </h2>
                      {"\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                        {"\n          "}
                        <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"var(--space-xl)"}}>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","minWidth":"24px"}}>
                              {"1"}
                            </span>
                            {"\n              "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"No purge path for anything still active"}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {"Eligibility is tested on the record's archive flag, whole value, not on how its status reads. A record that is not archived is refused, and the two words are never matched as text against one another."}
                              </span>
                              {"\n              "}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","minWidth":"24px"}}>
                              {"2"}
                            </span>
                            {"\n              "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"No deletion without a tombstone"}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {"The record goes. The fact that it existed, and that it was purged, and by whom, and under which class, remains. No tombstone, no purge, which is why both sanctioned actions are blocked today."}
                              </span>
                              {"\n              "}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","minWidth":"24px"}}>
                              {"3"}
                            </span>
                            {"\n              "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"No purge of movement rows or audit rows, ever"}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {"The append only spine is not purgeable. This screen reads audit rows as its own evidence and purges none of them. There is no override, no exception and no actor who can."}
                              </span>
                              {"\n              "}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-md)","alignItems":"flex-start"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-h4)","color":"var(--text-muted)","fontVariantNumeric":"tabular-nums","minWidth":"24px"}}>
                              {"4"}
                            </span>
                            {"\n              "}
                            <span style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)"}}>
                              {"\n                "}
                              <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                {"Security is the actor on any personal data action"}
                              </span>
                              {"\n                "}
                              <span style={{"font":"var(--type-body-sm)","color":"var(--text-body)","textWrap":"pretty"}}>
                                {"Not the sysadmin. The actor differs by action type: document content is a sysadmin action, pseudonymisation is a Security action, and neither can stand in for the other."}
                              </span>
                              {"\n              "}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n\n          "}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                          {"\n            "}
                          <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                            {"Who may act, by action type"}
                          </span>
                          {"\n            "}
                          <div className={"ui-table"} style={{"minWidth":"0"}}>
                            {"\n              "}
                            <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(260px, 1.4fr) minmax(150px, .8fr) minmax(180px, 1fr) minmax(300px, 1.6fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Action"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Personal data"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Actor"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Signed in as Priya Nambiar, Security"}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(260px, 1.4fr) minmax(150px, .8fr) minmax(180px, 1fr) minmax(300px, 1.6fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Purge document content"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"No"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Sysadmin"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"Not your action"}
                                </span>
                                {" Rohit Menon, IT operations lead, is the actor here."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(260px, 1.4fr) minmax(150px, .8fr) minmax(180px, 1fr) minmax(300px, 1.6fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Pseudonymise a person reference"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Yes"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Security"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Yours to act on, once the pseudonymisation rule is written."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(260px, 1.4fr) minmax(150px, .8fr) minmax(180px, 1fr) minmax(300px, 1.6fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Retain further"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Either"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Security or sysadmin"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Yours to act on. Available on every queue row now."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(260px, 1.4fr) minmax(150px, .8fr) minmax(180px, 1fr) minmax(300px, 1.6fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Archive terminal requests and closed issues"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"No"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Sysadmin, on a cadence"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"Not your action"}
                                </span>
                                {" No cadence is agreed, so no run is scheduled."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(260px, 1.4fr) minmax(150px, .8fr) minmax(180px, 1fr) minmax(300px, 1.6fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Purge a movement row or an audit row"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Either"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                {"Nobody"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"} style={{"borderColor":"var(--border-strong)"}}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"No such action"}
                                </span>
                                {" It does not exist to grant."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0"}}>
                            {"Source: the action grants on your SSO OAuth identity, read 23 August 2026, 11:20 IST. Every refusal above is a rule working, so none of them is red."}
                          </p>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n        "}
                      <div>
                        {"\n          "}
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                          {"The tombstone is undefined, so no purge can run"}
                        </h2>
                        {"\n          "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"A purge writes a tombstone and the record goes. What a tombstone must carry has not been written, so there is nothing to write and nothing may go. This is the gate that sits in front of the confirmation step below."}
                        </p>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-md)","borderColor":"var(--border-strong)"}}>
                        {"\n          "}
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","maxWidth":"68ch"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start","borderColor":"var(--border-strong)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Blocked on open decision D6, the tombstone definition"}
                            </span>
                            {"\n              "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"Owner: Priya Nambiar, Security, data protection, with Rohit Menon, IT operations lead. What is settled: a tombstone is mandatory and it is append only. What is not: the fields it carries, whether it names the person who was pseudonymised, and how long it lives. Until that is written, no purge executes on either sanctioned class."}
                            </p>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)","font":"var(--type-caption)","minWidth":"300px"}}>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Purges executed to date"}
                              </span>
                              <span style={{"color":"var(--text-heading)"}}>
                                {"None. The action has never been available."}
                              </span>
                            </div>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Tombstone rows written"}
                              </span>
                              <span style={{"color":"var(--text-heading)"}}>
                                {"None, and none can be until D6 lands."}
                              </span>
                            </div>
                            {"\n              "}
                            <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-md)"}}>
                              <span style={{"color":"var(--text-muted)"}}>
                                {"Records destroyed to date"}
                              </span>
                              <span style={{"color":"var(--text-heading)"}}>
                                {"None."}
                              </span>
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                        {"\n          "}
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-lg)","flexWrap":"wrap"}}>
                          {"\n            "}
                          <div>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"The step that would run once D6 lands"}
                            </span>
                            {"\n              "}
                            <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                              {"Confirm against what it will destroy, in plain counts, before anything happens"}
                            </h3>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)","whiteSpace":"nowrap"}}>
                            {"Shown in full, not executable today"}
                          </span>
                          {"\n          "}
                        </div>
                        {"\n\n          "}
                        <div style={{"display":"grid","gridTemplateColumns":"minmax(300px, .9fr) minmax(420px, 1.3fr)","gap":"var(--space-3xl)","alignItems":"start"}}>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"The one thing you would choose"}
                            </span>
                            {"\n              "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)"}}>
                              {"\n                "}
                              {Arr(R(v," classes ")).map((__it, __i) => { const v16 = { ...v, "opt": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                  "}
                                  <label style={S(Rs(v16,["display: flex; gap: var(--space-sm); align-items: flex-start; padding: var(--space-md); border: 1px solid "," opt.edge ","; border-radius: var(--radius-md); cursor: pointer;"]))}>
                                    {"\n                    "}
                                    <input type={"radio"} name={"s36-class"} checked={(R(v16," opt.on ")) ?? false} onChange={R(v16," opt.pick ")} style={{"marginTop":"2px","accentColor":"var(--accent)"}} />
                                    {"\n                    "}
                                    <span style={{"display":"flex","flexDirection":"column","gap":"2px"}}>
                                      {"\n                      "}
                                      <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                                        {T(v16," opt.name ")}
                                      </span>
                                      {"\n                      "}
                                      <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                                        {T(v16," opt.note ")}
                                      </span>
                                      {"\n                    "}
                                    </span>
                                    {"\n                  "}
                                  </label>
                                  {"\n                "}
                                </React.Fragment>
                              ) })}
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-field"}>
                              {"\n                "}
                              <label className={"ui-field__label"} htmlFor={"s36-reason"}>
                                {"Why now, in one sentence"}
                              </label>
                              {"\n                "}
                              <textarea id={"s36-reason"} className={"ui-input"} rows={"2"} value={(R(v," reason ")) ?? ''} onChange={R(v," onReason ")} placeholder={"The only thing the system cannot already know."} />
                              {"\n                "}
                              <span className={"ui-field__hint"}>
                                {"Your name, your role, the actor rule, the class, the eligible counts and today's date are already known and are not asked for again."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {T(v," destroyHeading ")}
                            </span>
                            {"\n              "}
                            <div className={"ui-table"} style={{"minWidth":"0"}}>
                              {"\n                "}
                              <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(280px, 1.6fr) minmax(120px, .6fr)"}}>
                                {"\n                  "}
                                <span className={"ui-table__cell ui-table__cell--head"}>
                                  {"What this run would touch"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-table__cell ui-table__cell--head"} style={{"textAlign":"right"}}>
                                  {"Count"}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              {Arr(R(v," destroyRows ")).map((__it, __i) => { const v16 = { ...v, "row": __it, $index: __i }; return (
                                <React.Fragment key={__i}>
                                  {"\n                  "}
                                  <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(280px, 1.6fr) minmax(120px, .6fr)"}}>
                                    {"\n                    "}
                                    <span className={"ui-table__cell"}>
                                      {T(v16," row.what ")}
                                    </span>
                                    {"\n                    "}
                                    <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                                      {T(v16," row.count ")}
                                    </span>
                                    {"\n                  "}
                                  </div>
                                  {"\n                "}
                                </React.Fragment>
                              ) })}
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                              {T(v," destroyNote ")}
                              {" Source: the archive flags on the eligible records, read 23 August 2026, 11:20 IST."}
                            </p>
                            {"\n\n              "}
                            <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flexWrap":"wrap","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)"}}>
                              {"\n                "}
                              <button type={"button"} className={"ui-btn ui-btn--primary"} disabled={R(v," true ")}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"16px"}}>
                                  {"gpp_maybe"}
                                </span>
                                {T(v," runLabel ")}
                              </button>
                              {"\n                "}
                              <span className={"ui-tag"} style={{"borderColor":"var(--border-strong)"}}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {T(v," blockWord ")}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                              {T(v," blockNote ")}
                              {" A second confirmation would follow this one, restating the same counts and requiring them to be typed back, and it is not reachable while the run is blocked."}
                            </p>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n        "}
                      <div>
                        {"\n          "}
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                          {"What is still open, and who owns it"}
                        </h2>
                        {"\n          "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"The purge and archive cadence is not decided. None of these is drawn as a configured value anywhere on this screen, because none of them has been agreed. No target date is shown against any of them: none has been scheduled."}
                        </p>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <div className={"ui-table__scroll"}>
                        {"\n          "}
                        <div className={"ui-table"} style={{"minWidth":"1120px"}}>
                          {"\n            "}
                          <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(70px, .3fr) minmax(300px, 1.6fr) minmax(380px, 2fr) minmax(230px, 1.2fr) minmax(150px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Ref"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Open decision"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"What is not decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Owner"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"What it blocks"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .3fr) minmax(300px, 1.6fr) minmax(380px, 2fr) minmax(230px, 1.2fr) minmax(150px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600","fontVariantNumeric":"tabular-nums"}}>
                              {"D4"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"What event starts the retention clock, per entity"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Whether the clock starts at the terminal state, at archive, or at last touch, and whether it differs by entity. Nothing is agreed for any entity."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Priya Nambiar, Security, data protection"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Every expiry date on this screen"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .3fr) minmax(300px, 1.6fr) minmax(380px, 2fr) minmax(230px, 1.2fr) minmax(150px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600","fontVariantNumeric":"tabular-nums"}}>
                              {"D5"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"The pseudonymisation rule"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"What survives on the row and what is substituted, and whether the substitution is reversible for a lawful request."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Priya Nambiar, Security, data protection"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"The class A action"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .3fr) minmax(300px, 1.6fr) minmax(380px, 2fr) minmax(230px, 1.2fr) minmax(150px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600","fontVariantNumeric":"tabular-nums"}}>
                              {"D6"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"The tombstone definition"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"What fields a tombstone carries, whether it names the person, and how long it lives. Mandatory and append only is settled. Nothing else is."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Priya Nambiar, Security, with Rohit Menon, IT operations lead"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Both sanctioned actions"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .3fr) minmax(300px, 1.6fr) minmax(380px, 2fr) minmax(230px, 1.2fr) minmax(150px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-heading)","fontWeight":"600","fontVariantNumeric":"tabular-nums"}}>
                              {"D7"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"The archive cadence for terminal requests and closed issues"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"No period is agreed: not monthly, not quarterly, not on a trigger. No schedule is drawn on this screen because there is none."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Rohit Menon, IT operations lead"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"The archive run"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                        {"An open decision is not a fault, so none of these is red. Each one is a thing a named person has to settle, and the screen shows the absence rather than a value somebody guessed. Source: the decision register, read 23 August 2026, 11:20 IST."}
                      </p>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    {R(v," showAudit ") ? (<>
                      {"\n      "}
                      <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {"\n        "}
                        <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                          {"\n          "}
                          <div>
                            {"\n            "}
                            <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                              {"Audit rows read as evidence"}
                            </h2>
                            {"\n            "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0"}}>
                              {"Slice: retention and purge actions on this tenant, 18 to 23 August 2026. As at 23 August 2026, 11:20 IST. Read only. This screen purges none of these rows."}
                            </p>
                            {"\n          "}
                          </div>
                          {"\n          "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Export this evidence"} />
                          </div>
                          {"\n        "}
                        </div>
                        {"\n        "}
                        <div className={"ui-table__scroll"}>
                          {"\n          "}
                          <div className={"ui-table"} style={{"minWidth":"1120px"}}>
                            {"\n            "}
                            <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(180px, 1fr) minmax(200px, 1.1fr) minmax(230px, 1.2fr) minmax(150px, .8fr) minmax(340px, 1.8fr)"}}>
                              {"\n              "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"When"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Actor"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Action"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Entity"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Recorded reason"}
                              </span>
                              {"\n            "}
                            </div>
                            {"\n            "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(180px, 1fr) minmax(200px, 1.1fr) minmax(230px, 1.2fr) minmax(150px, .8fr) minmax(340px, 1.8fr)"}}>
                              {"\n              "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                {"22 August 2026, 17:14 IST"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Priya Nambiar, Security"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Retain further"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Person reference"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"\"The pseudonymisation rule is not written, so retention continues. Revisit when D5 lands.\""}
                              </span>
                              {"\n            "}
                            </div>
                            {"\n            "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(180px, 1fr) minmax(200px, 1.1fr) minmax(230px, 1.2fr) minmax(150px, .8fr) minmax(340px, 1.8fr)"}}>
                              {"\n              "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                {"21 August 2026, 12:02 IST"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Rohit Menon, IT operations lead"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Purge attempt refused"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Document content"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"Refused by rule"}
                                </span>
                                {" No tombstone definition, D6. The refusal itself is recorded, which is the system working."}
                              </span>
                              {"\n            "}
                            </div>
                            {"\n            "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(180px, 1fr) minmax(200px, 1.1fr) minmax(230px, 1.2fr) minmax(150px, .8fr) minmax(340px, 1.8fr)"}}>
                              {"\n              "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                {"20 August 2026, 10:41 IST"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Priya Nambiar, Security"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Retain further"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Asset records"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"\"Class F does not sanction purge. Retained, and the superseding period record is appended.\""}
                              </span>
                              {"\n            "}
                            </div>
                            {"\n            "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(180px, 1fr) minmax(200px, 1.1fr) minmax(230px, 1.2fr) minmax(150px, .8fr) minmax(340px, 1.8fr)"}}>
                              {"\n              "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                {"19 August 2026, 15:33 IST"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Sandeep Iyer, IT operations"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Purge attempt refused"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Movement rows"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"} style={{"borderColor":"var(--border-strong)"}}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"No such action"}
                                </span>
                                {" Class S is never purgeable. There is no verb to grant and no actor who holds it."}
                              </span>
                              {"\n            "}
                            </div>
                            {"\n            "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(180px, 1fr) minmax(200px, 1.1fr) minmax(230px, 1.2fr) minmax(150px, .8fr) minmax(340px, 1.8fr)"}}>
                              {"\n              "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                                {"18 August 2026, 09:55 IST"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Priya Nambiar, Security"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Pseudonymisation attempt refused"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                {"Person reference"}
                              </span>
                              {"\n              "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"Refused by rule"}
                                </span>
                                {" Blocked on D5, its own rule, not on the tombstone."}
                              </span>
                              {"\n            "}
                            </div>
                            {"\n          "}
                          </div>
                          {"\n        "}
                        </div>
                        {"\n        "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","maxWidth":"68ch","textWrap":"pretty"}}>
                          {"No purge or pseudonymisation has ever executed on this tenant, so no such row appears above and no destroyed count is shown anywhere on this screen. A refused attempt is a rule working, so none of these rows is red."}
                        </p>
                        {"\n      "}
                      </section>
                      {"\n      "}
                    </>) : null}
                    {"\n\n      "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Accordion title={"Definitions, formulas and sources"} subtitle={"20 terms defined"}>
                        {"\n        "}
                        <dl className={"ui-defs"}>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Retention"}
                            </dt>
                            <dd>
                              {"Keeping a record for a stated period after it stops being live. The period comes from the record's retention class."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Retention class"}
                            </dt>
                            <dd>
                              {"A policy dial naming how long an entity is kept and whether purge is sanctioned on it. Set on the policies and retention classes screen. It is read here only: this screen draws no control that creates or edits a class."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Class N, document content"}
                            </dt>
                            <dd>
                              {"Attached files: invoices, quotes, delivery notes, scans. The only class on which content purge is sanctioned."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Class A, personal data"}
                            </dt>
                            <dd>
                              {"A person reference carried on historic rows. The only class on which pseudonymisation is sanctioned."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Class R, transactional record"}
                            </dt>
                            <dd>
                              {"Terminal requests and closed issues. Archived on a cadence, then retained. Purge is not sanctioned."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Class F, financial record"}
                            </dt>
                            <dd>
                              {"Purchase orders, invoices and disposed asset records. Retained. Statutory retention sits above this screen."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Class S, append only spine"}
                            </dt>
                            <dd>
                              {"Movement rows and audit rows. Retained without end and never purgeable by anyone."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Retention expiry"}
                            </dt>
                            <dd>
                              {"The moment the retention period ends and a decision is due. It has no computable date today, because the clock start is undecided per entity, open decision D4."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Clock start not yet decided"}
                            </dt>
                            <dd>
                              {"Printed in the date column on every queue row. What event starts the retention clock has not been agreed, so no date exists to show and none is invented."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Retain further"}
                            </dt>
                            <dd>
                              {"One of the two answers at expiry. A new retention period record is appended and the previous one is superseded, never edited or removed."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Purge"}
                            </dt>
                            <dd>
                              {"The other answer. The record's content goes and a tombstone remains. Sanctioned today for document content and for pseudonymisation of a person reference, and for nothing else."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Pseudonymisation"}
                            </dt>
                            <dd>
                              {"Substituting a person's identifying details with a stable opaque reference so the rows they appear on survive without naming them. What survives and what is substituted is not written yet, open decision D5."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Tombstone"}
                            </dt>
                            <dd>
                              {"The append only row that says a record existed and was purged, by whom and under which class. Mandatory: no tombstone, no purge. Its fields are not written yet, open decision D6."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Archive"}
                            </dt>
                            <dd>
                              {"Moving a terminal record out of the working set while keeping it readable. Archiving is not purging, and only archived records are ever eligible for purge."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Archive cadence"}
                            </dt>
                            <dd>
                              {"How often the archive run sweeps terminal requests and closed issues. No period is agreed, open decision D7, so no schedule is drawn and no run has happened."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Eligible"}
                            </dt>
                            <dd>
                              {"Archived, and in a class that sanctions the action. Tested on the record's archive flag as a whole value, never by matching the text of a status against another status."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Actor"}
                            </dt>
                            <dd>
                              {"Who may take an action. Security is the actor on any personal data action, the sysadmin on document content and on the archive run, and nobody on the append only spine."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"This screen's writes"}
                            </dt>
                            <dd>
                              {"Exactly three: the retain or purge decision, a sanctioned purge execution with its tombstone row, and the cadence driven archive of terminal requests and closed issues. Never a policy dial."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"State codes on this screen"}
                            </dt>
                            <dd>
                              {"Four digits, xxyy: the place, then the state in that place. 0280 Rejected, 0285 Cancelled and 0290 Expired are place 02 request. Disposal is flow 05 and its integers are not assigned yet, so the word alias is shown and NEEDS_LIVE_WIRE stands where the stored code goes: those integers are set in the LLD. Retention itself is not one of the six flows and carries no xxyy code."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Colour on this screen"}
                            </dt>
                            <dd>
                              {"Nothing here is red: every refusal, every block and every open decision is a rule working or a fact, and both are grey or a dark outline with their word. Green marks the two sanctioned classes, which is a confirmed policy fact. Orange marks the one action being asked for."}
                            </dd>
                          </div>
                          {"\n        "}
                        </dl>
                        {"\n        "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"var(--space-md) 0 0"}}>
                          {"Sources: the retention classes on the policies screen, the archive flags on each entity, the decision register, and the append only audit log, NorthstarOps IT asset management. As at 23 August 2026, 11:20 IST. Every count on this screen drills to the records behind it."}
                        </p>
                        {"\n      "}
                      </__DS.Accordion>
                    </div>
                    {"\n\n    "}
                  </main>
                  {"\n  "}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  state = { theme: "light", cls: null, reason: "" };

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
  el(tag, props, ...kids) { return React.createElement(tag, props, ...kids); }
  ns() { return (typeof window !== "undefined" && window.NorthstarOpsDesignSystem_7cbced) || {}; }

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

  activeLabel(word, badge, sub) {
    return this.el("span", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3xs)", minWidth: 0, alignItems: "flex-start", width: "100%" } },
      this.el("span", { key: "a" }, word),
      badge ? this.el("span", { key: "c", className: "ui-badge ui-badge--dot", style: { color: "var(--text-danger)", background: "var(--surface-danger-soft)", flex: "0 0 auto" } }, badge) : null,
      sub ? this.el("span", { key: "b", style: { font: "var(--type-overline)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--text-muted)" } }, sub) : null
    );
  }

  groups() {
    return [
      { label: "Today", items: [
        { id: "exceptions", icon: "warning", label: this.activeLabel("Exception queues", "6 breaching", "Default landing") },
        { id: "mywork", icon: "assignment_turned_in", label: "My work" }
      ]},
      { label: "Assets", items: [        { id: "register", icon: "list_alt", label: "Register" },
        { id: "intake", icon: "qr_code_scanner", label: "Intake and capture" },
        { id: "procurement", icon: "receipt_long", label: "Procurement and POs" },
        { id: "transfers", icon: "swap_horiz", label: "Transfers" },
        { id: "loaner", icon: "schedule", label: "Loaner pool" },
        { id: "returns", icon: "assignment_return", label: "Returns and disposal" },
        { id: "recon", icon: "balance", label: "Reconciliation" }]},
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
    const fromProp = this.props.defaultSanctionedClass === "Class A, person reference" ? "A" : "N";
    const cls = this.state.cls === null ? fromProp : (this.state.cls === "A" ? "A" : "N");
    const pick = v => () => this.setState({ cls: v });
    const edge = on => on ? "var(--border-strong)" : "var(--border-default)";

    const classes = [
      { name: "Class N, purge document content", note: "Sysadmin is the actor. 1,842 archived documents are eligible.", on: cls === "N", edge: edge(cls === "N"), pick: pick("N") },
      { name: "Class A, pseudonymise a person reference", note: "Security is the actor. 214 archived person records are eligible.", on: cls === "A", edge: edge(cls === "A"), pick: pick("A") }
    ];

    const rows = cls === "N"
      ? [
          { what: "Archived documents whose file content would be destroyed", count: "1,842" },
          { what: "Document rows that survive, carrying reference, type and date", count: "1,842" },
          { what: "Tombstone rows that would be written, one per document", count: "1,842" },
          { what: "Movement rows touched", count: "0" },
          { what: "Audit rows touched, other than the one this action appends", count: "0" },
          { what: "Records deleted outright, with no tombstone", count: "0" }
        ]
      : [
          { what: "Archived person records whose identifying details would be substituted", count: "214" },
          { what: "Rows that survive, now carrying an opaque reference", count: "214" },
          { what: "Tombstone rows that would be written, one per person record", count: "214" },
          { what: "Movement rows touched", count: "0" },
          { what: "Audit rows touched, other than the one this action appends", count: "0" },
          { what: "Records deleted outright, with no tombstone", count: "0" }
        ];

    return {
      logoTone: this.state.theme === "dark" ? "white" : "colour",
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },
      navMain: { groups: this.groups(), active: "policy", style: { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" } },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" } },

      showAudit: this.props.showAuditEvidence !== false,
      classes,
      destroyRows: rows,
      destroyHeading: cls === "N"
        ? "What a class N run would destroy, in plain counts"
        : "What a class A run would substitute, in plain counts",
      destroyNote: cls === "N"
        ? "Nothing outside the 1,842 archived documents is reachable by this run: an active document has no purge path whatever its class."
        : "Nothing outside the 214 archived person records is reachable by this run: an active person record has no purge path whatever its class.",
      runLabel: cls === "N" ? "Purge 1,842 document contents" : "Pseudonymise 214 person references",
      blockWord: cls === "N" ? "Blocked on D6, the tombstone definition" : "Blocked on D5, the pseudonymisation rule",
      blockNote: cls === "N"
        ? "The button is drawn so the step is legible and cannot be pressed, because the tombstone it would have to write is undefined."
        : "The button is drawn so the step is legible and cannot be pressed, because the rule for what survives and what is substituted is unwritten. The tombstone gate, D6, applies to this action too.",
      reason: this.state.reason,
      onReason: e => this.setState({ reason: e.target.value })
    };
  }
}

export default S36RetentionAndPurge
