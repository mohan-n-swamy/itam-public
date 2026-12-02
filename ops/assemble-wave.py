#!/usr/bin/env python3
"""Assemble one migration wave file from its component specs (R29).

A wave is one file and one register row. Its partitions are component specs, and
their SQL is transcribed VERBATIM out of the fenced ```sql blocks -- this script
never edits a partition's statements. What it owns is the wave envelope:

    BEGIN; SET LOCAL search_path = itam; <partitions, in order>; INSERT register; COMMIT;

Three defects found while applying M01-M03 are why the envelope exists at all:
partitions disagree about schema qualification, a partition carrying its own
BEGIN/COMMIT would nest, and the register row belongs to the wave rather than to
any one partition.

Usage:  python3 ops/assemble-wave.py <wave-number> [--down] [--check]
        --check verifies generated waves against specs; hand-authored waves
        against their unique APPLIED.sha256 entry (no spec-generation claim).
Exit 0 on success, 1 on any refusal or drift.
"""
import os, re, sys, hashlib

PACK = 'specs/001-itam-phase1'
OUT  = 'migrations'

# Wave -> (slug, register-name, ordered partitions). The order is the LLD's own
# wording in lld-sections/16-migrations.md; it is not this script's to choose.
WAVES = {
    49: ('local-fault-capture', 'local_fault_capture', ['C58']),
    50: ('finance-spend-publication', 'finance_spend_publication', ['C59']),
    51: ('finance-breach-evaluation', 'finance_breach_evaluation', ['C60']),
    55: ('reminder-runtime', 'reminder_runtime', ['C64']),
    56: ('bulk-confirm-redry', 'bulk_confirm_redry', ['C65']),
    57: ('provider-assignment-resolution', 'provider_assignment_resolution', ['C66']),
    58: ('finance-sku-category-mapping', 'finance_sku_category_mapping', ['C72']),
    59: ('warranty-paid-repair-gate', 'warranty_paid_repair_gate', ['C67']),
    60: ('exit-recovery-remainder', 'exit_recovery_remainder', ['C68']),
    61: ('request-notification-remainder', 'request_notification_remainder', ['C69']),
    62: ('location-source-import', 'location_source_import', ['C70']),
    63: ('serial-enrichment-seam', 'serial_enrichment_seam', ['C73']),
    64: ('asset-tag-reprint', 'asset_tag_reprint', ['C74']),
    66: ('digest-schedule', 'digest_schedule', ['C76']),
    67: ('durable-provider-reclaim', 'durable_provider_reclaim', ['C71']),
    68: ('m365-drift-reconcile', 'm365_drift_reconcile', ['C75']),
    48: ('provider-assignment', 'provider_assignment', ['C57']),
    47: ('software-request-binding', 'software_request_binding', ['C56']),
    46: ('joiner-reservation', 'joiner_reservation', ['C55']),
    44: ('finance-budget-publication', 'finance_budget_publication', ['C53']),
    43: ('request-notifications', 'request_notifications', ['C52']),
    45: ('source-bound-exit-recovery', 'source_bound_exit_recovery', ['C54']),
    42: ('component-upgrades', 'component_upgrades', ['C51']),
    41: ('owner-first-upgrades', 'owner_first_upgrades', ['C50']),
    38: ('bulk-scope-approval', 'bulk_scope_approval', ['C49']),
    37: ('named-role-administration', 'named_role_administration', ['C48']),
    36: ('people-feed-policy-guard', 'people_feed_policy_guard', ['C47']),
    35: ('provisional-joiners', 'provisional_joiners', ['C46']),
    34: ('places-governance', 'places_governance', ['C45']),
    33: ('loan-extension', 'loan_extension', ['C44']),
    32: ('bulk-payload-digest', 'bulk_payload_digest', ['C43']),
    31: ('software-operations', 'software_operations', ['C42']),
    30: ('security-vocabulary', 'security_vocabulary', ['C41']),
    29: ('policy-publication', 'policy_publication', ['C40']),
    28: ('reconciliation-portal', 'reconciliation_portal', ['C39']),
    27: ('document-files', 'document_files', ['C38']),
    26: ('procurement-receipts', 'procurement_receipts', ['C37']),
    25: ('custody-operations', 'custody_operations', ['C36']),
    24: ('operational-inventory', 'operational_inventory', ['C35', 'C35b']),
    22: ('intake-capture', 'intake_capture', ['C13a']),
    23: ('intake-compatibility', 'intake_compatibility', ['C13b']),
    20: ('google-auth', 'google_auth', ['C34']),
    # R32a/R32b: the wave opens with the application role and the people tables. C7's spine
    # FKs to itam.people_employee, and people-read had no wave of its own.
    4: ('spine',                'spine',                ['C1a', 'C4a', 'C7', 'C8']),
    5: ('legacy-staging',       'legacy_staging',       ['C9']),
    6: ('facts-and-dials',      'facts_and_dials',      ['C10', 'C11', 'C12', 'C14a']),
    7: ('the-door',             'the_door',             ['C16', 'C18']),
    8: ('readers-and-watchers', 'readers_and_watchers', ['C23', 'C24', 'C25']),
    # C29 (recovery-case) was cut from Phase 1 by R31 — see specs/001-itam-phase1/C29-CUT-PHASE1.md
    9: ('satellites',           'satellites',           ['C27', 'C28', 'C30', 'C31']),
    # R33: the custody transition seed. M03 is applied and append-only, so the flow-01
    # rows arrive as their own wave, seeded from the derived set in 14-transitions.md.
    10: ('custody-transition-seed', 'custody_transition_seed', ['C3b', 'C8a']),
    # Items 16/17: the two tables the LLD promised and no wave carried.
    11: ('promised-tables', 'promised_tables', ['C20b', 'C21b']),
    # Item 18: the sync-health run/breaker tables — third of the promised-never-authored class.
    12: ('sync-health-tables', 'sync_health_tables', ['C5b']),
    # C6a: the audit-log schema, the fourth of the promised-never-authored class.
    # PATH-TO-PRODUCTION.md § 2.1; C6.md named this split and did not build it.
    13: ('audit-log', 'audit_log', ['C6a']),
    # C1b: the three pre-M04 tables the default privileges could not reach.
    # Found by the first deploy — /readyz answered 42501 on itam.migration.
    14: ('pre-m04-grants', 'pre_m04_grants', ['C1b']),
    # C33: hrms sync vocabulary — action 100 Sync upsert (not 90 Correct)
    # and external_system 10 hrms for external_identity.system_code.
    19: ('hrms-sync-vocabulary', 'hrms_sync_vocabulary', ['C33']),
    # C32: the S8 exception-queue code correction — restore M15's meanings on
    # 0801-0806 (approved policy sheet; M16's repurpose unwound) and mint
    # 0807-0812 for the six queues the locked S8 design draws.
    21: ('s8-queue-code-correction', 's8_queue_code_correction', ['C32']),
}

# Applied, hand-authored waves have no component-spec assembly recipe. Never
# regenerate them: check their exact bytes against the append-only applied ledger.
HAND_AUTHORED = {
    15: 'M15-s8-exception-queue-seed.up.sql',
    16: 'M16-s8-exception-queue-aliases.up.sql',
    17: 'M17-nullable-surnames.up.sql',
    18: 'M18-entity-type-seed.up.sql',
    39: 'M39-canonical-location-master.up.sql',
    40: 'M40-source-reconciliation-confirmation.up.sql',
}

FENCE = re.compile(r'```sql\n(.*?)\n```', re.S)
# A component spec labels its fences: "### `...0006_invoice_store.up.sql` — verbatim".
# Taking every fence would concatenate the DOWN migration into the wave -- which is
# exactly how the first assembly failed, with a down-guard raising mid-apply.
LABELLED = re.compile(r'^###[^\n]*?\.(up|down)\.sql[^\n]*\n+```sql\n(.*?)\n```', re.S | re.M)
# A partition may carry its own transaction; the wave owns exactly one.
BARE_TXN = re.compile(r'^\s*(BEGIN|COMMIT)\s*;\s*$', re.I | re.M)
# A pre-R29 partition registers itself; the wave reclaims that row.
REGISTER = re.compile(r'^[^\n]*INSERT\s+INTO\s+(?:itam\.)?migration\b[^;]*;\s*$', re.I | re.M)


def partition_sql(comp, direction='up'):
    path = os.path.join(PACK, 'components', f'{comp}.md')
    if not os.path.isfile(path):
        return None, f'{comp}.md does not exist', False
    text = open(path, encoding='utf-8').read()
    labelled = LABELLED.findall(text)
    if labelled:
        want = [b for kind, b in labelled if kind == direction]
        if not want:
            return None, f'{comp} has no {direction} migration', False
    else:
        fences = FENCE.findall(text)
        if not fences:
            return None, f'{comp} has no ```sql block -- nothing to assemble', False
        if direction == 'down':
            return None, f'{comp} has no separate down migration (single unlabelled fence)', False
        want = fences
    body = '\n\n'.join(f.strip() for f in want)
    # strip the partition's own transaction control; the wave owns it
    body = BARE_TXN.sub('', body).strip()
    # A partition written before R29 registers itself, because a component used to be
    # a file. The wave owns the one register row now, so the assembler strips those
    # the same way it un-nests transactions -- the partition spec stays untouched.
    body, stripped = REGISTER.subn('', body)
    return body.strip(), None, bool(stripped)


def build(n, direction='up'):
    slug, regname, comps = WAVES[n]
    if direction == 'down':
        comps = list(reversed(comps))   # unwind in the reverse of the order applied
    parts, refusals, reclaimed = [], [], []
    for c in comps:
        body, err, stripped = partition_sql(c, direction)
        if err:
            refusals.append(err)
        else:
            parts.append((c, body))
            if stripped:
                reclaimed.append(c)
    if refusals:
        return None, refusals
    out = [f'-- M{n:02d} — {slug}. Assembled by ops/assemble-wave.py from '
           f'{", ".join(comps)}; do not hand-edit.',
           '-- One wave, one file, one register row (R29). Partition SQL is verbatim.']
    if reclaimed:
        out.append('-- Register rows reclaimed from pre-R29 partitions: ' + ', '.join(reclaimed)
                   + ' (the wave writes the single row below).')
    out += ['', 'BEGIN;', 'SET LOCAL search_path = itam;', '']
    for c, body in parts:
        out += [f'-- <<< partition {c} — verbatim from {PACK}/components/{c}.md', body,
                f'-- >>> end {c}', '']
    if direction == 'up':
        out += [f"INSERT INTO migration (number, name) VALUES ({n}, '{regname}');"]
    out += ['COMMIT;', '']
    return '\n'.join(out), None


def check_hand_authored(n):
    filename = HAND_AUTHORED[n]
    path = os.path.join(OUT, filename)
    ledger = os.path.join(OUT, 'APPLIED.sha256')
    try:
        with open(ledger, encoding='utf-8') as f:
            entries = [line.split() for line in f if line.strip()]
        matches = [entry for entry in entries if len(entry) >= 2 and entry[1] == filename]
        if len(matches) != 1 or len(matches[0]) != 2 or not re.fullmatch(r'[0-9a-fA-F]{64}', matches[0][0]):
            print(f'DRIFT: {ledger} must contain exactly one valid entry for {filename}')
            return 1
        with open(path, 'rb') as f:
            actual = hashlib.sha256(f.read()).hexdigest()
    except OSError as error:
        print(f'DRIFT: {error}')
        return 1
    if actual != matches[0][0].lower():
        print(f'DRIFT: {path} differs from its APPLIED.sha256 entry')
        return 1
    print(f'{path} matches APPLIED.sha256 (hand-authored; not generated from specs)')
    return 0


def main():
    if len(sys.argv) < 2 or not sys.argv[1].isdigit():
        print(__doc__); return 1
    n = int(sys.argv[1])
    if n in HAND_AUTHORED:
        if sys.argv[2:] != ['--check']:
            print(f'REFUSED: M{n:02d} is hand-authored and applied; only --check is supported')
            return 1
        return check_hand_authored(n)
    if n not in WAVES:
        print(f'no wave {n}; known: {sorted(WAVES.keys() | HAND_AUTHORED.keys())}'); return 1
    check = '--check' in sys.argv
    direction = 'down' if '--down' in sys.argv else 'up'
    text, refusals = build(n, direction)
    if refusals:
        print(f'REFUSED to assemble M{n:02d} — a wave is all-or-nothing:')
        for r in refusals:
            print(f'  - {r}')
        return 1
    slug = WAVES[n][0]
    path = os.path.join(OUT, f'M{n:02d}-{slug}.{direction}.sql')
    if check:
        if not os.path.isfile(path):
            print(f'DRIFT: {path} does not exist'); return 1
        have = open(path, encoding='utf-8').read()
        if have != text:
            print(f'DRIFT: {path} differs from what the specs generate')
            print(f'  on disk: {hashlib.sha256(have.encode()).hexdigest()[:12]}')
            print(f'  specs:   {hashlib.sha256(text.encode()).hexdigest()[:12]}')
            return 1
        print(f'{path} matches its specs'); return 0
    os.makedirs(OUT, exist_ok=True)
    open(path, 'w', encoding='utf-8').write(text)
    print(f'wrote {path} ({len(text.splitlines())} lines, partitions: {", ".join(WAVES[n][2])})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
