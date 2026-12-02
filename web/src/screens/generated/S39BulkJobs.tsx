// GENERATED from "S39 Bulk Jobs.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S39 Bulk Jobs"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // Accordion, Alert, ExportMenu, Input, Logo, NavRail
import './S39BulkJobs.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "blastRadiusBarPercent": 10,
  "requireReasonSentence": true
}

class S39BulkJobs extends DCLogic {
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
                    {"RM"}
                  </span>
                  {"\n    "}
                  <span style={{"display":"flex","flexDirection":"column","minWidth":"0"}}>
                    {"\n      "}
                    <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                      {"Rohit Menon"}
                    </span>
                    {"\n      "}
                    <span style={{"font":"var(--type-overline)","color":"var(--text-faint)"}}>
                      {"IT operations lead, signed in with SSO OAuth"}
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
                            {"Bulk jobs"}
                          </h1>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0","maxWidth":"68ch","textWrap":"pretty"}}>
                            {"Slice: every bulk job raised in this tenant, all sites. As at 23 August 2026, 11:20 IST. Counts on this screen are job counts and file row counts. No fleet total is printed anywhere in this product, because the fleet count is unverified."}
                          </p>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <div style={{"display":"flex","alignItems":"center","gap":"var(--space-sm)"}}>
                          {"\n            "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Export this list"} />
                          </div>
                          {"\n            "}
                          <button type={"button"} className={"ui-btn ui-btn--secondary"}>
                            <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"16px"}}>
                              {"upload_file"}
                            </span>
                            {"New bulk job"}
                          </button>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                      {"\n        "}
                      <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-xl)","flexWrap":"wrap"}}>
                        {"\n          "}
                        <div style={{"minWidth":"0","maxWidth":"68ch"}}>
                          {"\n            "}
                          <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                            {"A bulk upload is the same door, wider. It is never a direct write."}
                          </h2>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"var(--space-sm) 0 0","textWrap":"pretty"}}>
                            {"Every row goes through the path a single item goes through: the same field rules, the same gate checks, the same audit row. Where the single-item edit writes a movement row, the bulk row writes one too. Where it writes none, the bulk row writes none. Nothing here reaches the tables by a shorter route."}
                          </p>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-sm)","font":"var(--type-body-sm)","minWidth":"300px"}}>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","alignItems":"baseline"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)","minWidth":"132px"}}>
                              {"Single item path"}
                            </span>
                            {"\n              "}
                            <span style={{"color":"var(--text-body)"}}>
                              {"form, then the gates, then the rows"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div style={{"display":"flex","gap":"var(--space-sm)","alignItems":"baseline"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)","minWidth":"132px"}}>
                              {"Bulk path"}
                            </span>
                            {"\n              "}
                            <span style={{"color":"var(--text-body)"}}>
                              {"file row, then the same gates, then the same rows"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                        {"\n          "}
                        <div style={{"display":"flex","alignItems":"baseline","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                          {"\n            "}
                          <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                            {"Seven stages, none skippable"}
                          </h3>
                          {"\n            "}
                          <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                            {"A two row file goes through all seven. Job BJ-2026-0148 is at stage 4."}
                          </span>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <ol style={{"listStyle":"none","margin":"0","padding":"0","display":"grid","gridTemplateColumns":"repeat(7, 1fr)","gap":"var(--space-md)"}}>
                          {"\n            "}
                          <li style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)","borderTop":"3px solid var(--border-default)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"Stage 1, done"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Upload"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"The file and its digest are recorded. No row is read yet."}
                            </span>
                            {"\n            "}
                          </li>
                          {"\n            "}
                          <li style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)","borderTop":"3px solid var(--border-default)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"Stage 2, done"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Parse"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Columns map to fields. The natural key column is named."}
                            </span>
                            {"\n            "}
                          </li>
                          {"\n            "}
                          <li style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)","borderTop":"3px solid var(--border-default)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"Stage 3, done"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Validate"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Per row, the same field rules the single item form applies."}
                            </span>
                            {"\n            "}
                          </li>
                          {"\n            "}
                          <li style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)","borderTop":"3px solid var(--border-accent)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-accent)"}}>
                              {"Stage 4, you are here"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Dry run"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"The diff and the blast radius. Nothing is written."}
                            </span>
                            {"\n            "}
                          </li>
                          {"\n            "}
                          <li style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)","borderTop":"3px solid var(--border-subtle)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-faint)"}}>
                              {"Stage 5, not started"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Human confirm"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"A named person accepts the diff, in writing."}
                            </span>
                            {"\n            "}
                          </li>
                          {"\n            "}
                          <li style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)","borderTop":"3px solid var(--border-subtle)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-faint)"}}>
                              {"Stage 6, not started"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Execute"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Rows are applied one at a time, through the same gates."}
                            </span>
                            {"\n            "}
                          </li>
                          {"\n            "}
                          <li style={{"display":"flex","flexDirection":"column","gap":"var(--space-3xs)","paddingTop":"var(--space-sm)","borderTop":"3px solid var(--border-subtle)"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-faint)"}}>
                              {"Stage 7, not started"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Result"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-muted)","textWrap":"pretty"}}>
                              {"Per row outcomes, and a failures only file if any row was rejected."}
                            </span>
                            {"\n            "}
                          </li>
                          {"\n          "}
                        </ol>
                        {"\n          "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0"}}>
                          {"Stages 5, 6 and 7 carry no counts for this job, because that work has not happened. Bulk job stages are not one of the six state flows and carry no state code."}
                        </p>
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
                          {"Jobs"}
                        </h2>
                        {"\n          "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                          {"Six jobs raised between 18 and 23 August 2026. Ordered newest first."}
                        </span>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className="sc-host-x" style={{ display: "contents" }}>
                        <__DS.Alert tone={"danger"} title={"Job BJ-2026-0143 halted mid execute"}>
                          {"\n          "}
                          <span>
                            {"Two rows failed to write and the run stopped. 106 rows were not attempted and have no outcome recorded. Somebody has to resume or close this job: until then the reconciliation count import is part applied."}
                          </span>
                          {"\n        "}
                        </__DS.Alert>
                      </div>
                      {"\n\n        "}
                      <div className={"ui-table__scroll"}>
                        {"\n          "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","padding":"var(--space-sm) var(--space-md) 0"}}>
                          {"Slice: all bulk jobs, all sites. As at 23 August 2026, 11:20 IST. Every job carries its job id and the natural key its rows are matched on."}
                        </p>
                        {"\n          "}
                        <div className={"ui-table"} style={{"minWidth":"1200px"}}>
                          {"\n            "}
                          <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(300px, 1.6fr) minmax(84px, .5fr) minmax(300px, 1.6fr) minmax(190px, 1fr) minmax(150px, .9fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Job id"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Job and natural key"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"} style={{"textAlign":"right"}}>
                              {"Rows in file"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Stage and outcome"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Raised by"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Started"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(300px, 1.6fr) minmax(84px, .5fr) minmax(300px, 1.6fr) minmax(190px, 1fr) minmax(150px, .9fr)","background":"var(--surface-accent-soft)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0148"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Asset attribute import: model, configuration and warranty end date"}
                              <span style={{"display":"block","color":"var(--text-muted)","font":"var(--type-caption)"}}>
                                {"Natural key: asset_tag"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"511"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                {"Stage 4 of 7, dry run awaiting your review"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Anita Deshpande, IT operations, Bengaluru"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"23 August 2026, 10:52 IST"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(300px, 1.6fr) minmax(84px, .5fr) minmax(300px, 1.6fr) minmax(190px, 1fr) minmax(150px, .9fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0147"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Re-upload of the file already applied by BJ-2026-0144"}
                              <span style={{"display":"block","color":"var(--text-muted)","font":"var(--type-caption)"}}>
                                {"Natural key: asset_tag"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"96"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                {"Stage 4 of 7, dry run: all 96 rows unchanged"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Anita Deshpande, IT operations, Bengaluru"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"21 August 2026, 18:40 IST"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(300px, 1.6fr) minmax(84px, .5fr) minmax(300px, 1.6fr) minmax(190px, 1fr) minmax(150px, .9fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0146"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Location register import: floor and seat codes, Bengaluru Westside"}
                              <span style={{"display":"block","color":"var(--text-muted)","font":"var(--type-caption)"}}>
                                {"Natural key: location_code"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"58"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                {"Stage 7 of 7, result: 55 applied, 3 rejected"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Sandeep Iyer, IT operations, Bengaluru"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"20 August 2026, 15:04 IST"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(300px, 1.6fr) minmax(84px, .5fr) minmax(300px, 1.6fr) minmax(190px, 1fr) minmax(150px, .9fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0145"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Asset attribute import, Delhi register"}
                              <span style={{"display":"block","color":"var(--text-muted)","font":"var(--type-caption)"}}>
                                {"Natural key: asset_tag"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"1,204"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Stage 4 of 7, refused: blast radius above the bar"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Sandeep Iyer, IT operations, Bengaluru"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"20 August 2026, 11:16 IST"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(300px, 1.6fr) minmax(84px, .5fr) minmax(300px, 1.6fr) minmax(190px, 1fr) minmax(150px, .9fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0144"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Asset attribute import: warranty end date, Bengaluru register"}
                              <span style={{"display":"block","color":"var(--text-muted)","font":"var(--type-caption)"}}>
                                {"Natural key: asset_tag"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"96"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-success)","background":"var(--surface-success-soft)"}}>
                                {"Stage 7 of 7, result: 96 applied, confirmed"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Anita Deshpande, IT operations, Bengaluru"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"19 August 2026, 14:22 IST"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(300px, 1.6fr) minmax(84px, .5fr) minmax(300px, 1.6fr) minmax(190px, 1fr) minmax(150px, .9fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0143"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Reconciliation drive count import, flow 06"}
                              <span style={{"display":"block","color":"var(--text-muted)","font":"var(--type-caption)"}}>
                                {"Natural key: asset_tag. State alias Counting, stored code NEEDS_LIVE_WIRE: the flow 06 integers are set in the LLD."}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"320"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-danger)","background":"var(--surface-danger-soft)"}}>
                                {"Stage 6 of 7, halted: 2 rows unwritten, retry required"}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Rohit Menon, IT operations lead"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"18 August 2026, 09:30 IST"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0"}}>
                        {"Waiting is grey: a dry run awaiting review is not an issue. A refusal is grey with a dark outline: a rule holding a job back is the system working. Red is used once here, for the halted run, because somebody has to act on it."}
                      </p>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                      {"\n        "}
                      <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n          "}
                        <div>
                          {"\n            "}
                          <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                            {"Stage 4, dry run: what would change"}
                          </h2>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0"}}>
                            {"Job id BJ-2026-0148. Natural key: asset_tag. File asset-attributes-blr-hyd-2026-08-23.csv, digest 3f9c1a7e42b0. Slice: the 511 rows in this file. As at 23 August 2026, 11:20 IST. "}
                            <strong style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                              {"Nothing below has been written."}
                            </strong>
                          </p>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu label={"Export this diff"} />
                        </div>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-xl)"}}>
                        {"\n          "}
                        <div style={{"display":"grid","gridTemplateColumns":"minmax(360px, 1fr) minmax(420px, 1.4fr)","gap":"var(--space-3xl)","alignItems":"start"}}>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","minWidth":"0"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"Blast radius"}
                            </span>
                            {"\n              "}
                            <p style={{"font":"var(--type-h1)","color":"var(--text-heading)","margin":"0"}}>
                              {"This will change 412 rows."}
                            </p>
                            {"\n              "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"96 rows create a new record, 316 rows change a current value. The other 99 rows change nothing: 84 already match, 12 are held by a gate, 3 are rejected."}
                            </p>
                            {"\n              "}
                            <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                              {"\n                "}
                              <div style={{"display":"flex","justifyContent":"space-between","gap":"var(--space-sm)","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"\n                  "}
                                <span>
                                  {"Rows that would change, against the addressed scope"}
                                </span>
                                {"\n                  "}
                                <span style={{"color":"var(--text-heading)","fontWeight":"600"}}>
                                  {T(v," shareLabel ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div style={{"position":"relative","paddingBottom":"12px"}}>
                                {"\n                  "}
                                <div className={"ui-meter"}>
                                  <div className={"ui-meter__fill"} style={{"width":"8.5%","background":"var(--text-muted)"}} />
                                </div>
                                {"\n                  "}
                                <span style={S(Rs(v,["position: absolute; top: -3px; left: "," barLeft ","; width: 2px; height: 10px; background: var(--text-heading);"]))} />
                                {"\n                  "}
                                <span style={S(Rs(v,["position: absolute; top: 9px; left: "," barLeft ","; transform: translateX(-50%); font: var(--type-caption); font-size: var(--text-2xs); color: var(--text-heading); white-space: nowrap;"]))}>
                                  {"Bar, "}
                                  {T(v," barLabel ")}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"var(--space-md) 0 0"}}>
                                {"Fill: the 412 rows that would change. Marker: the refusal bar. An upload above the bar is refused pending an explicit override."}
                              </p>
                              {"\n                "}
                              <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0","textWrap":"pretty"}}>
                                {"Denominator: 4,820 asset records inside this job's declared scope, laptops on the Bengaluru and Hyderabad registers, as at 23 August 2026, 10:52 IST. This is a scope count, not a fleet count."}
                              </p>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)","minWidth":"0"}}>
                            {"\n              "}
                            <div style={{"display":"grid","gridTemplateColumns":"repeat(5, 1fr)","gap":"var(--space-lg)"}}>
                              {"\n                "}
                              <div className={"ui-stat"}>
                                {"\n                  "}
                                <span className={"ui-stat__label"}>
                                  {"Created"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__value"} style={{"fontSize":"var(--text-2xl)"}}>
                                  {"96"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__sub"}>
                                  {"18.8 percent (96 of 511). New warranty period records."}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div className={"ui-stat"}>
                                {"\n                  "}
                                <span className={"ui-stat__label"}>
                                  {"Updated"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__value"} style={{"fontSize":"var(--text-2xl)"}}>
                                  {"316"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__sub"}>
                                  {"61.8 percent (316 of 511). A superseding row is appended."}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div className={"ui-stat"}>
                                {"\n                  "}
                                <span className={"ui-stat__label"}>
                                  {"Unchanged"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__value"} style={{"fontSize":"var(--text-2xl)"}}>
                                  {"84"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__sub"}>
                                  {"16.4 percent (84 of 511). Already at the value in the file."}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div className={"ui-stat"}>
                                {"\n                  "}
                                <span className={"ui-stat__label"}>
                                  {"Skipped"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__value"} style={{"fontSize":"var(--text-2xl)"}}>
                                  {"12"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__sub"}>
                                  {"2.3 percent (12 of 511). Every one carries its reason."}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div className={"ui-stat"}>
                                {"\n                  "}
                                <span className={"ui-stat__label"}>
                                  {"Rejected"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__value"} style={{"fontSize":"var(--text-2xl)"}}>
                                  {"3"}
                                </span>
                                {"\n                  "}
                                <span className={"ui-stat__sub"}>
                                  {"0.6 percent (3 of 511). Returned as a 3 row file."}
                                </span>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <p style={{"font":"var(--type-caption)","color":"var(--text-faint)","margin":"0"}}>
                              {"Shares are rounded to one decimal and sum to 99.9 percent. Source: dry run of job BJ-2026-0148 against the asset register, read only."}
                            </p>
                            {"\n\n              "}
                            <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-lg)","display":"grid","gridTemplateColumns":"1fr 1fr","gap":"var(--space-lg) var(--space-xl)"}}>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)","display":"block"}}>
                                  {"Rows this execute would write"}
                                </span>
                                {"\n                  "}
                                <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                                  {"412 audit rows, one per changed row. 0 movement rows: this import changes no custody, and the single item edit writes none either. Nothing is deleted, and no superseded value is overwritten."}
                                </p>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)","display":"block"}}>
                                  {"Gates each row passed through"}
                                </span>
                                {"\n                  "}
                                <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                                  {"Scope gate, archive gate, open transfer gate, date sanity gate. The same four the single item form applies, in the same order."}
                                </p>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)","display":"block"}}>
                                  {"Skipped, 12 rows, with reasons"}
                                </span>
                                {"\n                  "}
                                <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                                  {"8 rows: the asset record is archived, disposal complete, and archived records take no writes. 4 rows: the asset is in state 0170 In transit between cities, so attribute writes are held until the transfer closes."}
                                </p>
                                {"\n                "}
                              </div>
                              {"\n                "}
                              <div>
                                {"\n                  "}
                                <span style={{"font":"var(--type-label)","color":"var(--text-heading)","display":"block"}}>
                                  {"Rejected, 3 rows, with reasons"}
                                </span>
                                {"\n                  "}
                                <p style={{"font":"var(--type-caption)","color":"var(--text-body)","margin":"var(--space-3xs) 0 0","textWrap":"pretty"}}>
                                  {"2 rows: the asset tag is not on any record, and a natural key must exist. 1 row: the warranty end date is earlier than the purchase date on the record."}
                                </p>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className={"ui-table__scroll"}>
                        {"\n          "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","padding":"var(--space-sm) var(--space-md) 0"}}>
                          {"Diff mid review. First 7 of 511 rows, in file order. Slice: job BJ-2026-0148, natural key asset_tag. As at 23 August 2026, 11:20 IST. Read only: no row below has been written."}
                        </p>
                        {"\n          "}
                        <div className={"ui-table"} style={{"minWidth":"1140px"}}>
                          {"\n            "}
                          <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"} style={{"textAlign":"right"}}>
                              {"File row"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Asset tag, natural key"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Field"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Value on the record"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Value in the file"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Outcome and reason"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"1"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                              {"ORG-BLR-14822"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Warranty end date"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"14 March 2027"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"30 June 2027"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                {"Created"}
                              </span>
                              {" A new warranty period record. The 14 March 2027 period is superseded, not edited."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"2"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                              {"ORG-BLR-14833"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Model"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Latitude 5430"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Latitude 5440"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                {"Updated"}
                              </span>
                              {" A superseding correction row is appended. The old value stays readable in the record's history."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"3"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                              {"ORG-BLR-15007"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Purchase cost"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"₹68,400"}
                              <span style={{"display":"block","font":"var(--type-caption)","color":"var(--text-muted)"}}>
                                {"Stored as 6840000 paise. Book value is a separate figure and is not touched."}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"₹68,400"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                {"Unchanged"}
                              </span>
                              {" The record already holds this value, so no row would be written."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"4"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                              {"ORG-HYD-09114"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Warranty end date"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Not recorded"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"12 December 2027"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                                {"Created"}
                              </span>
                              {" The first warranty period record for this asset."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"5"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                              {"ORG-BLR-14990"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"All three fields"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"State 0170 In transit between cities"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Not applied"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Skipped"}
                              </span>
                              {" The open transfer gate holds attribute writes until the transfer closes."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"6"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                              {"ORG-BLR-15188"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Warranty end date"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Purchase date 08 August 2025"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"01 January 2024"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Rejected"}
                              </span>
                              {" The date sanity gate refused it: a warranty cannot end before the asset was bought. This row is in the failures file."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .9fr) minmax(160px, 1fr) minmax(200px, 1.2fr) minmax(200px, 1.2fr) minmax(300px, 1.7fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                              {"7"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                              {"ORG-BLR-99001"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"All three fields"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"No record holds this tag"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"color":"var(--text-muted)"}}>
                              {"Not applied"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Rejected"}
                              </span>
                              {" A natural key must already exist. A bulk job never creates an asset record. This row is in the failures file."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                        {"\n          "}
                        <div>
                          {"\n            "}
                          <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                            {"Stage 5, human confirm"}
                          </h3>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-muted)","margin":"var(--space-3xs) 0 0","maxWidth":"68ch","textWrap":"pretty"}}>
                            {T(v," verdictLine ")}
                          </p>
                          {"\n          "}
                        </div>
                        {"\n\n          "}
                        {R(v," withinBar ") ? (<>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-lg)"}}>
                            {"\n              "}
                            <label style={{"display":"flex","gap":"var(--space-sm)","alignItems":"flex-start","font":"var(--type-body-sm)","color":"var(--text-body)","cursor":"pointer"}}>
                              {"\n                "}
                              <input type={"checkbox"} checked={(R(v," ack ")) ?? false} onChange={R(v," toggleAck ")} style={{"width":"18px","height":"18px","margin":"2px 0 0","accentColor":"var(--accent)"}} />
                              {"\n                "}
                              <span style={{"maxWidth":"68ch","textWrap":"pretty"}}>
                                {"I have read the diff. I accept that 412 rows change: 96 created and 316 updated, with 84 unchanged, 12 skipped and 3 rejected, and that 412 audit rows are appended."}
                              </span>
                              {"\n              "}
                            </label>
                            {"\n              "}
                            <div className={"ui-field"} style={{"maxWidth":"560px"}}>
                              {"\n                "}
                              <label className={"ui-field__label"} htmlFor={"s39-reason"}>
                                {"Why this change, in one sentence"}
                              </label>
                              {"\n                "}
                              <textarea id={"s39-reason"} className={"ui-input"} rows={"2"} value={(R(v," reason ")) ?? ''} onChange={R(v," onReason ")} placeholder={"The only thing the system cannot already know."} />
                              {"\n                "}
                              <span className={"ui-field__hint"}>
                                {T(v," gateHint ")}
                                {" Everything else on this job, the file, the counts, the scope, the gates and who you are, is already known and is not asked for again."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div style={{"display":"flex","alignItems":"center","gap":"var(--space-md)","flexWrap":"wrap"}}>
                              {"\n                "}
                              <button type={"button"} className={"ui-btn ui-btn--primary"} disabled={R(v," confirmDisabled ")} onClick={R(v," openConfirm ")}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"16px"}}>
                                  {"fact_check"}
                                </span>
                                {"Confirm and execute 412 rows"}
                              </button>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.ExportMenu label={"Download the full diff"} />
                              </div>
                              {"\n                "}
                              <button type={"button"} className={"ui-btn ui-btn--ghost"}>
                                {"Discard this job"}
                              </button>
                              {"\n              "}
                            </div>
                            {"\n\n              "}
                            {R(v," showConfirm ") ? (<>
                              {"\n                "}
                              <div style={{"border":"2px solid var(--border-accent)","borderRadius":"var(--radius-card)","padding":"var(--space-xl)","background":"var(--surface-card)","display":"flex","flexDirection":"column","gap":"var(--space-md)","maxWidth":"720px"}}>
                                {"\n                  "}
                                <h4 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"0"}}>
                                  {"Confirm against what this will change"}
                                </h4>
                                {"\n                  "}
                                <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0"}}>
                                  {"Job BJ-2026-0148, natural key asset_tag. In plain counts, before anything happens:"}
                                </p>
                                {"\n                  "}
                                <ul style={{"margin":"0","paddingLeft":"var(--space-lg)","display":"flex","flexDirection":"column","gap":"var(--space-2xs)","font":"var(--type-body-sm)","color":"var(--text-body)"}}>
                                  {"\n                    "}
                                  <li>
                                    {"412 rows change. 96 create a record, 316 append a superseding value."}
                                  </li>
                                  {"\n                    "}
                                  <li>
                                    {"84 rows are left alone. 12 are held by a gate. 3 come back as a 3 row file."}
                                  </li>
                                  {"\n                    "}
                                  <li>
                                    {"412 audit rows are appended. 0 movement rows are written."}
                                  </li>
                                  {"\n                    "}
                                  <li>
                                    {"Nothing is deleted and nothing is overwritten. Superseded values stay readable."}
                                  </li>
                                  {"\n                    "}
                                  <li>
                                    {"Rows are applied one at a time. A rejection stops that row, never the batch."}
                                  </li>
                                  {"\n                  "}
                                </ul>
                                {"\n                  "}
                                <div style={{"display":"flex","gap":"var(--space-md)","flexWrap":"wrap","alignItems":"center"}}>
                                  {"\n                    "}
                                  <button type={"button"} className={"ui-btn ui-btn--primary"} onClick={R(v," hand ")}>
                                    {"Execute 412 rows now"}
                                  </button>
                                  {"\n                    "}
                                  <button type={"button"} className={"ui-btn ui-btn--secondary"} onClick={R(v," closeConfirm ")}>
                                    {"Back to the diff"}
                                  </button>
                                  {"\n                  "}
                                </div>
                                {"\n                "}
                              </div>
                              {"\n              "}
                            </>) : null}
                            {"\n\n              "}
                            {R(v," handed ") ? (<>
                              {"\n                "}
                              <div className="sc-host-x" style={{ display: "contents" }}>
                                <__DS.Alert tone={"info"} title={"Handed to the executor, stage 6 of 7"}>
                                  {"\n                  "}
                                  <span>
                                    {"Accepted by Rohit Menon, IT operations lead, with a written reason. The accepted diff is retained with the job. No result is recorded yet: the run has not reported, so there are no applied, skipped or rejected counts for stage 7."}
                                  </span>
                                  {"\n                "}
                                </__DS.Alert>
                              </div>
                              {"\n              "}
                            </>) : null}
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </>) : null}
                        {"\n\n          "}
                        {R(v," aboveBar ") ? (<>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)","border":"1px solid var(--border-strong)","borderRadius":"var(--radius-card)","padding":"var(--space-lg)","maxWidth":"720px"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Refused at stage 4, override not requested"}
                            </span>
                            {"\n              "}
                            <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                              {"Stage 5 does not open while the blast radius sits above the bar. An override is an explicit act by the IT operations lead, recorded with a reason and kept with the job. It has not been requested, so there is nothing to show for it."}
                            </p>
                            {"\n              "}
                            <div style={{"display":"flex","gap":"var(--space-md)","flexWrap":"wrap"}}>
                              {"\n                "}
                              <button type={"button"} className={"ui-btn ui-btn--secondary"}>
                                {"Request an override"}
                              </button>
                              {"\n                "}
                              <button type={"button"} className={"ui-btn ui-btn--ghost"}>
                                {"Split the file by site"}
                              </button>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </>) : null}
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"grid","gridTemplateColumns":"minmax(420px, 1fr) minmax(420px, 1fr)","gap":"var(--space-xl)","alignItems":"stretch"}}>
                      {"\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                        {"\n          "}
                        <div>
                          {"\n            "}
                          <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                            {"Idempotency, shown not implied"}
                          </span>
                          {"\n            "}
                          <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                            {"The same file, uploaded again: job BJ-2026-0147"}
                          </h3>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"The 18:12 run timed out in the browser and Anita could not tell whether it had worked, so she uploaded the file again at 18:40. The dry run answers the question without writing anything: every row is already at the value in the file."}
                        </p>
                        {"\n          "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.Alert tone={"success"} title={"The first run did work"}>
                            {"\n            "}
                            <span>
                              {"All 96 rows were applied by job BJ-2026-0144 on 19 August 2026 at 14:29 IST. Confirmed against the audit rows that run appended."}
                            </span>
                            {"\n          "}
                          </__DS.Alert>
                        </div>
                        {"\n          "}
                        <div style={{"display":"grid","gridTemplateColumns":"repeat(2, minmax(0, 1fr))","gap":"var(--space-md) var(--space-lg)","borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-md)"}}>
                          {"\n            "}
                          <div>
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)","display":"block"}}>
                              {"File digest, both jobs"}
                            </span>
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)","fontVariantNumeric":"tabular-nums"}}>
                              {"a17d4be90c62"}
                            </span>
                          </div>
                          {"\n            "}
                          <div>
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)","display":"block"}}>
                              {"Natural key"}
                            </span>
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                              {"asset_tag"}
                            </span>
                          </div>
                          {"\n            "}
                          <div>
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)","display":"block"}}>
                              {"Dry run outcome"}
                            </span>
                            <span className={"ui-badge"} style={{"color":"var(--text-muted)","background":"var(--surface-inset)"}}>
                              {"96 unchanged, 0 created, 0 updated"}
                            </span>
                          </div>
                          {"\n            "}
                          <div>
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)","display":"block"}}>
                              {"Rows this would write"}
                            </span>
                            <span style={{"font":"var(--type-body-sm)","color":"var(--text-heading)"}}>
                              {"None. 0 audit rows, 0 movement rows."}
                            </span>
                          </div>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"Unchanged is a fact, not a success and not a fault, so it is grey. The green above is on the confirmation that the first run applied, which is a checked truth."}
                        </p>
                        {"\n          "}
                        <p className={"ui-card__foot"}>
                          {"Source: dry run of BJ-2026-0147 and the audit rows appended by BJ-2026-0144. As at 23 August 2026, 11:20 IST."}
                        </p>
                        {"\n        "}
                      </div>
                      {"\n\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-md)"}}>
                        {"\n          "}
                        <div style={{"display":"flex","alignItems":"flex-start","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                          {"\n            "}
                          <div style={{"minWidth":"0"}}>
                            {"\n              "}
                            <span style={{"font":"var(--type-overline)","textTransform":"uppercase","letterSpacing":"var(--tracking-caps)","color":"var(--text-muted)"}}>
                              {"Per row results"}
                            </span>
                            {"\n              "}
                            <h3 style={{"font":"var(--type-h4)","color":"var(--text-heading)","margin":"var(--space-3xs) 0 0"}}>
                              {"Job BJ-2026-0146, location register import"}
                            </h3>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className="sc-host-x" style={{ display: "contents" }}>
                            <__DS.ExportMenu label={"Download failures only, 3 rows"} />
                          </div>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","textWrap":"pretty"}}>
                          {"Applied 94.8 percent (55 of 58). Rejections are per row and never abort the batch: a 200 row file with 3 bad rows loads 197 and hands back a 3 row file. All or nothing on a large file is how people give up and go back to the spreadsheet."}
                        </p>
                        {"\n          "}
                        <div className={"ui-table__scroll"} style={{"border":"0"}}>
                          {"\n            "}
                          <div className={"ui-table"} style={{"minWidth":"0"}}>
                            {"\n              "}
                            <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .8fr) minmax(280px, 1.8fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell ui-table__cell--head"} style={{"textAlign":"right"}}>
                                {"File row"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Location code"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell ui-table__cell--head"}>
                                {"Outcome and reason"}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .8fr) minmax(280px, 1.8fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                                {"14"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                                {"BLR-WF-L3-014"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"Rejected"}
                                </span>
                                {" The seat code is already held by another location record."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .8fr) minmax(280px, 1.8fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                                {"27"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                                {"BLR-WF-L2-118"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"Rejected"}
                                </span>
                                {" Floor L2 is not in the places register for this site."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n              "}
                            <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(70px, .4fr) minmax(150px, .8fr) minmax(280px, 1.8fr)"}}>
                              {"\n                "}
                              <span className={"ui-table__cell"} style={{"textAlign":"right","fontVariantNumeric":"tabular-nums"}}>
                                {"51"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)"}}>
                                {"BLR-WF-L4-002"}
                              </span>
                              {"\n                "}
                              <span className={"ui-table__cell"}>
                                <span className={"ui-tag"}>
                                  <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                    {"block"}
                                  </span>
                                  {"Rejected"}
                                </span>
                                {" The required column seat_count is empty."}
                              </span>
                              {"\n              "}
                            </div>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","textWrap":"pretty"}}>
                          {"The failures file carries these three rows and their reasons in the same columns as the upload, so it can be corrected and uploaded again as a new job. Each rejection is a rule doing its job, so it is grey with a dark outline, not red."}
                        </p>
                        {"\n          "}
                        <p className={"ui-card__foot"}>
                          {"Slice: job BJ-2026-0146, executed 20 August 2026, 15:11 IST. Read from the job's result rows."}
                        </p>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <section style={{"display":"flex","flexDirection":"column","gap":"var(--space-md)"}}>
                      {"\n        "}
                      <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                        {"What a bulk job may never do"}
                      </h2>
                      {"\n        "}
                      <div className={"ui-card"} style={{"gap":"var(--space-lg)"}}>
                        {"\n          "}
                        <div style={{"display":"grid","gridTemplateColumns":"repeat(5, minmax(0, 1fr))","gap":"var(--space-xl)"}}>
                          {"\n            "}
                          <div style={{"display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"block"}
                              </span>
                              {"Refused"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"No bulk wipe or disposal"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"A data gate action is one asset at a time, and Security is the actor. No file can stand in for it."}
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
                              {"Refused"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"No bulk approval"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"An approval is a named person's decision on one request. A column cannot hold a decision."}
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
                              {"Refused"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"No bulk custody overwrite"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"Nothing in a file sets who holds an asset. Custody changes only by a movement raised on that asset, one at a time."}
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
                              {"Refused"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"No bulk correction of the movement log"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"The movement rows and the audit rows are the append only spine. They take no bulk write, ever."}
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
                              {"Refused"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"Nothing that deletes"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-caption)","color":"var(--text-body)","textWrap":"pretty"}}>
                              {"A bulk job creates and supersedes. It has no delete verb to offer."}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n          "}
                        <div style={{"borderTop":"1px solid var(--border-subtle)","paddingTop":"var(--space-lg)","display":"flex","gap":"var(--space-xl)","alignItems":"flex-start","flexWrap":"wrap"}}>
                          {"\n            "}
                          <div style={{"minWidth":"300px","display":"flex","flexDirection":"column","gap":"var(--space-2xs)"}}>
                            {"\n              "}
                            <span className={"ui-tag"} style={{"alignSelf":"flex-start","borderColor":"var(--border-strong)"}}>
                              <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                {"bookmark"}
                              </span>
                              {"The one named exception"}
                            </span>
                            {"\n              "}
                            <span style={{"font":"var(--type-label)","color":"var(--text-heading)"}}>
                              {"A sync's fleet wide bad write, reversed"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <p style={{"font":"var(--type-body-sm)","color":"var(--text-body)","margin":"0","maxWidth":"68ch","textWrap":"pretty","flex":"1"}}>
                            {"When a sync writes one wrong value across many records, the reversal is handed over as its own reviewed operation: raised by name, reviewed by Security, and applied by appending reversing rows. It never edits and never deletes the rows already written. There is deliberately no control for it on this screen, because a general control is how the exception becomes a habit."}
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
                      <div style={{"display":"flex","alignItems":"flex-end","justifyContent":"space-between","gap":"var(--space-md)","flexWrap":"wrap"}}>
                        {"\n          "}
                        <h2 style={{"font":"var(--type-h3)","color":"var(--text-heading)","margin":"0"}}>
                          {"History, with the accepted diff retained"}
                        </h2>
                        {"\n          "}
                        <div className="sc-host-x" style={{ display: "contents" }}>
                          <__DS.ExportMenu label={"Export history"} />
                        </div>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <div className={"ui-table__scroll"}>
                        {"\n          "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"0","padding":"var(--space-sm) var(--space-md) 0"}}>
                          {"Slice: jobs that reached stage 4 or beyond, 18 to 23 August 2026. As at 23 August 2026, 11:20 IST. The accepted diff is what the executor was authorised against and is retained with the job."}
                        </p>
                        {"\n          "}
                        <div className={"ui-table"} style={{"minWidth":"1180px"}}>
                          {"\n            "}
                          <div className={"ui-table__row ui-table__row--head"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(240px, 1.4fr) minmax(180px, 1fr) minmax(300px, 1.7fr) minmax(190px, 1.1fr) minmax(140px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Job id"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Job"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Decided by"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Decision"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Applied"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell ui-table__cell--head"}>
                              {"Diff kept"}
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(240px, 1.4fr) minmax(180px, 1fr) minmax(300px, 1.7fr) minmax(190px, 1.1fr) minmax(140px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0147"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Re-upload of the BJ-2026-0144 file"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Not decided yet"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"No execution offered: the dry run found nothing to apply."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"None. Nothing was written."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <a href={"#"}>
                                {"Dry run retained"}
                              </a>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(240px, 1.4fr) minmax(180px, 1fr) minmax(300px, 1.7fr) minmax(190px, 1.1fr) minmax(140px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0146"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Location register import, Bengaluru Westside"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Sandeep Iyer, IT operations"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Confirmed at stage 5 with a written reason, then executed."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"55 of 58 rows, 3 rejected"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <a href={"#"}>
                                {"Accepted diff"}
                              </a>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(240px, 1.4fr) minmax(180px, 1fr) minmax(300px, 1.7fr) minmax(190px, 1.1fr) minmax(140px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0145"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Asset attribute import, Delhi register"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Not decided"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-tag"}>
                                <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"14px"}}>
                                  {"block"}
                                </span>
                                {"Refused at stage 4"}
                              </span>
                              {" Blast radius 41.7 percent (1,204 of 2,887 records in the Delhi scope), above the bar. No override requested."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"None. Stage 5 never opened."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <a href={"#"}>
                                {"Dry run retained"}
                              </a>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(240px, 1.4fr) minmax(180px, 1fr) minmax(300px, 1.7fr) minmax(190px, 1.1fr) minmax(140px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0144"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Asset attribute import, Bengaluru register"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Anita Deshpande, IT operations"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Confirmed at stage 5 with a written reason, then executed."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"96 of 96 rows"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <a href={"#"}>
                                {"Accepted diff"}
                              </a>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n            "}
                          <div className={"ui-table__row"} style={{"gridTemplateColumns":"minmax(132px, .8fr) minmax(240px, 1.4fr) minmax(180px, 1fr) minmax(300px, 1.7fr) minmax(190px, 1.1fr) minmax(140px, .8fr)"}}>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums","color":"var(--text-heading)","fontWeight":"600"}}>
                              {"BJ-2026-0143"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Reconciliation drive count import, flow 06"}
                              <span style={{"display":"block","color":"var(--text-muted)","font":"var(--type-caption)"}}>
                                {"Stored state code NEEDS_LIVE_WIRE: flow 06 integers are set in the LLD."}
                              </span>
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              {"Rohit Menon, IT operations lead"}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <span className={"ui-badge"} style={{"color":"var(--text-danger)","background":"var(--surface-danger-soft)"}}>
                                {"Halted mid execute"}
                              </span>
                              {" Two rows failed to write at rows 213 and 214. The run stopped there."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"} style={{"fontVariantNumeric":"tabular-nums"}}>
                              {"212 of 320 rows. 2 write failures. 106 rows not attempted, no outcome recorded."}
                            </span>
                            {"\n              "}
                            <span className={"ui-table__cell"}>
                              <a href={"#"}>
                                {"Accepted diff"}
                              </a>
                            </span>
                            {"\n            "}
                          </div>
                          {"\n          "}
                        </div>
                        {"\n        "}
                      </div>
                      {"\n        "}
                      <div style={{"display":"flex","gap":"var(--space-md)","alignItems":"center","flexWrap":"wrap"}}>
                        {"\n          "}
                        <button type={"button"} className={"ui-btn ui-btn--secondary"}>
                          <span className={"ui-icon"} aria-hidden={"true"} style={{"fontSize":"16px"}}>
                            {"restart_alt"}
                          </span>
                          {"Resume BJ-2026-0143 from row 213"}
                        </button>
                        {"\n          "}
                        <span style={{"font":"var(--type-caption)","color":"var(--text-muted)"}}>
                          {"A resume re-runs the remaining rows through all seven stages, starting with a fresh dry run. It does not replay the 212 rows already applied."}
                        </span>
                        {"\n        "}
                      </div>
                      {"\n      "}
                    </section>
                    {"\n\n      "}
                    <div className="sc-host-x" style={{ display: "contents" }}>
                      <__DS.Accordion title={"Definitions, formulas and sources"} subtitle={"22 terms defined"}>
                        {"\n        "}
                        <dl className={"ui-defs"}>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Same door, wider"}
                            </dt>
                            <dd>
                              {"A bulk job produces exactly the rows and passes exactly the gates the single item path would. It has no privileged write route."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Seven stages"}
                            </dt>
                            <dd>
                              {"Upload, parse, validate, dry run, human confirm, execute, result. None is skippable, whatever the row count."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Dry run"}
                            </dt>
                            <dd>
                              {"Stage 4. The diff is computed against the live records and nothing is written. A bulk upload without one is a database write with a spreadsheet in front of it."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Blast radius"}
                            </dt>
                            <dd>
                              {"The rows that would change, as a count and as a share of the addressed scope. Rows that would change, divided by records in the declared scope, times 100."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Addressed scope"}
                            </dt>
                            <dd>
                              {"The records this job's declared filter reaches, named on the job. It is the blast radius denominator. It is never a fleet total: the fleet count is unverified and is not printed in this product."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"The bar"}
                            </dt>
                            <dd>
                              {"The share of the addressed scope above which an upload is refused pending an explicit override. Set on this screen's job policy, shown as a marker on the blast radius meter."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Override"}
                            </dt>
                            <dd>
                              {"An explicit act by the IT operations lead that lets a job above the bar reach stage 5, recorded with a reason and kept with the job. Absent unless requested."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Job id"}
                            </dt>
                            <dd>
                              {"The identifier every bulk job carries, shown on every view of it, for example BJ-2026-0148."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Natural key"}
                            </dt>
                            <dd>
                              {"The column a row is matched on, named on the job, for example asset_tag or location_code. A bulk job matches on it and never creates the record it fails to find."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Idempotency"}
                            </dt>
                            <dd>
                              {"The same file applied twice changes nothing the second time. Rows already at the target value report as unchanged, so a re-upload after a timeout is safe and answers whether the first run worked."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Created"}
                            </dt>
                            <dd>
                              {"A new record or a new period record. A renewal is a new period record, never an edit to the old one."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Updated"}
                            </dt>
                            <dd>
                              {"The current value changes because a superseding row is appended. Nothing is edited in place, and the previous value stays readable."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Unchanged"}
                            </dt>
                            <dd>
                              {"The record already holds the value in the file, so no row is written. A fact, not a success and not a fault, so it is grey."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Skipped, with reason"}
                            </dt>
                            <dd>
                              {"A gate held the row: an archived record, or an asset in state 0170 In transit between cities. The reason is recorded per row."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Rejected, with reason"}
                            </dt>
                            <dd>
                              {"A rule refused the row: a missing natural key, a failed field rule. Per row and never fatal to the batch. A refusal is the system working, so it is grey with a dark outline."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Failures only file"}
                            </dt>
                            <dd>
                              {"The rejected rows and their reasons, in the upload's own columns, offered for download so they can be corrected and raised as a new job."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Movement row and audit row"}
                            </dt>
                            <dd>
                              {"The append only spine. A movement row records a change of custody. An audit row records who changed what and when. Neither is ever edited, deleted or bulk written."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Gate check"}
                            </dt>
                            <dd>
                              {"A rule applied per row before a write: scope, archive, open transfer, date sanity. The same checks the single item form applies, in the same order."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"State code"}
                            </dt>
                            <dd>
                              {"Four digits, xxyy: the place then the state in that place. 0170 is place 01 custody, state 70 In transit between cities. Bulk job stages are not one of the six flows and carry no state code."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"NEEDS_LIVE_WIRE"}
                            </dt>
                            <dd>
                              {"Written where a stored state integer would appear for flows 03 to 06. Those integers are set in the LLD, so the word alias is shown and no number is invented."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Colour on this screen"}
                            </dt>
                            <dd>
                              {"Red means an issue somebody has to act on: here, the halted run only. Grey means waiting, a plain fact, or a refusal, which is a rule working. Green means checked and confirmed. Orange marks the one action being asked for."}
                            </dd>
                          </div>
                          {"\n          "}
                          <div>
                            <dt>
                              {"Money"}
                            </dt>
                            <dd>
                              {"Purchase cost is stored as an integer in paise and rendered in rupees. Purchase cost and book value are separate figures and are never conflated or summed."}
                            </dd>
                          </div>
                          {"\n        "}
                        </dl>
                        {"\n        "}
                        <p style={{"font":"var(--type-caption)","color":"var(--text-muted)","margin":"var(--space-md) 0 0"}}>
                          {"Sources: bulk job records, their retained dry runs and accepted diffs, and the append only audit log, NorthstarOps IT asset management. As at 23 August 2026, 11:20 IST. Every count on this screen drills to the job rows behind it."}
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

  state = { theme: "light", ack: false, reason: "", showConfirm: false, handed: false };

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

  componentWillUnmount() {
    if (this._obs) this._obs.disconnect();
  }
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
    const bar = Number(this.props.blastRadiusBarPercent ?? 10);
    const changed = 412;
    const scope = 4820;
    const share = (changed / scope) * 100;
    const withinBar = share <= bar;
    const needReason = this.props.requireReasonSentence !== false;
    const reasonOk = !needReason || this.state.reason.trim().length >= 12;
    const ready = withinBar && this.state.ack && reasonOk && !this.state.handed;

    return {
      logoTone: this.state.theme === "dark" ? "white" : "colour",
      searchProps: { style: { flex: "1 1 auto", minWidth: 0 } },
      navMain: { groups: this.groups(), active: "bulk", style: { width: "auto", minWidth: 0, flex: "1 1 auto", borderRight: "none", background: "transparent" } },
      navGovernance: { groups: [{ label: "Governance", items: this.governance() }], style: { width: "auto", minWidth: 0, flex: "0 0 auto", borderRight: "none", background: "transparent" } },

      barLabel: bar + " percent",
      barLeft: bar + "%",
      shareLabel: share.toFixed(1) + " percent (412 of 4,820)",
      withinBar,
      aboveBar: !withinBar,
      verdictLine: withinBar
        ? "Blast radius is " + share.toFixed(1) + " percent of the addressed scope, at or under the " + bar + " percent bar, so stage 5 is open. Confirm what will change, in plain counts, before anything happens."
        : "Blast radius is " + share.toFixed(1) + " percent of the addressed scope, above the " + bar + " percent bar. Stage 5 stays shut pending an explicit override.",
      gateHint: needReason
        ? "Both are needed: the acknowledgement, and one sentence saying why."
        : "The acknowledgement is enough on this job: the reason sentence is switched off.",
      ack: this.state.ack,
      toggleAck: () => this.setState(s => ({ ack: !s.ack, showConfirm: false })),
      reason: this.state.reason,
      onReason: e => this.setState({ reason: e.target.value, showConfirm: false }),
      confirmDisabled: !ready,
      showConfirm: this.state.showConfirm && !this.state.handed,
      openConfirm: () => this.setState({ showConfirm: true }),
      closeConfirm: () => this.setState({ showConfirm: false }),
      hand: () => this.setState({ handed: true, showConfirm: false }),
      handed: this.state.handed
    };
  }
}

export default S39BulkJobs
