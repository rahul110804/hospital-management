-- 1) No double booking. Cancelled slots can be reused.
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_doctor_slot_active"
  ON "appointments" ("doctor_id", "date", "start_minute")
  WHERE "status" <> 'cancelled';

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_patient_slot_active"
  ON "appointments" ("patient_id", "date", "start_minute")
  WHERE "status" <> 'cancelled';

-- 2) Audit log is append-only (updates and deletes are blocked by the database itself)
CREATE OR REPLACE FUNCTION audit_logs_block_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only';
END;
$$;

DROP TRIGGER IF EXISTS audit_logs_no_update_delete ON "audit_logs";

CREATE TRIGGER audit_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW
  EXECUTE FUNCTION audit_logs_block_change();

-- 3) Row Level Security on every table, with NO policies = deny by default for Supabase's public API.
-- Your Express server connects as the table owner / service role, so it is not affected.
DO $$
DECLARE
  tbl text;
  target_tables text[] := ARRAY[
    'users',
    'sessions',
    'patients',
    'allergies',
    'doctors',
    'doctor_schedules',
    'doctor_leaves',
    'appointments',
    'encounters',
    'medicines',
    'prescriptions',
    'prescription_items',
    'invoices',
    'invoice_items',
    'payments',
    'staff',
    'consents',
    'audit_logs',
    '_prisma_migrations'
  ];
BEGIN
  FOREACH tbl IN ARRAY target_tables LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    END IF;
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
  END IF;
END
$$;