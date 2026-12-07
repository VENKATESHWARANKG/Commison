-- Per-company access.
-- A login (Supabase Auth user) only holds an email and password. After signing up, the person enters their
-- business, contact and tax details and the app calls create_company(), which creates the company, its
-- head-office branch and a company_member row linking the login to it. Every table is then limited to the
-- companies the signed-in user is a member of, so one user's books are never visible to another.
--
-- Run this whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It replaces ALL existing policies on public tables (including "signed_in_full_access").

-- ------------------------------------------------------------------------------------------------
-- Who belongs to which company
-- ------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_member (
    company_id BIGINT NOT NULL REFERENCES public.company(company_id) ON DELETE CASCADE,
    auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    member_role VARCHAR(30) NOT NULL DEFAULT 'Owner',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (company_id, auth_user_id)
);
CREATE INDEX IF NOT EXISTS ix_company_member_user ON public.company_member (auth_user_id);

-- Details collected during setup that the company table had no place for
ALTER TABLE public.company ADD COLUMN IF NOT EXISTS business_type VARCHAR(60);
ALTER TABLE public.company ADD COLUMN IF NOT EXISTS business_categories TEXT[];
ALTER TABLE public.company ADD COLUMN IF NOT EXISTS contact_name VARCHAR(150);

-- ------------------------------------------------------------------------------------------------
-- Companies of the signed-in user (SECURITY DEFINER so policies can call it without recursion)
-- ------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.my_company_ids()
RETURNS SETOF BIGINT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT company_id FROM public.company_member WHERE auth_user_id = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.my_company_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_company_ids() TO authenticated;

-- ------------------------------------------------------------------------------------------------
-- create_company(details): the only way to add a company. Creates the company, its head-office
-- branch and the membership for the caller. Calling it again returns the caller's existing company.
-- details keys: company_name (required), legal_name, business_type, business_categories (array),
--               contact_name, phone, email, tax_number (GSTIN), pan_number, address_line1, city, state,
--               pincode, member_role
-- ------------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_company(details JSONB)
RETURNS public.company
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_id BIGINT;
    v_company public.company;
    v_name TEXT := NULLIF(TRIM(details->>'company_name'), '');
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Sign in before creating a company' USING ERRCODE = '42501';
    END IF;

    SELECT c.* INTO v_company
    FROM public.company c JOIN public.company_member m ON m.company_id = c.company_id
    WHERE m.auth_user_id = v_uid
    ORDER BY c.company_id LIMIT 1;
    IF FOUND THEN
        RETURN v_company;
    END IF;

    IF v_name IS NULL THEN
        RAISE EXCEPTION 'Business name is required' USING ERRCODE = '23502';
    END IF;

    v_id := nextval(pg_get_serial_sequence('public.company', 'company_id'));
    INSERT INTO public.company (
        company_id, company_code, company_name, legal_name, tax_number, pan_number, address_line1,
        city, state, pincode, phone, email, business_type, business_categories, contact_name
    ) VALUES (
        v_id,
        'CMP' || LPAD(v_id::TEXT, 5, '0'),
        v_name,
        COALESCE(NULLIF(TRIM(details->>'legal_name'), ''), v_name),
        UPPER(NULLIF(TRIM(details->>'tax_number'), '')),
        UPPER(NULLIF(TRIM(details->>'pan_number'), '')),
        NULLIF(TRIM(details->>'address_line1'), ''),
        NULLIF(TRIM(details->>'city'), ''),
        NULLIF(TRIM(details->>'state'), ''),
        NULLIF(TRIM(details->>'pincode'), ''),
        NULLIF(TRIM(details->>'phone'), ''),
        NULLIF(TRIM(details->>'email'), ''),
        NULLIF(TRIM(details->>'business_type'), ''),
        (SELECT ARRAY_AGG(x) FROM JSONB_ARRAY_ELEMENTS_TEXT(COALESCE(details->'business_categories', '[]'::JSONB)) AS x),
        NULLIF(TRIM(details->>'contact_name'), '')
    )
    RETURNING * INTO v_company;

    INSERT INTO public.branch (company_id, branch_code, branch_name, is_head_office, tax_number, address_line1, city, state, pincode, phone, email)
    VALUES (v_id, 'HO', 'Head Office', TRUE, v_company.tax_number, v_company.address_line1, v_company.city,
            v_company.state, v_company.pincode, v_company.phone, v_company.email);

    INSERT INTO public.company_member (company_id, auth_user_id, member_role)
    VALUES (v_id, v_uid, COALESCE(NULLIF(TRIM(details->>'member_role'), ''), 'Owner'));

    RETURN v_company;
END
$$;
REVOKE ALL ON FUNCTION public.create_company(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company(JSONB) TO authenticated;

-- ------------------------------------------------------------------------------------------------
-- Policies
--   company          : members can read and edit it; created only through create_company()
--   company_member   : you can see your own memberships
--   tables with company_id           : rows of your companies only
--   tables without company_id        : allowed through a foreign key to a table already covered
--                                      (e.g. sales_invoice_item -> sales_invoice -> company_id)
--   anything left (lookup tables)    : shared by all signed-in users, listed in the NOTICE output
-- ------------------------------------------------------------------------------------------------
DO $$
DECLARE
    r RECORD;
    fk RECORD;
    covered TEXT[] := ARRAY['company', 'company_member'];
    progress BOOLEAN := TRUE;
    leftovers TEXT[] := '{}';
BEGIN
    FOR r IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' LOOP
        EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
    END LOOP;

    FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.relname);
        EXECUTE format('REVOKE ALL ON public.%I FROM anon', r.relname);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', r.relname);
    END LOOP;

    CREATE POLICY company_read ON public.company FOR SELECT TO authenticated
        USING (company_id IN (SELECT public.my_company_ids()));
    CREATE POLICY company_edit ON public.company FOR UPDATE TO authenticated
        USING (company_id IN (SELECT public.my_company_ids()))
        WITH CHECK (company_id IN (SELECT public.my_company_ids()));
    CREATE POLICY company_member_own ON public.company_member FOR SELECT TO authenticated
        USING (auth_user_id = auth.uid());

    -- Tables that carry company_id
    FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
               AND c.relname <> ALL (covered)
               AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'company_id' AND NOT a.attisdropped) LOOP
        EXECUTE format(
            'CREATE POLICY company_rows ON public.%I FOR ALL TO authenticated '
            'USING (company_id IN (SELECT public.my_company_ids())) '
            'WITH CHECK (company_id IN (SELECT public.my_company_ids()))', r.relname);
        covered := covered || r.relname::TEXT;
    END LOOP;

    -- Child tables, reached through a foreign key to a covered table (repeat until nothing changes,
    -- so grandchildren are covered through their parents). The parent's own policy does the check.
    WHILE progress LOOP
        progress := FALSE;
        FOR r IN SELECT c.oid, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                 WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relname <> ALL (covered) LOOP
            SELECT a.attname AS col, pc.relname AS parent, pa.attname AS parent_col INTO fk
            FROM pg_constraint con
            JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = con.conkey[1]
            JOIN pg_class pc ON pc.oid = con.confrelid
            JOIN pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = 'public'
            JOIN pg_attribute pa ON pa.attrelid = con.confrelid AND pa.attnum = con.confkey[1]
            WHERE con.conrelid = r.oid AND con.contype = 'f' AND array_length(con.conkey, 1) = 1
              AND pc.relname = ANY (covered) AND pc.relname <> 'company_member'
            ORDER BY a.attnotnull DESC, a.attnum
            LIMIT 1;
            IF FOUND THEN
                EXECUTE format(
                    'CREATE POLICY company_rows ON public.%1$I FOR ALL TO authenticated '
                    'USING (EXISTS (SELECT 1 FROM public.%2$I p WHERE p.%3$I = %1$I.%4$I)) '
                    'WITH CHECK (EXISTS (SELECT 1 FROM public.%2$I p WHERE p.%3$I = %1$I.%4$I))',
                    r.relname, fk.parent, fk.parent_col, fk.col);
                covered := covered || r.relname::TEXT;
                progress := TRUE;
            END IF;
        END LOOP;
    END LOOP;

    -- Lookup tables with no link to a company (e.g. permission)
    FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relname <> ALL (covered) LOOP
        EXECUTE format('CREATE POLICY shared_lookup ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', r.relname);
        leftovers := leftovers || r.relname::TEXT;
    END LOOP;
    RAISE NOTICE 'Shared by all signed-in users (no link to a company): %', leftovers;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- Make the API (PostgREST) see the new function and table right away
NOTIFY pgrst, 'reload schema';
