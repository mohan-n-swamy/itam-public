// GENERATED from "S7 Estate At A Glance.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S7 Estate At A Glance"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import { DS as __DS } from '../../design-system' // DefinitionsPanel, Icon, ThemeToggle
import './S7EstateAtAGlance.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":430,"height":1400}

class S7EstateAtAGlance extends DCLogic {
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
          {"\n      "}
          {"\n\n      "}
          <div className={"wrap fx col gap21"} data-screen-label={"Estate at a glance"}>
            {"\n\n        "}
            <div className={"fx col gap8"}>
              {"\n          "}
              <div className={"fx ac jb gap12"}>
                {"\n            "}
                <span className={"ov"}>
                  {"NorthstarOps IT asset management"}
                </span>
                {"\n            "}
                <div className="sc-host-x" style={{ display: "contents" }}>
                  <__DS.ThemeToggle compact={R(v," true ")} />
                </div>
                {"\n          "}
              </div>
              {"\n          "}
              <h1 className={"h1"}>
                {"Estate at a glance"}
              </h1>
              {"\n          "}
              <p className={"sm"}>
                {T(v," slice ")}
              </p>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className={"card fx col gap16"}>
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <h2 className={"h2"}>
                  {"Budget position"}
                </h2>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," budgetSlice ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <hr className={"rule"} />
              {"\n          "}
              {Arr(R(v," budget ")).map((__it, __i) => { const v8 = { ...v, "b": __it, $index: __i }; return (
                <React.Fragment key={__i}>
                  {"\n            "}
                  <div className={"fx col gap4"}>
                    {"\n              "}
                    <div className={"kv"}>
                      {"\n                "}
                      <span className={"lbl"}>
                        {T(v8," b.label ")}
                      </span>
                      {"\n                "}
                      <span className={Rs(v8,["num2 "," b.tone ",""])}>
                        {T(v8," b.value ")}
                      </span>
                      {"\n              "}
                    </div>
                    {"\n              "}
                    <span className={"sm"}>
                      {T(v8," b.note ")}
                    </span>
                    {"\n            "}
                  </div>
                  {"\n          "}
                </React.Fragment>
              ) })}
              {"\n          "}
              <div className={"acc"}>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," neverSum ")}
                </span>
                {"\n          "}
              </div>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className={"card fx col gap16"}>
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <h2 className={"h2"}>
                  {"Run rate"}
                </h2>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," runSlice ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <hr className={"rule"} />
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <span className={"num"}>
                  {T(v," runRate ")}
                </span>
                {"\n            "}
                <div className={"fx ac gap8"}>
                  {"\n              "}
                  <div className="sc-host-x" style={{ display: "contents" }}>
                    <__DS.Icon name={R(v," runIcon ")} size={R(v," 18 ")} />
                  </div>
                  {"\n              "}
                  <span className={"lbl"}>
                    {T(v," runDelta ")}
                  </span>
                  {"\n            "}
                </div>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," runNote ")}
                </span>
                {"\n          "}
              </div>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className={"card fx col gap16"}>
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <h2 className={"h2"}>
                  {"Capital held"}
                </h2>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," capSlice ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <hr className={"rule"} />
              {"\n          "}
              {Arr(R(v," capital ")).map((__it, __i) => { const v8 = { ...v, "c": __it, $index: __i }; return (
                <React.Fragment key={__i}>
                  {"\n            "}
                  <div className={"fx col gap8"}>
                    {"\n              "}
                    <div className={"kv"}>
                      {"\n                "}
                      <span className={"lbl"}>
                        {T(v8," c.label ")}
                      </span>
                      {"\n                "}
                      <span className={"num2"}>
                        {T(v8," c.value ")}
                      </span>
                      {"\n              "}
                    </div>
                    {"\n              "}
                    <div className={"track"}>
                      <div className={"fill"} style={S(R(v8," c.fillStyle "))} />
                    </div>
                    {"\n              "}
                    <span className={"sm"}>
                      {T(v8," c.note ")}
                    </span>
                    {"\n            "}
                  </div>
                  {"\n          "}
                </React.Fragment>
              ) })}
              {"\n          "}
              <div className={"acc"}>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," neverCombine ")}
                </span>
                {"\n          "}
              </div>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className={"card fx col gap16"}>
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <h2 className={"h2"}>
                  {"Capex forecast"}
                </h2>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," capexSlice ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <hr className={"rule"} />
              {"\n          "}
              {Arr(R(v," capex ")).map((__it, __i) => { const v8 = { ...v, "w": __it, $index: __i }; return (
                <React.Fragment key={__i}>
                  {"\n            "}
                  <div className={"fx col gap8"}>
                    {"\n              "}
                    <div className={"kv"}>
                      {"\n                "}
                      <span className={"lbl"}>
                        {T(v8," w.label ")}
                      </span>
                      {"\n                "}
                      <span className={"num2"}>
                        {T(v8," w.value ")}
                      </span>
                      {"\n              "}
                    </div>
                    {"\n              "}
                    <div className={"bar"} style={S(R(v8," w.barStyle "))} />
                    {"\n              "}
                    <span className={"sm"}>
                      {T(v8," w.cause ")}
                    </span>
                    {"\n            "}
                  </div>
                  {"\n          "}
                </React.Fragment>
              ) })}
              {"\n          "}
              <div className={"acc"}>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," neverBlend ")}
                </span>
                {"\n          "}
              </div>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className={"card fx col gap16"}>
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <h2 className={"h2"}>
                  {"Orphan spend"}
                </h2>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," orphanSlice ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <hr className={"rule"} />
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <span className={"num issue"}>
                  {T(v," orphanMonthly ")}
                </span>
                {"\n            "}
                <span className={"lbl"}>
                  {T(v," orphanPer ")}
                </span>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," orphanNote ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <div className={"fx col gap8"}>
                {"\n            "}
                {Arr(R(v," orphans ")).map((__it, __i) => { const v9 = { ...v, "o": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    {"\n              "}
                    <div className={"kv"}>
                      {"\n                "}
                      <span className={"sm"}>
                        {T(v9," o.label ")}
                      </span>
                      {"\n                "}
                      <span className={"lbl tab"}>
                        {T(v9," o.value ")}
                      </span>
                      {"\n              "}
                    </div>
                    {"\n            "}
                  </React.Fragment>
                ) })}
                {"\n          "}
              </div>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className={"card fx col gap16"}>
              {"\n          "}
              <div className={"fx col gap4"}>
                {"\n            "}
                <h2 className={"h2"}>
                  {"No fleet total is printed here"}
                </h2>
                {"\n          "}
              </div>
              {"\n          "}
              <hr className={"rule"} />
              {"\n          "}
              <span className={"sm"}>
                {T(v," noFleet ")}
              </span>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className={"card fx col gap16"}>
              {"\n          "}
              <div className={"fx col gap8"}>
                {"\n            "}
                <span className={"ov"}>
                  {"Read this before you trust anything above"}
                </span>
                {"\n            "}
                <h2 className={"h2"}>
                  {"Register accuracy"}
                </h2>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," accSlice ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <hr className={"rule"} />
              {"\n          "}
              <div className={"fx col gap8"}>
                {"\n            "}
                <span className={"num"}>
                  {T(v," accuracy ")}
                </span>
                {"\n            "}
                <div className={"track"}>
                  <div className={"fill"} style={S(R(v," accFill "))} />
                </div>
                {"\n            "}
                <span className={"lbl"}>
                  {T(v," accCount ")}
                </span>
                {"\n          "}
              </div>
              {"\n          "}
              <div className={"fx col gap8"}>
                {"\n            "}
                {Arr(R(v," accRows ")).map((__it, __i) => { const v9 = { ...v, "a": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    {"\n              "}
                    <div className={"kv"}>
                      {"\n                "}
                      <span className={"sm"}>
                        {T(v9," a.label ")}
                      </span>
                      {"\n                "}
                      <span className={Rs(v9,["lbl tab "," a.tone ",""])}>
                        {T(v9," a.value ")}
                      </span>
                      {"\n              "}
                    </div>
                    {"\n            "}
                  </React.Fragment>
                ) })}
                {"\n          "}
              </div>
              {"\n          "}
              <div className={"acc"}>
                {"\n            "}
                <span className={"sm"}>
                  {T(v," inherits ")}
                </span>
                {"\n          "}
              </div>
              {"\n        "}
            </div>
            {"\n\n        "}
            <div className="sc-host-x" style={{ display: "contents" }}>
              <__DS.DefinitionsPanel title={"Definitions, formulas and sources"} items={R(v," definitions ")} />
            </div>
            {"\n\n        "}
            <span className={"sm"}>
              {T(v," footer ")}
            </span>
            {"\n      "}
          </div>
          {"\n    "}
        </div>
      </div>
    )
  }

        renderVals() {
          const inr = (paise) => {
            const r = Math.round(paise / 100);
            return "₹" + r.toLocaleString("en-IN");
          };
          return {
            slice: "Owned and rented laptops and desktops across Bengaluru, Hyderabad, Delhi and Noida. Financial year 2026 to 2027, quarter 2. As at 23 August 2026, 04:40 IST.",

            budgetSlice: "Quarter 2, July to September 2026. IT hardware budget line only.",
            budget: [
              { label: "Actual, invoiced and received", value: inr(4820000000), tone: "", note: "38 purchase records, all with an invoice on file." },
              { label: "Committed, ordered not yet received", value: inr(1794000000), tone: "", note: "9 purchase orders raised, none invoiced. Committed starts at PO raised." },
              { label: "Remaining against the quarter", value: inr(2386000000), tone: "", note: "Budget less actual less committed. Nothing else is deducted." },
              { label: "Projected overrun", value: inr(0), tone: "good", note: "None projected. The joiner wave below is inside the remaining figure." }
            ],
            neverSum: "Actual and committed are never added together. Actual is money that has left, committed is money promised against an order that can still be cancelled. Summing them counts the same intent twice and reads as a larger spend than has occurred.",

            runSlice: "August 2026, 1 to 23 August. Compared against the same 23 days of July, so the two windows are the same length.",
            runRate: inr(1640000000),
            runIcon: "trending_down",
            runDelta: "Down 8.4 percent against 1 to 23 July 2026",
            runNote: "The same 23 days of July ran at ₹17,90,000. July closed at ₹23,40,000, which is a longer window and is not what this figure is compared against. The fall is the replacement wave finishing, not a policy change.",

            capSlice: "Book value at 23 August 2026, straight line, from the purchase records held.",
            capital: [
              { label: "Owned, book value", value: inr(11240000000), fillStyle: "width:74%;background:var(--chart-1)", note: "Capitalised, depreciating. 214 units with a purchase record and a start date." },
              { label: "Rented, monthly commitment", value: inr(386000000), fillStyle: "width:26%;background:var(--chart-2)", note: "Opex. Never depreciates and never appears in book value." }
            ],
            neverCombine: "Owned and rented are never combined into one capital figure. A rented machine is an operating expense with no book value, so adding it to owned capital makes the balance sheet disagree with the register.",

            capexSlice: "Quarter 3, October to December 2026. Draft, prices current as at 21 August 2026.",
            capex: [
              { label: "Replacement wave", value: inr(2960000000), barStyle: "width:68%;background:var(--chart-1)", cause: "37 units reaching end of life on age or on a third repair. Timing is ours to choose, and the lever is the policy dial." },
              { label: "Joiner wave", value: inr(1390000000), barStyle: "width:32%;background:var(--chart-2)", cause: "18 confirmed joiners with start dates in the quarter. Timing is set by hiring, and the lever is the pool, not the budget." }
            ],
            neverBlend: "The two waves are never blended into one capex number. They have different causes, different timing and different levers, and a single figure hides which one you can actually move.",

            orphanSlice: "Licence seats and connections with no live holder. As at 23 August 2026.",
            orphanMonthly: inr(9420000),
            orphanPer: "per month, leaving every month until somebody reclaims it",
            orphanNote: "Shown as money and not as a count, because a count of 23 does not tell you what it costs to leave it alone.",
            orphans: [
              { label: "Google Workspace seats, no live holder", value: inr(4560000) },
              { label: "Microsoft 365 seats, no live holder", value: inr(3120000) },
              { label: "Mobile connections, holder left", value: inr(1740000) }
            ],

            noFleet: "The fleet count is unverified, so no total appears anywhere on this screen. The reconciliation drive is open and the people sync is degraded, so any total printed today would be a guess wearing the clothes of a fact. Every figure above states the slice it covers instead.",

            accSlice: "Reconciliation cycle REC-2026-Q3, opened 15 August 2026, still open. Population 343 records.",
            accuracy: "91.8 percent",
            accFill: "width:91.8%;background:var(--text-success)",
            accCount: "178 of 194 verified records matched the register",
            accRows: [
              { label: "Records verified so far", value: "194 of 343", tone: "" },
              { label: "Found, not in the register", value: "6", tone: "issue" },
              { label: "In the register, not found", value: "4", tone: "issue" },
              { label: "Coverage of the cycle", value: "56.6 percent (194 of 343)", tone: "" }
            ],
            inherits: "Every figure above inherits this number. The cycle is not finished, so the accuracy shown is over the records walked so far and not over the whole population. It is placed last on purpose: a summary that hides how accurate its own register is invites every figure above it to be trusted more than it has earned.",

            definitions: [
              { k: "Actual", v: "Money invoiced and received against the quarter's hardware budget line. It is the sum of invoiced purchase records in the quarter." },
              { k: "Committed", v: "Money promised against a purchase order that has been raised and not yet invoiced. It is the sum of open purchase orders, and it is never added to actual." },
              { k: "Remaining", v: "Budget less actual less committed. Nothing else is deducted." },
              { k: "Run rate", v: "Hardware spend over a window, compared against the same number of days in the previous month so the two windows are the same length." },
              { k: "Book value", v: "Owned assets only, straight line depreciation from the purchase record's start date. Rented assets are opex and have no book value." },
              { k: "Replacement wave", v: "Units reaching end of life on age or on a third repair in twelve months. Timing is chosen by policy, so this is the number you can move." },
              { k: "Joiner wave", v: "Machines needed for confirmed joiners with a start date in the quarter. Timing is set by hiring, and the lever is the pool rather than the budget." },
              { k: "Orphan spend", v: "Monthly cost of licence seats and connections with no live holder, shown as money rather than as a count because money is what makes someone act." },
              { k: "Register accuracy", v: "Share of verified records in the open reconciliation cycle that matched the register. It is matched divided by verified, times one hundred." },
              { k: "Coverage", v: "Share of the cycle population walked so far. It is verified divided by population, times one hundred. Accuracy is measured only over records walked, never over the whole population." },
            ],

            footer: "This screen writes nothing. It reads the register, the purchase records and the open reconciliation cycle. Figures drill to their evidence in the full product."
          };
        }
      }

export default S7EstateAtAGlance
