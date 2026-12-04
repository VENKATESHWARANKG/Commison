#!/usr/bin/env node
// Builds src/data/schemaMeta.js (used by the Records browser) from a Postgres database that has the
// supabase/migrations applied. It reads the real catalog, so the app always matches the database.
//
//   DATABASE_URL=postgres://localhost:5432/commission node scripts/gen-schema-meta.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('Set DATABASE_URL to a database with the migrations applied.');
  process.exit(1);
}

// Section grouping from business_schema.pdf (the catalog has no notion of sections)
const SECTIONS = [
  ['Company & Branches', 'company financial_year branch document_series'],
  ['Chart of Accounts', 'account_group ledger'],
  ['Cost Centres', 'cost_category cost_center'],
  ['Floors, Departments & Employees', 'branch_floor billing_counter department_category department employee_category designation employee branch_department employee_branch_history'],
  ['Warehouses', 'warehouse'],
  ['Users, Roles & Permissions', 'app_user role permission role_permission user_role user_branch_access user_login_log'],
  ['POS Counter Sessions', 'pos_session pos_cash_denomination'],
  ['Customers & Suppliers', 'party party_address'],
  ['Items', 'unit tax_rate product_category item'],
  ['Sales Orders', 'sales_order sales_order_item'],
  ['Purchase Orders', 'purchase_order purchase_order_item'],
  ['Purchase Invoices', 'purchase_invoice purchase_invoice_item'],
  ['Sales Invoices', 'sales_invoice sales_invoice_item'],
  ['Returns', 'purchase_return purchase_return_item sales_return sales_return_item'],
  ['Payments, Receipts & Contra', 'payment payment_allocation invoice_payment_split'],
  ['Cash Book & Expenses', 'expense_voucher expense_voucher_line cash_day_close'],
  ['Journals & Ledger Postings', 'journal_voucher journal_line ledger_entry cost_allocation'],
  ['Bank Reconciliation & Cheques', 'bank_statement bank_statement_line bank_reconciliation cheque_register'],
  ['Invoice Tracking', 'document_activity_log'],
  ['Stock & Transfers', 'stock_ledger stock_transfer stock_transfer_item stock_count stock_count_item stock_adjustment stock_adjustment_item'],
  ['Transportation', 'transporter vehicle vehicle_document driver shipment shipment_document shipment_item shipment_event'],
  ['Goods Receipt & Landed Cost', 'goods_receipt goods_receipt_item landed_cost landed_cost_allocation'],
  ['GST Compliance', 'e_invoice eway_bill gst_return_period gstr2b_entry'],
  ['Attendance & Payroll', 'shift employee_shift holiday attendance_punch attendance attendance_monthly salary_component employee_salary_structure leave_request salary_advance payroll_run payslip payslip_line'],
  ['Manufacturing', 'work_center bom bom_item bom_operation production_order material_issue material_issue_item production_entry production_output'],
  ['Party Roles & KYC', 'party_role party_profile party_identity_document party_relationship'],
  ['Spaces & Assets', 'space asset asset_meter_reading credential'],
  ['Contracts & Billing', 'contract contract_party billing_schedule usage_record contract_transaction claim'],
  ['Maintenance & Work Orders', 'maintenance_schedule work_order work_order_task work_order_part utility_meter utility_reading'],
  ['Schedules & Bookings', 'schedule_template scheduled_event event_resource booking booking_line event_attendance'],
  ['Cases & Assessments', 'case_record case_entry assessment assessment_result'],
  ['Online Shopping', 'item_branch_listing item_image branch_delivery_area online_customer_account coupon cart cart_item online_payment_transaction online_order_status_history'],
].map(([title, tables]) => ({ title, tables: tables.split(' ') }));

const QUERY = `
WITH cols AS (
  SELECT c.table_name, c.column_name, c.ordinal_position,
         CASE WHEN c.data_type = 'USER-DEFINED' THEN c.udt_name
              WHEN c.column_default LIKE 'nextval(%' AND c.data_type = 'bigint' THEN 'bigserial'
              WHEN c.column_default LIKE 'nextval(%' THEN 'serial'
              ELSE c.udt_name END AS type,
         c.data_type = 'USER-DEFINED' AS is_enum,
         c.is_nullable = 'YES' AS nullable,
         c.column_default, c.is_generated = 'ALWAYS' AS generated
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
),
fks AS (
  SELECT cl.relname AS table_name, a.attname AS column_name, rcl.relname AS ref_table, ra.attname AS ref_column
  FROM pg_constraint con
  JOIN pg_class cl ON cl.oid = con.conrelid
  JOIN pg_namespace n ON n.oid = cl.relnamespace AND n.nspname = 'public'
  JOIN pg_class rcl ON rcl.oid = con.confrelid
  JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = con.conkey[1]
  JOIN pg_attribute ra ON ra.attrelid = con.confrelid AND ra.attnum = con.confkey[1]
  WHERE con.contype = 'f' AND array_length(con.conkey, 1) = 1
),
pks AS (
  SELECT cl.relname AS table_name, a.attname AS column_name
  FROM pg_constraint con
  JOIN pg_class cl ON cl.oid = con.conrelid
  JOIN pg_namespace n ON n.oid = cl.relnamespace AND n.nspname = 'public'
  JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = con.conkey[1]
  WHERE con.contype = 'p'
),
enums AS (
  SELECT t.typname, json_agg(e.enumlabel ORDER BY e.enumsortorder) AS vals
  FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid GROUP BY t.typname
)
SELECT json_build_object('tables', json_object_agg(t.table_name, json_build_object(
  'description', obj_description(format('public.%I', t.table_name)::regclass, 'pg_class'),
  'pk', (SELECT column_name FROM pks WHERE pks.table_name = t.table_name LIMIT 1),
  'columns', (
    SELECT json_agg(json_strip_nulls(json_build_object(
      'name', c.column_name, 'type', c.type, 'nullable', c.nullable,
      'hasDefault', c.column_default IS NOT NULL,
      'default', CASE WHEN c.column_default LIKE 'nextval(%' THEN NULL ELSE regexp_replace(c.column_default, '::[a-z_ ]+$', '') END,
      'generated', CASE WHEN c.generated THEN true END,
      'enumValues', CASE WHEN c.is_enum THEN (SELECT vals FROM enums WHERE typname = c.type) END,
      'fk', (SELECT json_build_object('table', f.ref_table, 'column', f.ref_column) FROM fks f
             WHERE f.table_name = c.table_name AND f.column_name = c.column_name LIMIT 1)
    )) ORDER BY c.ordinal_position)
    FROM cols c WHERE c.table_name = t.table_name
  )
)))
FROM information_schema.tables t
WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE';
`;

const json = execFileSync('psql', [dbUrl, '-X', '-A', '-t', '-c', QUERY], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const { tables } = JSON.parse(json);

// Postgres reports short internal type names; use the names the app (and the schema PDF) use
const TYPE_NAMES = { bool: 'boolean', int2: 'smallint', int4: 'integer', int8: 'bigint', bpchar: 'char', float8: 'double', float4: 'real' };
for (const t of Object.values(tables)) {
  for (const c of t.columns) {
    c.type = TYPE_NAMES[c.type] || c.type;
    if (typeof c.default === 'string') c.default = c.default.replace(/^'(.*)'$/, '$1'); // 'UNPAID' -> UNPAID
  }
}

// Every table must be in exactly one section; anything new goes into "Other"
const placed = new Set(SECTIONS.flatMap((s) => s.tables));
const missing = SECTIONS.flatMap((s) => s.tables).filter((t) => !tables[t]);
if (missing.length) {
  console.error('Sections list tables that are not in the database:', missing.join(', '));
  process.exit(1);
}
const extra = Object.keys(tables).filter((t) => !placed.has(t)).sort();
const sections = extra.length ? [...SECTIONS, { title: 'Other', tables: extra }] : SECTIONS;

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'src', 'data', 'schemaMeta.js');
writeFileSync(
  out,
  `// GENERATED by scripts/gen-schema-meta.mjs from the database catalog. Do not edit by hand.\n` +
    `export const SCHEMA = ${JSON.stringify({ sections, tables }, null, 1)};\n`
);
console.log(`Wrote ${out}: ${Object.keys(tables).length} tables in ${sections.length} sections.`);
