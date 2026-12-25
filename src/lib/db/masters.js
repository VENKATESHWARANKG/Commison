// Buyers, sellers and ledgers, stored in party / party_address / ledger / account_group.
// Each returns the same record shape the screens used with the on-device store.
import {
  CORE, WALKIN_SUPPLIER, check, db, ensureGroup, ensureLedger, ensureParty, findLedger, fromIso, ledgerTypeOf, resetWorkspaceCache,
  round2, selectAll, toIso, workspace,
} from './core.js';

async function loadParties(types) {
  const w = await workspace();
  const [parties, addresses] = await Promise.all([
    selectAll('party', '*', (q) => q.eq('company_id', w.companyId).in('party_type', types).order('created_at', { ascending: false })),
    selectAll('party_address', 'party_id,address_line1,address_type,is_default'),
  ]);
  const addressOf = new Map();
  addresses.forEach((a) => { if (!addressOf.has(a.party_id) || a.address_type === 'BILLING') addressOf.set(a.party_id, a.address_line1); });
  return parties
    .filter((p) => p.party_code !== WALKIN_SUPPLIER.code)
    .map((p) => ({
      id: p.party_id,
      code: p.party_code,
      name: p.party_name,
      mobile: p.mobile_number || '',
      email: p.email || '',
      address: addressOf.get(p.party_id) || '',
      gst: p.tax_number || '',
      createdAt: p.created_at,
    }));
}

async function removeParty(id, role) {
  const [party] = await selectAll('party', '*', (q) => q.eq('party_id', id));
  if (!party) return;
  // A party that is both buyer and seller only loses the role being removed
  if (party.party_type === 'BOTH') {
    check(await db().from('party').update({ party_type: role === 'CUSTOMER' ? 'SUPPLIER' : 'CUSTOMER' }).eq('party_id', id), 'update the party');
    return;
  }
  check(await db().from('party').delete().eq('party_id', id), `delete ${party.party_name}`);
  if (party.ledger_id) {
    // The party's own ledger goes too, unless postings still use it
    const { error } = await db().from('ledger').delete().eq('ledger_id', party.ledger_id);
    if (!error) resetWorkspaceCache();
  }
}

// Invoice / return numbers for payment_allocation rows: returns a lookup (allocation row -> number)
const ALLOCATION_DOCS = [
  ['sales_invoice_id', 'sales_invoice', 'invoice_no'],
  ['purchase_invoice_id', 'purchase_invoice', 'invoice_no'],
  ['sales_return_id', 'sales_return', 'return_no'],
  ['purchase_return_id', 'purchase_return', 'return_no'],
];
async function documentNumbers(allocations) {
  const maps = await Promise.all(ALLOCATION_DOCS.map(async ([col, table, noCol]) => {
    const ids = [...new Set(allocations.map((a) => a[col]).filter(Boolean))];
    if (!ids.length) return new Map();
    const docs = await selectAll(table, `${col},${noCol}`, (q) => q.in(col, ids));
    return new Map(docs.map((d) => [d[col], d[noCol]]));
  }));
  return (a) => {
    for (let i = 0; i < ALLOCATION_DOCS.length; i += 1) {
      const id = a[ALLOCATION_DOCS[i][0]];
      if (id) return maps[i].get(id) || '';
    }
    return '';
  };
}

// For each voucher in `rows` ("TYPE:id"), the name of the main account on the other side of it: the largest
// line posted to a different ledger with the opposite debit / credit (e.g. Sales for a sales invoice, Cash for a receipt)
async function counterAccounts(rows, ledgerId) {
  const out = new Map();
  const ids = [...new Set(rows.map((e) => e.voucher_id))];
  if (!ids.length) return out;
  const types = new Set(rows.map((e) => e.voucher_type));
  const lines = [];
  for (let i = 0; i < ids.length; i += 200) {
    lines.push(...await selectAll('ledger_entry', 'voucher_type,voucher_id,ledger_id,debit,credit',
      (q) => q.in('voucher_id', ids.slice(i, i + 200)).neq('ledger_id', ledgerId)));
  }
  const w = await workspace();
  const nameOf = new Map([...w.ledgers.values()].map((l) => [l.ledger_id, l.ledger_name]));
  const missing = [...new Set(lines.map((l) => l.ledger_id))].filter((id) => !nameOf.has(id));
  if (missing.length) {
    (await selectAll('ledger', 'ledger_id,ledger_name', (q) => q.in('ledger_id', missing))).forEach((l) => nameOf.set(l.ledger_id, l.ledger_name));
  }
  const sideOf = new Map(rows.map((e) => [`${e.voucher_type}:${e.voucher_id}`, Number(e.debit) > 0 ? 'debit' : 'credit']));
  const best = new Map();
  lines.forEach((l) => {
    if (!types.has(l.voucher_type)) return;
    const key = `${l.voucher_type}:${l.voucher_id}`;
    const side = sideOf.get(key);
    if (!side) return;
    const amount = Number(side === 'debit' ? l.credit : l.debit) || 0; // the opposite side
    if (amount <= 0) return;
    if (!best.has(key) || amount > best.get(key).amount) best.set(key, { amount, ledgerId: l.ledger_id });
  });
  best.forEach((v, key) => out.set(key, nameOf.get(v.ledgerId) || ''));
  return out;
}

// A party's account statement: every posting to its ledger, oldest first, with the running balance after each.
// Balances are positive for debit (the party owes you), negative for credit (you owe the party).
async function partyStatement(partyId) {
  const [party] = await selectAll('party', 'party_id,party_name,ledger_id,credit_days', (q) => q.eq('party_id', partyId));
  if (!party) throw new Error('This party no longer exists.');
  if (!party.ledger_id) return { partyName: party.party_name, opening: 0, closing: 0, entries: [] };
  const [[ledger], rows] = await Promise.all([
    selectAll('ledger', 'opening_balance,opening_dr_cr', (q) => q.eq('ledger_id', party.ledger_id)),
    selectAll('ledger_entry', 'entry_id,entry_date,debit,credit,voucher_type,voucher_id,voucher_no,narration',
      (q) => q.eq('ledger_id', party.ledger_id).order('entry_date').order('entry_id')),
  ]);
  // Receipts and payments can also carry a bank / UTR reference and a cheque number: search finds those too
  const isPayment = (e) => e.voucher_type === 'RECEIPT' || e.voucher_type === 'PAYMENT';
  const paymentIds = [...new Set(rows.filter(isPayment).map((e) => e.voucher_id))];
  const refOf = new Map();
  const settlesOf = new Map(); // payment id -> numbers of the invoices / returns it settled
  if (paymentIds.length) {
    const [payments, allocations] = await Promise.all([
      selectAll('payment', 'payment_id,reference_no,cheque_no', (q) => q.in('payment_id', paymentIds)),
      selectAll('payment_allocation', 'payment_id,sales_invoice_id,purchase_invoice_id,sales_return_id,purchase_return_id',
        (q) => q.in('payment_id', paymentIds)),
    ]);
    payments.forEach((p) => refOf.set(p.payment_id, [p.reference_no, p.cheque_no].filter(Boolean).join(' / ')));
    const numberOf = await documentNumbers(allocations);
    allocations.forEach((a) => {
      const no = numberOf(a);
      if (!no) return;
      const list = settlesOf.get(a.payment_id) || [];
      if (!list.includes(no)) list.push(no);
      settlesOf.set(a.payment_id, list);
    });
  }
  const counterOf = await counterAccounts(rows, party.ledger_id);
  const opening = round2((Number(ledger?.opening_balance) || 0) * (ledger?.opening_dr_cr === 'C' ? -1 : 1));
  let balance = opening;
  const entries = rows.map((e) => {
    const debit = Number(e.debit) || 0;
    const credit = Number(e.credit) || 0;
    balance = round2(balance + debit - credit);
    return {
      id: e.entry_id,
      date: fromIso(e.entry_date),
      voucherType: e.voucher_type,
      voucherNo: e.voucher_no,
      // The account on the other side of the voucher (Sales, Cash, HDFC Bank…): the ledger's "Particulars"
      account: counterOf.get(`${e.voucher_type}:${e.voucher_id}`) || '',
      reference: isPayment(e) ? refOf.get(e.voucher_id) || '' : '',
      settles: isPayment(e) ? settlesOf.get(e.voucher_id) || [] : [],
      narration: e.narration || '',
      debit,
      credit,
      balance,
    };
  });
  return { partyName: party.party_name, dueDays: Number(party.credit_days) || 0, opening, closing: balance, entries };
}

const partyStore = (role, types) => ({
  getAll: () => loadParties(types),
  add: async (p) => {
    const row = await ensureParty(p.name, role, { mobile: p.mobile, email: p.email, gst: p.gst, address: p.address, creditDays: p.creditDays });
    return { ...p, id: row.party_id, code: row.party_code };
  },
  remove: (id) => removeParty(id, role),
  statement: (id) => partyStatement(id),
});

export const buyers = partyStore('CUSTOMER', ['CUSTOMER', 'BOTH']);
export const sellers = partyStore('SUPPLIER', ['SUPPLIER', 'BOTH']);

// Sundry Debtors / Sundry Creditors ledgers belong to a party; their bill due days live on that party (credit_days)
export const PARTY_GROUPS = { 'Sundry Debtors': 'CUSTOMER', 'Sundry Creditors': 'SUPPLIER' };
const CORE_NAMES = new Set(Object.values(CORE).map(([name]) => name.toLowerCase()));

// Second and later bank accounts of ledgers (the first is on the ledger row). Returns null while the table
// does not exist yet: it is added by supabase/migrations/20261225000100_ledger_bank_accounts.sql
async function loadExtraAccounts(apply = (q) => q) {
  try {
    return await selectAll('ledger_bank_account', '*', (q) => apply(q).order('ledger_bank_account_id'));
  } catch (e) {
    if (e.code === 'PGRST205' || e.code === '42P01') return null;
    throw e;
  }
}
const toAccount = (r) => ({ bankName: r.bank_name || '', accountNumber: r.account_number || '', ifsc: r.ifsc_code || '' });
const fromAccount = (a) => ({ bank_name: a?.bankName || null, account_number: a?.accountNumber || null, ifsc_code: a?.ifsc || null });

// Call before saving anything, so a missing table never leaves a half-saved ledger
async function checkExtraAccounts(accounts) {
  if (accounts.length > 1 && !(await loadExtraAccounts((q) => q.eq('ledger_id', 0)))) {
    throw new Error('Your database can hold only one bank account per ledger until it is updated. Run supabase/migrations/20261225000100_ledger_bank_accounts.sql in Supabase, then save again.');
  }
}

async function saveExtraAccounts(ledgerId, accounts) {
  const extra = accounts.slice(1);
  if (extra.length) {
    check(await db().from('ledger_bank_account').upsert(
      extra.map((a) => ({ ledger_id: ledgerId, ...fromAccount(a) })), { onConflict: 'ledger_id,account_number' },
    ), 'save the bank accounts');
  }
  const saved = (await loadExtraAccounts((q) => q.eq('ledger_id', ledgerId))) || [];
  const gone = saved.filter((r) => !extra.some((a) => a.accountNumber === r.account_number)).map((r) => r.ledger_bank_account_id);
  if (gone.length) check(await db().from('ledger_bank_account').delete().in('ledger_bank_account_id', gone), 'remove the old bank accounts');
}

async function loadLedgerRows(order) {
  const w = await workspace();
  const groupName = new Map([...w.groups.values()].map((g) => [g.group_id, g.group_name]));
  const [rows, parties, extra] = await Promise.all([
    selectAll('ledger', '*', (q) => q.eq('company_id', w.companyId).order(order.column, { ascending: order.ascending })),
    selectAll('party', 'ledger_id,credit_days,tax_number', (q) => q.eq('company_id', w.companyId).not('ledger_id', 'is', null)),
    loadExtraAccounts(),
  ]);
  const extraOf = new Map();
  (extra || []).forEach((r) => extraOf.set(r.ledger_id, [...(extraOf.get(r.ledger_id) || []), toAccount(r)]));
  const taxOf = new Map(parties.map((p) => [p.ledger_id, p.tax_number || '']));
  const dueDaysOf = new Map(parties.map((p) => [p.ledger_id, Number(p.credit_days) || 0]));
  return {
    rows,
    toRecord: (l) => ({
      id: l.ledger_id,
      ledgerName: l.ledger_name,
      ledgerGroup: groupName.get(l.group_id) || '',
      openingBalance: String(l.opening_balance ?? 0),
      balanceType: l.opening_dr_cr === 'C' ? 'Credit' : 'Debit',
      notes: l.description || '',
      dueDays: String(dueDaysOf.get(l.ledger_id) ?? 0),
      gst: taxOf.get(l.ledger_id) || '',
      bankAccounts: [...(l.account_number ? [toAccount(l)] : []), ...(extraOf.get(l.ledger_id) || [])],
      // Ledgers the books rely on (Cash, Sales, GST…) keep their name and group
      isSystem: CORE_NAMES.has(String(l.ledger_name).toLowerCase()),
      createdAt: l.created_at,
    }),
  };
}

const dueDaysNumber = (v) => Math.max(0, parseInt(v, 10) || 0);

export const ledgers = {
  getAll: async () => {
    const { rows, toRecord } = await loadLedgerRows({ column: 'created_at', ascending: false });
    return rows.map(toRecord);
  },
  // Every ledger with its closing balance as on a date (dd/mm/yyyy or yyyy-mm-dd): the opening balance plus
  // all postings up to and including that date. `closing` is positive for a debit balance, negative for credit.
  closingBalances: async (asOf) => {
    const iso = toIso(asOf);
    const w = await workspace();
    const [{ rows, toRecord }, entries] = await Promise.all([
      loadLedgerRows({ column: 'ledger_name', ascending: true }),
      selectAll('ledger_entry', 'ledger_id,debit,credit', (q) => q.eq('company_id', w.companyId).lte('entry_date', iso).order('entry_id')),
    ]);
    const moved = new Map();
    entries.forEach((e) => {
      moved.set(e.ledger_id, (moved.get(e.ledger_id) || 0) + (Number(e.debit) || 0) - (Number(e.credit) || 0));
    });
    return rows.map((l) => {
      const opening = (Number(l.opening_balance) || 0) * (l.opening_dr_cr === 'C' ? -1 : 1);
      return { ...toRecord(l), closing: round2(opening + (moved.get(l.ledger_id) || 0)) };
    });
  },
  add: async (l) => {
    if (await findLedger(l.ledgerName)) throw new Error(`A ledger named "${l.ledgerName}" already exists.`);
    const accounts = l.bankAccounts || [];
    await checkExtraAccounts(accounts);
    const row = await ensureLedger(l.ledgerName, l.ledgerGroup, ledgerTypeOf(l.ledgerGroup), {
      opening_balance: Number(l.openingBalance) || 0,
      opening_dr_cr: l.balanceType === 'Credit' ? 'C' : 'D',
      description: l.notes || null,
      ...fromAccount(accounts[0]),
    });
    if (accounts.length > 1) await saveExtraAccounts(row.ledger_id, accounts);
    return { ...l, id: row.ledger_id };
  },
  // Saves changes to an existing ledger, and keeps its party (if any) in step: same name, same due days
  update: async (id, l) => {
    const w = await workspace();
    const [current] = await selectAll('ledger', '*', (q) => q.eq('ledger_id', id));
    if (!current) throw new Error('This ledger no longer exists.');
    const name = String(l.ledgerName).trim();
    const renamed = name.toLowerCase() !== String(current.ledger_name).toLowerCase();
    const currentGroup = [...w.groups.values()].find((g) => g.group_id === current.group_id)?.group_name || '';
    if (CORE_NAMES.has(String(current.ledger_name).toLowerCase()) && (renamed || l.ledgerGroup !== currentGroup)) {
      throw new Error(`"${current.ledger_name}" is a built-in ledger: its name and group can't be changed.`);
    }
    if (renamed) {
      const clash = await findLedger(name);
      if (clash && clash.ledger_id !== current.ledger_id) throw new Error(`A ledger named "${name}" already exists.`);
    }
    const accounts = l.bankAccounts || [];
    await checkExtraAccounts(accounts);
    const group = l.ledgerGroup === currentGroup ? null : await ensureGroup(l.ledgerGroup);
    check(await db().from('ledger').update({
      ledger_name: name,
      ...(group ? { group_id: group.group_id, ledger_type: ledgerTypeOf(l.ledgerGroup) } : {}),
      opening_balance: Number(l.openingBalance) || 0,
      opening_dr_cr: l.balanceType === 'Credit' ? 'C' : 'D',
      description: l.notes || null,
      ...fromAccount(accounts[0]),
    }).eq('ledger_id', id), 'update the ledger');
    await saveExtraAccounts(id, accounts);
    resetWorkspaceCache();

    const [party] = await selectAll('party', 'party_id', (q) => q.eq('company_id', w.companyId).eq('ledger_id', id));
    const role = PARTY_GROUPS[l.ledgerGroup];
    if (party) {
      check(await db().from('party').update({
        party_name: name,
        ...(role ? { credit_days: dueDaysNumber(l.dueDays), tax_number: l.gst || null } : {}),
      }).eq('party_id', party.party_id), 'update the party');
    } else if (role) {
      // Moved into Sundry Debtors / Creditors: give it a party so it shows on the Parties screen
      const created = await ensureParty(name, role, { creditDays: dueDaysNumber(l.dueDays), gst: l.gst });
      if (created.ledger_id !== id) {
        check(await db().from('party').update({ ledger_id: id, credit_days: dueDaysNumber(l.dueDays), tax_number: l.gst || null }).eq('party_id', created.party_id), 'link the party ledger');
      }
    }
    return { ...l, id };
  },
  // Deletes a ledger that has no transactions; a debtor's / creditor's party goes with it
  remove: async (id) => {
    const w = await workspace();
    const [current] = await selectAll('ledger', 'ledger_id,ledger_name', (q) => q.eq('ledger_id', id));
    if (!current) return;
    if (CORE_NAMES.has(String(current.ledger_name).toLowerCase())) {
      throw new Error(`"${current.ledger_name}" is a built-in ledger and can't be deleted.`);
    }
    const { count, error } = await db().from('ledger_entry').select('entry_id', { count: 'exact', head: true }).eq('ledger_id', id);
    if (error) throw new Error(`Can't check the ledger's transactions: ${error.message}`);
    if (count > 0) {
      throw new Error(`"${current.ledger_name}" has ${count} transaction${count === 1 ? '' : 's'}. Delete those first, then the ledger.`);
    }
    const parties = await selectAll('party', 'party_id', (q) => q.eq('company_id', w.companyId).eq('ledger_id', id));
    for (const p of parties) {
      check(await db().from('party').delete().eq('party_id', p.party_id), `delete the party ${current.ledger_name}`);
    }
    check(await db().from('ledger').delete().eq('ledger_id', id), `delete the ledger ${current.ledger_name}`);
    resetWorkspaceCache();
  },
};
