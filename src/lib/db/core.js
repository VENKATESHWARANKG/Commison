// Shared pieces of the database layer: the client, workspace (company / branch / year), ledgers, parties,
// items and ledger postings. Files in src/lib/db use explicit .js imports so they also run under plain Node
// (scripts/test-db-layer.mjs) as well as in the app.

let client = null;
export const setClient = (c) => { client = c; ctx = null; };
export const db = () => {
  if (!client) throw new Error('Database is not connected. Fill in .env.local and sign in.');
  return client;
};

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// The app shows dates as dd/mm/yyyy; the database stores yyyy-mm-dd
export function toIso(d) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d || '').trim());
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(String(d || ''))) return String(d).slice(0, 10);
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function fromIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

// Throws a readable error for a failed Supabase call, and returns its data otherwise
export function check({ data, error }, what) {
  if (error) {
    if (error.code === '23503') {
      throw new Error(`Can't ${what}: other records still point to it. Delete those first.`);
    }
    if (error.code === '23505') throw new Error(`Can't ${what}: that number or name is already used.`);
    throw Object.assign(new Error(`Can't ${what}: ${error.message}`), { code: error.code });
  }
  return data;
}

// Supabase returns at most 1000 rows per request: fetch everything in pages
export async function selectAll(table, columns = '*', apply = (q) => q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const page = check(await apply(db().from(table).select(columns)).range(from, from + 999), `load ${table}`);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

export async function insertOne(table, row, what = `save ${table}`) {
  return check(await db().from(table).insert(row).select().single(), what);
}

const lower = (s) => String(s || '').trim().toLowerCase();

// ------------------------------------------------------------------------------------------------
// Workspace: the company, its head-office branch, account groups, core ledgers and a default unit
// ------------------------------------------------------------------------------------------------
const GROUPS = {
  'Capital Account': 'CAPITAL', 'Cash-in-Hand': 'ASSET', 'Bank Accounts': 'ASSET', 'Sundry Debtors': 'ASSET',
  'Sundry Creditors': 'LIABILITY', 'Duties & Taxes': 'LIABILITY', 'Branch / Divisions': 'ASSET',
  'Sales Accounts': 'INCOME', 'Purchase Accounts': 'EXPENSE', 'Indirect Expenses': 'EXPENSE',
  'Indirect Income': 'INCOME', 'Loans & Advances (Asset)': 'ASSET', 'Current Liabilities': 'LIABILITY',
  'Loans (Liability)': 'LIABILITY', 'Current Assets': 'ASSET', 'Fixed Assets': 'ASSET',
  'Direct Expenses': 'EXPENSE', 'Direct Income': 'INCOME', 'Investments': 'ASSET',
};
const natureOf = (group) => {
  if (GROUPS[group]) return GROUPS[group];
  const g = lower(group);
  if (g.includes('expense')) return 'EXPENSE';
  if (g.includes('income')) return 'INCOME';
  if (g.includes('liabil') || g.includes('creditor') || g.includes('loan')) return 'LIABILITY';
  if (g.includes('capital')) return 'CAPITAL';
  return 'ASSET';
};
export const ledgerTypeOf = (group) => ({
  'Cash-in-Hand': 'CASH', 'Bank Accounts': 'BANK', 'Sundry Debtors': 'CUSTOMER', 'Sundry Creditors': 'SUPPLIER',
  'Capital Account': 'CAPITAL', 'Sales Accounts': 'SALES', 'Purchase Accounts': 'PURCHASE', 'Duties & Taxes': 'TAX',
}[group] || (natureOf(group) === 'EXPENSE' ? 'EXPENSE' : natureOf(group) === 'INCOME' ? 'INCOME' : 'OTHER'));

// Ledgers the books always need: [name, group, ledger_type]
export const CORE = {
  cash: ['Cash', 'Cash-in-Hand', 'CASH'],
  sales: ['Sales', 'Sales Accounts', 'SALES'],
  purchase: ['Purchase', 'Purchase Accounts', 'PURCHASE'],
  salesReturn: ['Sales Return', 'Sales Accounts', 'SALES_RETURN'],
  purchaseReturn: ['Purchase Return', 'Purchase Accounts', 'PURCHASE_RETURN'],
  cgstOut: ['CGST Output', 'Duties & Taxes', 'TAX'],
  sgstOut: ['SGST Output', 'Duties & Taxes', 'TAX'],
  igstOut: ['IGST Output', 'Duties & Taxes', 'TAX'],
  cgstIn: ['CGST Input', 'Duties & Taxes', 'TAX'],
  sgstIn: ['SGST Input', 'Duties & Taxes', 'TAX'],
  igstIn: ['IGST Input', 'Duties & Taxes', 'TAX'],
  walkinCustomer: ['Cash Customer (Walk-in)', 'Sundry Debtors', 'CUSTOMER'],
};
// Cash purchases still need a supplier on the bill (supplier_id is required): this party stands in
export const WALKIN_SUPPLIER = { code: 'S-WALKIN', name: 'Cash Supplier (Walk-in)' };

let ctx = null; // { companyId, branchId, unitId, groups: Map, ledgers: Map(lower name -> row), fy: Map }
let ctxPromise = null;


// The signed-in user's company (row level security only returns companies they are a member of), or null
export async function myCompany() {
  const [company] = await selectAll('company', '*', (q) => q.order('company_id').limit(1));
  return company || null;
}

// Creates the company, its head-office branch and the signed-in user's membership in one step
// (create_company in supabase/migrations/20261204000600_company_membership.sql). Returns the company row;
// if the user already has a company, returns that one instead.
export async function createCompany(p) {
  const company = check(await db().rpc('create_company', {
    details: {
      company_name: p.businessName,
      business_type: p.businessType || null,
      business_categories: p.categories || [],
      contact_name: p.contactName || null,
      phone: p.mobile || null,
      email: p.email || null,
      tax_number: p.gstin || null,
      pan_number: p.pan || null,
      address_line1: p.address || null,
      city: p.city || null,
      state: p.state || null,
      member_role: p.role || null,
    },
  }), 'create the company');
  // The company table has no district, so it goes on the head-office branch. If this fails, finishing setup
  // again is safe: create_company returns the company made above.
  if (p.district) {
    check(await db().from('branch').update({ district: p.district })
      .eq('company_id', company.company_id).eq('is_head_office', true), 'save the district');
  }
  ctx = null;
  return company;
}

// Invoice and Order Settings live on the company row, so every device of the company shares them
const SETTINGS_FILES = { invoice_settings: '20261225000200_invoice_settings.sql', order_settings: '20261225000300_order_settings.sql' };
export async function saveCompanySettings(companyId, column, settings) {
  const { data, error } = await db().from('company').update({ [column]: settings }).eq('company_id', companyId).select('company_id');
  if (error?.code === 'PGRST204') {
    throw new Error(`Your database has no place for these settings yet. Run supabase/migrations/${SETTINGS_FILES[column]} in Supabase, then try again.`);
  }
  check({ data, error }, 'save the settings');
  if (!data.length) throw new Error("Can't save the settings: your company was not found.");
}

async function buildWorkspace() {
  // Companies are only created by createCompany() during setup; database policies refuse direct inserts
  const company = await myCompany();
  if (!company) throw new Error('Your company is not set up yet. Log out and log in again to finish setup.');
  const companyId = company.company_id;

  let [branch] = await selectAll('branch', '*', (q) => q.eq('company_id', companyId).order('branch_id').limit(1));
  if (!branch) {
    branch = await insertOne('branch', {
      company_id: companyId, branch_code: 'HO', branch_name: 'Head Office', is_head_office: true,
      city: company.city, state: company.state,
    }, 'set up the head office branch');
  }

  const groups = new Map((await selectAll('account_group', '*', (q) => q.eq('company_id', companyId))).map((g) => [g.group_name, g]));
  const ledgers = new Map((await selectAll('ledger', '*', (q) => q.eq('company_id', companyId))).map((l) => [lower(l.ledger_name), l]));

  let [unit] = await selectAll('unit', '*', (q) => q.eq('company_id', companyId).eq('unit_code', 'NOS'));
  if (!unit) unit = await insertOne('unit', { company_id: companyId, unit_code: 'NOS', unit_name: 'Numbers' }, 'set up units');

  ctx = { companyId, branchId: branch.branch_id, unitId: unit.unit_id, groups, ledgers, fy: new Map(), items: null };
  for (const def of Object.values(CORE)) await ensureLedger(...def);
  return ctx;
}

export async function workspace() {
  if (ctx) return ctx;
  if (!ctxPromise) ctxPromise = buildWorkspace().finally(() => { ctxPromise = null; });
  return ctxPromise;
}
export const resetWorkspaceCache = () => { ctx = null; };

export async function ensureGroup(name) {
  const w = await workspace();
  if (w.groups.has(name)) return w.groups.get(name);
  const g = await insertOne('account_group', {
    company_id: w.companyId, group_name: name, nature: natureOf(name), is_system: Boolean(GROUPS[name]),
  }, `create the ${name} group`);
  w.groups.set(name, g);
  return g;
}

export async function findLedger(name) {
  const w = await workspace();
  return w.ledgers.get(lower(name)) || null;
}

// Returns the ledger with this name, creating it in `group` if it doesn't exist yet
export async function ensureLedger(name, group, type, extra = {}) {
  const w = ctx || (await workspace());
  const hit = w.ledgers.get(lower(name));
  if (hit) return hit;
  const g = await ensureGroup(group);
  const row = await insertOne('ledger', {
    company_id: w.companyId, group_id: g.group_id, ledger_name: String(name).trim(),
    ledger_type: type || ledgerTypeOf(group), ...extra,
  }, `create the ledger ${name}`);
  w.ledgers.set(lower(row.ledger_name), row);
  return row;
}
export const coreLedger = (key) => ensureLedger(...CORE[key]);

// The financial year (April to March) a date falls in, created on first use
export async function fyFor(iso) {
  const w = await workspace();
  const [y, m] = iso.split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  const name = `${start}-${String(start + 1).slice(2)}`;
  if (w.fy.has(name)) return w.fy.get(name);
  let [row] = await selectAll('financial_year', '*', (q) => q.eq('company_id', w.companyId).eq('fy_name', name));
  if (!row) {
    row = await insertOne('financial_year', {
      company_id: w.companyId, fy_name: name, start_date: `${start}-04-01`, end_date: `${start + 1}-03-31`,
    }, 'create the financial year');
  }
  w.fy.set(name, row.fy_id);
  return row.fy_id;
}

// ------------------------------------------------------------------------------------------------
// Parties (customers / suppliers), each with its own ledger
// ------------------------------------------------------------------------------------------------
async function nextPartyCode(prefix) {
  const w = await workspace();
  const rows = await selectAll('party', 'party_code', (q) => q.eq('company_id', w.companyId).like('party_code', `${prefix}%`));
  const max = rows.reduce((hi, r) => {
    const n = parseInt(String(r.party_code).slice(prefix.length), 10);
    return Number.isNaN(n) ? hi : Math.max(hi, n);
  }, 0);
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

export async function findPartyByName(name) {
  const w = await workspace();
  if (!lower(name)) return null;
  const rows = await selectAll('party', '*', (q) => q.eq('company_id', w.companyId).ilike('party_name', String(name).trim().replace(/[%_]/g, '\\$&')));
  return rows[0] || null;
}

// role: 'CUSTOMER' | 'SUPPLIER'. Finds the party by name or creates it (with its ledger); a customer who is
// later also used as a supplier (or the other way round) becomes BOTH.
export async function ensureParty(name, role, details = {}) {
  const w = await workspace();
  let party = await findPartyByName(name);
  if (party) {
    if (party.party_type !== role && party.party_type !== 'BOTH') {
      party = check(await db().from('party').update({ party_type: 'BOTH' }).eq('party_id', party.party_id).select().single(), 'update the party');
    }
    if (!party.ledger_id) {
      const ledger = await ensureLedger(party.party_name, role === 'CUSTOMER' ? 'Sundry Debtors' : 'Sundry Creditors', role);
      party = check(await db().from('party').update({ ledger_id: ledger.ledger_id }).eq('party_id', party.party_id).select().single(), 'link the party ledger');
    }
    return party;
  }
  const ledger = await ensureLedger(String(name).trim(), role === 'CUSTOMER' ? 'Sundry Debtors' : 'Sundry Creditors', role);
  party = await insertOne('party', {
    company_id: w.companyId,
    party_code: details.code || (await nextPartyCode(role === 'CUSTOMER' ? 'C' : 'S')),
    party_type: role,
    party_name: String(name).trim(),
    mobile_number: details.mobile || '',
    email: details.email || null,
    tax_number: details.gst || null,
    credit_days: Number(details.creditDays) || 0,
    default_invoice_type: role === 'CUSTOMER' ? 'WHOLESALE' : null,
    ledger_id: ledger.ledger_id,
    home_branch_id: w.branchId,
  }, `save the party ${name}`);
  if (details.address) {
    await insertOne('party_address', { party_id: party.party_id, address_type: 'BILLING', address_line1: details.address }, 'save the address');
  }
  return party;
}

export async function walkinSupplier() {
  const existing = await findPartyByName(WALKIN_SUPPLIER.name);
  return existing || ensureParty(WALKIN_SUPPLIER.name, 'SUPPLIER', { code: WALKIN_SUPPLIER.code });
}

// Ledger of a party (by id), creating the link if missing
export async function partyLedgerId(party, role) {
  if (party.ledger_id) return party.ledger_id;
  return (await ensureParty(party.party_name, role)).ledger_id;
}

// ------------------------------------------------------------------------------------------------
// Items: each belongs to an item group (product_category) and has colours, a unit and a usual rate.
// An item typed on an order or invoice line that isn't in the list yet is added to it.
// ------------------------------------------------------------------------------------------------
async function itemData(refresh = false) {
  const w = await workspace();
  if (!w.items || refresh) {
    const by = (q) => q.eq('company_id', w.companyId);
    const [rows, groups, units] = await Promise.all([
      selectAll('item', '*', (q) => by(q).order('item_id')),
      selectAll('product_category', 'product_category_id,category_name', by),
      selectAll('unit', 'unit_id,unit_code', by),
    ]);
    w.items = {
      rows,
      groups: new Map(groups.map((g) => [lower(g.category_name), g])),
      units: new Map(units.map((u) => [lower(u.unit_code), u])),
    };
  }
  return w.items;
}
export const loadItemData = () => itemData(true);

export async function ensureItemGroup(name) {
  const w = await workspace();
  const { groups } = await itemData();
  const key = lower(name);
  if (!key) return null;
  if (!groups.has(key)) {
    groups.set(key, await insertOne('product_category', { company_id: w.companyId, category_name: String(name).trim() }, `save the item group ${name}`));
  }
  return groups.get(key);
}

export async function ensureUnit(code) {
  const w = await workspace();
  const { units } = await itemData();
  const key = lower(code);
  if (!key) return null;
  if (!units.has(key)) {
    const name = String(code).trim();
    units.set(key, await insertOne('unit', { company_id: w.companyId, unit_code: name, unit_name: name }, `save the unit ${name}`));
  }
  return units.get(key);
}

// Colours (and units on returns) need the columns of 20261225000400_items.sql. Checked before anything is saved,
// so a missing column never leaves an invoice without its items.
let hasItemDetails = false;
export async function requireItemDetails() {
  if (hasItemDetails) return;
  const { error } = await db().from('sales_return_item').select('color,unit_id').limit(1);
  if (error?.code === '42703' || error?.code === 'PGRST204') {
    throw new Error('Your database needs an update before item colours and units can be saved. Run supabase/migrations/20261225000400_items.sql in Supabase, then save again.');
  }
  check({ error }, 'check the item columns');
  hasItemDetails = true;
}

export async function insertItem(item, isService = false) {
  const w = await workspace();
  const data = await itemData();
  const max = data.rows.reduce((hi, i) => {
    const n = parseInt(String(i.item_code).replace(/^IT-/, ''), 10);
    return Number.isNaN(n) ? hi : Math.max(hi, n);
  }, 0);
  const row = await insertOne('item', {
    company_id: w.companyId, item_code: `IT-${String(max + 1).padStart(4, '0')}`,
    item_name: String(item.name || '').trim() || 'Item', item_type: isService ? 'SERVICE' : 'TRADING',
    product_category_id: (await ensureItemGroup(item.group))?.product_category_id ?? null,
    unit_id: (await ensureUnit(item.unit))?.unit_id ?? w.unitId,
    retail_rate: Number(item.rate) || 0,
    ...(item.colors?.length ? { colors: item.colors } : {}),
  }, `save the item ${item.name}`);
  data.rows.push(row);
  return row;
}

// The saved item with this name: in the given group, or (no group given) preferring one without a group
async function findItem(name, group, isService = false) {
  const { rows, groups } = await itemData();
  const key = lower(name) || 'item';
  const same = rows.filter((i) => lower(i.item_name) === key && (i.item_type === 'SERVICE') === isService);
  if (lower(group)) {
    const g = groups.get(lower(group));
    return (g && same.find((i) => i.product_category_id === g.product_category_id)) || null;
  }
  return same.find((i) => !i.product_category_id) || same[0] || null;
}

async function ensureItem(line, isService) {
  const color = String(line.color || '').trim();
  const found = await findItem(line.description, line.itemGroup, isService);
  if (!found) {
    return insertItem({ name: line.description, group: line.itemGroup, unit: line.unit, rate: isService ? 0 : line.rate, colors: color ? [color] : [] }, isService);
  }
  const colors = found.colors || [];
  if (color && !colors.some((c) => lower(c) === lower(color))) {
    // A new colour of a known item: offer it next time
    found.colors = [...colors, color];
    check(await db().from('item').update({ colors: found.colors }).eq('item_id', found.item_id), `save the colour ${color}`);
  }
  return found;
}

// item_id, unit_id and color for each line of an order, invoice or return. `onReturn`: a return's lines
export async function itemColumns(lines, { isService = false, onReturn = false } = {}) {
  if (isService) {
    const out = [];
    for (const line of lines) out.push({ item_id: (await ensureItem(line, true)).item_id });
    return out;
  }
  const colored = lines.some((l) => l.color);
  const withUnit = !onReturn || lines.some((l) => l.unit);
  if (colored || (onReturn && withUnit)) await requireItemDetails();
  const out = [];
  for (const line of lines) {
    out.push({
      item_id: (await ensureItem(line, false)).item_id,
      ...(withUnit ? { unit_id: (await ensureUnit(line.unit))?.unit_id ?? null } : {}),
      ...(colored ? { color: String(line.color || '').trim() || null } : {}),
    });
  }
  return out;
}

// Reads those columns back: (line row) -> { description, itemGroup, color, unit }
export function itemReader(items, groups, units) {
  const itemById = new Map(items.map((i) => [i.item_id, i]));
  const groupName = new Map(groups.map((g) => [g.product_category_id, g.category_name]));
  const unitCode = new Map(units.map((u) => [u.unit_id, u.unit_code]));
  return (line) => {
    const item = itemById.get(line.item_id);
    return {
      description: item?.item_name || '',
      itemGroup: groupName.get(item?.product_category_id) || '',
      color: line.color || '',
      unit: unitCode.get(line.unit_id) || '',
    };
  };
}

// ------------------------------------------------------------------------------------------------
// Ledger postings: every document writes balanced debit / credit rows to ledger_entry
// ------------------------------------------------------------------------------------------------
export async function post(voucherType, voucherId, voucherNo, iso, lines) {
  const w = await workspace();
  const fyId = await fyFor(iso);
  const rows = lines
    .filter((l) => round2(l.debit) > 0 || round2(l.credit) > 0)
    .map((l) => ({
      company_id: w.companyId, branch_id: w.branchId, fy_id: fyId, entry_date: iso,
      ledger_id: l.ledgerId, party_id: l.partyId || null,
      debit: round2(l.debit), credit: round2(l.credit),
      voucher_type: voucherType, voucher_id: voucherId, voucher_no: voucherNo, narration: l.narration || null,
    }));
  const dr = round2(rows.reduce((s, r) => s + r.debit, 0));
  const cr = round2(rows.reduce((s, r) => s + r.credit, 0));
  if (Math.abs(dr - cr) > 0.01) throw new Error(`Posting for ${voucherNo} does not balance (Dr ${dr} / Cr ${cr})`);
  if (rows.length) check(await db().from('ledger_entry').insert(rows), `post ${voucherNo} to the ledgers`);
}

export async function unpost(voucherType, voucherId) {
  check(await db().from('ledger_entry').delete().eq('voucher_type', voucherType).eq('voucher_id', voucherId), 'remove ledger postings');
}
