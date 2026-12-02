// GENERATED from "S40 Application Shell.dc.html" by ops/dc-to-tsx.mjs — do not edit.
// Regenerate:  node ops/dc-to-tsx.mjs "S40 Application Shell"
//
// The vendored design is the visual record and this file is a translation of it,
// graded by ops/pixel-gate.mjs against design/.masters. Editing it by hand puts it out
// of step with the design it implements — change the design, or change the compiler.
// @ts-nocheck
import * as React from 'react'
import { DCLogic, R, Rs, S, T, Arr, HostStyle, DcProps } from '../../dc-runtime'
import './S40ApplicationShell.pseudo.css'

/** The prop defaults declared by the screen itself (its `data-props`). These are the
 *  values the design canvas rendered with, so they are the fixture the pixel gate
 *  grades — sample data by construction, and never a production default. */
export const FIXTURE_PROPS = {
  "content": null,
  "auth": "signed-out",
  "identityName": "",
  "identityRole": "",
  "identityInitials": "",
  "activeRoute": "",
  "routeTitle": "",
  "breadcrumb": "",
  "mobileDestinations": [],
  "badgeCounts": {},
  "onNavigate": null,
  "onSignIn": null,
  "onIdentity": null,
  "onNotifications": null,
  "onSearchSubmit": null,
  "accountOpen": false,
  "identityStatus": "loading",
  "identityEmail": "",
  "roleLabels": [],
  "rolesLoaded": false,
  "logoutStatus": "idle",
  "onClose": null,
  "onIdentityRetry": null,
  "onSignOut": null
}

/** The canvas preview box. Its presence is why the runtime does NOT inject
 *  FULL_PAGE_CSS for this screen (boot(): `if (!parsed.preview)`). */
export const PREVIEW = {"width":1440,"height":1000}

/*
 * S40 Account Menu Candidate
 * UNLOCKED, copied from "S40 Mobile Navigation Candidate" (v1788652125898538) without
 * modifying that source. Adds one controlled account dialog inside the full shell. With
 * accountOpen false, the shell renders exactly as the reference. Mohan locks designs.
 *
 * ADDITIVE CONTRACT (every existing prop, default and behaviour is unchanged)
 *   accountOpen      boolean   false   Dialog renders only when true AND auth is
 *                                      "signed-in". Otherwise nothing visible or
 *                                      focusable is added. The host sets it true from
 *                                      its existing onIdentity() handler.
 *   identityStatus   "loading" | "ready" | "error"   default "loading"
 *   identityName     reused as is; inside the dialog a missing value reads Unavailable
 *   identityEmail    string    ""      missing reads Unavailable, independently of name
 *   roleLabels       string[]  []      shown only as supplied, never edited here
 *   rolesLoaded      boolean   false   false reads "Roles unavailable"; true with an
 *                                      empty list reads "No additional roles assigned"
 *   logoutStatus     "idle" | "pending" | "error"   default "idle". No local success
 *                                      state exists: the host removes the authenticated
 *                                      view after the server confirms.
 *   onClose()          Escape, backdrop click and Close request this. Absent: Close is
 *                      aria-disabled with a plain title and focus moves to the dialog.
 *   MOBILE ENTRY       At or below 720px the desktop identity chip is hidden, so the
 *                      mobile bar carries [data-ui-mobile-identity], an icon-only
 *                      "Your account" control rendered only when auth is "signed-in".
 *                      It calls the same onIdentity() once per activation and follows the
 *                      same availability contract. The host restores focus to whichever
 *                      connected control opened the dialog, including this one.
 *   SHORTCUTS          Ctrl/Cmd+K is swallowed while the account dialog is open so
 *                      background search cannot take focus out of the modal.
 *   onIdentityRetry()  optional Retry on identity error.
 *   onSignOut()        Sign out and "Try signing out again" both call this, once per
 *                      activation. Absent: the button is disabled with a plain reason.
 *
 * FOCUS BOUNDARY
 *   Open: focus Close if onClose exists, else the dialog container. Runs once per open
 *   lifetime, tracked in an instance field, so identity Retry, logout state changes and
 *   rerenders never rerun it. Tab and Shift+Tab are trapped inside the dialog. The
 *   overlay never restores focus itself: the host restores the identity trigger after
 *   onClose(), or focuses the sign-in action after confirmed logout, so a stale hidden
 *   trigger can never receive focus from here.
 *   The account dialog and the mobile destinations sheet are never open together: when
 *   accountOpen turns true the mobile sheet is closed through its existing close path
 *   before account focus is established, and the mobile toggle refuses to open while the
 *   account dialog is up. Account key handling is attached to the dialog element, so it
 *   exists exactly for the open lifetime with nothing to accumulate.
 *
 * S40 Mobile Navigation Candidate (inherited contract follows)
 * UNLOCKED PROPOSAL, copied from "S40 Single Application Shell Candidate" without
 * modifying that source. Not authorisation to change the production mobile posture,
 * which remains no shell chrome below 720px. Mohan locks designs (P8/U3).
 *
 * WHAT THIS ADDS, and nothing else
 *   Below 720px, a shallow header row (logo, routeTitle, one "Go to" control) and a
 *   modal list of host-supplied destinations. Above 720px nothing changes: the desktop
 *   rail, header, collapse control, search, identity and every contract are byte for
 *   byte the single-shell candidate.
 *
 *   mobileDestinations   Array<{ id: string, label: string, icon?: string }>   default []
 *     The host supplies the destinations this person is authorised to reach. The shell
 *     never infers permissions and never falls back to the desktop rail: an absent or
 *     empty list renders no "Go to" control at all. Icons are looked up from RAIL by id
 *     when not supplied; unknown ids fall back to a neutral glyph. Labels come from the
 *     host or from RAIL by id, never invented. The active destination mirrors
 *     activeRoute with aria-current="page" and a visible "Current" word.
 *   Selection calls onNavigate(id) and closes the dialog. Without onNavigate the
 *   control is aria-disabled with a plain explanation and never opens.
 *   Keyboard: Enter or Space opens (native button). Escape closes and returns focus to
 *   the "Go to" control. Tab is trapped inside the dialog while open. When closed the
 *   dialog is not rendered, so nothing focusable is hidden.
 *
 * S40 Single Application Shell Candidate (inherited contract follows)
 * UNLOCKED REVIEW CANDIDATE. Not a replacement for the locked "S40 Application Shell".
 * Derived from panel 1 of that spec. Nothing here is approved, and no STOP condition in
 * components/U1.md is cleared by this file existing. Mohan locks designs (P8/U3).
 *
 * ---------------------------------------------------------------------------
 * RUNTIME HANDOFF CONTRACT
 * ---------------------------------------------------------------------------
 * Helmet JSON metadata is not retained by the React compiler, so the contract lives here
 * in source. Everything that varies is a prop. The shell owns no data and no router.
 *
 * CONTENT
 *   content        ReactNode | null   Rendered inside [data-ui-screen-body] via the pure
 *                                     {{ content }} expression, so React elements and
 *                                     arrays pass through. Default null: the slot is
 *                                     genuinely empty, with no demonstration child.
 *
 * IDENTITY (externally supplied, never invented here)
 *   auth           "signed-out" | "signed-in"   Default "signed-out".
 *   identityName      string   ""  Bound into [data-ui-identity-name].
 *   identityRole      string   ""  Bound into [data-ui-identity-role].
 *   identityInitials  string   ""  Bound into [data-ui-identity-initials], aria-hidden.
 *   NOTE: renderVals must NOT return these five keys. Props merge before renderVals and
 *   returned values win, so returning them would blank whatever the host passed.
 *
 * ROUTE (externally supplied)
 *   activeRoute    string      ""  A route id from RAIL below. Mirrored to
 *                                  aria-current="page" on [data-ui-nav-item].
 *   routeTitle     string      ""  Bound into [data-ui-route-title]. Not derived from the
 *                                  rail: the host names the screen.
 *   breadcrumb     ReactNode|""    Bound into [data-ui-breadcrumb].
 *
 * CALLBACKS (absent callback means a disabled control, never pretend success)
 *   onNavigate(routeId)      Without it, nav items carry aria-disabled="true" and their
 *                            click handler is a no-op, so nothing pretends to navigate.
 *                            They deliberately do NOT take the native disabled attribute:
 *                            that would drop all 30 items out of tab order and out of the
 *                            accessibility tree, making the explanation in their title and
 *                            aria-label unreachable by the people who need it most. Label
 *                            contrast also stays at full strength for the same reason: the
 *                            unwired state is carried by words, not by dimming a rail.
 *   onSignIn()               The signed-out chip. The existing HTTP endpoint is
 *                            /auth/login, but the host binds it; this design does not
 *                            navigate anywhere itself.
 *   onIdentity()             The signed-in chip, for the account menu the host owns.
 *   onNotifications()        Notifications land in Slack; this opens the host's list.
 *   onSearchSubmit(text)     Fired on Enter with the current text. Local text state stays
 *                            in the shell. Ctrl+K, or Cmd+K on a Mac, focuses the input.
 *
 * BADGE CONTRACT
 *   badgeCounts    object  {}   Keyed by route id, e.g. { "exception-queues": 9 }.
 *   A value renders only when it is a finite integer of zero or more. Anything else is
 *   treated as absent. Absent means NO numeric badge at all: the route instead carries a
 *   separate [data-ui-unavailable] indicator reading "No source", with the reason in its
 *   aria-label. The count slot and the unavailable indicator are different elements and
 *   never both render. Zero is never invented; a real zero supplied by the host renders,
 *   because that is the host's fact, not this design's.
 *   Badgeable routes: exception-queues, bulk-jobs. No other route is badged.
 *
 * SOURCE AVAILABILITY, stated honestly
 *   The queue and job counts have no source adapter wired yet. They are unavailable
 *   because nothing reads them, not because authentication is pending. This design makes
 *   no claim about an HTTP status and prints no count of its own.
 *
 * AUTHENTICATION
 *   Google Workspace, tenant ops.example.org.
 *
 * PLACEMENT PROPOSALS, for Mohan's review, NOT approved
 *   Connections and services  -> Governance. Credential-bearing integration surface, so
 *                                it sits beside Integrations and sync health.
 *   IT policy                 -> Governance. The written rule the gates enforce, read
 *                                rarely and changed deliberately.
 *   Request register          -> Today. Absorbing it removes the single-item Requests
 *                                group and lands the rail on eight groups.
 *   Damage recovery           -> Omitted. Explicitly cut from Phase 1, so it gets no rail
 *                                slot rather than an unrouted one.
 *   Groups retained: Today, Assets, Software, People, Places, Money, Insight, Governance.
 *
 * RESPONSIVE
 *   Container query at 1000px forces the collapsed rail in the same frame; the manual
 *   toggle uses data-ui-collapsed on the root and mirrors the same rules, so the forced
 *   collapse still wins at narrow widths. Container query at 720px removes the chrome
 *   entirely and the screen body becomes the whole viewport.
 *   The collapse control reports the state actually on screen. The class measures the
 *   shell element's own width against FORCED_COLLAPSE_PX (window resize, ResizeObserver
 *   where it fires, and a slow poll for hosts that resize the shell silently), so
 *   aria-expanded reads false and the control is aria-disabled with a plain explanation
 *   whenever the container query is holding the rail closed.
 *
 * SIZING, golden ratio ladder (rule 8), NorthstarOps branding retained
 *   Direction from Mohan: keep the NorthstarOps brand (official logo files, ORG semantic
 *   palette, Montserrat 400/600/700, the inherited Phosphor glyph set, kit provenance
 *   DESIGN_SYSTEM_PROJECT_ID) and apply the golden rules document's sizing
 *   and layout. This is deliberate. It is not a switch to any other brand, and not every
 *   rule in that document applies unchanged: the precedence table there already cedes
 *   signature colour, face and link colour to the brand.
 *
 *   Every rendered size is 16px * phi^(n/2), defined once as --ft-* and --sp-* in the
 *   helmet style block. There are no legacy --fs-* tokens and no off-ladder overrides.
 *     Type       nav labels, search, collapse label, identity name: 16px (--ft-2)
 *                group labels, identity role, badges, kbd hints:    12.6px (--ft-1)
 *     Glyphs     rail and header glyphs:                             20.4px (--ft-3)
 *     Controls   nav rows, collapse, header buttons, search field:   41.9px (--ft-6)
 *     Widths     rail expanded 287.1px (--ft-14); collapsed 67.8px (--ft-8), the first
 *                rung that holds a 41.9px control with 16px padding either side
 *     Logo       25.9px tall (--ft-4), width auto, intrinsic ratio preserved
 *     Spacing    2.4 / 3.8 / 6.1 / 9.9 / 16 / 25.9 / 41.9 / 67.8 (--sp-0 to --sp-7)
 *     Line hts   1 / 1.272 / 1.618
 *     Radii      2.4px kbd hints and focus ring, 3.8px controls; nothing rounder
 *     Hairlines  1px borders (--hair) and the 1.5px active tick (--tick) are the two
 *                documented exceptions
 *   The viewport thresholds (1240 / 1000 / 720px) are responsive conditions, not
 *   rendered sizes, and are not on the ladder. Nothing is scaled with a transform or CSS
 *   zoom. The nav scrolls when the window is short; text is never shrunk to fit.
 *
 *   Layout: hairlines carry the structure. Governance is set apart by a hairline and a
 *   surface shift, not a card. Peer items share size, ink and indent; the collapse control
 *   is pinned at the top and the group list scrolls beneath it. The content slot stays
 *   empty; answer lines, metrics and footers belong to the mounted screen.
 *
 * USER-FACING COPY
 *   Tooltips and accessible labels say what a person can or cannot do, in plain language.
 *   Callback names and wiring instructions live in this comment block only, never on
 *   screen.
 */
class S40ApplicationShell extends DCLogic {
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
          <div data-ui-shell={"true"} data-theme={R(v," theme ")} data-ui-active-route={R(v," activeRoute ")} data-ui-auth={R(v," authState ")} data-ui-collapsed={R(v," collapsedAttr ")} style={{"position":"relative","height":"100dvh","display":"flex","background":"var(--s-card)","color":"var(--t-1)","overflow":"hidden"}}>
            <a data-ui-skip={"true"} href={"#app-screen-body"} style={{"padding":"var(--sp-2) var(--sp-3)","background":"var(--s-card)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"700","textDecoration":"none"}}>
              {"Skip to the screen"}
            </a>
            <nav id={"ui-rail"} data-ui-chrome={"true"} data-ui-rail={"true"} aria-label={"Main"} style={{"flex":"0 0 var(--rail-w)","display":"flex","flexDirection":"column","background":"var(--s-rail)","borderRight":"var(--hair) solid var(--s-line)","overflow":"hidden"}}>
              <div style={{"flex":"0 0 auto","borderBottom":"var(--hair) solid var(--s-line)","padding":"var(--sp-2) var(--sp-3)"}}>
                <button type={"button"} data-ui-collapse={"true"} onClick={R(v," toggleCollapse ")} aria-expanded={R(v," railExpanded ")} aria-controls={"ui-rail"} aria-disabled={R(v," collapseAria ")} title={R(v," collapseTip ")} aria-label={R(v," collapseLabel ")} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","width":"100%","minHeight":"var(--row-h)","padding":"0 var(--sp-3)","borderRadius":"var(--r-2)","textAlign":"left","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"600","color":"var(--t-2)","cursor":"pointer"}} className={"scp0 scp1"}>
                  <i className={Rs(v,["ph "," collapseIcon ",""])} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)"}} />
                  <span data-ui-collapse-label={"true"} style={{"minWidth":"0","whiteSpace":"nowrap"}}>
                    {T(v," collapseLabel ")}
                  </span>
                </button>
              </div>
              <div style={{"flex":"1","minHeight":"0","overflowY":"auto","overflowX":"hidden","padding":"var(--sp-2) 0 var(--sp-5)"}}>
                {Arr(R(v," groups ")).map((__it, __i) => { const v9 = { ...v, "g": __it, $index: __i }; return (
                  <React.Fragment key={__i}>
                    <div data-ui-group={R(v9," g.id ")} style={S(Rs(v9,["display:flex;flex-direction:column;gap:0;padding:"," g.pad ",";background:"," g.bg ",";border-top:"," g.topLine ",";margin-top:"," g.topGap ",""]))}>
                      <div data-ui-group-label={"true"} style={{"padding":"var(--sp-3) var(--sp-4) var(--sp-1)"}}>
                        <span style={S(Rs(v9,["font-size:var(--ft-1);font-weight:700;letter-spacing:.08em;text-transform:uppercase;line-height:var(--lh-body);color:"," g.labelFg ",""]))}>
                          {T(v9," g.name ")}
                        </span>
                      </div>
                      <ul>
                        {Arr(R(v9," g.items ")).map((__it, __i) => { const v13 = { ...v9, "it": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <li>
                              <button type={"button"} data-ui-nav-item={R(v13," it.id ")} onClick={R(v13," it.go ")} aria-disabled={R(v13," it.ariaDisabled ")} aria-current={R(v13," it.current ")} title={R(v13," it.tip ")} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","width":"100%","minHeight":"var(--row-h)","padding":"var(--sp-1) var(--sp-4)","textAlign":"left","cursor":"pointer","borderLeft":"var(--tick) solid transparent","background":"transparent"}} className={"scp2 scp1"}>
                                <i className={Rs(v13,["ph "," it.icon ",""])} aria-hidden={"true"} style={S(Rs(v13,["flex:0 0 auto;font-size:var(--ft-3);color:"," it.fg ",""]))} />
                                <span data-ui-rail-label={"true"} style={S(Rs(v13,["flex:1;min-width:0;font-size:var(--ft-2);line-height:var(--lh-body);text-wrap:pretty;font-weight:"," it.weight ",";color:"," it.fg ",""]))}>
                                  {T(v13," it.label ")}
                                </span>
                                {R(v13," it.hasCount ") ? (<>
                                  <span data-ui-badge-slot={R(v13," it.id ")} style={S(Rs(v13,["flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:var(--ft-4);height:var(--ft-3);padding:0 var(--sp-2);border-radius:var(--r-2);font-size:var(--ft-1);font-weight:700;line-height:var(--lh-tight);background:"," it.countBg ",";color:"," it.countFg ",";border:var(--hair) solid "," it.countLine ",""]))}>
                                    {T(v13," it.count ")}
                                  </span>
                                </>) : null}
                                {R(v13," it.unavailable ") ? (<>
                                  <span data-ui-unavailable={R(v13," it.id ")} role={"note"} title={R(v13," it.unavailable ")} aria-label={R(v13," it.unavailable ")} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ft-4)","height":"var(--ft-3)","borderRadius":"var(--r-2)","background":"var(--tint-grey)","color":"var(--t-2)","border":"var(--hair) dashed var(--s-line-2)"}}>
                                    <i className={"ph ph-plugs"} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)"}} />
                                  </span>
                                </>) : null}
                              </button>
                            </li>
                          </React.Fragment>
                        ) })}
                      </ul>
                    </div>
                  </React.Fragment>
                ) })}
              </div>
            </nav>
            <div style={{"flex":"1","minWidth":"0","display":"flex","flexDirection":"column"}}>
              <div data-ui-mobile-nav={"true"} style={{"flex":"0 0 auto","flexDirection":"column","background":"var(--s-card)","borderBottom":"var(--hair) solid var(--s-line)"}}>
                <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","minHeight":"var(--ft-7)","padding":"0 var(--sp-4)"}}>
                  {R(v," isLight ") ? (<>
                    <img src={"./design/brand/logo-horizontal-color.png"} alt={"Northstar Operations"} style={{"flex":"0 0 auto","height":"var(--ft-3)","width":"auto","display":"block"}} />
                  </>) : null}
                  {R(v," isDark ") ? (<>
                    <img src={"./design/brand/logo-horizontal-white.png"} alt={"Northstar Operations"} style={{"flex":"0 0 auto","height":"var(--ft-3)","width":"auto","display":"block"}} />
                  </>) : null}
                  <span style={{"flex":"1","minWidth":"0","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"700","color":"var(--t-1)","overflow":"hidden","textOverflow":"ellipsis","whiteSpace":"nowrap"}}>
                    {T(v," routeTitle ")}
                  </span>
                  {R(v," mobileHasDestinations ") ? (<>
                    <button type={"button"} data-ui-mobile-toggle={"true"} ref={R(v," mobileToggleRef ")} onClick={R(v," mobileOpen ")} aria-haspopup={"dialog"} aria-expanded={R(v," mobileExpanded ")} aria-controls={"ui-mobile-destinations"} aria-disabled={R(v," mobileAria ")} title={R(v," mobileTip ")} aria-label={R(v," mobileTip ")} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"var(--sp-2)","minWidth":"var(--ctl-h)","height":"var(--ctl-h)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp2 scp3"}>
                      <i className={"ph ph-list"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                      <span style={{"whiteSpace":"nowrap"}}>
                        {"Go to"}
                      </span>
                    </button>
                  </>) : null}
                  {R(v," signedIn ") ? (<>
                    <button type={"button"} data-ui-mobile-identity={"true"} onClick={R(v," onIdentity ")} aria-haspopup={"dialog"} aria-controls={"ui-account-dialog"} aria-expanded={R(v," accountExpanded ")} aria-disabled={R(v," identityAria ")} aria-label={"Your account"} title={R(v," identityTip ")} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl-h)","height":"var(--ctl-h)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-1)","cursor":"pointer"}} className={"scp2 scp3"}>
                      <i className={"ph ph-user-circle"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                    </button>
                  </>) : null}
                </div>
              </div>
              {R(v," mobileIsOpen ") ? (<>
                <div data-ui-mobile-scrim={"true"} onClick={R(v," mobileClose ")} style={{"position":"absolute","inset":"0","zIndex":"70","background":"var(--s-page)","opacity":".72"}} />
                <div id={"ui-mobile-destinations"} role={"dialog"} aria-modal={"true"} aria-label={"Go to a destination"} data-ui-mobile-dialog={"true"} onKeyDown={R(v," mobileKey ")} style={{"position":"absolute","top":"0","left":"0","right":"0","zIndex":"71","maxHeight":"100%","display":"flex","flexDirection":"column","background":"var(--s-card)","borderBottom":"var(--hair) solid var(--s-line-2)","overflow":"hidden"}}>
                  <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","minHeight":"var(--ft-7)","padding":"0 var(--sp-4)","borderBottom":"var(--hair) solid var(--s-line)"}}>
                    <span style={{"flex":"1","minWidth":"0","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"700","color":"var(--t-1)"}}>
                      {"Go to"}
                    </span>
                    <button type={"button"} ref={R(v," mobileCloseRef ")} onClick={R(v," mobileClose ")} aria-label={"Close"} title={"Close"} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl-h)","height":"var(--ctl-h)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-2)","cursor":"pointer"}} className={"scp0"}>
                      <i className={"ph ph-x"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                    </button>
                  </div>
                  <nav aria-label={"Destinations"} data-ui-mobile-list={"true"} style={{"flex":"1","minHeight":"0","overflowY":"auto","padding":"var(--sp-2) 0 var(--sp-4)"}}>
                    <ul>
                      {Arr(R(v," mobileDestinations ")).map((__it, __i) => { const v12 = { ...v, "d": __it, $index: __i }; return (
                        <React.Fragment key={__i}>
                          <li>
                            <button type={"button"} data-ui-mobile-item={R(v12," d.id ")} onClick={R(v12," d.go ")} aria-current={R(v12," d.current ")} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","width":"100%","minHeight":"var(--ctl-h)","padding":"var(--sp-1) var(--sp-4)","textAlign":"left","cursor":"pointer","borderLeft":"var(--tick) solid transparent","background":"transparent"}} className={"scp2 scp1"}>
                              <i className={Rs(v12,["ph "," d.icon ",""])} aria-hidden={"true"} style={S(Rs(v12,["flex:0 0 auto;font-size:var(--ft-3);color:"," d.fg ",""]))} />
                              <span style={S(Rs(v12,["flex:1;min-width:0;font-size:var(--ft-2);line-height:var(--lh-body);text-wrap:pretty;font-weight:"," d.weight ",";color:"," d.fg ",""]))}>
                                {T(v12," d.label ")}
                              </span>
                              {R(v12," d.isCurrent ") ? (<>
                                <span style={{"flex":"0 0 auto","fontSize":"var(--ft-1)","fontWeight":"600","color":"var(--t-3)","lineHeight":"var(--lh-body)"}}>
                                  {"Current"}
                                </span>
                              </>) : null}
                            </button>
                          </li>
                        </React.Fragment>
                      ) })}
                    </ul>
                  </nav>
                </div>
              </>) : null}
              <header data-ui-chrome={"true"} style={{"flex":"0 0 auto","background":"var(--s-card)","borderBottom":"var(--hair) solid var(--s-line)"}}>
                <div style={{"display":"flex","alignItems":"center","gap":"var(--sp-4)","padding":"var(--sp-3) var(--sp-5)","flexWrap":"wrap"}}>
                  {R(v," isLight ") ? (<>
                    <img src={"./design/brand/logo-horizontal-color.png"} alt={"Northstar Operations"} style={{"flex":"0 0 auto","height":"var(--ft-4)","width":"auto","display":"block"}} />
                  </>) : null}
                  {R(v," isDark ") ? (<>
                    <img src={"./design/brand/logo-horizontal-white.png"} alt={"Northstar Operations"} style={{"flex":"0 0 auto","height":"var(--ft-4)","width":"auto","display":"block"}} />
                  </>) : null}
                  <span data-ui-route-divider={"true"} style={{"flex":"0 0 auto","width":"var(--hair)","height":"var(--ft-4)","background":"var(--s-line)"}} />
                  <span data-ui-route-title={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"700","color":"var(--t-1)","whiteSpace":"nowrap"}}>
                    {T(v," routeTitle ")}
                  </span>
                  <label data-ui-search-field={"true"} style={{"flex":"1 1 var(--ft-14)","minWidth":"0","display":"flex","alignItems":"center","gap":"var(--sp-3)","height":"var(--ctl-h)","padding":"0 var(--sp-4)","background":"var(--s-sunk)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)"}}>
                    <i className={"ph ph-magnifying-glass"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-3)"}} />
                    <input data-ui-search={"true"} ref={R(v," searchRef ")} value={(R(v," search ")) ?? ''} onChange={R(v," onSearchChange ")} onKeyDown={R(v," onSearchKey ")} placeholder={R(v," searchPlaceholder ")} aria-label={"Search by asset tag, serial or request reference"} aria-describedby={"ui-search-help"} style={{"flex":"1","minWidth":"0","height":"100%","padding":"0","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"400","color":"var(--t-1)","outline":"none"}} />
                    <span data-ui-kbd-hint={"true"} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","gap":"var(--sp-0)"}}>
                      <span style={{"fontSize":"var(--ft-1)","lineHeight":"var(--lh-tight)","fontWeight":"700","color":"var(--t-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-1)","padding":"var(--sp-0) var(--sp-2)"}}>
                        {T(v," metaKey ")}
                      </span>
                      <span style={{"fontSize":"var(--ft-1)","lineHeight":"var(--lh-tight)","fontWeight":"700","color":"var(--t-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-1)","padding":"var(--sp-0) var(--sp-2)"}}>
                        {"K"}
                      </span>
                    </span>
                  </label>
                  <span id={"ui-search-help"} style={{"position":"absolute","left":"-9999px"}}>
                    {T(v," searchHelp ")}
                  </span>
                  <div data-ui-header-actions={"true"} style={{"flex":"0 0 auto","marginLeft":"auto","display":"flex","alignItems":"center","gap":"var(--sp-3)"}}>
                    <button type={"button"} data-ui-notifications={"true"} onClick={R(v," onNotifications ")} aria-disabled={R(v," notificationsAria ")} title={R(v," notificationsTip ")} aria-label={R(v," notificationsTip ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl-h)","height":"var(--ctl-h)","padding":"0","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-2)","cursor":"pointer"}} className={"scp0 scp3"}>
                      <i className={"ph ph-bell"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                    </button>
                    <button type={"button"} onClick={R(v," toggleTheme ")} title={R(v," themeLabel ")} aria-label={R(v," themeLabel ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl-h)","height":"var(--ctl-h)","padding":"0","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-2)","cursor":"pointer"}} className={"scp0 scp3"}>
                      <i className={Rs(v,["ph "," themeIcon ",""])} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                    </button>
                    {R(v," signedOut ") ? (<>
                      <button type={"button"} data-ui-identity={"true"} data-ui-auth={"signed-out"} onClick={R(v," onSignIn ")} aria-disabled={R(v," signInAria ")} title={R(v," signInTip ")} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","height":"var(--ctl-h)","padding":"0 var(--sp-4)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","cursor":"pointer"}} className={"scp2 scp3"}>
                        <i className={"ph ph-user-circle-dashed"} aria-hidden={"true"} style={{"flex":"0 0 auto","fontSize":"var(--ft-3)","color":"var(--t-2)"}} />
                        <span style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"0"}}>
                          <span style={{"fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","whiteSpace":"nowrap"}}>
                            {"Not signed in"}
                          </span>
                          <span style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","whiteSpace":"nowrap"}}>
                            {T(v," signInWord ")}
                          </span>
                        </span>
                      </button>
                    </>) : null}
                    {R(v," signedIn ") ? (<>
                      <button type={"button"} data-ui-identity={"true"} data-ui-auth={"signed-in"} onClick={R(v," onIdentity ")} aria-disabled={R(v," identityAria ")} title={R(v," identityTip ")} style={{"display":"flex","alignItems":"center","gap":"var(--sp-3)","height":"var(--ctl-h)","padding":"0 var(--sp-3) 0 var(--sp-2)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","cursor":"pointer"}} className={"scp2 scp3"}>
                        <span data-ui-identity-initials={"true"} aria-hidden={"true"} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ft-5)","height":"var(--ft-5)","borderRadius":"var(--r-2)","background":"var(--tint-grey)","fontSize":"var(--ft-1)","fontWeight":"700","color":"var(--t-1)"}}>
                          {T(v," identityInitials ")}
                        </span>
                        <span style={{"display":"flex","flexDirection":"column","alignItems":"flex-start","gap":"0"}}>
                          <span data-ui-identity-name={"true"} style={{"fontSize":"var(--ft-2)","fontWeight":"700","color":"var(--t-1)","lineHeight":"var(--lh-body)","whiteSpace":"nowrap"}}>
                            {T(v," identityName ")}
                          </span>
                          <span data-ui-identity-role={"true"} style={{"fontSize":"var(--ft-1)","fontWeight":"400","color":"var(--t-3)","lineHeight":"var(--lh-body)","whiteSpace":"nowrap"}}>
                            {T(v," identityRole ")}
                          </span>
                        </span>
                        <i className={"ph ph-caret-down"} aria-hidden={"true"} style={{"fontSize":"var(--ft-1)","color":"var(--t-3)"}} />
                      </button>
                    </>) : null}
                  </div>
                </div>
                <div data-ui-breadcrumb={"true"} style={{"padding":"0 var(--sp-5)"}}>
                  {T(v," breadcrumb ")}
                </div>
              </header>
              <main data-ui-screen={"true"} id={"ui-screen-body"} tabIndex={"-1"} style={{"flex":"1","minHeight":"0","overflow":"auto","padding":"var(--sp-4) var(--sp-5) var(--sp-5)","background":"var(--s-page)"}}>
                <div data-ui-screen-body={"true"} style={{"minHeight":"100%"}}>
                  {T(v," content ")}
                </div>
              </main>
            </div>
            {R(v," accountIsOpen ") ? (<>
              <div data-ui-account-scrim={"true"} onClick={R(v," accountClose ")} style={{"position":"absolute","inset":"0","zIndex":"80","background":"var(--s-page)","opacity":".72"}} />
              <div id={"ui-account-dialog"} role={"dialog"} aria-modal={"true"} aria-labelledby={"ui-account-title"} data-ui-account-dialog={"true"} ref={R(v," accountDialogRef ")} tabIndex={"-1"} onKeyDown={R(v," accountKey ")}>
                <div style={{"flex":"0 0 auto","display":"flex","alignItems":"center","gap":"var(--sp-3)","minHeight":"var(--ft-7)","padding":"0 var(--sp-4)","borderBottom":"var(--hair) solid var(--s-line)"}}>
                  <h2 id={"ui-account-title"} style={{"flex":"1","minWidth":"0","margin":"0","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"700","color":"var(--t-1)"}}>
                    {"Your account"}
                  </h2>
                  <button type={"button"} data-ui-account-close={"true"} ref={R(v," accountCloseRef ")} onClick={R(v," accountClose ")} aria-disabled={R(v," accountCloseAria ")} aria-label={"Close"} title={R(v," accountCloseTip ")} style={{"flex":"0 0 auto","display":"inline-flex","alignItems":"center","justifyContent":"center","width":"var(--ctl-h)","height":"var(--ctl-h)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","color":"var(--t-2)","cursor":"pointer"}} className={"scp0"}>
                    <i className={"ph ph-x"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                  </button>
                </div>
                <div style={{"flex":"1","minHeight":"0","overflowY":"auto","display":"flex","flexDirection":"column","gap":"var(--sp-4)","padding":"var(--sp-4)"}}>
                  <section aria-labelledby={"ui-account-identity"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                    <h3 id={"ui-account-identity"} style={{"margin":"0","fontSize":"var(--ft-1)","fontWeight":"700","letterSpacing":".08em","textTransform":"uppercase","lineHeight":"var(--lh-body)","color":"var(--t-3)"}}>
                      {"Signed in as"}
                    </h3>
                    <div role={"status"} aria-live={"polite"} aria-atomic={"false"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                      {R(v," accountIdLoading ") ? (<>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"400","color":"var(--t-2)"}}>
                          <i data-ui-account-busy={"true"} className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                          {"Loading account details…"}
                        </span>
                      </>) : null}
                      {R(v," accountIdError ") ? (<>
                        <span style={{"fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"600","color":"var(--t-1)"}}>
                          {"Account details did not load."}
                        </span>
                        {R(v," accountCanRetry ") ? (<>
                          <button type={"button"} data-ui-account-retry={"true"} onClick={R(v," accountRetry ")} style={{"alignSelf":"flex-start","display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","minHeight":"var(--ctl-h)","padding":"0 var(--sp-4)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"600","color":"var(--t-1)","cursor":"pointer"}} className={"scp2"}>
                            <i className={"ph ph-arrows-clockwise"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                            {"Retry"}
                          </button>
                        </>) : null}
                        {R(v," accountNoRetry ") ? (<>
                          <span style={{"fontSize":"var(--ft-1)","lineHeight":"var(--lh-body)","fontWeight":"400","color":"var(--t-3)"}}>
                            {"Retry is not available from here yet."}
                          </span>
                        </>) : null}
                      </>) : null}
                      {R(v," accountIdReady ") ? (<>
                        <span style={S(Rs(v,["font-size:var(--ft-2);line-height:var(--lh-body);font-weight:700;overflow-wrap:anywhere;color:"," accountNameFg ",""]))}>
                          {T(v," accountName ")}
                        </span>
                        <span style={S(Rs(v,["font-size:var(--ft-1);line-height:var(--lh-body);font-weight:400;overflow-wrap:anywhere;color:"," accountEmailFg ",""]))}>
                          {T(v," accountEmail ")}
                        </span>
                      </>) : null}
                    </div>
                  </section>
                  <section aria-labelledby={"ui-account-roles"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","paddingTop":"var(--sp-4)","borderTop":"var(--hair) solid var(--s-line)"}}>
                    <h3 id={"ui-account-roles"} style={{"margin":"0","fontSize":"var(--ft-1)","fontWeight":"700","letterSpacing":".08em","textTransform":"uppercase","lineHeight":"var(--lh-body)","color":"var(--t-3)"}}>
                      {"Roles"}
                    </h3>
                    {R(v," accountRolesUnavailable ") ? (<>
                      <span style={{"fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"400","color":"var(--t-3)"}}>
                        {"Roles unavailable"}
                      </span>
                    </>) : null}
                    {R(v," accountRolesEmpty ") ? (<>
                      <span style={{"fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"400","color":"var(--t-2)"}}>
                        {"No additional roles assigned"}
                      </span>
                    </>) : null}
                    {R(v," accountRoles ") ? (<>
                      <ul style={{"display":"flex","flexWrap":"wrap","gap":"var(--sp-2)"}}>
                        {Arr(R(v," accountRoles ")).map((__it, __i) => { const v13 = { ...v, "r": __it, $index: __i }; return (
                          <React.Fragment key={__i}>
                            <li style={{"display":"inline-flex","alignItems":"center","minHeight":"var(--ft-4)","padding":"0 var(--sp-3)","border":"var(--hair) solid var(--s-line-2)","borderRadius":"var(--r-2)","fontSize":"var(--ft-1)","lineHeight":"var(--lh-body)","fontWeight":"600","color":"var(--t-1)","overflowWrap":"anywhere"}}>
                              {T(v13," r ")}
                            </li>
                          </React.Fragment>
                        ) })}
                      </ul>
                    </>) : null}
                    <span style={{"fontSize":"var(--ft-1)","lineHeight":"var(--lh-loose)","fontWeight":"400","color":"var(--t-3)","textWrap":"pretty"}}>
                      {"Roles are read from your session and cannot be changed here."}
                    </span>
                  </section>
                  <section aria-label={"Sign out"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)","paddingTop":"var(--sp-4)","borderTop":"var(--hair) solid var(--s-line)"}}>
                    <div role={"status"} aria-live={"polite"} style={{"display":"flex","flexDirection":"column","gap":"var(--sp-2)"}}>
                      {R(v," accountLogoutError ") ? (<>
                        <span style={{"fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"600","color":"var(--t-1)","textWrap":"pretty"}}>
                          {"Sign out did not complete. Please try again."}
                        </span>
                      </>) : null}
                      {R(v," accountLogoutPending ") ? (<>
                        <span style={{"display":"inline-flex","alignItems":"center","gap":"var(--sp-2)","fontSize":"var(--ft-1)","lineHeight":"var(--lh-body)","fontWeight":"400","color":"var(--t-2)"}}>
                          {"You stay signed in until the server confirms."}
                        </span>
                      </>) : null}
                    </div>
                    <button type={"button"} data-ui-account-signout={"true"} onClick={R(v," accountSignOut ")} disabled={R(v," accountSignOutOff ")} aria-disabled={R(v," accountSignOutAria ")} aria-busy={R(v," accountSignOutBusy ")} title={R(v," accountSignOutTip ")} style={{"display":"inline-flex","alignItems":"center","justifyContent":"center","gap":"var(--sp-2)","width":"100%","minHeight":"var(--ctl-h)","padding":"0 var(--sp-4)","border":"var(--hair) solid var(--t-1)","borderRadius":"var(--r-2)","fontSize":"var(--ft-2)","lineHeight":"var(--lh-body)","fontWeight":"700","color":"var(--t-1)","cursor":"pointer","background":"transparent"}} className={"scp2"}>
                      {R(v," accountLogoutPending ") ? (<>
                        <i data-ui-account-busy={"true"} className={"ph ph-circle-notch"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                      </>) : null}
                      {R(v," accountLogoutIdleIcon ") ? (<>
                        <i className={"ph ph-sign-out"} aria-hidden={"true"} style={{"fontSize":"var(--ft-3)"}} />
                      </>) : null}
                      {"\n"}
                      {T(v," accountSignOutLabel ")}
                    </button>
                    {R(v," accountSignOutWhy ") ? (<>
                      <span style={{"fontSize":"var(--ft-1)","lineHeight":"var(--lh-loose)","fontWeight":"400","color":"var(--t-3)","textWrap":"pretty"}}>
                        {T(v," accountSignOutWhy ")}
                      </span>
                    </>) : null}
                  </section>
                </div>
              </div>
            </>) : null}
          </div>
        </div>
      </div>
    )
  }

  RAIL = [
    { id: 'today', name: 'Today', items: [
      { id: 'exception-queues', label: 'Exception queues', icon: 'ph-warning-diamond', badgeable: true },
      { id: 'my-work', label: 'My work', icon: 'ph-check-square-offset' },
      { id: 'request-register', label: 'Request register', icon: 'ph-tray' }
    ] },
    { id: 'assets', name: 'Assets', items: [
      { id: 'register', label: 'Register', icon: 'ph-list-magnifying-glass' },
      { id: 'intake-and-capture', label: 'Intake and capture', icon: 'ph-barcode' },
      { id: 'procurement-and-pos', label: 'Procurement and POs', icon: 'ph-receipt' },
      { id: 'transfers', label: 'Transfers', icon: 'ph-arrows-left-right' },
      { id: 'loaner-pool', label: 'Loaner pool', icon: 'ph-laptop' },
      { id: 'returns-and-disposal', label: 'Returns and disposal', icon: 'ph-recycle' },
      { id: 'reconciliation', label: 'Reconciliation', icon: 'ph-scales' }
    ] },
    { id: 'software', name: 'Software', items: [
      { id: 'licence-pools', label: 'Licence pools', icon: 'ph-key' },
      { id: 'products', label: 'Products', icon: 'ph-squares-four' },
      { id: 'onboarding', label: 'Onboarding', icon: 'ph-user-plus' }
    ] },
    { id: 'people', name: 'People', items: [
      { id: 'holdings-by-person', label: 'Holdings by person', icon: 'ph-user-list' },
      { id: 'sponsored-people', label: 'Sponsored people', icon: 'ph-handshake' }
    ] },
    { id: 'places', name: 'Places', items: [
      { id: 'locations-and-cities', label: 'Locations and cities', icon: 'ph-map-pin' }
    ] },
    { id: 'money', name: 'Money', items: [
      { id: 'finance', label: 'Finance', icon: 'ph-coins' },
      { id: 'contracts-and-renewals', label: 'Contracts and renewals', icon: 'ph-file-text' },
      { id: 'vendors', label: 'Vendors', icon: 'ph-storefront' }
    ] },
    { id: 'insight', name: 'Insight', items: [
      { id: 'reports', label: 'Reports', icon: 'ph-chart-bar' },
      { id: 'portfolio', label: 'Portfolio', icon: 'ph-stack' },
      { id: 'archive', label: 'Archive', icon: 'ph-archive' }
    ] },
    { id: 'governance', name: 'Governance', gov: true, items: [
      { id: 'security-console', label: 'Security console', icon: 'ph-shield-check' },
      { id: 'rbac-and-roles', label: 'RBAC and roles', icon: 'ph-identification-badge' },
      { id: 'admin-configuration', label: 'Admin configuration', icon: 'ph-sliders-horizontal' },
      { id: 'integrations-and-sync-health', label: 'Integrations and sync health', icon: 'ph-plugs-connected' },
      { id: 'connections-and-services', label: 'Connections and services', icon: 'ph-flask' },
      { id: 'audit-log', label: 'Audit log', icon: 'ph-list-dashes' },
      { id: 'bulk-jobs', label: 'Bulk jobs', icon: 'ph-queue', badgeable: true },
      { id: 'it-policy', label: 'IT policy', icon: 'ph-scroll' }
    ] }
  ];

  // FORCED_COLLAPSE_PX must match the @container rule in the helmet style block.
  FORCED_COLLAPSE_PX = 1000;
  // MOBILE_PX must match the 720px @container rules in the helmet style block:
  // max-width:720px is mobile, min-width:721px is desktop.
  MOBILE_PX = 720;

  state = { theme: 'light', search: '', collapsed: false, isMac: false, forced: false, mobileOpen: false };

  iconFor(id) {
    for (const g of this.RAIL) for (const it of g.items) if (it.id === id) return it;
    return null;
  }

  mobileOpenFn = () => {
    if (typeof this.props.onNavigate !== 'function') return;
    if (this.accountIsOpen()) return;
    this.setState({ mobileOpen: true });
  };

  mobileCloseFn = () => { this.setState({ mobileOpen: false }); };

  // Focus transfer runs on the open/closed transition, tracked in an instance field so it
  // works whether or not the runtime passes prevState to componentDidUpdate, and whether
  // or not setState callbacks fire. Open: the current destination, else the first item,
  // else the close control, once the dialog DOM exists. Close: back to "Go to", but only
  // while that control is still on screen, so a resize to desktop never focuses hidden
  // mobile chrome.
  _mobileWasOpen = false;
  syncMobileFocus() {
    const now = !!this.state.mobileOpen;
    if (now === this._mobileWasOpen) return;
    this._mobileWasOpen = now;
    const visible = (el) => !!el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
    if (now) {
      // The runtime commits the dialog subtree some frames after setState resolves, so
      // poll until the first destination exists and is visible, bounded at one second,
      // and abort if the dialog closed again in the meantime.
      const deadline = Date.now() + 1000;
      const tryFocus = () => {
        if (!this.state.mobileOpen) return;
        const first = document.querySelector('[data-ui-mobile-list] button[aria-current="page"]') || document.querySelector('[data-ui-mobile-list] button') || this._mobileClose;
        if (visible(first)) { first.focus(); return; }
        if (Date.now() < deadline) setTimeout(tryFocus, 40);
      };
      setTimeout(tryFocus, 0);
    } else if (visible(this._mobileToggle)) {
      this._mobileToggle.focus();
    }
  }
  componentDidUpdate() { this.syncMobileFocus(); this.syncAccountFocus(); }

  // ACCOUNT DIALOG. Open state is host owned (accountOpen prop), so there is no local
  // open flag to drift. Initial focus runs once per open lifetime via _accountWasOpen.
  // While open, syncAccountFocus also RECOVERS focus, but only when the active element has
  // left the dialog, been removed, or been disabled by an update (Retry unmounting into
  // loading, Sign out disabling into pending). Ordinary updates that leave a valid focused
  // control alone do nothing. No document listener is added for this; it runs from
  // componentDidUpdate against the dialog element, so nothing accumulates.
  accountIsOpen() { return this.props.accountOpen === true && this.props.auth === 'signed-in'; }
  _accountWasOpen = false;
  accountFallbackFocus() {
    const visible = (el) => !!el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
    const close = typeof this.props.onClose === 'function' ? this._accountClose : null;
    const target = visible(close) ? close : this._accountDialog;
    if (visible(target)) { target.focus(); return true; }
    return false;
  }
  syncAccountFocus() {
    const now = this.accountIsOpen();
    if (now === this._accountWasOpen) {
      if (!now) return;
      const dlg = this._accountDialog;
      const a = document.activeElement;
      const inside = !!dlg && !!a && a !== document.body && dlg.contains(a);
      const usable = inside && !a.disabled && a.getAttribute('aria-disabled') !== 'true' && a.offsetParent !== null;
      if (!usable) this.accountFallbackFocus();
      return;
    }
    this._accountWasOpen = now;
    if (!now) return;
    if (this.state.mobileOpen) this.mobileCloseFn();
    const deadline = Date.now() + 1000;
    const tryFocus = () => {
      if (!this.accountIsOpen()) return;
      if (this.accountFallbackFocus()) return;
      if (Date.now() < deadline) setTimeout(tryFocus, 40);
    };
    setTimeout(tryFocus, 0);
  }
  accountCloseFn = () => { if (typeof this.props.onClose === 'function') this.props.onClose(); };
  accountKeyFn = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.accountCloseFn(); return; }
    if (e.key !== 'Tab') return;
    const dlg = this._accountDialog;
    if (!dlg) return;
    const f = Array.from(dlg.querySelectorAll('button:not([disabled])')).filter(b => b.offsetParent !== null);
    if (!f.length) { e.preventDefault(); dlg.focus(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dlg)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  mobileKeyFn = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.mobileCloseFn(); return; }
    if (e.key !== 'Tab') return;
    const dlg = document.querySelector('[data-ui-mobile-dialog]');
    if (!dlg) return;
    const f = Array.from(dlg.querySelectorAll('button:not([disabled])')).filter(b => b.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  componentDidMount() {
    let t = null;
    try { t = localStorage.getItem('ui-s40c-theme'); } catch (e) {}
    let mac = false;
    try { mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || ''); } catch (e) {}
    this.setState({ theme: t === 'dark' ? 'dark' : 'light', isMac: mac });
    this._onKey = (e) => {
      const k = (e.key || '').toLowerCase();
      if (k === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        // The account dialog is modal. The shortcut is swallowed rather than moving focus
        // to background search while it is open.
        if (this.accountIsOpen()) return;
        if (this._search) { this._search.focus(); this._search.select(); }
      }
    };
    document.addEventListener('keydown', this._onKey);

    // The rail is force-collapsed below FORCED_COLLAPSE_PX by the @container rule in the
    // helmet style block. Track the same threshold here so the toggle reports what is
    // actually on screen, rather than claiming the rail is expanded while the query holds
    // it closed. The shell fills its window when mounted, so the two agree.
    // Measure the shell element itself, the same box the @container rule reads, so an
    // embedding host that sizes the shell differently from the window still gets the
    // truth. Found by attribute because refs on the template root are not reliable here.
    this._measure = () => {
      const el = document.querySelector('[data-ui-shell]');
      if (!el) return;
      const w = el.getBoundingClientRect().width;
      const forced = w > 0 && w <= this.FORCED_COLLAPSE_PX;
      const patch = {};
      if (forced !== this.state.forced) patch.forced = forced;
      if (w > this.MOBILE_PX && this.state.mobileOpen) patch.mobileOpen = false;
      if (Object.keys(patch).length) this.setState(patch);
    };
    // The shell element mounts after componentDidMount in this runtime, so bind on the
    // next frames until it exists.
    this.bindWidthWatch();
    window.addEventListener('resize', this._measure);
  }

  // Idempotent. Called from mount and from renderVals, so the watcher exists even when
  // the class is hot reloaded without a fresh mount.
  bindWidthWatch() {
    if (this._ro) return;
    if (!this._measure) {
      this._measure = () => {
        const el = document.querySelector('[data-ui-shell]');
        if (!el) return;
        const w = el.getBoundingClientRect().width;
        const forced = w > 0 && w <= this.FORCED_COLLAPSE_PX;
        const patch = {};
        if (forced !== this.state.forced) patch.forced = forced;
        if (w > this.MOBILE_PX && this.state.mobileOpen) patch.mobileOpen = false;
        if (Object.keys(patch).length) this.setState(patch);
      };
    }
    const el = document.querySelector('[data-ui-shell]');
    if (!el) {
      if (!this._raf) this._raf = requestAnimationFrame(() => { this._raf = null; this.bindWidthWatch(); });
      return;
    }
    if (typeof ResizeObserver === 'function') {
      this._ro = new ResizeObserver(() => { this._measure(); requestAnimationFrame(this._measure); });
      this._ro.observe(el);
    } else {
      this._ro = true;
    }
    // Some embedding contexts resize the shell without a window resize event and without
    // a ResizeObserver callback. A slow poll settles those; it reads one rect and writes
    // state only when the answer changes.
    if (!this._poll) this._poll = setInterval(this._measure, 400);
    this._measure();
  }

  componentWillUnmount() {
    if (this._onKey) document.removeEventListener('keydown', this._onKey);
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this._poll) clearInterval(this._poll);
    if (this._ro && this._ro.disconnect) this._ro.disconnect();
    if (this._measure) window.removeEventListener('resize', this._measure);
  }

  toggleTheme = () => {
    const next = this.state.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('ui-s40c-theme', next); } catch (e) {}
    this.setState({ theme: next });
  };

  // A count renders only if the host supplied a finite, non-negative integer.
  readCount(id) {
    const src = this.props.badgeCounts;
    if (!src || typeof src !== 'object') return null;
    const raw = src[id];
    if (typeof raw !== 'number') return null;
    if (!isFinite(raw) || raw < 0 || Math.floor(raw) !== raw) return null;
    return raw;
  }

  renderVals() {
    this.bindWidthWatch();
    const st = this.state;
    const p = this.props;
    const dark = st.theme === 'dark';
    const authState = p.auth === 'signed-in' ? 'signed-in' : 'signed-out';
    const activeRoute = p.activeRoute || '';

    const onNavigate = typeof p.onNavigate === 'function' ? p.onNavigate : null;
    const onSignIn = typeof p.onSignIn === 'function' ? p.onSignIn : null;
    const onIdentity = typeof p.onIdentity === 'function' ? p.onIdentity : null;
    const onNotifications = typeof p.onNotifications === 'function' ? p.onNotifications : null;
    const onSearchSubmit = typeof p.onSearchSubmit === 'function' ? p.onSearchSubmit : null;

    const navOffWhy = 'Navigation is not connected yet, so this cannot be opened from here.';

    const rawDest = Array.isArray(p.mobileDestinations) ? p.mobileDestinations : [];
    const mobileDestinations = rawDest
      .filter(d => d && typeof d === 'object' && typeof d.id === 'string' && d.id)
      .map(d => {
        const known = this.iconFor(d.id);
        const label = typeof d.label === 'string' && d.label ? d.label : (known ? known.label : d.id);
        const icon = typeof d.icon === 'string' && d.icon ? d.icon : (known ? known.icon : 'ph-arrow-right');
        const on = d.id === activeRoute;
        return {
          id: d.id, label, icon,
          current: on ? 'page' : 'false', isCurrent: on,
          fg: on ? 'var(--t-1)' : 'var(--t-2)', weight: on ? '700' : '400',
          go: onNavigate ? () => { onNavigate(d.id); this.mobileCloseFn(); } : () => {}
        };
      });
    const mobileHasDestinations = mobileDestinations.length > 0;
    const mobileIsOpen = st.mobileOpen && mobileHasDestinations && !!onNavigate && !this.accountIsOpen();

    const accountIsOpen = this.accountIsOpen();
    const onClose = typeof p.onClose === 'function';
    const onIdentityRetry = typeof p.onIdentityRetry === 'function';
    const onSignOut = typeof p.onSignOut === 'function';
    const idStatus = p.identityStatus === 'ready' ? 'ready' : p.identityStatus === 'error' ? 'error' : 'loading';
    const loStatus = p.logoutStatus === 'pending' ? 'pending' : p.logoutStatus === 'error' ? 'error' : 'idle';
    const nameRaw = typeof p.identityName === 'string' ? p.identityName.trim() : '';
    const emailRaw = typeof p.identityEmail === 'string' ? p.identityEmail.trim() : '';
    const roles = Array.isArray(p.roleLabels) ? p.roleLabels.filter(r => typeof r === 'string' && r.trim()).map(r => r.trim()) : [];
    const rolesLoaded = p.rolesLoaded === true;
    const signOutOff = !onSignOut || loStatus === 'pending';

    const groups = this.RAIL.map(g => ({
      id: g.id,
      name: g.name,
      bg: g.gov ? 'var(--s-gov)' : 'transparent',
      pad: g.gov ? '0 0 var(--sp-2)' : '0',
      topLine: g.gov ? 'var(--hair) solid var(--s-line-2)' : 'none',
      topGap: g.gov ? 'var(--sp-3)' : '0',
      labelFg: g.gov ? 'var(--t-2)' : 'var(--t-3)',
      items: g.items.map(it => {
        const on = it.id === activeRoute;
        const count = it.badgeable ? this.readCount(it.id) : null;
        const hasCount = count !== null;
        return {
          id: it.id,
          label: it.label,
          icon: it.icon,
          current: on ? 'page' : 'false',
          fg: on ? 'var(--t-1)' : 'var(--t-2)',
          weight: on ? '700' : '400',
          ariaDisabled: onNavigate ? 'false' : 'true',
          tip: onNavigate ? g.name + ', ' + it.label : it.label + '. ' + navOffWhy,
          go: onNavigate ? () => onNavigate(it.id) : () => {},
          hasCount,
          count: hasCount ? String(count) : '',
          countBg: on ? 'var(--s-page)' : 'var(--tint-grey)',
          countFg: 'var(--t-1)',
          countLine: 'var(--s-line-2)',
          unavailable: it.badgeable && !hasCount
            ? it.label + ' has no count yet. Nothing is reading it, so no number is shown.'
            : ''
        };
      })
    }));

    return {
      theme: st.theme, isDark: dark, isLight: !dark,
      themeIcon: dark ? 'ph-sun' : 'ph-moon-stars',
      themeLabel: dark ? 'Switch to the light theme' : 'Switch to the dark theme',
      toggleTheme: this.toggleTheme,

      groups, activeRoute, authState,
      signedIn: authState === 'signed-in',
      signedOut: authState === 'signed-out',

      mobileDestinations, mobileHasDestinations, mobileIsOpen,
      mobileExpanded: mobileIsOpen ? 'true' : 'false',
      mobileAria: onNavigate ? 'false' : 'true',
      mobileTip: onNavigate ? 'Go to another destination' : 'Navigation is not connected yet.',
      mobileOpen: this.mobileOpenFn, mobileClose: this.mobileCloseFn, mobileKey: this.mobileKeyFn,
      mobileToggleRef: (el) => { this._mobileToggle = el; },
      mobileCloseRef: (el) => { this._mobileClose = el; },

      collapsedAttr: st.collapsed ? 'true' : 'false',
      // Reported state is what is on screen: the manual toggle OR the width-forced close.
      railExpanded: (st.collapsed || st.forced) ? 'false' : 'true',
      collapseLabel: (st.collapsed || st.forced) ? 'Expand the rail' : 'Collapse the rail',
      collapseIcon: (st.collapsed || st.forced) ? 'ph-sidebar' : 'ph-sidebar-simple',
      collapseAria: st.forced ? 'true' : 'false',
      collapseTip: st.forced
        ? 'The rail is collapsed because the window is narrow. Widen the window to show the labels.'
        : (st.collapsed ? 'Expand the rail' : 'Collapse the rail'),
      toggleCollapse: () => { if (!st.forced) this.setState({ collapsed: !st.collapsed }); },

      search: st.search,
      searchRef: (el) => { this._search = el; },
      metaKey: st.isMac ? 'Cmd' : 'Ctrl',
      // Kept short so it reads in full when the header compresses. The accessible label
      // on the input carries the longer description.
      searchPlaceholder: 'Tag, serial or request number',
      searchHelp: onSearchSubmit
        ? 'Press Enter to search. Press ' + (st.isMac ? 'Command' : 'Control') + ' and K from anywhere to focus this field.'
        : 'Search is not connected yet. You can type here, but there is nothing to search against.',
      onSearchChange: (e) => this.setState({ search: e.target.value }),
      onSearchKey: (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (onSearchSubmit) onSearchSubmit(this.state.search);
      },

      onNotifications: onNotifications || (() => {}),
      notificationsAria: onNotifications ? 'false' : 'true',
      notificationsTip: onNotifications
        ? 'Notifications. They arrive in Slack, and this lists what landed there.'
        : 'Notifications are not connected yet.',

      onSignIn: onSignIn || (() => {}),
      signInAria: onSignIn ? 'false' : 'true',
      signInWord: 'Sign in with Google Workspace',
      signInTip: onSignIn
        ? 'Sign in with Google Workspace, tenant ops.example.org.'
        : 'Sign in is not connected yet. Nothing is assumed about who you are.',

      onIdentity: onIdentity || (() => {}),
      identityAria: onIdentity ? 'false' : 'true',
      identityTip: onIdentity
        ? 'Account, signed in with Google Workspace.'
        : 'The account menu is not connected yet.',

      accountIsOpen,
      accountExpanded: accountIsOpen ? 'true' : 'false',
      accountDialogRef: (el) => { this._accountDialog = el; },
      accountCloseRef: (el) => { this._accountClose = el; },
      accountClose: this.accountCloseFn, accountKey: this.accountKeyFn,
      accountCloseAria: onClose ? 'false' : 'true',
      accountCloseTip: onClose ? 'Close' : 'Close is not connected yet.',
      accountIdLoading: idStatus === 'loading', accountIdError: idStatus === 'error', accountIdReady: idStatus === 'ready',
      accountCanRetry: idStatus === 'error' && onIdentityRetry, accountNoRetry: idStatus === 'error' && !onIdentityRetry,
      accountRetry: onIdentityRetry ? () => p.onIdentityRetry() : () => {},
      accountName: nameRaw || 'Unavailable', accountNameFg: nameRaw ? 'var(--t-1)' : 'var(--t-3)',
      accountEmail: emailRaw || 'Unavailable', accountEmailFg: emailRaw ? 'var(--t-2)' : 'var(--t-3)',
      accountRolesUnavailable: !rolesLoaded,
      accountRolesEmpty: rolesLoaded && roles.length === 0,
      accountRoles: rolesLoaded && roles.length ? roles : null,
      accountLogoutPending: loStatus === 'pending', accountLogoutError: loStatus === 'error',
      accountLogoutIdleIcon: loStatus !== 'pending',
      accountSignOut: onSignOut && loStatus !== 'pending' ? () => p.onSignOut() : () => {},
      accountSignOutOff: signOutOff, accountSignOutAria: signOutOff ? 'true' : 'false',
      accountSignOutBusy: loStatus === 'pending' ? 'true' : 'false',
      accountSignOutLabel: loStatus === 'pending' ? 'Signing out…' : loStatus === 'error' ? 'Try signing out again' : 'Sign out',
      accountSignOutTip: !onSignOut ? 'Sign out is not connected yet.' : loStatus === 'pending' ? 'Signing out. Please wait.' : 'Sign out of this account',
      accountSignOutWhy: !onSignOut ? 'Sign out is not connected yet, so it cannot be done from here.' : ''
    };
  }
}

export default S40ApplicationShell
