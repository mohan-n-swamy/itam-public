# HTTP access control — implemented scope and remaining wiring

Google OAuth authenticates only an active, uniquely email-matched employee while the
hrms snapshot is less than 24 hours old. Google subject is bound uniquely to that
person. Every request rereads status, freshness and memberships. No header identity,
default administrator, or sysadmin inheritance. Both finance owners have equal role 40.

| Route/action | Permission and scope |
| --- | --- |
| whoami; current SKU | Active employee |
| person; asset by ID | Own person/held asset; IT or Security org-wide |
| active asset list; asset serial; reconciliation accuracy; gate status | IT or Security |
| requests list/detail | Own only, with list filter enforced server-side; IT org-wide |
| submit request | Self only, matching Origin and CSRF |
| fulfilment read | Own request and own requester context only |
| finance/budget/forecast | Finance; Leadership aggregates |
| coverage/history | IT, Security or Finance |
| invoice document | Finance |
| saved slice create/run | Finance; run restricted to slice owner |
| queue read | IT, Security, Sysadmin or Asset approver |
| feed health | IT or Sysadmin |
| connections read | IT or Finance |
| asset registration/merge | IT; explicit actor and same-transaction audit |
| custody movement | IT; birth into stock with Intake action 140 and intake kind 30, permanent issue from 110, return from 120/130 into inspection, or loan from 140 with valid return date/person and kind 20; portal origin forced server-side |
| connection create | IT; existing service still refuses its incomplete audit actor contract |

Unknown routes are denied. All mutations require same Origin plus session CSRF token.
Application SQL role can read memberships but cannot grant/revoke them.
Portal custody writes take a per-asset transaction advisory lock. Birth refuses an
existing projection explicitly: M10's nullable comparison alone does not do so. The
lock coordinates portal calls; it does not grant UPDATE or claim to repair arbitrary
direct callers of the previously applied SQL function.

`POST /slack/interactions` (C64) is the one provider callback. It sits outside `/api/` and the
employee-session and CSRF guard because the Slack HMAC signature over the raw body is its
authentication (five-minute replay bound, one verified receipt per event id). It is mounted only
when `ITAM_REQUEST_NOTIFICATIONS_ENABLED=true` and `ITAM_SLACK_SIGNING_SECRET` are both set. It
records a body hash and acknowledges; it drives no request transition.

## Remaining refused routes — exact missing mechanisms

These are engineering/source gaps, not requests to approve already-supplied owners.

| Route/action | Why execution remains refused |
| --- | --- |
| POST requests/:id/transition | Route constructs every actor as `requester`/role 1; app passes empty guard dependencies. Reporting-chain resolution, step authority and receipt separation-of-duties must be wired to request workflow before accepting approval states. No finance ordering is inferred. |
| Generic custody `apply`, correction/retirement, reservation/transit and inspection-to-stock | M10 stores guards as text; SQL transition existence does not enforce loan-return kind, named-joiner reservation, courier evidence, wipe/compatibility/backup or correction authority. Generic apply is refused entirely; only the four validated wrappers above are exposed. |
| POST gate/events | M06 labels event_kind, compat_verdict and verdict_source vocabularies unseeded; app supplies throwing vocabulary and no atomic audit sink. Security membership alone cannot supply arbitrary meanings for integers. |
| POST bulk/jobs and dry-run/confirm/execute | app validators and dry-run computers throw NEEDS_LIVE_WIRE; no per-operation services wired. Job owner/scope must be checked before grants. |
| POST licences/seats/assign or reclaim | Actor-role code currently caller-supplied (assign) or zero (reclaim); role vocabulary unresolved. Google adapter, snapshot policy and audit sink are throwing placeholders. |
| POST queues/:id/snooze or clear | Exception object ownership, permission/cadence policy and atomic actor audit unresolved; clear service input does not carry actor. |
| POST reconciliation cycle/observation/close | Scanner roster/scope, register-reader and discrepancy/coverage vocabularies are not wired. Observation handler resolves actor but service input omits it. |
| GET notifications/:id/deliveries | Recipient/notification ownership reader absent; no organization-wide employee grant exists. |

Some allowed reads honestly return NEEDS_LIVE_WIRE: due-queue projection (until root
wires real facts/events), finance readers, feed-health code/policy adapter, security
vocabulary, reports. An allowed route is not a claim that these dependencies work.
Asset merge adapter may refuse unsupported dependent rewrites; that failure rolls back.
Vendor/SKU/loaner/expired-request owner memberships are stored, but no corresponding
route or workflow grant is invented where the route does not exist.

## Audited policy seed

After M19 baseline and M20, run:

```
node dist/jobs/auth-role-seed.js --check --actor-email operator@ops.example.org
node dist/jobs/auth-role-seed.js --actor-email operator@ops.example.org
```

Check uses DATABASE_URL and a READ ONLY transaction. Apply requires the explicit
ITAM_POLICY_DATABASE_URL policy-writer connection, never the web app connection.
Expected: seven unique active owners, ten memberships. Missing/duplicate/inactive owner
or stale feed refuses the whole transaction. Each new grant and human audit row commit
together; rerun writes nothing; a previously revoked grant refuses resurrection.
No IDs/emails/tokens are printed. Actor email is mandatory; no default audit actor.

## Active asset list HTTP contract

`GET /api/assets` implements the fleet-list read in
`specs/001-itam-phase1/design/services/registry-and-movement.md` §1.2.
HTTP transport decisions: `limit` defaults to 50 (1–100), optional `after` UUID,
`asset_class_code` integer and `state_code` custody integer (101–199). Rows are
active assets ordered by `asset_id ASC`, with strict keyset pagination. Response:
`{ rows: AssetWithState[], next_cursor: UUID | null }`, using the same serialization
as the existing asset-by-ID read. No fleet total or derived metrics are returned.
Unsupported query keys (including city, age and below-bar) and invalid/repeated
values return 400 rather than disappearing through schema coercion. Permission is
IT or Security only; sysadmin has no inherited access. Read-only: no workbook import,
asset creation or custody writes. Separate page reads are current observations,
not a frozen snapshot; UUID order guarantees no repeated cursor boundary but does
not promise capture of concurrent inserts before that boundary.
