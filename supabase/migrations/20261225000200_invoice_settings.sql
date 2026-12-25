-- Invoice Settings (Settings -> Invoice Settings in the app), shared by everyone in the company.
-- One JSON object: { "Sales": {...}, "Purchase": {...}, "Return": {...}, "Transfer Goods": {...} }.
-- Empty means the app's defaults (src/lib/invoiceSettings.js).
--
-- Run this whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It only adds a column; nothing existing is changed or deleted.
ALTER TABLE public.company ADD COLUMN IF NOT EXISTS invoice_settings JSONB;

-- Make the API (PostgREST) see the new column right away
NOTIFY pgrst, 'reload schema';
