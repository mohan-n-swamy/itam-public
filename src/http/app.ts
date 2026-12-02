import {registerSoftwareRequestRoutes} from './routes/software-request-routes.js';
import {createSoftwareRequests} from '../services/software-request-binding.js';
import {registerJoinerReservationRoutes} from './routes/joiner-reservation-routes.js';
import {createJoinerReservation} from '../services/joiner-reservation.js';
import {registerVendorReconcileRoutes} from './routes/vendor-reconcile-routes.js';
import {createVendorReconcile,readSeatDriftFacts,withSeatDrift} from '../services/vendor-reconcile.js';
import {registerFaultReportRoutes} from './routes/fault-report-routes.js';
import {createFaultReports} from '../services/fault-report.js';
import {registerDigestRoutes} from './routes/digest-routes.js';
import {createDigests} from '../services/digest.js';
import {registerAssetTagReprintRoutes} from './routes/asset-tag-reprint-routes.js';
import {createAssetTagReprints} from '../services/asset-tag-reprint.js';
import {registerWarrantyRepairRoutes} from './routes/warranty-repair-routes.js';
import {createWarrantyRepairs} from '../services/warranty-repair.js';
import {registerFinanceBreachRoutes} from './routes/finance-breach-routes.js';
import {createFinanceBreach} from '../services/finance-breach.js';
import {registerProviderAssignmentRoutes} from './routes/provider-assignment-routes.js';
import {createProviderAssignmentStore} from '../db/adapters/provider-assignment-sql.js';
import {readApprovedSoftwareBinding} from '../services/software-request-binding.js';
import { registerSlackInteractionRoutes } from './routes/slack-interaction-routes.js';
// rigor: small — root's integration-mount pass wiring four already-reviewed
// swarm lanes (claude-loan-extension, kimi-queues, glm-places, claude-finance)
// per each lane's integration.md; governed by .session/itam-operational-launch/swarm/common.md.
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AuthGuard, HealthProbe } from './server.js';
import { buildServer } from './server.js';
import type { DbHandle, Queryable } from '../db/pool.js';
import { recordAuditEvent } from '../services/audit-log.js';
import type { ApplyMovementInput, MovementDb } from '../services/movement.js';
import { createAssetRegistryDb, createAuditDb, createMovementDb, createPeopleReadDb, readAssetMovements } from '../db/adapters/spine-adapters.js';
import { createCatalogDb, createFulfilmentResolverDeps, createRequestWorkflowDb, createRequestPortalDb, createLoanExtensionDb } from '../db/adapters/door-adapters.js';
import { createQueueFactReader } from '../db/adapters/watcher-adapters.js';
import { createSponsoredPortalDb, createLocationPortalDb, createIntegrationPortalDb } from '../db/adapters/people-place-adapters.js';
import { createProvisionalDb } from '../db/adapters/provisional-adapters.js';
import { createGlobalSearchDb } from '../db/adapters/global-search-adapters.js';
import { globalSearch } from '../services/global-search.js';
import { registerGlobalSearchRoutes } from './routes/global-search-routes.js';
import { createAssetAcquisitionReader } from '../db/adapters/money-adapters.js';
import { createBudgetAdapter, createFinanceFactsAdapter, createReportEngineAdapter } from '../db/adapters/money-adapters.js';
import {
  createBulkRunnerDb,
  createConnectionServiceDb,
  createLicenceEngineDb,
  createNotificationDeliveryDb,
  createSecurityGateDb,
} from '../db/adapters/satellite-adapters.js';
import { createReconciliationDb, createReminderEngineDb, createSyncHealthDb } from '../db/adapters/watcher-adapters.js';
import { registerAssetRoutes, type AssetRouteDeps } from './routes/asset-routes.js';
import { registerRequestRoutes, type RequestListFilters, type RequestRead, type RequestRouteDeps } from './routes/request-routes.js';
import { registerPeopleRoutes, type PeopleRouteDeps } from './routes/people-routes.js';
import { registerMoneyRoutes, type MoneyRouteDeps } from './routes/money-routes.js';
import { registerAdminRoutes, type AdminRouteDeps } from './routes/admin-routes.js';
import { registerIntakeRoutes } from './routes/intake-routes.js';
import { registerEstateRoutes } from './routes/estate-routes.js';
import { createEstatePortal } from '../services/estate-portal.js';
import { createReconciliationPortal } from '../services/reconciliation-portal.js';
import { registerReconciliationRoutes } from './routes/reconciliation-routes.js';
import { createPolicyPublication, readReconciliationCoveragePolicy } from '../services/policy-publication.js';
import { registerPolicyRoutes } from './routes/policy-routes.js';
import { registerCustodyRoutes } from './routes/custody-routes.js';
import { createCustodyPortalDb, createSecurityConsoleDb, readCustodySafety } from '../db/adapters/custody-adapters.js';
import { registerSecurityConsoleRoutes } from './routes/security-console-routes.js';
import { registerRbacRoutes } from './routes/rbac-routes.js';
import { createRbacPortal } from '../services/rbac-portal.js';
import { executeSecurityCommand, listBarReasons, listSecurityAssets, readSecurityAsset } from '../services/security-console.js';
import { CustodyRefusedError, executeCustodyCommand, listCustodyAssets, readCustodyAsset } from '../services/custody-portal.js';
import { loadSecurityGateVocabulary } from '../services/security-vocabulary.js';
import { createProcurementPortal } from '../services/procurement-portal.js';
import { registerProcurementRoutes } from './routes/procurement-routes.js';
import { createSoftwarePortal } from '../services/software-portal.js';
import { registerSoftwareRoutes } from './routes/software-routes.js';
import { registerExitProposalRoutes } from './routes/exit-proposal-routes.js';
import { createExitRecovery } from '../services/exit-recovery.js';
import { registerExitSeatConfirmRoutes } from './routes/exit-seat-confirm-routes.js';
import { createExitSeatConfirm } from '../services/exit-seat-confirm.js';
import { createDocumentPortal } from '../services/document-portal.js';
import { registerDocumentRoutes } from './routes/document-routes.js';
import { createIntakeDb } from '../db/adapters/intake-adapters.js';
import { uncredentialedEnrichment } from '../services/serial-enrichment.js';
import { enrichSerial, confirmIntake, getIntakeContext, confirmBaselineCustody, getIntakeLocations } from '../services/intake.js';
import { registerAsset, getAsset, mergeAssets, listAssets } from '../services/asset-registry.js';
import { applyMovement, birth, issue, loan, returnAsset, IllegalTransitionRefusedError } from '../services/movement.js';
// rigor: small — continuation of root's governed integration-mount pass (see file header).
import { getRequestStamp, transition, submitPortalRequest, readPortalRequest, listPortalRequests,
  decidePortalRequest, verifyPortalRequest, fulfilPortalRequest, executePortalRequest, completePortalComponentUpgrade,
  requestLoanExtension, decideLoanExtension, executeLoanExtension, readPortalLoanExtension, listPortalLoanExtensions } from '../services/request-workflow.js';
import { getSkuDetailForCard } from '../services/catalog.js';
import { resolveFulfilment } from '../services/fulfilment-resolver.js';
import { getAggregateBudgetPosition, getBudgetPosition, getForecast } from '../services/budget.js';
import { createFinanceRollup, needsLiveWireFinanceRollupReaders } from '../services/finance-rollup.js';
import { isInCoverageToday } from '../services/finance-facts.js';
import { saveSlice } from '../services/report-engine.js';
import { needsLiveWireSyncCodeTable, needsLiveWireStalenessPolicy } from '../services/sync-health.js';
import {
  needsLiveWireCoveragePolicy,
  needsLiveWireDiscrepancyCodeTable,
  type RegisterRead,
} from '../services/reconciliation.js';
// rigor: small — continuation of root's governed integration-mount pass (see file header).
import {
  needsLiveWireAuditSink,
  needsLiveWireGoogleWorkspaceAdapter,
  needsLiveWirePeopleFeedHealthReader,
  needsLiveWireSnapshotAgePolicy,
  getOrphanSeats,
} from '../services/licence-engine.js';
import { needsLiveWireCadenceDial } from '../services/reminder-engine.js';
import type { BulkInputRow, BulkOperationType, DryRunDecision, ValidationResult } from '../services/bulk-runner.js';
import { createBulkTransferOperation } from '../services/bulk-transfer.js';
import { bulkProcurementRefusals, createBulkProcurementIntakeOperation } from '../services/bulk-procurement-intake.js';
import { createBulkReconciliationScanOperation } from '../services/bulk-reconciliation-scan.js';
import { createBulkLicensingOperations } from '../services/bulk-licensing.js';
import type { SecurityGateVocabulary, WipeGate } from '../services/security-gate.js';
import { registerFinancePortalRoutes, type FinancePortalRouteDeps } from './routes/finance-portal-routes.js';
import { registerFinancePublicationRoutes } from './routes/finance-publication-routes.js';
import { createFinanceBudgetPublication } from '../services/finance-budget-publication.js';
import { registerFinanceSpendRoutes } from './routes/finance-spend-routes.js';
import { createFinanceSpendPublication } from '../services/finance-spend-publication.js';
import { registerFinanceSkuCategoryRoutes } from './routes/finance-sku-category-routes.js';
import { createFinanceSkuCategory } from '../services/finance-sku-category.js';
import { getAcquisitionFact, getHistoricalPolicyBoundary, loadFinanceBudgetLine, evaluateAndRecordBreach } from '../services/finance-portal.js';
import { listBudgetLines } from '../services/budget.js';
import { registerSponsoredRoutes, type SponsoredRouteDeps } from './routes/sponsored-routes.js';
import { registerLocationRoutes, type LocationRouteDeps } from './routes/location-routes.js';
import { registerIntegrationRoutes, type IntegrationRouteDeps } from './routes/integration-routes.js';
// Root 2026-09-08: kimi-reports lane (Claude takeover) — reports S37, archive S31, bulk S39 reads.
import { registerReportRoutes } from './routes/report-routes.js';
import { registerArchiveRoutes } from './routes/archive-routes.js';
import { registerBulkRoutes } from './routes/bulk-routes.js';
import { createReportPortal } from '../services/report-portal.js';
import { createArchivePortal } from '../services/archive-portal.js';
import { createBulkPortal } from '../services/bulk-portal.js';
import { createReportEngineTx } from '../db/adapters/report-adapters.js';
import { createBulkPortalTx } from '../db/adapters/bulk-adapters.js';
import { listSponsored, readSponsored, executeSponsoredCommand } from '../services/sponsored-portal.js';
import { listLocationGovernance, readLocationGovernance, executeLocationCommand } from '../services/location-portal.js';
import { readIntegrationOverview, retryIntegration, resetBreaker } from '../services/integration-portal.js';
import { confirmSourceRow } from '../services/source-reconciliation.js';

export function createApp(handle: DbHandle, auth: AuthGuard): FastifyInstance {
  const app = buildServer({ db: migrationHealthProbe(handle), auth });
  const resolvePerson = (request: FastifyRequest): Promise<string> => auth.resolveRequest ? auth.resolveRequest(request) : auth.resolvePerson(request.headers.authorization);

  registerJoinerReservationRoutes(app,{resolvePerson,reservations:createJoinerReservation(handle)});
  registerVendorReconcileRoutes(app,{resolvePerson,reconcile:createVendorReconcile(handle)}); // C75
  registerFaultReportRoutes(app,{resolvePerson,faults:createFaultReports(handle)});
  registerDigestRoutes(app,{resolvePerson,digests:createDigests(handle)}); // C76: read-only history; nothing is sent
  registerAssetTagReprintRoutes(app,{resolvePerson,reprints:createAssetTagReprints(handle)});
  registerWarrantyRepairRoutes(app,{resolvePerson,repairs:createWarrantyRepairs(handle)}); // C67
  registerFinanceBreachRoutes(app,{resolvePerson,breaches:createFinanceBreach(handle)}); // C60
  registerProviderAssignmentRoutes(app,{resolvePerson,assignments:createProviderAssignmentStore(handle,readApprovedSoftwareBinding),dispatchEnabled:process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED==='true'});
  // C64: inbound Slack interactions stay unmounted unless the notification gate and signing secret are both configured.
  if (process.env.ITAM_REQUEST_NOTIFICATIONS_ENABLED === 'true' && process.env.ITAM_SLACK_SIGNING_SECRET) registerSlackInteractionRoutes(app, { db: handle, signingSecret: process.env.ITAM_SLACK_SIGNING_SECRET });
  const assetDb = createAssetRegistryDb(handle);
  const movementDb: MovementDb = {
    applyMovement: (input: ApplyMovementInput) => handle.transaction(async (tx) => {
      // M10 compares current state with <>; NULL birth input bypasses that
      // comparison when a projection already exists. Serialize portal movements
      // and refuse repeated birth before invoking the applied SQL function.
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:' || $1::uuid::text, 0))", [input.asset_id]);
      // Recheck after waiting for the asset lock: the HTTP authorization may
      // predate an HR exit, a failed sync or an IT membership revocation.
      const actor = await tx.query(`SELECT p.person_id FROM itam.people_employee p
        WHERE p.person_id=$1 AND p.status='active'
          AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
          AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.role_code=10 AND r.revoked_at IS NULL)
          AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
            AND s.last_synced_at BETWEEN clock_timestamp()-interval '24 hours' AND clock_timestamp())`, [input.actor_id]);
      if (input.actor_kind_code !== 10 || actor.rows.length !== 1) throw new CustodyRefusedError('CustodyAccessRefused', 403);
      if (input.custodian_kind_code === 10) {
        // Pending hires remain valid recipients under M10; a passed exit date
        // invalidates both pending and active records, including stale statuses.
        const recipient = await tx.query(`SELECT p.person_id FROM itam.people_employee p
          WHERE p.person_id=$1 AND p.status IN ('active','pending')
            AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)`, [input.custodian_person_id]);
        if (recipient.rows.length !== 1) throw new CustodyRefusedError('DeadCustodianRefusedError', 409);
      }
      if (input.action_code === 10 && [120, 130].includes(input.to_state_code)) {
        const safety = await readCustodySafety(tx, input.asset_id);
        if (safety.blockers.length) throw new CustodyRefusedError('CustodySafetyRefused', 409, safety.blockers);
      }
      if (input.from_state_code === null) {
        const existing = await tx.query('SELECT asset_id FROM asset_current_state WHERE asset_id = $1', [input.asset_id]);
        if (existing.rows.length !== 0) throw new IllegalTransitionRefusedError();
      }
      const result = await createMovementDb(tx).applyMovement(input);
      await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: input.actor_id },
        input.action_code, 30, input.asset_id, { after: { movement_id: result.movement_id, state_code: result.state_code } });
      return result;
    }),
  };
  // rigor: small — continuation of root's governed integration-mount pass (see file header).
  const requestDb = createRequestWorkflowDb(handle);
  const requestPortalDb = createRequestPortalDb(handle);
  const loanExtensionDb = createLoanExtensionDb(handle);
  const catalogDb = createCatalogDb(handle);
  const fulfilmentDeps = createFulfilmentResolverDeps(handle);
  const peopleDb = createPeopleReadDb(handle);
  const provisionalDb = createProvisionalDb(handle);
  const reminderDb = createReminderEngineDb(handle);
  const syncHealthDb = createSyncHealthDb(handle);
  const reconciliationDb = createReconciliationDb(handle);
  const financeDb = createFinanceFactsAdapter(handle);
  const budgetDb = createBudgetAdapter(handle);
  const reportDb = createReportEngineAdapter(handle);
  const securityDb = createSecurityGateDb(handle);
  const bulkDb = createBulkRunnerDb(handle);
  const connectionDb = createConnectionServiceDb(handle);
  const licenceDb = createLicenceEngineDb(handle, {});
  const deliveryDb = createNotificationDeliveryDb(handle, {});
  const auditDb = createAuditDb(handle);

  const assetDeps: AssetRouteDeps = {
    resolvePerson,
    getAssetMovements: assetId => readAssetMovements(handle, assetId),
    getAssetSource: async assetId => {
      const sources = await handle.query(`SELECT s.sheet_tab, s.sheet_row_number, s.status_raw, s.site_raw,
        CASE WHEN s.sheet_tab = 'Printer Asset Register' THEN NULL ELSE s.row_payload->>15 END AS assigned_to,
        CASE WHEN s.sheet_tab = 'Printer Asset Register' THEN NULL ELSE s.row_payload->>16 END AS employee_id,
        i.issues FROM asset_import_row i JOIN legacy_import_staging s USING(staging_row_id)
        WHERE i.asset_id = $1 ORDER BY s.sheet_tab, s.sheet_row_number`, [assetId]);
      const current = await handle.query(`SELECT p.first_name || COALESCE(' ' || NULLIF(p.last_name,''),'') AS person_name,
        p.company_email, l.name AS location_name FROM asset_current_state c
        LEFT JOIN people_employee p ON p.person_id = c.custodian_person_id
        LEFT JOIN asset_location l ON l.location_id = c.custodian_location_id WHERE c.asset_id = $1`, [assetId]);
      return { asset_id: assetId, current_holder: current.rows[0] ?? null, source_rows: sources.rows };
    },
    registerAsset: (input, actorPersonId) => handle.transaction(async (tx) => {
      const asset = await registerAsset(createAssetRegistryDb(transactionHandle(tx)), input);
      await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actorPersonId }, 120, 30, asset.asset_id,
        { after: { asset_class_code: asset.asset_class_code } });
      return asset;
    }),
    getAsset: (ref) => getAsset(assetDb, ref),
    listAssets: (query) => listAssets(assetDb, query),
    mergeAssets: (input) => handle.transaction(async (tx) => {
      const asset = await mergeAssets(createAssetRegistryDb(transactionHandle(tx)), input);
      await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: input.actor_id }, 130, 30, input.losing_asset_id,
        { after: { merged_into_id: input.winning_asset_id } });
      return asset;
    }),
    birth: (input) => birth(movementDb, input),
    issue: (input) => issue(movementDb, input),
    returnAsset: (input) => returnAsset(movementDb, input),
    loan: (input) => loan(movementDb, input),
    applyMovement: (input) => applyMovement(movementDb, input),
  };

  const requestDeps: RequestRouteDeps = {
    resolvePerson,
    submitRequest: (input) => submitPortalRequest(requestPortalDb, input),
    getRequest: (requestId, personId) => readPortalRequest(requestPortalDb, requestId, personId),
    listRequests: (filters, personId) => listPortalRequests(requestPortalDb, filters, personId),
    decideRequest: input => decidePortalRequest(requestPortalDb, input),
    verifyRequest: input => verifyPortalRequest(requestPortalDb, input),
    fulfilRequest: input => fulfilPortalRequest(requestPortalDb, input),
    executeRequest: input => executePortalRequest(requestPortalDb, input),
    completeComponentUpgrade: input => completePortalComponentUpgrade(requestPortalDb, input),
    transition: (input) => transition(requestDb, {}, input),
    resolveFulfilment: (input) => resolveFulfilment(fulfilmentDeps, input),
    getCurrentSku: (skuId) => getSkuDetailForCard(catalogDb, skuId, new Date()),
    // rigor: small — continuation of root's governed integration-mount pass (see file header).
    requestLoanExtension: input => requestLoanExtension(loanExtensionDb, input),
    decideLoanExtension: input => decideLoanExtension(loanExtensionDb, input),
    executeLoanExtension: input => executeLoanExtension(loanExtensionDb, input),
    getLoanExtension: (extensionId, personId) => readPortalLoanExtension(loanExtensionDb, extensionId, personId),
    listLoanExtensions: personId => listPortalLoanExtensions(loanExtensionDb, personId),
  };

  const peopleDeps: PeopleRouteDeps = {
    resolvePerson,
    peopleDb,
    provisionalDb,
    staleFeedBoundMs: 86_400_000,
    loadDueQueueInputs: async () => { throw new Error('NEEDS_LIVE_WIRE: due-queue facts and events are not wired'); },
    reminderDb,
    feedHealth: { db: syncHealthDb, codes: needsLiveWireSyncCodeTable(), policy: needsLiveWireStalenessPolicy() },
    feedSources: ['hrms.employee_master'],
    reconciliationDb,
    register: needsLiveWireRegisterRead(),
    discrepancyCodeTable: needsLiveWireDiscrepancyCodeTable(),
    coveragePolicy: needsLiveWireCoveragePolicy(),
    // rigor: small — continuation of root's governed integration-mount pass (see file header).
    queueFacts: createQueueFactReader(handle),
    // C75: open seat-level vendor drift joins the 810 feed; a seat that is also an orphan appears once, as the orphan.
    orphanSeats: async () => withSeatDrift(await getOrphanSeats(licenceDb), await handle.transaction(readSeatDriftFacts)),
    cadenceDial: needsLiveWireCadenceDial(),
    hrmsSourceCode: 'hrms.employee_master',
  };

  // rigor: small — continuation of root's governed integration-mount pass (see file header).
  // Swap the acquisition reader for the real one; every other reader
  // (policy/N38, seatPricing/N40, seatAssignments, recurringCosts, the two
  // hrms people readers) has no constructor from any lane this pass and
  // stays NEEDS_LIVE_WIRE, per claude-finance's integration.md.
  const financeRollup = createFinanceRollup({
    ...needsLiveWireFinanceRollupReaders(),
    acquisition: createAssetAcquisitionReader(handle),
  });
  const moneyDeps: MoneyRouteDeps = {
    resolvePerson,
    getBookValue: (input) => {
      if (!input.asset_id) {
        throw new Error('NEEDS_LIVE_WIRE: fleet book-value filter and acquisition enumeration are not specified or wired; no fleet total is invented.');
      }
      return financeRollup.getBookValue({ asset_id: input.asset_id, as_of: input.as_of });
    },
    getFleetRunRate: (input) => financeRollup.getFleetRunRate(input),
    getOrphanSpend: (input) => financeRollup.getOrphanSpend(input),
    getAggregateBudgetPosition: (input) => getAggregateBudgetPosition(budgetDb, input.fy, input.quarter, input.category_code, input.locations),
    getBudgetPosition: (input) => getBudgetPosition(budgetDb, input.fy, input.quarter, input.category_code, input.location),
    getForecast: (input) => getForecast(budgetDb, input.fy, input.group_by),
    getCoverageToday: (input) => isInCoverageToday(financeDb, input),
    getHistory: (assetId) => financeDb.listServiceEvents(assetId),
    getDocument: (input) => {
      if (input.actor.actor_kind !== 'human' || !input.actor.actor_id) throw new Error('DocumentHumanActorRequired');
      return documents().readDocumentRow(input.document_id, input.actor.actor_id);
    },
    saveSlice: (input) => saveSlice(reportDb, input),
  };

  // rigor: small — continuation of root's governed integration-mount pass (see file header).
  const financePortalDeps: FinancePortalRouteDeps = {
    resolvePerson,
    getAcquisitionFact: (input) => getAcquisitionFact(createAssetAcquisitionReader(handle), input),
    getHistoricalPolicyBoundary: (input) => getHistoricalPolicyBoundary(handle, input),
    // rigor: small — continuation of root's governed integration-mount pass (see file header).
    listFinanceBudgetLines: (fy, filters) => listBudgetLines(budgetDb, fy, filters),
    loadFinanceBudgetLine: (input) => loadFinanceBudgetLine(budgetDb, input),
    evaluateAndRecordBreach: (input) => evaluateAndRecordBreach(budgetDb, catalogDb, input),
  };

  const sponsoredDeps: SponsoredRouteDeps = {
    resolvePerson,
    list: (query, personId) => listSponsored(createSponsoredPortalDb(handle), { kind: 'human', person_id: personId }, query),
    read: (id, personId) => readSponsored(createSponsoredPortalDb(handle), { kind: 'human', person_id: personId }, id),
    execute: (input, personId) => executeSponsoredCommand(createSponsoredPortalDb(handle), { kind: 'human', person_id: personId }, input),
  };
  const locationDeps: LocationRouteDeps = {
    resolvePerson,
    list: (query, personId) => listLocationGovernance(createLocationPortalDb(handle), { kind: 'human', person_id: personId }, query),
    read: (id, personId) => readLocationGovernance(createLocationPortalDb(handle), { kind: 'human', person_id: personId }, id),
    execute: (input, personId) => executeLocationCommand(createLocationPortalDb(handle), { kind: 'human', person_id: personId }, input),
  };
  const integrationDeps: IntegrationRouteDeps = {
    resolvePerson,
    overview: (personId) => readIntegrationOverview(createIntegrationPortalDb(handle), { kind: 'human', person_id: personId }),
    retry: (source, personId) => retryIntegration(createIntegrationPortalDb(handle), { kind: 'human', person_id: personId }, source),
    reset: (source, personId) => Promise.resolve(resetBreaker({ kind: 'human', person_id: personId }, source)),
  };

  const bulkLiveWire = async (): Promise<ValidationResult> => {
    throw new Error('NEEDS_LIVE_WIRE: bulk-runner per-operation validators, dry-run computers and single-item services are not wired.');
  };
  const dryRunLiveWire = async (_row: BulkInputRow): Promise<DryRunDecision> => {
    throw new Error('NEEDS_LIVE_WIRE: bulk-runner per-operation validators, dry-run computers and single-item services are not wired.');
  };

  const adminDeps: AdminRouteDeps = {
    resolvePerson,
    gateDb: securityDb,
    gateVocabulary: needsLiveWireSecurityGateVocabulary(),
    bulkRunner: { db: bulkDb, validators: { ...bulkRecord(bulkLiveWire), ...bulkProcurementRefusals.validators },
      dryRunComputers: { ...bulkRecord(dryRunLiveWire), ...bulkProcurementRefusals.dryRunComputers }, singleItemServices: {},
      operations: { 'Asset intake against a PO': createBulkProcurementIntakeOperation(),
        'Asset transfer between sites': createBulkTransferOperation(),
        'Reconciliation scan results': createBulkReconciliationScanOperation(readReconciliationCoveragePolicy),
        ...createBulkLicensingOperations() } },
    connectionDb,
    licenceAssign: { db: licenceDb, auditSink: needsLiveWireAuditSink() },
    licenceReclaim: {
      db: licenceDb,
      peopleFeedHealth: needsLiveWirePeopleFeedHealthReader(),
      snapshotAgePolicy: needsLiveWireSnapshotAgePolicy(),
      isHolderActive: async () => {
        throw new Error('NEEDS_LIVE_WIRE: licence-engine holder-active reader is not wired to hrms person state.');
      },
      google: needsLiveWireGoogleWorkspaceAdapter(),
      auditSink: needsLiveWireAuditSink(),
    },
    deliveryDb,
  };

  registerAssetRoutes(app, assetDeps);
  const intakeDb = createIntakeDb(handle);
  registerIntakeRoutes(app, { resolvePerson,
    confirmIntake: (input, person_id) => confirmIntake(intakeDb, { kind: 'human', person_id }, input),
    getIntakeContext: (assetId, person_id) => getIntakeContext(intakeDb, { kind: 'human', person_id }, assetId),
    confirmBaselineCustody: (input, person_id) => confirmBaselineCustody(intakeDb, { kind: 'human', person_id }, input),
    getIntakeLocations: person_id => getIntakeLocations(intakeDb, { kind: 'human', person_id }),
    // C73: off by default. On, the four adapters still refuse CREDENTIAL_UNAVAILABLE (N10/N11) and none is credentialed,
    // so confirmIntake above receives no seam and keeps refusing a vendor tuple.
    enrichSerial: (input, person_id) => enrichSerial(intakeDb, { kind: 'human', person_id }, input,
      process.env.ITAM_SERIAL_ENRICHMENT_ENABLED === 'true' ? uncredentialedEnrichment() : undefined),
  });
  registerRequestRoutes(app, requestDeps);
  registerSoftwareRequestRoutes(app,{resolvePerson,softwareRequests:createSoftwareRequests(handle)});
  const searchDb = createGlobalSearchDb(handle);
  registerGlobalSearchRoutes(app, { resolvePerson, search: input => globalSearch(searchDb, input) });
  registerEstateRoutes(app, { resolvePerson, estate: createEstatePortal(handle),
    confirmReconciliation: (input, actor) => confirmSourceRow(handle, actor, input) });
  registerReconciliationRoutes(app, { resolvePerson, ...createReconciliationPortal(handle, readReconciliationCoveragePolicy) });
  registerPolicyRoutes(app, { resolvePerson, ...createPolicyPublication(handle) });
  registerRbacRoutes(app, { resolvePerson, ...createRbacPortal(handle) });
  registerProcurementRoutes(app, { resolvePerson, procurement: createProcurementPortal(handle) });
  registerSoftwareRoutes(app, { resolvePerson, software: createSoftwarePortal(handle) });
  registerExitProposalRoutes(app, { resolvePerson, recovery: createExitRecovery(handle) });
  registerExitSeatConfirmRoutes(app, { resolvePerson, seats: createExitSeatConfirm(handle) });
  // Resolve private storage at call time; missing configuration refuses file
  // operations while unrelated reads remain available during configuration repair.
  const documents = () => createDocumentPortal(handle, { storageRoot: process.env.ITAM_DOCUMENT_ROOT ?? '' });
  registerDocumentRoutes(app, { resolvePerson,
    upload: (input, actor) => documents().upload(input, actor),
    list: (query, actor) => documents().list(query, actor),
    download: (id, actor) => documents().download(id, actor),
  });
  const custodyDb = createCustodyPortalDb(handle, loadSecurityGateVocabulary);
  registerCustodyRoutes(app, { resolvePerson,
    readAsset: (assetId, personId) => readCustodyAsset(custodyDb, { kind: 'human', person_id: personId }, assetId),
    listAssets: (query, personId) => listCustodyAssets(custodyDb, { kind: 'human', person_id: personId }, query),
    execute: (input, personId) => executeCustodyCommand(custodyDb, { kind: 'human', person_id: personId }, input),
  });
  const securityConsoleDb = createSecurityConsoleDb(handle, loadSecurityGateVocabulary);
  registerSecurityConsoleRoutes(app, { resolvePerson,
    readAsset: (assetId, personId) => readSecurityAsset(securityConsoleDb, { kind: 'human', person_id: personId }, assetId),
    listAssets: (query, personId) => listSecurityAssets(securityConsoleDb, { kind: 'human', person_id: personId }, query),
    listBarReasons: personId => listBarReasons(securityConsoleDb, { kind: 'human', person_id: personId }),
    execute: (input, personId) => executeSecurityCommand(securityConsoleDb, { kind: 'human', person_id: personId }, input),
  });
  registerPeopleRoutes(app, peopleDeps);
  registerMoneyRoutes(app, moneyDeps);
  registerAdminRoutes(app, adminDeps);
  // rigor: small — continuation of root's governed integration-mount pass (see file header).
  registerFinancePortalRoutes(app, financePortalDeps);
  registerFinancePublicationRoutes(app, { resolvePerson, finance: createFinanceBudgetPublication(handle) });
  registerFinanceSpendRoutes(app, { resolvePerson, spend: createFinanceSpendPublication(handle) });
  registerFinanceSkuCategoryRoutes(app, { resolvePerson, mapping: createFinanceSkuCategory(handle) }); // C72
  registerSponsoredRoutes(app, sponsoredDeps);
  registerLocationRoutes(app, locationDeps);
  registerIntegrationRoutes(app, integrationDeps);
  // Reports / archive / bulk reads (kimi-reports lane, reviewed 2026-09-08). Bulk
  // write stages reuse the SAME BulkRunnerDeps admin-routes.ts holds; single-item
  // services there are still NEEDS_LIVE_WIRE, so execute refuses honestly.
  registerReportRoutes(app, { resolvePerson, reports: createReportPortal({ db: handle, bindEngine: createReportEngineTx }) });
  registerArchiveRoutes(app, { resolvePerson, archive: createArchivePortal(handle) });
  registerBulkRoutes(app, { resolvePerson, bulk: createBulkPortal({ db: handle, bindReader: createBulkPortalTx }), bulkRunner: adminDeps.bulkRunner });
  // glm-places' connection-routes.ts is NOT mounted: it registers GET
  // /api/connections, which admin-routes.ts (registerAdminRoutes, above)
  // already registers for a different feature (the null-holder exception
  // list). Mounting both throws FST_ERR_DUPLICATED_ROUTE at boot. This is a
  // genuine path collision between two lanes' features, not a role/scope
  // gap — reported to root/Astra rather than silently picking a rename.
  return app;
}

/** Bind nested service transactions to the caller's single transaction. */
function transactionHandle(tx: Queryable): DbHandle {
  return { query: tx.query, transaction: async (fn) => fn(tx), end: async () => {} };
}

function migrationHealthProbe(db: DbHandle): HealthProbe {
  return {
    ping: async () => {
      const result = await db.query('SELECT max(number) FROM migration');
      const max = maxMigrationNumber(result.rows[0]);
      return max >= 12
        ? { ok: true, detail: `migration max(number)=${max}` }
        : { ok: false, detail: `migration max(number)=${max}` };
    },
  };
}

function maxMigrationNumber(row: unknown): number {
  if (typeof row === 'object' && row !== null && 'max' in row) {
    const value = row.max;
    if (typeof value === 'number') return value;
    if (typeof value === 'bigint') return Number(value);
    if (typeof value === 'string') return Number(value);
  }
  return 0;
}

async function listRequests(
  db: DbHandle,
  filters: RequestListFilters,
  requestDb: ReturnType<typeof createRequestWorkflowDb>,
): Promise<readonly RequestRead[]> {
  const clauses: string[] = [];
  const values: unknown[] = [];
  appendFilter(clauses, values, 'r.requester_employee_id', filters.requester_person_id);
  appendFilter(clauses, values, 'c.request_state_code', filters.request_state_code);
  appendFilter(clauses, values, 'r.sku_code', filters.sku_code);
  appendFilter(clauses, values, 'r.trigger_code', filters.trigger_code);
  const where = clauses.length === 0 ? '' : `WHERE ${clauses.join(' AND ')}`;
  const rows = await db.query(
    `SELECT r.request_id
       FROM request r
       LEFT JOIN request_current c ON c.request_id = r.request_id
      ${where}
      ORDER BY r.created_at DESC`,
    values,
  );
  return Promise.all(rows.rows.map((row) => requestReadFromListRow(row, requestDb)));
}

function appendFilter(clauses: string[], values: unknown[], column: string, value: string | number | undefined): void {
  if (value === undefined) return;
  values.push(value);
  clauses.push(`${column} = $${values.length}`);
}

async function requestReadFromListRow(row: unknown, requestDb: ReturnType<typeof createRequestWorkflowDb>): Promise<RequestRead> {
  if (typeof row !== 'object' || row === null || !('request_id' in row) || typeof row.request_id !== 'string') {
    throw new Error('request list row missing request_id');
  }
  const request = await requestDb.findRequest(row.request_id);
  if (request === null) {
    throw new Error(`request list row '${row.request_id}' vanished before read`);
  }
  return { request, stamp: await getRequestStamp(requestDb, row.request_id) };
}

function needsLiveWireRegisterRead(): RegisterRead {
  return {
    findInScopeAssets: async () => {
      throw new Error('NEEDS_LIVE_WIRE: reconciliation register read is not wired to scope-filtered asset-registry reads.');
    },
    findBySerial: async () => {
      throw new Error('NEEDS_LIVE_WIRE: reconciliation register read is not wired to asset-registry serial lookups.');
    },
  };
}

function needsLiveWireSecurityGateVocabulary(): SecurityGateVocabulary {
  return {
    isBarPlaced: () => {
      throw new Error('NEEDS_LIVE_WIRE: security-gate event-kind vocabulary is not wired to code_alias rows.');
    },
    isBarLifted: () => {
      throw new Error('NEEDS_LIVE_WIRE: security-gate event-kind vocabulary is not wired to code_alias rows.');
    },
    barStateCodeFor: () => {
      throw new Error('NEEDS_LIVE_WIRE: security-gate bar-state vocabulary is not wired to code_alias rows.');
    },
    barStateAliasFor: () => {
      throw new Error('NEEDS_LIVE_WIRE: security-gate bar-state vocabulary is not wired to code_alias rows.');
    },
    wipeGateFor: (): WipeGate => {
      throw new Error('NEEDS_LIVE_WIRE: security-gate wipe/disposal vocabulary is not wired to code_alias rows.');
    },
  };
}

function bulkRecord<T>(fn: (row: BulkInputRow) => Promise<T>): Readonly<Record<BulkOperationType, (row: BulkInputRow) => Promise<T>>> {
  return {
    'Asset intake against a PO': fn,
    'Invoice and document attachment': fn,
    'Reconciliation scan results': fn,
    'Seat assignment for a team': fn,
    'Seat reclaim after a restructure': fn,
    'Budget lines for a quarter': fn,
    'Sponsored non-HR people': fn,
    'Asset transfer between sites': fn,
    'SKU and catalogue definitions': fn,
    'Vendor and contract records': fn,
  };
}
