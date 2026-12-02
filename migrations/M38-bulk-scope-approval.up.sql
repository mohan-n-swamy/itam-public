-- M38 — bulk-scope-approval. Assembled by ops/assemble-wave.py from C49; do not hand-edit.
-- One wave, one file, one register row (R29). Partition SQL is verbatim.

BEGIN;
SET LOCAL search_path = itam;

-- <<< partition C49 — verbatim from specs/001-itam-phase1/components/C49.md
-- Dated user decision: maximum share is a published policy value; only FinanceLead approves above-limit batches.
ALTER TABLE bulk_job_dry_run ADD COLUMN approval_binding JSONB;
-- Legacy receipts remain untouched and retain timestamp order. Every new receipt
-- gets a server-owned revision, under the runner's existing per-job lock.
ALTER TABLE bulk_job_dry_run ADD COLUMN revision BIGINT;
CREATE SEQUENCE bulk_job_dry_run_revision_seq OWNED BY bulk_job_dry_run.revision;
GRANT USAGE ON SEQUENCE bulk_job_dry_run_revision_seq TO itam_app;
CREATE FUNCTION bulk_dry_run_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 NEW.revision := nextval('itam.bulk_job_dry_run_revision_seq');
 RETURN NEW;
END;
$$;
CREATE TRIGGER bulk_dry_run_revision BEFORE INSERT ON bulk_job_dry_run FOR EACH ROW EXECUTE FUNCTION bulk_dry_run_revision();
CREATE OR REPLACE FUNCTION itam.bulk_execute_refuses_unconfirmed() RETURNS trigger AS $$
BEGIN
 IF NEW.to_stage = 'execute' AND NOT EXISTS (
   SELECT 1 FROM itam.bulk_job_confirm c WHERE c.job_id = NEW.job_id AND c.dry_run_id = (
     SELECT d.dry_run_id FROM itam.bulk_job_dry_run d WHERE d.job_id = NEW.job_id
     ORDER BY (d.revision IS NOT NULL) DESC, d.revision DESC, d.recorded_at DESC, d.dry_run_id DESC LIMIT 1)
 ) THEN
   RAISE EXCEPTION 'stage 6 does not open: no confirm row accepts this job''s latest retained dry run';
 END IF;
 RETURN NEW;
END;
$$ LANGUAGE plpgsql;

ALTER TABLE bulk_job_override
  ADD COLUMN dry_run_id UUID UNIQUE REFERENCES bulk_job_dry_run(dry_run_id),
  ADD COLUMN payload_digest TEXT,
  ADD COLUMN policy_version_id UUID REFERENCES policy_publication(version_id),
  ADD COLUMN scope_digest TEXT,
  ADD COLUMN addressed_scope_count INTEGER,
  ADD COLUMN blast_radius_count INTEGER,
  ADD COLUMN audit_event_id UUID UNIQUE REFERENCES audit_event(event_id);
INSERT INTO code_alias(vocabulary,code,alias) VALUES
  ('action',520,'Approve bulk scope override'),('entity_type',520,'Bulk job override');
CREATE FUNCTION bulk_override_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d bulk_job_dry_run%ROWTYPE; p policy_publication%ROWTYPE;
BEGIN
 SELECT * INTO d FROM bulk_job_dry_run WHERE job_id=NEW.job_id ORDER BY (revision IS NOT NULL) DESC, revision DESC, recorded_at DESC, dry_run_id DESC LIMIT 1;
 SELECT * INTO p FROM policy_publication WHERE effective_at<=clock_timestamp() ORDER BY effective_at DESC,publication_number DESC LIMIT 1;
 IF NEW.payload_digest IS NULL OR NEW.payload_digest !~ '^sha256:[0-9a-f]{64}$'
   OR NEW.scope_digest IS NULL OR NEW.scope_digest !~ '^[0-9a-f]{64}$'
   OR NEW.addressed_scope_count IS NULL OR NEW.blast_radius_count IS NULL OR NEW.blast_radius_count<1
   OR NEW.audit_event_id IS NULL OR NOT EXISTS(SELECT 1 FROM bulk_job_stage_current WHERE job_id=NEW.job_id AND stage IN ('dry_run','confirm'))
   THEN RAISE EXCEPTION 'Bulk approval requires complete bound evidence and a pending job'; END IF;
 IF NEW.dry_run_id IS NULL OR NEW.dry_run_id IS DISTINCT FROM d.dry_run_id OR NEW.payload_digest IS DISTINCT FROM d.payload_digest
   OR NEW.policy_version_id IS DISTINCT FROM p.version_id OR NEW.policy_version_id::text IS DISTINCT FROM d.approval_binding->>'policy_version_id'
   OR NEW.scope_digest IS DISTINCT FROM d.approval_binding->>'scope_digest' OR NEW.addressed_scope_count IS DISTINCT FROM d.addressed_scope_count
   OR NEW.blast_radius_count IS DISTINCT FROM d.blast_radius_count OR NEW.addressed_scope_count<=0
   OR p.dial_values->>'bulk.failure_threshold_percent' IS NULL
   OR NEW.blast_radius_count*100::numeric <= (p.dial_values->>'bulk.failure_threshold_percent')::numeric*NEW.addressed_scope_count
   OR length(btrim(NEW.reason))=0 THEN RAISE EXCEPTION 'Bulk override requires exact current above-limit dry run and policy'; END IF;
 IF (SELECT count(*) FROM people_employee WHERE lower(company_email)='staff1@ops.example.org')<>1 OR NOT EXISTS(
   SELECT 1 FROM people_employee e JOIN auth_role_member r USING(person_id)
   WHERE e.person_id=NEW.actor AND lower(e.company_email)='staff1@ops.example.org' AND e.status='active'
     AND (e.date_of_exit IS NULL OR e.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
     AND r.role_code=40 AND r.revoked_at IS NULL) THEN RAISE EXCEPTION 'Bulk override approver is not authorized'; END IF;
 IF NOT EXISTS(SELECT 1 FROM sync_state WHERE source='hrms.employee_master' AND status='ok'
   AND last_synced_at<=clock_timestamp() AND last_synced_at>clock_timestamp()-interval '24 hours') THEN RAISE EXCEPTION 'Bulk approval requires fresh HR'; END IF;
 IF NOT EXISTS(SELECT 1 FROM audit_event WHERE event_id=NEW.audit_event_id AND actor_kind_code=10 AND actor_person_id=NEW.actor
   AND action_code=520 AND entity_type_code=520 AND entity_id=NEW.override_id::text
   AND delta->'after' @> jsonb_build_object('job_id',NEW.job_id,'dry_run_id',NEW.dry_run_id::text,
     'payload_digest',NEW.payload_digest,'scope_digest',NEW.scope_digest,'policy_version_id',NEW.policy_version_id::text,
     'addressed_scope_count',NEW.addressed_scope_count,'blast_radius_count',NEW.blast_radius_count,'reason',NEW.reason))
   THEN RAISE EXCEPTION 'Bulk approval requires correlated human audit'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER bulk_override_guard BEFORE INSERT ON bulk_job_override FOR EACH ROW EXECUTE FUNCTION bulk_override_guard();
-- >>> end C49

INSERT INTO migration (number, name) VALUES (38, 'bulk_scope_approval');
COMMIT;
