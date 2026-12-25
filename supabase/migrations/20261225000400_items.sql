-- Items with colours (Menu -> Items in the app) and the colour / unit of each order, invoice and return line.
--   item group    product_category.category_name  (already exists)
--   unit          unit.unit_code                 (already exists: Pcs, Than, Mtr ...)
--   rate          item.retail_rate               (already exists)
--   item.colors   ["Red", "Blue"]                the colours an item comes in
--   *_item.color  the colour of that line
--
-- Run this whole file once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It only adds columns; nothing existing is changed or deleted.
ALTER TABLE public.item                  ADD COLUMN IF NOT EXISTS colors JSONB;

ALTER TABLE public.sales_order_item      ADD COLUMN IF NOT EXISTS color TEXT;
ALTER TABLE public.purchase_order_item   ADD COLUMN IF NOT EXISTS color TEXT;
ALTER TABLE public.sales_invoice_item    ADD COLUMN IF NOT EXISTS color TEXT;
ALTER TABLE public.purchase_invoice_item ADD COLUMN IF NOT EXISTS color TEXT;
ALTER TABLE public.sales_return_item     ADD COLUMN IF NOT EXISTS color TEXT;
ALTER TABLE public.purchase_return_item  ADD COLUMN IF NOT EXISTS color TEXT;

-- Orders and invoices already keep a unit on every line; returns did not
ALTER TABLE public.sales_return_item     ADD COLUMN IF NOT EXISTS unit_id BIGINT REFERENCES public.unit(unit_id);
ALTER TABLE public.purchase_return_item  ADD COLUMN IF NOT EXISTS unit_id BIGINT REFERENCES public.unit(unit_id);

-- Make the API (PostgREST) see the new columns right away
NOTIFY pgrst, 'reload schema';
