import * as React from 'react'
import ItamLogin from '../login/ItamLogin'
import S40Generated from '../screens/generated/S40ApplicationShell'
import S8Live from '../screens/live/S8ExceptionQueues'
import ExitProposalsWorkspace from '../screens/live/ExitProposalsWorkspace'
import FaultWorkspace from '../screens/live/FaultWorkspace'
import StaleReservationWorkspace from '../screens/live/StaleReservationWorkspace'
import S9Live, { type AssetFilters } from '../screens/live/S9AssetRegister'
import S10Live from '../screens/live/S10AssetDetail'
import S11Live from '../screens/live/S11IntakeAndScanCapture'
import RequestWorkspace from '../screens/live/S44RequestWorkspace'
import EstateWorkspace, { type EstateDestination } from '../screens/live/EstateWorkspace'
import CustodyWorkspace, { type CustodyDestination } from '../screens/live/CustodyWorkspace'
import type { LoanEntry } from '../screens/live/custody-content'
import ProcurementWorkspace, { type ProcurementDestination } from '../screens/live/ProcurementWorkspace'
import SoftwareWorkspace from '../screens/live/SoftwareWorkspace'
import ReconciliationWorkspace from '../screens/live/ReconciliationWorkspace'
import SecurityWorkspace from '../screens/live/SecurityWorkspace'
import PolicyWorkspace from '../screens/live/PolicyWorkspace'
import RbacWorkspace from '../screens/live/RbacWorkspace'
// rigor: small — root's integration-mount pass (claude-finance, glm-places lanes); governed by .session/itam-operational-launch/swarm/common.md.
import FinanceWorkspace from '../screens/live/FinanceWorkspace'
import SponsoredWorkspace from '../screens/live/SponsoredWorkspace'
import ReportWorkspace from '../screens/live/ReportWorkspace'
import ArchiveWorkspace from '../screens/live/ArchiveWorkspace'
import BulkWorkspace from '../screens/live/BulkWorkspace'
import { canReadQueues, accountRoleLabels, identityName, identityInitials, logoutSession, readSession, type SessionResult } from './auth'
import { searchExact } from './global-search'
import { pendingRequestId, clearPendingRequest } from './request-link'

// Filter the generated render values only. The compiled shell retains all markup,
// styles and behavior. Only authorized, mounted destinations are exposed.
// rigor: small — continuation of the integration-mount pass (see file header).
type Screen = 'request-register' | 'stale-reservations' | 'report-a-fault' | 'fault-reports' | 'exception-queues' | 'exit-proposals' | 'register' | 'intake-and-capture' | 'reconciliation' | 'security-console' | 'it-policy' | 'admin-configuration' | 'rbac-and-roles' | 'finance' | 'sponsored-people' | 'reports' | 'archive' | 'bulk-jobs' | 'licence-pools' | 'products' | 'onboarding' | EstateDestination | CustodyDestination | ProcurementDestination

class ApplicationShell extends S40Generated {
  constructor(props: React.ComponentProps<typeof S40Generated>) {
    super(props)
    this.RAIL = this.RAIL.map(group => group.id === 'today' ? { ...group, items: [...group.items,
      { id: 'exit-proposals', label: 'HR exit proposals', icon: 'ph-user-minus' },
      { id: 'stale-reservations', label: 'Stale joiner reservations', icon: 'ph-hourglass' },
      { id: 'report-a-fault', label: 'Report a fault', icon: 'ph-wrench' }, { id: 'fault-reports', label: 'Fault reports', icon: 'ph-clipboard-text' }] } : group)
  }
  renderVals() {
    const values = super.renderVals()
    const destinations = new Map(values.mobileDestinations.map((item) => [item.id, item.label]))
    return { ...values, groups: values.groups
      .map((group) => ({ ...group, items: group.items.filter((item) => destinations.has(item.id))
        .map((item) => ({ ...item, label: destinations.get(item.id) ?? item.label })) }))
      .filter((group) => group.items.length > 0) }
  }
}

export default function SessionRoot(): React.ReactElement {
  const [auth, setAuth] = React.useState<SessionResult | { kind: 'checking' }>({ kind: 'checking' })
  const [screen, setScreen] = React.useState<Screen>('request-register')
  const [assetId, setAssetId] = React.useState<string | null>(null)
  const [registerFilters, setRegisterFilters] = React.useState<AssetFilters>({})
  const [scanSerial, setScanSerial] = React.useState('')
  const [requestEntry, setRequestEntry] = React.useState<{ id: string; seq: number } | null>(null)
  const [custodyEntry, setCustodyEntry] = React.useState<{ assetId?: string; evidenceRef?: string; loanEntry?: LoanEntry } | null>(null)
  const [searchNotice, setSearchNotice] = React.useState('')
  const returnFocus = React.useRef<HTMLElement | null>(null)
  const searchRequest = React.useRef<AbortController | null>(null)
  const pendingSearch = React.useRef('')
  const inputSearchCancelled = React.useRef(false)
  const cancelSearch = React.useCallback(() => {
    searchRequest.current?.abort()
    searchRequest.current = null
    pendingSearch.current = ''
    setSearchNotice('')
  }, [])
  const [accountOpen, setAccountOpen] = React.useState(false)
  const [identityRefreshing, setIdentityRefreshing] = React.useState(false)
  const [identityRefreshError, setIdentityRefreshError] = React.useState(false)
  const [logoutStatus, setLogoutStatus] = React.useState<'idle' | 'pending' | 'error'>('idle')
  const [sessionNotice, setSessionNotice] = React.useState<string | undefined>()
  const accountTrigger = React.useRef<HTMLElement | null>(null)
  const identityRequest = React.useRef<AbortController | null>(null)
  const sessionGeneration = React.useRef(0)
  const logoutPending = React.useRef(false)
  const focusSignIn = React.useRef(false)
  const clearSession = React.useCallback((notice?: string) => {
    sessionGeneration.current++
    identityRequest.current?.abort()
    cancelSearch()
    setIdentityRefreshing(false)
    setAccountOpen(false)
    setLogoutStatus('idle')
    setSessionNotice(notice)
    setScanSerial('')
    setAssetId(null)
    setRegisterFilters({})
    setRequestEntry(null)
    clearPendingRequest()
    setCustodyEntry(null)
    setSearchNotice('')
    setScreen('request-register')
    focusSignIn.current = true
    setAuth({ kind: 'signed-out' })
  }, [cancelSearch])
  const expire = React.useCallback(() => clearSession('Your session ended. Please sign in again.'), [clearSession])
  React.useEffect(() => () => {
    sessionGeneration.current++
    identityRequest.current?.abort()
    searchRequest.current?.abort()
  }, [])
  React.useEffect(() => {
    const isSearchInput = (target: EventTarget | null): target is HTMLInputElement =>
      target instanceof HTMLInputElement && target.matches('[data-ui-search]')
    const onInput = (event: Event) => {
      if (isSearchInput(event.target) && event.target.value.trim() !== pendingSearch.current) {
        searchRequest.current?.abort()
        searchRequest.current = null
        pendingSearch.current = ''
        inputSearchCancelled.current = true
      }
    }
    const onInputBubble = (event: Event) => {
      // React's generated-shell onChange runs at its root during bubbling.
      // Document bubbling is after that handler, so this parent state update
      // cannot restore the input value that the shell just committed.
      if (isSearchInput(event.target) && inputSearchCancelled.current) {
        inputSearchCancelled.current = false
        setSearchNotice('')
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isSearchInput(event.target)) cancelSearch()
    }
    document.addEventListener('input', onInput, true)
    document.addEventListener('input', onInputBubble)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('input', onInput, true)
      document.removeEventListener('input', onInputBubble)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [cancelSearch])
  React.useEffect(() => {
    if (auth.kind === 'signed-out' && focusSignIn.current) {
      document.querySelector<HTMLButtonElement>('.itam-login__cta')?.focus()
      focusSignIn.current = false
    }
  }, [auth.kind])
  React.useEffect(() => {
    const controller = new AbortController()
    void readSession(controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setAuth(result)
      if (result.kind === 'signed-in') {
        const requestId = pendingRequestId()
        if (requestId) setRequestEntry({ id: requestId, seq: 1 })
        clearPendingRequest()
      }
    })
    return () => controller.abort()
  }, [])
  if (auth.kind === 'checking') return <ItamLogin checkingSession />
  if (auth.kind === 'error') return <ItamLogin error="Your session could not be checked. Please try signing in again." />
  if (auth.kind === 'signed-out') return <ItamLogin error={sessionNotice} />
  const canUseQueues = canReadQueues(auth.session)
  const canReadRegister = auth.session.roles.some((role) => role === 10 || role === 50 || role === 70)
  const canUseIntake = auth.session.roles.includes(10) || auth.session.roles.includes(70)
  const hasRole = (...roles: number[]) => roles.some(role => auth.session.roles.includes(role))
  const estateDestinations: { id: EstateDestination; title: string }[] = [
    { id: 'holdings-by-person', title: canReadRegister ? 'Holdings by person' : 'My holdings' },
    ...(canReadRegister ? [{ id: 'locations-and-cities' as const, title: 'Locations and cities' }] : []),
    ...(hasRole(10, 40, 50, 60, 70) ? [{ id: 'portfolio' as const, title: 'Portfolio' }] : []),
    ...(hasRole(10, 50, 70) ? [{ id: 'audit-log' as const, title: 'Audit log' }] : []),
    ...(hasRole(10, 70) ? [{ id: 'integrations-and-sync-health' as const, title: 'Integrations and sync health' }] : []),
  ]
  const custodyDestinations: { id: CustodyDestination; title: string }[] = canReadRegister ? [
    { id: 'transfers', title: 'Transfers' }, { id: 'loaner-pool', title: 'Loaner pool' },
    { id: 'returns-and-disposal', title: 'Returns and disposal' },
  ] : []
  const procurementDestinations: { id: ProcurementDestination; title: string }[] = [
    ...(hasRole(10, 40, 70) ? [{ id: 'procurement-and-pos' as const, title: 'Procurement and POs' },
      { id: 'contracts-and-renewals' as const, title: 'Contracts and renewals' }] : []),
    ...(hasRole(10, 40, 90, 70) ? [{ id: 'vendors' as const, title: 'Vendors' }] : []),
  ]
  const destinations: { id: Screen; title: string }[] = [
    { id: 'request-register', title: 'Requests' },
    // C58: every employee reports on their own device; the all-reports read mirrors isRequestOperator and the server re-decides.
    { id: 'report-a-fault', title: 'Report a fault' },
    ...(hasRole(10) || (hasRole(70) && ['staff2@ops.example.org', 'operator@ops.example.org'].includes(auth.session.identity?.company_email.toLowerCase() ?? ''))
      ? [{ id: 'fault-reports' as const, title: 'Fault reports' }, { id: 'stale-reservations' as const, title: 'Stale joiner reservations' }] : []),
    ...(hasRole(10, 50, 70, 100) ? [{ id: 'licence-pools' as const, title: 'Licence pools' },
      { id: 'products' as const, title: 'Software products' }, { id: 'onboarding' as const, title: 'Software onboarding' }] : []),
    ...(canUseQueues ? [{ id: 'exception-queues' as const, title: 'Exception queues' }] : []),
    ...(hasRole(10) || hasRole(70) ? [{ id: 'exit-proposals' as const, title: 'HR exit proposals' }] : []),
    ...(canReadRegister ? [{ id: 'register' as const, title: assetId ? 'Asset detail' : 'Asset register' }] : []),
    ...(canUseIntake ? [{ id: 'intake-and-capture' as const, title: 'Intake and scan capture' }] : []),
    ...(canReadRegister ? [{ id: 'reconciliation' as const, title: 'Reconciliation' }] : []),
    ...(hasRole(50, 70) ? [{ id: 'security-console' as const, title: 'Security console' }] : []),
    { id: 'it-policy', title: 'IT policy' },
    ...(hasRole(70) ? [{ id: 'admin-configuration' as const, title: 'Admin configuration' }] : []),
    ...(hasRole(50, 70) ? [{ id: 'rbac-and-roles' as const, title: 'RBAC and roles' }] : []),
    // rigor: small — continuation of the integration-mount pass (see file header).
    ...(hasRole(10, 40, 60, 70) ? [{ id: 'finance' as const, title: 'Finance' }] : []),
    ...(hasRole(10, 50, 70) ? [{ id: 'sponsored-people' as const, title: 'Sponsored people' }] : []),
    // kimi-reports lane (reviewed 2026-09-08): rail ids exist in the S40 design.
    ...(hasRole(10, 40, 50, 60, 70) ? [{ id: 'reports' as const, title: 'Reports' }] : []),
    ...(hasRole(10, 40, 50, 60, 70) ? [{ id: 'archive' as const, title: 'Archive' }] : []),
    ...(hasRole(10, 70) || (hasRole(40) && auth.session.identity?.company_email.toLowerCase() === 'staff1@ops.example.org')
      ? [{ id: 'bulk-jobs' as const, title: 'Bulk jobs' }] : []),
    ...estateDestinations, ...custodyDestinations, ...procurementDestinations,
  ]
  const activeDestination = destinations.find(item => item.id === screen) ?? destinations[0]
  const activeScreen = activeDestination.id
  const estateDestination = estateDestinations.find(item => item.id === activeScreen)
  const custodyDestination = custodyDestinations.find(item => item.id === activeScreen)
  // Fault-loaner linkage: whoever may run custody commands lands on the loaner pool with the next loan bound to that record; the server re-decides.
  const issueLoaner = canReadRegister && (hasRole(10) || (hasRole(70) && ['operator@ops.example.org', 'staff2@ops.example.org'].includes(auth.session.identity?.company_email.toLowerCase() ?? '')))
    ? (loanEntry: LoanEntry) => { cancelSearch(); setCustodyEntry({ loanEntry }); setScreen('loaner-pool') } : undefined
  const procurementDestination = procurementDestinations.find(item => item.id === activeScreen)
  const focusRegister = () => {
    const generation = sessionGeneration.current
    requestAnimationFrame(() => {
      if (generation !== sessionGeneration.current) return
      if (document.querySelector('[aria-modal="true"]')
        || !document.querySelector('[data-ui-s9]')?.getClientRects().length) return
      const controls = [returnFocus.current, ...document.querySelectorAll<HTMLElement>(
        '[data-ui-s9] button:not([disabled]):not([aria-disabled="true"]), [data-ui-nav-item="register"], [data-ui-mobile-toggle]')]
      controls.find(element => element?.isConnected && element.getClientRects().length > 0)?.focus()
    })
  }
  const refreshIdentity = () => {
    identityRequest.current?.abort()
    cancelSearch()
    const controller = new AbortController()
    identityRequest.current = controller
    const generation = sessionGeneration.current
    setIdentityRefreshing(true)
    setIdentityRefreshError(false)
    void readSession(controller.signal).then(result => {
      if (controller.signal.aborted || generation !== sessionGeneration.current) return
      setIdentityRefreshing(false)
      if (result.kind === 'signed-in') {
        if (result.session.person_id !== auth.session.person_id || result.session.csrf_token !== auth.session.csrf_token) {
          clearSession('Your session changed. Please sign in again.')
        } else setAuth(result)
      }
      else if (result.kind === 'signed-out') expire()
      else setIdentityRefreshError(true)
    })
  }
  const signOut = () => {
    if (logoutPending.current) return
    logoutPending.current = true
    identityRequest.current?.abort()
    cancelSearch()
    setIdentityRefreshing(false)
    const generation = ++sessionGeneration.current
    setLogoutStatus('pending')
    void logoutSession(auth.session).then(result => {
      if (generation !== sessionGeneration.current) return
      if (result.kind === 'error') setLogoutStatus('error')
      else clearSession(result.kind === 'expired' ? 'Your session ended. Please sign in again.' : undefined)
    }).finally(() => { logoutPending.current = false })
  }
  return React.createElement(ApplicationShell, {
    auth: 'signed-in',
    identityName: auth.session.identity ? identityName(auth.session.identity) : '',
    identityInitials: auth.session.identity ? identityInitials(auth.session.identity) : '',
    identityRole: accountRoleLabels(auth.session).join(' · '),
    accountOpen, identityStatus: identityRefreshing ? 'loading' : !identityRefreshError && auth.session.identity ? 'ready' : 'error',
    identityEmail: auth.session.identity?.company_email ?? '', roleLabels: accountRoleLabels(auth.session), rolesLoaded: true,
    logoutStatus, onIdentityRetry: refreshIdentity, onSignOut: signOut,
    onIdentity: () => {
      accountTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setAccountOpen(true)
    },
    onClose: () => {
      setAccountOpen(false)
      const generation = sessionGeneration.current
      requestAnimationFrame(() => {
        if (generation !== sessionGeneration.current) return
        const triggers = [accountTrigger.current, ...document.querySelectorAll<HTMLElement>(
          '[data-ui-mobile-identity], [data-ui-identity][data-ui-auth="signed-in"]')]
        triggers.find(element => element?.isConnected && element.getClientRects().length > 0)?.focus()
      })
    },
    mobileDestinations: destinations.map(({ id, title }) => ({ id, ...(id === 'holdings-by-person' ? { label: title } : {}) })),
    activeRoute: activeScreen,
    routeTitle: activeDestination.title, badgeCounts: {},
    onNavigate: (destination: string) => {
      const target = destinations.find(item => item.id === destination)
      if (target) {
        cancelSearch()
        setRequestEntry(null)
    setCustodyEntry(null)
        setAssetId(null)
        setRegisterFilters({})
        setScreen(target.id)
      }
    },
    onSearchSubmit: (text: string) => {
      const query = text.trim()
      if (!query || query === pendingSearch.current) return
      searchRequest.current?.abort()
      const controller = new AbortController()
      searchRequest.current = controller
      pendingSearch.current = query
      const generation = sessionGeneration.current
      setSearchNotice('Searching…')
      void searchExact(query, controller.signal, expire).then((outcome) => {
        if (controller.signal.aborted || generation !== sessionGeneration.current) return
        pendingSearch.current = ''
        if (outcome.kind === 'asset') {
          setSearchNotice('')
          setRequestEntry(null)
    setCustodyEntry(null)
          setRegisterFilters({})
          setAssetId(outcome.id)
          setScreen('register')
        } else if (outcome.kind === 'request') {
          setSearchNotice('')
          setAssetId(null)
          setRequestEntry((previous) => ({ id: outcome.id, seq: (previous?.seq ?? 0) + 1 }))
          setScreen('request-register')
        } else if (outcome.kind === 'ambiguous') {
          setSearchNotice(`More than one match for "${query}". Enter the full tag, serial or request reference.`)
        } else {
          setSearchNotice(`No exact match for "${query}".`)
        }
      }, (error) => {
        if (controller.signal.aborted || generation !== sessionGeneration.current) return
        pendingSearch.current = ''
        setSearchNotice(error instanceof Error ? error.message : 'The search could not be completed. Try again.')
      })
    },
    content: <>
      {searchNotice && <div role="status" aria-live="polite">{searchNotice}</div>}
      {activeScreen === 'request-register' ? <RequestWorkspace key={requestEntry?.seq ?? 'list'}
        initialRequestId={requestEntry?.id} csrfToken={auth.session.csrf_token} onSessionExpired={expire}
        onReturnAsset={hasRole(10) || (hasRole(70) && ['operator@ops.example.org', 'staff2@ops.example.org'].includes(auth.session.identity?.company_email.toLowerCase() ?? ''))
          ? (assetId, requestRef) => { cancelSearch(); setCustodyEntry({ assetId, evidenceRef: `Replacement request ${requestRef}` }); setScreen('returns-and-disposal') } : undefined}
        onIssueLoaner={issueLoaner} />
    : activeScreen === 'register' ? <>
      <div hidden={assetId !== null}>
        <S9Live key={JSON.stringify(registerFilters)} initialFilters={registerFilters} onSessionExpired={expire} onOpenAsset={(id) => {
          returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
          setAssetId(id)
        }} />
      </div>
      {assetId && <S10Live key={assetId} assetId={assetId} onSessionExpired={expire} onBack={() => {
        setAssetId(null)
        focusRegister()
      }} />}
    </> : activeScreen === 'intake-and-capture' ? <S11Live
      csrfToken={auth.session.csrf_token} serial={scanSerial} onSerialChange={setScanSerial} onSessionExpired={expire}
      onOpenAsset={id => {
        returnFocus.current = null
        setScreen('register')
        setAssetId(id)
      }}
      onBack={() => {
        returnFocus.current = null
        setAssetId(null)
        setScreen('register')
        focusRegister()
      }}
    /> : estateDestination ? <EstateWorkspace destination={estateDestination.id}
      ownPersonId={canReadRegister ? undefined : auth.session.person_id} onSessionExpired={expire}
      onOpenAsset={canReadRegister ? id => { setRegisterFilters({}); setAssetId(id); setScreen('register') } : undefined}
      onOpenRegister={canReadRegister ? filters => { setRegisterFilters(filters); setAssetId(null); setScreen('register') } : undefined} />
      : custodyDestination ? <CustodyWorkspace destination={custodyDestination.id}
        initialAssetId={custodyEntry?.assetId} evidenceRef={custodyEntry?.evidenceRef} loanEntry={custodyEntry?.loanEntry}
        canRecordRepairs={hasRole(10)}
        csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'reconciliation' ? <ReconciliationWorkspace
        csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'security-console' ? <SecurityWorkspace destination="security-console"
        csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'it-policy' || activeScreen === 'admin-configuration' ? <PolicyWorkspace
        key={activeScreen} readOnly={activeScreen === 'it-policy'} csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'rbac-and-roles' ? <RbacWorkspace
        csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : procurementDestination ? <ProcurementWorkspace destination={procurementDestination.id}
        roleCodes={auth.session.roles} csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'licence-pools' || activeScreen === 'products' || activeScreen === 'onboarding' ? <SoftwareWorkspace
        key={activeScreen} destination={activeScreen === 'licence-pools' ? 'licence-pools' : 'products-onboarding'}
        roleCodes={auth.session.roles} csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      // rigor: small — continuation of the integration-mount pass (see file header).
      : activeScreen === 'finance' ? <FinanceWorkspace
        roleCodes={auth.session.roles} csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'sponsored-people' ? <SponsoredWorkspace
        csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'reports' ? <ReportWorkspace csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'exit-proposals' ? <ExitProposalsWorkspace csrfToken={auth.session.csrf_token} canConfirm={hasRole(10)} onSessionExpired={expire} />
      : activeScreen === 'stale-reservations' ? <StaleReservationWorkspace onSessionExpired={expire} />
      : activeScreen === 'report-a-fault' || activeScreen === 'fault-reports' ? <FaultWorkspace
        key={activeScreen} destination={activeScreen} csrfToken={auth.session.csrf_token} canLink={hasRole(10)} onSessionExpired={expire} onIssueLoaner={issueLoaner} />
      : activeScreen === 'archive' ? <ArchiveWorkspace csrfToken={auth.session.csrf_token} onSessionExpired={expire} />
      : activeScreen === 'bulk-jobs' ? <BulkWorkspace csrfToken={auth.session.csrf_token} canOperate={hasRole(10)} onSessionExpired={expire} />
      : <S8Live onSessionExpired={expire} />}
    </>,
  })
}
