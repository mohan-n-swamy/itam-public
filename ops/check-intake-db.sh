#!/usr/bin/env bash
# Intake schema/compatibility acceptance on a disposable, socket-only PG16 cluster.
set -euo pipefail
cd "$(dirname "$0")/.."

C13_PGBIN="${ITAM_TEST_PG_BIN:-}"
if [ -z "$C13_PGBIN" ]; then
  for candidate in /usr/lib/postgresql/16/bin /opt/homebrew/opt/postgresql@16/bin "/Applications/Postgres.app/Contents/Versions/16/bin"; do
    if [ -x "$candidate/postgres" ]; then C13_PGBIN="$candidate"; break; fi
  done
fi
for binary in postgres initdb pg_ctl psql createdb; do
  if [ ! -x "$C13_PGBIN/$binary" ]; then
    echo "C13A POSTGRESQL PREREQUISITE FAILED: set ITAM_TEST_PG_BIN to a full PostgreSQL16 bin directory" >&2
    exit 1
  fi
done
case "$("$C13_PGBIN/postgres" --version)" in
  *" 16."*) ;;
  *) echo "C13A POSTGRESQL PREREQUISITE FAILED: PostgreSQL16 required" >&2; exit 1 ;;
esac

# Short path avoids macOS's Unix-socket path limit. Never accepts an existing DB.
C13_RUN=$(mktemp -d /tmp/itam-c13-db.XXXXXX)
C13_STARTED=0
cleanup() {
  result=$?
  if [ "$C13_STARTED" -eq 1 ]; then
    # 15 s was set for a handful of clones. With 55 rehearsal databases a clean fast shutdown has taken longer,
    # and a slow stop is not a failed rehearsal. A cluster that is still up after 90 s is.
    if ! "$C13_PGBIN/pg_ctl" -D "$C13_RUN/data" -m fast -w -t 90 stop >> "$C13_RUN/server-stop.log" 2>&1; then
      echo "C13A POSTGRESQL CLEANUP FAILED: $C13_RUN" >&2
      result=1
    fi
  fi
  if [ "$result" -eq 0 ]; then
    rm -rf "$C13_RUN"
  else
    echo "C13a failure evidence retained at $C13_RUN" >&2
  fi
  exit "$result"
}
trap cleanup EXIT
mkdir "$C13_RUN/socket"
if ! npm run build > "$C13_RUN/build.log" 2>&1; then
  tail -n 20 "$C13_RUN/build.log" >&2
  exit 1
fi
"$C13_PGBIN/initdb" -D "$C13_RUN/data" -U itam -A trust --locale=C --encoding=UTF8 > "$C13_RUN/initdb.log" 2>&1
C13_STARTED=1
"$C13_PGBIN/pg_ctl" -D "$C13_RUN/data" -l "$C13_RUN/postgres.log" \
  -o "-c listen_addresses='' -k $C13_RUN/socket -p 55422 -c unix_socket_permissions=0700 -c timezone=UTC" \
  -w -t 15 start > "$C13_RUN/server-start.log" 2>&1
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam itam
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam itam_rehearsal_c13
C13_TEST_URL="postgresql://itam@localhost:55422/itam_rehearsal_c13?host=$C13_RUN/socket"

for migration in migrations/M*.up.sql; do
  if [[ "$migration" == migrations/M23-* ]]; then
    node ops/itam-app/rehearse-intake-compat.mjs --database-url "$C13_TEST_URL" \
      --seed-legacy "$C13_RUN/c13b-legacy.json"
  fi
  if ! "$C13_PGBIN/psql" -X -v ON_ERROR_STOP=1 -h "$C13_RUN/socket" -p 55422 \
    -U itam -d itam_rehearsal_c13 -f "$migration" >> "$C13_RUN/migrations.log" 2>&1; then
    tail -n 20 "$C13_RUN/migrations.log" >&2
    exit 1
  fi
done
# Exit and joiner proofs use isolated clones; no fixture can contaminate other domains.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_exit_recovery_gate
node ops/itam-app/rehearse-exit-recovery.mjs \
  "postgresql://itam@localhost:55422/itam_rehearsal_exit_recovery_gate?host=$C13_RUN/socket"
node ops/itam-app/rehearse-exit-proposal-routes.mjs \
  "postgresql://itam@localhost:55422/itam_rehearsal_exit_recovery_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_joiner_gate
node ops/itam-app/rehearse-joiner-reservation.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_joiner_gate?host=$C13_RUN/socket"
# Stale joiner reservation read: isolated clone; the read writes nothing and no release exists.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_stale_gate
node ops/itam-app/rehearse-r3-stale-reservation-read.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_stale_gate?host=$C13_RUN/socket"
# Local fault capture: isolated clone; no external ticket system is contacted.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_fault_capture_gate
node ops/itam-app/rehearse-fault-capture.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_fault_capture_gate?host=$C13_RUN/socket"
# C76 digest runs: isolated clone; rendered and recorded only, nothing is sent and no schedule is installed.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r4_digest_schedule_gate
node ops/itam-app/rehearse-r4-digest-schedule.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r4_digest_schedule_gate?host=$C13_RUN/socket"
# C74 label reprint request: isolated clone; every tag is synthetic, none is issued and nothing is printed.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_asset_tag_qr_label_gate
node ops/itam-app/rehearse-r3-asset-tag-qr-label.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_asset_tag_qr_label_gate?host=$C13_RUN/socket"
# Fault-loaner linkage: isolated clone; a loan names the report or request it covers, the swap-back flag is read-only.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_fault_loaner_linkage_gate
node ops/itam-app/rehearse-r3-fault-loaner-linkage.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_fault_loaner_linkage_gate?host=$C13_RUN/socket"
# r3 instant grain: JS-Date millisecond clocks against microsecond rows; isolated clone, fixtures at T+<1ms, nothing sent.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_instant_grain_gate
node ops/itam-app/rehearse-r3-instant-grain-sweep.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_instant_grain_gate?host=$C13_RUN/socket"
# C67 warranty verdict and paid-repair gate: isolated clone; every coverage clock is labelled synthetic.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_warranty_repair_gate
node ops/itam-app/rehearse-r2-warranty-paid-repair-gate.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_warranty_repair_gate?host=$C13_RUN/socket"
# C70 watched location source import: isolated clone; every sheet row is synthetic and nothing is fetched.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_location_source_gate
node ops/itam-app/rehearse-r2-location-source-import.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_location_source_gate?host=$C13_RUN/socket"
# Slack reachability count: isolated clone, synthetic member list, app-role read-only store; no Slack call.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_slack_reachability_gate
node ops/itam-app/rehearse-r2-slack-reachability-count.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_slack_reachability_gate?host=$C13_RUN/socket"
# C60 Finance breach evaluation: isolated clone; category and spend inputs are labelled synthetic.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_finance_breach_gate
node ops/itam-app/rehearse-finance-breach.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_finance_breach_gate?host=$C13_RUN/socket"
# R15/R29/R31 upstream report readers: isolated clone, synthetic owner fixtures, app-role reads only.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_reports_upstream_gate
node ops/itam-app/rehearse-reports-upstream.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_reports_upstream_gate?host=$C13_RUN/socket"
# R4 department moves: two synthetic hrms snapshots under itam_app; dept_change spine and departmentAsAt.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_dept_change_gate
node ops/itam-app/rehearse-r2-people-dept-change-history.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_dept_change_gate?host=$C13_RUN/socket"
# C73 serial enrichment seam: isolated clone; the vendor transport is a labelled synthetic fixture, zero outbound calls.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_serial_enrichment_gate
node ops/itam-app/rehearse-r3-serial-enrichment-seam.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_serial_enrichment_gate?host=$C13_RUN/socket"
# R20 failure patterns: isolated clone; the fault is captured by the real service, repair events are synthetic.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_report_r20_gate
node ops/itam-app/rehearse-r2-report-r20.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_report_r20_gate?host=$C13_RUN/socket"
# R22 exit recovery time: isolated clone; real exit run and movements, synthetic seat reclaim events, no provider call.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r4_report_r22_gate
node ops/itam-app/rehearse-r4-report-r22-recovery-time.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r4_report_r22_gate?host=$C13_RUN/socket"
# Software binding and provider execution proofs: isolated clones, synthetic provider observations only.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_software_requests_gate
node ops/itam-app/rehearse-software-requests.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_software_requests_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_provider_gate
node ops/itam-app/rehearse-provider-assignment.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_provider_gate?host=$C13_RUN/socket"
# Provider routes and the gated worker pass: composed app under itam_app, in-memory synthetic transport only.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_provider_runtime_gate
node ops/itam-app/rehearse-provider-runtime.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_provider_runtime_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_durable_provider_reclaim_gate
node ops/itam-app/rehearse-r3-durable-provider-reclaim.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_durable_provider_reclaim_gate?host=$C13_RUN/socket"
# C75 vendor drift reconcile and console seat count: app role, in-memory synthetic transport, GET only, zero outbound calls.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r4_m365_drift_reconcile_gate
node ops/itam-app/rehearse-r4-m365-drift-reconcile.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r4_m365_drift_reconcile_gate?host=$C13_RUN/socket"
# prd.md:403 human confirm of an exit seat reclaim proposal: app role, no provider call, zero outbound calls.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r4_exit_proposal_confirm_gate
node ops/itam-app/rehearse-r4-exit-proposal-confirm.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r4_exit_proposal_confirm_gate?host=$C13_RUN/socket"
# C66 evidence-backed resolution of a 1540 provider operation: app role, synthetic observations, zero outbound calls.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_provider_1540_core_gate
node ops/itam-app/rehearse-r2-provider-1540-core.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_provider_1540_core_gate?host=$C13_RUN/socket"
# Provider token minting through the worker pass: key generated in process, in-memory token endpoint and provider.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_provider_token_mint_gate
node ops/itam-app/rehearse-r2-provider-token-mint.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_provider_token_mint_gate?host=$C13_RUN/socket"
# Request notification transport remains synthetic; exercise real app-role queue/audit writes.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_finance_budget_gate
node ops/itam-app/rehearse-finance-budget.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_finance_budget_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_finance_spend_gate
node ops/itam-app/rehearse-finance-spend.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_finance_spend_gate?host=$C13_RUN/socket"
# R2 finance-spend-budget-wire: budget position and aggregate over the published C59 manifest; synthetic amounts only.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_finance_spend_budget_wire_gate
node ops/itam-app/rehearse-r2-finance-spend-budget-wire.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_finance_spend_budget_wire_gate?host=$C13_RUN/socket"
# C72 Finance SKU-to-category mapping: publication, database guards and the default C60 resolver; synthetic SKUs and categories only.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_finance_sku_category_mapping_gate
node ops/itam-app/rehearse-r3-finance-sku-category-mapping.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_finance_sku_category_mapping_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_request_notifications_gate
DATABASE_URL="postgresql://itam@localhost:55422/itam_rehearsal_request_notifications_gate?host=$C13_RUN/socket" \
  node ops/itam-app/rehearse-request-notifications.mjs
# C69 requester status, named Finance alert and approval card facts: isolated clone, in-memory transport, nothing is sent.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_notif_remainder_gate
node ops/itam-app/rehearse-r2-request-notification-remainder.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_notif_remainder_gate?host=$C13_RUN/socket"
# C64 reminder/escalation enqueue, R18 ageing and Slack receipts: isolated clone, nothing is sent.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_reminder_runtime_gate
node ops/itam-app/rehearse-reminder-runtime.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_reminder_runtime_gate?host=$C13_RUN/socket"
# C68 exit deadline, seat reclaim proposals and remaining reminder families: isolated clone; no provider call, nothing sent.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_exit_remainder_gate
node ops/itam-app/rehearse-r2-exit-recovery-remainder.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_exit_remainder_gate?host=$C13_RUN/socket"
# Operations failure alert pass: isolated clone, read-only counts, no destination is contacted.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_ops_failure_alerts_gate
node ops/itam-app/rehearse-r2-ops-failure-alerts.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_ops_failure_alerts_gate?host=$C13_RUN/socket"
# The bulk action fixture requires an unscheduled policy head; isolate it
# before the canonical policy rehearsal deliberately publishes future versions.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_bulk_transfer_gate
node ops/itam-app/rehearse-bulk-transfer.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_bulk_transfer_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_bulk_reconciliation_gate
node ops/itam-app/rehearse-bulk-reconciliation.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_bulk_reconciliation_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_bulk_procurement_gate
node ops/itam-app/rehearse-bulk-procurement.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_bulk_procurement_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_bulk_licensing_gate
node ops/itam-app/rehearse-bulk-licensing.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_bulk_licensing_gate?host=$C13_RUN/socket"
# r2 bulk hardening: the 500-row intake ceiling against the lock table, and bulk contract guards.
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r2_bulk_hardening_gate
node ops/itam-app/rehearse-r2-bulk-hardening-evidence.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r2_bulk_hardening_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_kimi_reports_gate
node ops/itam-app/rehearse-swarm-kimi-reports.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_kimi_reports_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r3_money_report_readers_gate
node ops/itam-app/rehearse-r3-money-report-readers.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r3_money_report_readers_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_r4_report_r14_replacement_wave_gate
node ops/itam-app/rehearse-r4-report-r14-replacement-wave.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_r4_report_r14_replacement_wave_gate?host=$C13_RUN/socket"
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_grok_software_gate
"$C13_PGBIN/createdb" -h "$C13_RUN/socket" -p 55422 -U itam \
  -T itam_rehearsal_c13 itam_rehearsal_named_rbac_gate
node ops/itam-app/rehearse-named-rbac.mjs --database-url \
  "postgresql://itam@localhost:55422/itam_rehearsal_named_rbac_gate?host=$C13_RUN/socket"
"$C13_PGBIN/psql" -X -v ON_ERROR_STOP=1 -h "$C13_RUN/socket" -p 55422 \
  -U itam -d itam_rehearsal_c13 -f ops/itam-app/rehearse-operations-schema.sql
node ops/itam-app/rehearse-intake.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-intake-compat.mjs --database-url "$C13_TEST_URL" \
  --legacy "$C13_RUN/c13b-legacy.json"
node ops/itam-app/rehearse-intake-confirm.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-workbook.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-uploaded-custody.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-requests.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-estate.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-policy.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-custody.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-documents.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-procurement.mjs --database-url "$C13_TEST_URL"
node ops/itam-app/rehearse-reconciliation.mjs --database-url "$C13_TEST_URL"
CHROME_APP="${CHROME_APP:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
if [ -x "$CHROME_APP" ]; then
  CHROME_APP="$CHROME_APP" node ops/itam-app/rehearse-workflows-browser.mjs --database-url "$C13_TEST_URL" --build-web
  CHROME_APP="$CHROME_APP" node ops/itam-app/rehearse-mobile-upgrades.mjs --database-url "$C13_TEST_URL"
  CHROME_APP="$CHROME_APP" node ops/itam-app/rehearse-swarm-grok-software.mjs --database-url \
    "postgresql://itam@localhost:55422/itam_rehearsal_grok_software_gate?host=$C13_RUN/socket" --browser
else
  node ops/itam-app/rehearse-swarm-grok-software.mjs --database-url \
    "postgresql://itam@localhost:55422/itam_rehearsal_grok_software_gate?host=$C13_RUN/socket"
  echo "UNRUN: workflow-browser — Chrome unavailable at $CHROME_APP"
fi
