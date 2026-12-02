import { requestAssetOwnership } from './request-asset-ownership.js';
// rigor: small — root's integration-mount pass adding the four already-reviewed
// swarm lanes' access-policy cases exactly as their integration.md specify;
// governed by .session/itam-operational-launch/swarm/common.md.
import type { FastifyRequest } from 'fastify';
import type { Queryable } from '../db/pool.js';

// Explicit memberships only. Admin reads: docs/ADMIN-READ-DECISION-2026-09-09.md.
// Sysadmin does not inherit operational write/approval roles.
export const ACCESS_ROLE = { it: 10, finance: 40, security: 50, leadership: 60, sysadmin: 70,
  assetApprover: 80, vendorOwner: 90, skuOwner: 100, loanerOwner: 110, expiredRequestOwner: 120 } as const;

// Read operations only; unknown routes stay denied. Report POSTs are queries, not writes.
const ADMIN_READ_ROUTES = new Set([
  'GET /api/whoami',
  'GET /api/search',
  'GET /api/intake/locations',
  'GET /api/assets/:assetId/intake-context',
  'GET /api/people/:personId',
  'GET /api/people/:personId/holdings',
  'GET /api/people/:personId/history',
  'GET /api/provisional-people/queue',
  'GET /api/people',
  'GET /api/locations',
  'GET /api/locations/:locationId',
  'GET /api/locations/:locationId/stock',
  'GET /api/custody/assets',
  'GET /api/assets/:assetId/custody-context',
  'GET /api/estate/summary',
  'GET /api/audit/events',
  'GET /api/sync/status',
  'GET /api/estate/reconciliation',
  'GET /api/procurement/orders/:orderId',
  'GET /api/procurement/orders/:orderId/units',
  'GET /api/procurement/vendors/:vendorId',
  'GET /api/procurement/contracts/:periodId',
  'GET /api/assets/:assetId',
  'GET /api/assets',
  'GET /api/assets/by-serial/:serial',
  'GET /api/assets/:assetId/coverage',
  'GET /api/assets/:assetId/history',
  'GET /api/assets/:assetId/source',
  'GET /api/assets/:assetId/movements',
  'GET /api/requests/:requestId',
  'GET /api/requests',
  'GET /api/loan-extensions/:extensionId',
  'GET /api/loan-extensions',
  'GET /api/catalog/skus/:skuId/current',
  'GET /api/finance/book-value',
  'GET /api/finance/run-rate',
  'GET /api/finance/orphan-spend',
  'GET /api/budget/aggregate',
  'GET /api/budget/position',
  'GET /api/forecast',
  'GET /api/documents/:documentId',
  'GET /api/documents',
  'GET /api/documents/:documentId/download',
  'GET /api/reports/catalogue',
  'GET /api/reports/slices',
  'GET /api/archive',
  'GET /api/archive/export.csv',
  'GET /api/archive/:kind/:id',
  'GET /api/bulk/jobs',
  'GET /api/bulk/bar',
  'GET /api/bulk/jobs/:jobId',
  'GET /api/bulk/jobs/:jobId/results',
  'GET /api/bulk/jobs/:jobId/failures.csv',
  'GET /api/queues/due',
  'GET /api/queues/s8',
  'GET /api/queues/mine',
  'GET /api/feeds/health',
  'GET /api/reconciliation/cycles/:cycleId/accuracy',
  'GET /api/reconciliation/cycles',
  'GET /api/reconciliation/options',
  'GET /api/reconciliation/cycles/:cycleId',
  'GET /api/reconciliation/cycles/:cycleId/observations',
  'GET /api/policy',
  'GET /api/policy/history',
  'GET /api/rbac/grants',
  'GET /api/gate/barred/:assetId',
  'GET /api/security/assets',
  'GET /api/security/bar-reasons',
  'GET /api/assets/:assetId/security-context',
  'GET /api/connections',
  'GET /api/sponsored/people',
  'GET /api/sponsored/people/:sponsoredId',
  'GET /api/locations/governance',
  'GET /api/locations/:locationId/governance',
  'GET /api/integrations',
  'GET /api/finance-portal/acquisition',
  'GET /api/finance-portal/policy-boundary',
  'GET /api/finance-portal/budget-lines',
  'GET /api/finance-portal/publication',
  'GET /api/finance-portal/spend',
  'GET /api/finance-portal/sku-categories',
  'POST /api/reports/run', 'POST /api/reports/drilldown', 'POST /api/reports/export.csv',
]);
export type AccessIdentity = { personId: string; roles: readonly number[]; company_email?: string };
/** Exact route allowlist. New routes are denied until action AND scope are specified.
 * Workflow role/approval and mutation actors must be resolved by owning services;
 * an HTTP role membership is never permission to supply arbitrary actor-role codes. */
export async function authorizeRoute(db: Queryable, identity: AccessIdentity, request: FastifyRequest): Promise<boolean> {
  const route = request.routeOptions.url;
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  const key = `${method} ${route}`;
  const has = (...roles: number[]) => roles.some((role) => identity.roles.includes(role));
  const params = (request.params ?? {}) as Record<string, string>;
  const query = (request.query ?? {}) as Record<string, unknown>;
  const body = (request.body ?? {}) as Record<string, unknown>;
  const it = has(ACCESS_ROLE.it);
  const orgRead = has(ACCESS_ROLE.it, ACCESS_ROLE.security);
  const money = has(ACCESS_ROLE.finance);
  // Identity comes from authenticated, uniquely resolved HR membership, never a request body.
  const email = identity.company_email?.toLowerCase();
  const namedSysadmin = has(ACCESS_ROLE.sysadmin) &&
    (email === 'operator@ops.example.org' || email === 'staff2@ops.example.org');
  const operator = it || namedSysadmin;
  const bulkApprover = money && email === 'staff1@ops.example.org';
  const roleAdministrator = namedSysadmin;
  const aggregates = money || has(ACCESS_ROLE.leadership);
  const ownsRequest = async () => {
    const found = await db.query('SELECT requester_employee_id FROM request WHERE request_id = $1', [params.requestId]);
    return found.rows.length === 1 && found.rows[0].requester_employee_id === identity.personId;
  };
  if (has(ACCESS_ROLE.sysadmin) && ADMIN_READ_ROUTES.has(key)) return true;
  if (has(ACCESS_ROLE.sysadmin) && key === 'GET /api/procurement/:kind')
    return ['vendors', 'owners', 'skus', 'contracts', 'orders'].includes(params.kind ?? '');
  switch (key) {
    case 'GET /api/whoami': return true;
    case 'GET /api/search': return true; // search applies asset orgRead and existing per-request scope before returning IDs
    case 'POST /api/assets': return operator;
    case 'POST /api/assets/merge': return operator;
    case 'POST /api/intake/confirm':
    case 'POST /api/intake/baseline-custody':
    case 'GET /api/intake/locations':
    case 'GET /api/intake/enrichment': // C73: not in the sysadmin read set; the service rechecks IT role 10 before any adapter runs
    case 'GET /api/assets/:assetId/intake-context': return operator;
    case 'POST /api/assets/:assetId/movements': {
      if (!operator || body.corrects_movement_id != null || body.external_id != null || body.record_hash != null) return false;
      // M10's guard column is prose, not an executable predicate. Expose only
      // wrappers whose complete edge semantics we can enforce here. In
      // particular, generic apply must not bypass loan, reservation or wipe gates.
      switch (body.kind) {
        case 'birth':
          if (body.from_state_code != null || body.movement_kind_code !== 30 || body.action_code !== 140) return false;
          break;
        case 'issue':
          if (body.from_state_code !== 110 || body.movement_kind_code !== 10 || body.action_code !== 10) return false;
          break;
        case 'return':
          if (![120, 130].includes(Number(body.from_state_code)) ||
              ![10, 20].includes(Number(body.movement_kind_code)) || body.action_code !== 20) return false;
          break;
        // Loan issue is owned by the custody command, which derives its due
        // date and verifies borrower city, live employment and inspection grade.
        case 'loan': return false;
        default: return false;
      }
      // The portal may never pretend to be HR, automation or legacy import.
      body.origin_system_code = 10;
      return true;
    }
    case 'GET /api/people/:personId': return orgRead || params.personId === identity.personId;
    case 'GET /api/people/:personId/holdings':
    case 'GET /api/people/:personId/history': return orgRead || params.personId === identity.personId;
    case 'GET /api/provisional-people/queue':
      return true; // service scopes rows to IT or the exact named hiring manager
    case 'POST /api/provisional-people/:provisionalId/confirm': {
      if (it) return true;
      const provisional = await db.query(
        'SELECT hiring_manager_person_id FROM provisional_person WHERE provisional_id = $1',
        [params.provisionalId],
      );
      return provisional.rows.length === 1
        && provisional.rows[0].hiring_manager_person_id === identity.personId;
    }
    case 'GET /api/people':
    case 'GET /api/locations':
    case 'GET /api/locations/:locationId':
    case 'GET /api/locations/:locationId/stock':
    case 'GET /api/custody/assets':
    case 'GET /api/assets/:assetId/custody-context': return orgRead;
    case 'POST /api/assets/:assetId/custody':
      // The named command resolves live role, state and evidence again under lock.
      return body.operation === 'wipe_verify' ? has(ACCESS_ROLE.security) : operator;
    case 'GET /api/estate/summary': return orgRead || aggregates;
    case 'GET /api/estate/reconciliation': return orgRead;
    case 'POST /api/estate/reconciliation/:stagingRowId/confirm': return namedSysadmin;
    case 'GET /api/audit/events': return orgRead || has(ACCESS_ROLE.sysadmin);
    case 'GET /api/notifications/:notificationId/deliveries': return orgRead || has(ACCESS_ROLE.sysadmin);
    case 'GET /api/software/:kind':
      return has(10, 50, 70, 100) && ['products', 'pools', 'seats', 'orphans', 'options'].includes(params.kind ?? '');
    case 'GET /api/software/products/:productId':
    case 'GET /api/software/products/:productId/history':
    case 'GET /api/software/products/:productId/replay': return has(10, 50, 70, 100);
    case 'POST /api/software/products/:productId/console-count': return has(10); // C75: the service re-checks IT, liveness and feed freshness in its transaction
    case 'GET /api/software/people/:personId/seats': return has(10, 50, 70, 100) || params.personId === identity.personId;
    case 'POST /api/software/operations':
      if (body.operation === 'product_security_review') return has(50);
      if (['product_approve', 'product_activate', 'product_retire'].includes(String(body.operation))) return has(100);
      if (body.operation === 'product_deprecate') return has(10, 100);
      return it && ['product_propose', 'product_review', 'record_probe', 'first_entitlement',
        'assign_seat', 'manual_seat_entry', 'reclaim_seat', 'reverse_event'].includes(String(body.operation));
    case 'GET /api/sync/status': return it || has(ACCESS_ROLE.sysadmin);
    case 'GET /api/procurement/:kind':
      if (params.kind === 'vendors' || params.kind === 'owners') return has(ACCESS_ROLE.it, ACCESS_ROLE.finance, ACCESS_ROLE.vendorOwner);
      if (params.kind === 'skus') return has(ACCESS_ROLE.it, ACCESS_ROLE.finance, ACCESS_ROLE.skuOwner);
      return ['contracts', 'orders'].includes(params.kind) && (it || money);
    case 'GET /api/procurement/orders/:orderId':
    case 'GET /api/procurement/orders/:orderId/units': return it || money;
    // Detail reads carry the same allowlist as their list read (grok-procurement
    // integration.md: vendors destination 10/40/90; contracts it/money).
    case 'GET /api/procurement/vendors/:vendorId': return has(ACCESS_ROLE.it, ACCESS_ROLE.finance, ACCESS_ROLE.vendorOwner);
    case 'GET /api/procurement/contracts/:periodId': return it || money;
    case 'POST /api/procurement/vendors':
    case 'POST /api/procurement/orders':
    case 'POST /api/procurement/orders/:orderId/receive': return operator;
    case 'POST /api/procurement/vendors/:vendorId/state':
    case 'POST /api/procurement/vendors/:vendorId/amend': return has(ACCESS_ROLE.vendorOwner);
    case 'POST /api/procurement/contracts':
    case 'POST /api/procurement/contracts/:periodId/cancel-inside':
    case 'POST /api/procurement/contracts/:periodId/cancel-outside':
    case 'POST /api/procurement/orders/:orderId/cancel':
    case 'POST /api/procurement/orders/:orderId/approve': return money;
    case 'GET /api/assets/:assetId/movements':
    case 'GET /api/assets/:assetId': {
      if (orgRead) return true;
      const held = await db.query(`SELECT a.asset_id FROM asset a WHERE a.asset_id=$1 AND ${requestAssetOwnership('a.asset_id', '$2')}`, [params.assetId, identity.personId]);
      return held.rows.length === 1;
    }
    case 'GET /api/assets':
    case 'GET /api/assets/by-serial/:serial': return orgRead;
    case 'GET /api/assets/:assetId/coverage':
    case 'GET /api/assets/:assetId/history': return orgRead || money;
    case 'GET /api/assets/:assetId/source': return orgRead;
    // The portal service resolves row scope from the actual requester, HR chain
    // and active approval memberships; managers must be able to read their queue.
    case 'GET /api/requests/software-products':
    case 'POST /api/requests/software':
    case 'GET /api/requests/:requestId/reservation':
    case 'GET /api/requests/:requestId/finance-breach': // C60: the service resolves Finance, IT and approver scope under the request lock
    case 'POST /api/requests/:requestId/finance-breach':
    case 'GET /api/requests/:requestId':
    case 'GET /api/requests':
    case 'POST /api/requests/:requestId/decision': return true;
    case 'POST /api/requests/:requestId/software-pool':
    case 'POST /api/requests/:requestId/evidence':
    case 'POST /api/requests/:requestId/fulfilment':
    case 'POST /api/requests/:requestId/complete-component':
    case 'POST /api/requests/:requestId/reservation':
    // Provider targets carry external tenant and user identifiers: operators only, the read included.
    case 'GET /api/requests/:requestId/provider-assignment':
    case 'POST /api/requests/:requestId/provider-assignment':
    case 'POST /api/requests/:requestId/provider-mapping':
    case 'POST /api/requests/:requestId/provider-assignment/resolution':
    case 'GET /api/joiner-reservations/stale': // C55 read: names provisional joiners and Reserved units; the service re-decides inside its transaction
    case 'POST /api/requests/:requestId/execute': return operator;
    case 'POST /api/requests':
      return body.requester_employee_id === undefined || body.requester_employee_id === identity.personId;
    // rigor: small — claude-loan-extension lane (see file header).
    case 'POST /api/loan-extensions':
      return body.requester_employee_id === undefined || body.requester_employee_id === identity.personId;
    case 'POST /api/loan-extensions/:extensionId/decision':
    case 'POST /api/loan-extensions/:extensionId/execute':
    case 'GET /api/loan-extensions/:extensionId':
    case 'GET /api/loan-extensions': return true; // service resolves role-110/IT/own scope live under lock
    case 'GET /api/catalog/skus/:skuId/current': return true;
    // Fulfilment accepts caller-supplied requester context; only own request and
    // own person may reach the service. IT does not acquire impersonation rights.
    case 'GET /api/requests/:requestId/fulfilment':
      if (query.requester_person_id !== undefined && query.requester_person_id !== identity.personId) return false;
      query.requester_person_id = identity.personId;
      return has(ACCESS_ROLE.sysadmin) || await ownsRequest();
    case 'GET /api/finance/book-value':
    case 'GET /api/finance/run-rate':
    case 'GET /api/finance/orphan-spend':
    case 'GET /api/budget/aggregate':
    case 'GET /api/budget/position':
    case 'GET /api/forecast': return aggregates;
    case 'GET /api/documents/:documentId': return money;
    case 'POST /api/documents/upload':
    case 'GET /api/documents':
    case 'GET /api/documents/:documentId/download': return operator || money;
    case 'POST /api/reports/slices': return money;
    // Reports S37 / archive S31 / bulk S39 (kimi-reports integration.md allowlist).
    case 'GET /api/reports/catalogue':
    case 'GET /api/reports/slices':
    case 'POST /api/reports/run':
    case 'POST /api/reports/drilldown':
    case 'POST /api/reports/export.csv': return has(ACCESS_ROLE.it, ACCESS_ROLE.finance, ACCESS_ROLE.security, ACCESS_ROLE.leadership);
    case 'GET /api/archive':
    case 'GET /api/archive/export.csv':
    case 'GET /api/archive/:kind/:id': return has(ACCESS_ROLE.it, ACCESS_ROLE.finance, ACCESS_ROLE.security, ACCESS_ROLE.leadership, ACCESS_ROLE.sysadmin);
    case 'GET /api/bulk/jobs':
    case 'GET /api/bulk/bar':
    case 'GET /api/bulk/jobs/:jobId':
    case 'GET /api/bulk/jobs/:jobId/results':
    case 'GET /api/bulk/jobs/:jobId/failures.csv': return it || has(ACCESS_ROLE.sysadmin) || bulkApprover;
    case 'POST /api/bulk/jobs/:jobId/override': return bulkApprover;
    // Bulk writes retain the runner's IT authority and each domain's own gates.
    case 'POST /api/bulk/jobs':
    case 'POST /api/bulk/jobs/:jobId/parse':
    case 'POST /api/bulk/jobs/:jobId/validate':
    case 'POST /api/bulk/jobs/:jobId/dry-run':
    case 'POST /api/bulk/jobs/:jobId/confirm':
    case 'POST /api/bulk/jobs/:jobId/execute': return it;
    case 'GET /api/queues/due': return orgRead || has(ACCESS_ROLE.sysadmin, ACCESS_ROLE.assetApprover);
    // rigor: small — kimi-queues lane (see file header).
    case 'GET /api/queues/s8': return orgRead || has(ACCESS_ROLE.sysadmin, ACCESS_ROLE.assetApprover);
    case 'GET /api/queues/mine': return true;
    case 'POST /api/queues/:rowId/snooze':
    case 'POST /api/queues/:rowId/clear': return it;
    case 'GET /api/feeds/health': return it || has(ACCESS_ROLE.sysadmin);
    case 'GET /api/reconciliation/cycles/:cycleId/accuracy': return orgRead;
    case 'GET /api/reconciliation/cycles':
    case 'GET /api/reconciliation/options':
    case 'GET /api/reconciliation/cycles/:cycleId': return orgRead;
    case 'GET /api/reconciliation/cycles/:cycleId/observations': return orgRead;
    case 'POST /api/reconciliation/operations': return it;
    case 'GET /api/policy':
    case 'GET /api/policy/history': return true;
    case 'POST /api/policy/publications': return has(ACCESS_ROLE.sysadmin);
    case 'GET /api/rbac/grants': return has(ACCESS_ROLE.sysadmin, ACCESS_ROLE.security);
    case 'POST /api/rbac/grants':
    case 'POST /api/rbac/revocations': return roleAdministrator;
    case 'GET /api/gate/barred/:assetId': return orgRead;
    case 'GET /api/security/assets':
    case 'GET /api/security/bar-reasons':
    case 'GET /api/assets/:assetId/security-context':
    case 'POST /api/assets/:assetId/security': return has(ACCESS_ROLE.security);
    case 'GET /api/connections': return it || money;
    case 'POST /api/connections': return it;
    // rigor: small — glm-places lane (see file header). Roles per its
    // integration.md: sponsored/location write role 10, read roles 10/50;
    // integration overview roles 10/70. connection-portal's own
    // GET/POST /api/connections/* cases are NOT added: connection-routes.ts
    // is not mounted (path collision with the existing GET /api/connections
    // case above — see app.ts's registration comment), so those routes
    // never reach authorizeRoute.
    case 'GET /api/sponsored/people':
    case 'GET /api/sponsored/people/:sponsoredId': return has(ACCESS_ROLE.it, ACCESS_ROLE.security);
    case 'POST /api/sponsored/commands': return it;
    case 'GET /api/locations/governance':
    case 'GET /api/locations/:locationId/governance': return has(ACCESS_ROLE.it, ACCESS_ROLE.security);
    case 'POST /api/locations/commands': return operator;
    case 'GET /api/integrations': return has(ACCESS_ROLE.it, ACCESS_ROLE.sysadmin);
    case 'POST /api/integrations/:source/retry':
    case 'POST /api/integrations/:source/breaker-reset': return has(ACCESS_ROLE.it, ACCESS_ROLE.sysadmin);
    // C76: digest send history is read-only inside S23; monthly content is role-gated again inside the service transaction.
    case 'GET /api/digests':
    case 'GET /api/digests/:runId': return has(ACCESS_ROLE.it, ACCESS_ROLE.sysadmin);
    // rigor: small — claude-finance lane (see file header). No locked source
    // names an exact role for these two writes/reads (integration.md: "no
    // role gate at the route layer today"); gated to finance/leadership
    // (aggregates) as the nearest already-established money-route posture,
    // pending root's RBAC lane assigning a dedicated code.
    case 'GET /api/finance-portal/acquisition':
    case 'GET /api/finance-portal/publication':
    case 'GET /api/finance-portal/spend':
    case 'GET /api/finance-portal/sku-categories': // C72: the service re-decides reader and named publisher inside the transaction
    case 'GET /api/finance-portal/policy-boundary':
    case 'GET /api/finance-portal/budget-lines': return aggregates;
    case 'POST /api/finance-portal/budget-lines':
    case 'POST /api/finance-portal/operations':
    case 'POST /api/finance-portal/spend-manifests':
    case 'POST /api/finance-portal/sku-category-mappings':
    case 'POST /api/finance-portal/breach-check': return money;
    case 'GET /api/people/exit-proposals': return has(ACCESS_ROLE.it, ACCESS_ROLE.sysadmin);
    // prd.md:403: the human confirm of a seat reclaim proposal is the Software portal's reclaim, so IT role 10 only; the service re-decides inside the transaction.
    case 'GET /api/people/exit-proposals/:eventId/seat-proposals': return has(ACCESS_ROLE.it, ACCESS_ROLE.sysadmin);
    case 'POST /api/people/exit-seat-proposals/:proposalId/confirm': return it;
    // C58: the service scopes capture to the actor's own held laptop/desktop and reads to own reports or live operators.
    case 'GET /api/faults/assets':
    case 'GET /api/faults':
    case 'GET /api/faults/:reportId':
    case 'POST /api/faults': return true;
    // IT role 10 only: the document portal lets no other role write the Fault report80 evidence a link requires.
    case 'POST /api/faults/:reportId/external-ticket': return it;
    // C67: IT records warranty checks and repair costs; Finance reads them. The service re-decides inside the transaction.
    case 'GET /api/repairs':
    case 'GET /api/repairs/:repairEventId': return it || money;
    case 'POST /api/warranty-checks':
    case 'POST /api/repairs/:repairEventId/costs': return it;
    // C74: IT requests a label reprint for a tag the asset already carries; the register's read roles see the requests. The service re-decides.
    case 'GET /api/assets/:assetId/tag-reprints': return orgRead;
    case 'POST /api/assets/:assetId/tag-reprints': return it;
    // No blanket /api/admin or POST grant. The remaining concrete routes lack
    // resolved approval roles, per-operation policy, or object ownership readers.
    default: return false;
  }
}
