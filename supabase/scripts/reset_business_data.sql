-- Reset business data: empties every table in the public schema EXCEPT the login / company setup.
--
-- Kept:
--   * auth.users (logins: email + password) - not in public, never touched
--   * company, company_member (who owns which company), branch (head office)
--   * app_user, role, permission, role_permission, user_role, user_branch_access, user_login_log
--   * any table those kept tables point to by foreign key (found automatically), so nothing kept is left
--     pointing at a deleted row
-- Deleted: parties, ledgers, account groups, invoices, returns, payments, settlements, ledger postings,
--   orders, expenses, transporters, LRs, items, units, financial years and every other business table.
--   On next open the app recreates the standard account groups, core ledgers (Cash, Sales, GST…),
--   the default unit and the financial year by itself.
--
-- HOW TO RUN (Supabase dashboard -> SQL Editor -> New query):
--   1. Paste and run STEP 1 alone. It only reads: it lists every table with rows and whether it will be
--      kept or deleted. Check the list.
--   2. Then paste and run STEP 2. It CANNOT be undone (no backup is made). It runs as one transaction:
--      if anything fails, nothing is deleted.
--   3. Close and reopen the app (it caches the company workspace in memory).

-- ================================================================================================
-- STEP 1 - preview (read-only)
-- ================================================================================================
WITH RECURSIVE keep(t) AS (
    SELECT unnest(ARRAY[
        'company', 'company_member', 'branch',
        'app_user', 'role', 'permission', 'role_permission', 'user_role', 'user_branch_access', 'user_login_log'
    ]::text[]) COLLATE "C"
    UNION
    SELECT ref.relname::text COLLATE "C"
    FROM keep k
    JOIN pg_class src ON src.relname = k.t
    JOIN pg_namespace sn ON sn.oid = src.relnamespace AND sn.nspname = 'public'
    JOIN pg_constraint c ON c.contype = 'f' AND c.conrelid = src.oid
    JOIN pg_class ref ON ref.oid = c.confrelid
    JOIN pg_namespace rn ON rn.oid = ref.relnamespace AND rn.nspname = 'public'
),
counted AS (
    SELECT t.tablename,
           (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', t.tablename), false, true, '')))[1]::text::bigint AS row_count
    FROM pg_tables t
    WHERE t.schemaname = 'public'
)
SELECT c.tablename,
       CASE WHEN k.t IS NULL THEN 'DELETE' ELSE 'keep' END AS action,
       c.row_count
FROM counted c
LEFT JOIN keep k ON k.t = c.tablename
WHERE c.row_count > 0 OR k.t IS NOT NULL
ORDER BY action, c.tablename;

-- ================================================================================================
-- STEP 2 - delete (cannot be undone)
-- ================================================================================================
DO $$
DECLARE
    v_tables text;
    v_count int;
BEGIN
    WITH RECURSIVE keep(t) AS (
        SELECT unnest(ARRAY[
            'company', 'company_member', 'branch',
            'app_user', 'role', 'permission', 'role_permission', 'user_role', 'user_branch_access', 'user_login_log'
        ]::text[]) COLLATE "C"
        UNION
        SELECT ref.relname::text COLLATE "C"
        FROM keep k
        JOIN pg_class src ON src.relname = k.t
        JOIN pg_namespace sn ON sn.oid = src.relnamespace AND sn.nspname = 'public'
        JOIN pg_constraint c ON c.contype = 'f' AND c.conrelid = src.oid
        JOIN pg_class ref ON ref.oid = c.confrelid
        JOIN pg_namespace rn ON rn.oid = ref.relnamespace AND rn.nspname = 'public'
    )
    SELECT string_agg(format('public.%I', t.tablename), ', ' ORDER BY t.tablename), count(*)
    INTO v_tables, v_count
    FROM pg_tables t
    WHERE t.schemaname = 'public'
      AND t.tablename NOT IN (SELECT keep.t FROM keep);

    IF v_tables IS NULL THEN
        RAISE NOTICE 'Nothing to delete';
        RETURN;
    END IF;

    -- No CASCADE: if any kept table still pointed at one of these, Postgres refuses and nothing is deleted
    EXECUTE 'TRUNCATE TABLE ' || v_tables || ' RESTART IDENTITY';
    RAISE NOTICE 'Emptied % tables', v_count;
END $$;
