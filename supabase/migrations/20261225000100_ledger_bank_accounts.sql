-- More than one bank account per ledger (a buyer or seller often has several).
-- The first account stays on the ledger row (bank_name, account_number, ifsc_code); the others go here.
--
-- Run this whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It only adds a table; nothing existing is changed or deleted.

CREATE TABLE IF NOT EXISTS public.ledger_bank_account (
    ledger_bank_account_id BIGSERIAL PRIMARY KEY,
    ledger_id BIGINT NOT NULL REFERENCES public.ledger(ledger_id) ON DELETE CASCADE,
    bank_name VARCHAR(150) NOT NULL,
    account_number VARCHAR(40) NOT NULL,
    ifsc_code VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (ledger_id, account_number)
);
COMMENT ON TABLE public.ledger_bank_account IS 'Second and later bank accounts of a ledger; the first is on the ledger row itself.';

-- Same access rule as the other tables: only rows of ledgers in your own companies
ALTER TABLE public.ledger_bank_account ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ledger_bank_account FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ledger_bank_account TO authenticated;
DROP POLICY IF EXISTS company_rows ON public.ledger_bank_account;
CREATE POLICY company_rows ON public.ledger_bank_account FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.ledger p WHERE p.ledger_id = ledger_bank_account.ledger_id))
    WITH CHECK (EXISTS (SELECT 1 FROM public.ledger p WHERE p.ledger_id = ledger_bank_account.ledger_id));
GRANT USAGE, SELECT ON SEQUENCE public.ledger_bank_account_ledger_bank_account_id_seq TO authenticated;
REVOKE ALL ON SEQUENCE public.ledger_bank_account_ledger_bank_account_id_seq FROM anon;

-- Make the API (PostgREST) see the new table right away
NOTIFY pgrst, 'reload schema';
