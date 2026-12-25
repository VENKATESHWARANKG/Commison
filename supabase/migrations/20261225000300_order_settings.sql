-- Order Settings (Settings -> Order Settings in the app), shared by everyone in the company, and the choices
-- each order was saved with.
--   company.order_settings       { "Sales Order": {...}, "Purchase Order": {...}, "Transfer Order": {...} }
--   *_order.order_options        { withInvoice, hasItems, taxType, supplyType, paymentType }
-- Empty means the app's defaults (src/lib/orderSettings.js).
--
-- Run this whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It only adds columns; nothing existing is changed or deleted.
ALTER TABLE public.company        ADD COLUMN IF NOT EXISTS order_settings JSONB;
ALTER TABLE public.sales_order    ADD COLUMN IF NOT EXISTS order_options  JSONB;
ALTER TABLE public.purchase_order ADD COLUMN IF NOT EXISTS order_options  JSONB;

-- Make the API (PostgREST) see the new columns right away
NOTIFY pgrst, 'reload schema';
