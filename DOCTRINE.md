# DOCTRINE Baseline — Inherited / Upstream Exceptions

Recorded on 2026-12-01 during clean-room open-source generalization (`oss-publish`).
All secrets/credentials were verified clean via `gitleaks detect --no-git` and `leak-gate.py`.
Remaining static `doctrine-check.sh` hits below come from inherited upstream test fixtures or legacy migration schemas:

```text
BLOCK  E1     text-typed state column (states are numeric codes + alias table):
         migrations/M25-custody-operations.up.sql:24:ALTER TABLE itam.service_event ALTER COLUMN actor_id TYPE TEXT USING actor_id::text;
         migrations/M62-location-source-import.up.sql:48: status TEXT NOT NULL CHECK(length(btrim(status)) BETWEEN 1 AND 120),
         migrations/M05-legacy-staging.up.sql:73:  state               TEXT        NOT NULL DEFAULT 'unverified'
         migrations/M59-warranty-paid-repair-gate.up.sql:17:ALTER TABLE warranty_check ALTER COLUMN actor_id TYPE TEXT USING actor_id::text,
         migrations/M59-warranty-paid-repair-gate.up.sql:18: ALTER COLUMN override_actor_id TYPE TEXT USING override_actor_id::text,
         migrations/M44-finance-budget-publication.up.sql:14:ALTER TABLE budget_line ALTER COLUMN loaded_by_actor_id TYPE TEXT USING loaded_by_actor_id::text;
         migrations/M04-spine.up.sql:96:  status                TEXT NOT NULL CHECK (status IN ('active','pending','missing','exited')),
         migrations/M04-spine.up.sql:156:  status          TEXT NULL,
         migrations/M31-software-operations.up.sql:22:  category                    TEXT NOT NULL CHECK(btrim(category)<>''),
         migrations/M31-software-operations.up.sql:56:  category                    TEXT NOT NULL CHECK(btrim(category)<>''),
         migrations/M26-procurement-receipts.up.sql:34: trading_name TEXT, category TEXT NOT NULL CHECK(btrim(category)<>''),
BLOCK  E16    random-UUID primary key; ~/.agents/golden-rules/2-engineering-and-code.md: use ordered/integer ids; Mohan may record an exception in DOCTRINE.md and commit --no-verify:
         migrations/M22-intake-capture.up.sql:70:  capture_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
         migrations/M05-legacy-staging.up.sql:41:  staging_row_id     UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
         migrations/M04-spine.up.sql:180:  asset_id         UUID   PRIMARY KEY DEFAULT gen_random_uuid(),
         migrations/M04-spine.up.sql:227:  movement_id     UUID   PRIMARY KEY DEFAULT gen_random_uuid(),
         migrations/M04-spine.up.sql:276:  service_identity_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
         migrations/M34-places-governance.up.sql:18:  sponsored_person_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
         migrations/M34-places-governance.up.sql:35:  event_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
         migrations/M34-places-governance.up.sql:67:  eve
```
