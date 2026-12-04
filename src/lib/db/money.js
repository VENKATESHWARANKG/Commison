// Receipts, payments, contra (payment + payment_allocation) and settlements (journal_voucher + journal_line).
// getAll() returns the same record shapes the screens used with the on-device store.
import {
  check, coreLedger, db, ensureLedger, ensureParty, fromIso, fyFor, insertOne, partyLedgerId, post, round2,
  selectAll, toIso, unpost, workspace,
} from './core.js';

const CONTRA_TO_DB = { Deposit: 'CASH_TO_BANK', Withdrawal: 'BANK_TO_CASH', Transfer: 'BANK_TO_BANK' };
const CONTRA_FROM_DB = Object.fromEntries(Object.entries(CONTRA_TO_DB).map(([k, v]) => [v, k]));

const accountLedger = async (name) => (name && name.trim() && name.trim().toLowerCase() !== 'cash'
  ? ensureLedger(name, 'Bank Accounts', 'BANK')
  : coreLedger('cash'));
const isCashLedger = (l) => l.ledger_type === 'CASH';

// ------------------------------------------------------------------------------------------------
// Payments / receipts / contra
// ------------------------------------------------------------------------------------------------
async function addPayment(p) {
  const w = await workspace();
  const iso = toIso(p.date);
  const fyId = await fyFor(iso);
  const amount = round2(p.amount);
  const base = { company_id: w.companyId, branch_id: w.branchId, fy_id: fyId, voucher_no: p.id, voucher_date: iso, amount, narration: p.notes || null };

  if (p.voucherType === 'Contra' || p.entryType === 'contra') {
    const from = await accountLedger(p.fromAccount);
    const to = await accountLedger(p.toAccount);
    const row = await insertOne('payment', {
      ...base, payment_type: 'CONTRA', contra_type: CONTRA_TO_DB[p.contraType] || 'BANK_TO_BANK',
      from_ledger_id: from.ledger_id, to_ledger_id: to.ledger_id,
      payment_mode: isCashLedger(from) ? 'CASH' : 'BANK_TRANSFER', reference_no: p.reference || null,
    }, `save ${p.id}`);
    await post('CONTRA', row.payment_id, p.id, iso, [
      { ledgerId: to.ledger_id, debit: amount }, { ledgerId: from.ledger_id, credit: amount },
    ]);
    return p;
  }

  const receipt = p.direction === 'in';
  const party = await ensureParty(p.party, receipt ? 'CUSTOMER' : 'SUPPLIER');
  const partyLedger = await partyLedgerId(party, receipt ? 'CUSTOMER' : 'SUPPLIER');
  const account = await accountLedger(p.account);
  const allocations = [];
  for (const inv of p.invoices || []) {
    // Receipts settle sales invoices, payments settle purchase invoices (both halves of a transfer share its number)
    const table = receipt ? 'sales_invoice' : 'purchase_invoice';
    const doc = (await selectAll(table, '*', (q) => q.eq('company_id', w.companyId).eq('invoice_no', inv.id)))[0];
    if (!doc) throw new Error(`Invoice ${inv.id} was not found.`);
    const allocated = round2(inv.amount);
    const before = inv.balance != null ? round2(inv.balance) : null;
    allocations.push({
      [receipt ? 'sales_invoice_id' : 'purchase_invoice_id']: doc[receipt ? 'sales_invoice_id' : 'purchase_invoice_id'],
      invoice_balance_before: before,
      allocated_amount: allocated,
      is_part_payment: before != null ? allocated < before : false,
    });
  }
  const allocatedTotal = round2(allocations.reduce((s, a) => s + a.allocated_amount, 0));
  const row = await insertOne('payment', {
    ...base,
    payment_type: receipt ? 'RECEIPT' : 'PAYMENT',
    party_id: party.party_id,
    from_ledger_id: receipt ? partyLedger : account.ledger_id,
    to_ledger_id: receipt ? account.ledger_id : partyLedger,
    payment_mode: isCashLedger(account) ? 'CASH' : 'BANK_TRANSFER',
    allocated_amount: allocatedTotal,
    unallocated_amount: Math.max(round2(amount - allocatedTotal), 0),
  }, `save ${p.id}`);
  if (allocations.length) {
    check(await db().from('payment_allocation').insert(allocations.map((a) => ({ ...a, payment_id: row.payment_id }))), `link ${p.id} to its invoices`);
  }
  await post(receipt ? 'RECEIPT' : 'PAYMENT', row.payment_id, p.id, iso, [
    { ledgerId: row.to_ledger_id, partyId: receipt ? null : party.party_id, debit: amount },
    { ledgerId: row.from_ledger_id, partyId: receipt ? party.party_id : null, credit: amount },
  ]);
  return p;
}

async function getAllPayments() {
  const w = await workspace();
  const [pays, allocs, si, pi, parties, ledgerRows] = await Promise.all([
    selectAll('payment', '*', (q) => q.eq('company_id', w.companyId).order('created_at', { ascending: false })),
    selectAll('payment_allocation', '*'),
    selectAll('sales_invoice', 'sales_invoice_id,invoice_no', (q) => q.eq('company_id', w.companyId)),
    selectAll('purchase_invoice', 'purchase_invoice_id,invoice_no', (q) => q.eq('company_id', w.companyId)),
    selectAll('party', 'party_id,party_name', (q) => q.eq('company_id', w.companyId)),
    selectAll('ledger', 'ledger_id,ledger_name,ledger_type', (q) => q.eq('company_id', w.companyId)),
  ]);
  const siNo = new Map(si.map((x) => [x.sales_invoice_id, x.invoice_no]));
  const piNo = new Map(pi.map((x) => [x.purchase_invoice_id, x.invoice_no]));
  const partyName = new Map(parties.map((x) => [x.party_id, x.party_name]));
  const ledger = new Map(ledgerRows.map((l) => [l.ledger_id, l]));
  const allocOf = new Map();
  allocs.forEach((a) => { if (!allocOf.has(a.payment_id)) allocOf.set(a.payment_id, []); allocOf.get(a.payment_id).push(a); });

  return pays.map((p) => {
    const common = { id: p.voucher_no, amount: Number(p.amount), date: fromIso(p.voucher_date), notes: p.narration || '', createdAt: p.created_at };
    if (p.payment_type === 'CONTRA') {
      return {
        ...common, entryType: 'contra', voucherType: 'Contra', contraType: CONTRA_FROM_DB[p.contra_type] || 'Transfer',
        fromAccount: ledger.get(p.from_ledger_id)?.ledger_name || '', toAccount: ledger.get(p.to_ledger_id)?.ledger_name || '',
        reference: p.reference_no || '',
      };
    }
    const receipt = p.payment_type === 'RECEIPT';
    const accountId = receipt ? p.to_ledger_id : p.from_ledger_id;
    const partyLedger = ledger.get(receipt ? p.from_ledger_id : p.to_ledger_id);
    const lines = (allocOf.get(p.payment_id) || []).map((a) => ({
      id: a.sales_invoice_id ? siNo.get(a.sales_invoice_id) : a.purchase_invoice_id ? piNo.get(a.purchase_invoice_id) : '',
      amount: Number(a.allocated_amount),
    })).filter((x) => x.id);
    const account = ledger.get(accountId)?.ledger_name || 'Cash';
    return {
      ...common,
      voucherType: receipt ? 'Receipt' : 'Payment',
      direction: receipt ? 'in' : 'out',
      party: p.party_id ? partyName.get(p.party_id) || '' : partyLedger?.ledger_name || '',
      account,
      mode: account,
      invoiceMode: lines.length > 1 ? 'multiple' : 'single',
      invoices: lines,
    };
  });
}

async function removePayment(no) {
  const w = await workspace();
  const rows = await selectAll('payment', '*', (q) => q.eq('company_id', w.companyId).eq('voucher_no', no));
  for (const p of rows) {
    check(await db().from('payment').delete().eq('payment_id', p.payment_id), `delete ${no}`);
    await unpost(p.payment_type, p.payment_id);
  }
}

export const payments = { getAll: getAllPayments, add: addPayment, remove: removePayment };

// ------------------------------------------------------------------------------------------------
// Settlements: "the buyer paid the seller directly". Credit the buyer (owes us less), debit the seller (we owe
// them less). The schema's journal lines have no invoice column, so each line pair names its invoice in the
// narration ("Settlement against INV-10024"), which is how getAll() reads the allocations back.
// ------------------------------------------------------------------------------------------------
const AGAINST = /^Settlement against (.+)$/;

async function addJournal(j) {
  const w = await workspace();
  const iso = toIso(j.date);
  const from = await ensureParty(j.fromParty, 'CUSTOMER');
  const to = await ensureParty(j.toParty, 'SUPPLIER');
  const fromLedger = await partyLedgerId(from, 'CUSTOMER');
  const toLedger = await partyLedgerId(to, 'SUPPLIER');
  const amount = round2(j.amount);
  const parts = (j.invoices || []).length ? j.invoices : [{ id: '', amount }];
  const jv = await insertOne('journal_voucher', {
    company_id: w.companyId, branch_id: w.branchId, fy_id: await fyFor(iso), voucher_no: j.id, voucher_date: iso,
    journal_type: 'GENERAL', total_debit: amount, total_credit: amount, narration: j.notes || `Settlement ${j.fromParty} → ${j.toParty}`,
  }, `save ${j.id}`);
  const lines = [];
  parts.forEach((inv) => {
    const narration = inv.id ? `Settlement against ${inv.id}` : 'Settlement';
    lines.push({ branch_id: w.branchId, ledger_id: toLedger, party_id: to.party_id, debit: round2(inv.amount), credit: 0, line_narration: narration });
    lines.push({ branch_id: w.branchId, ledger_id: fromLedger, party_id: from.party_id, debit: 0, credit: round2(inv.amount), line_narration: narration });
  });
  check(await db().from('journal_line').insert(lines.map((l, i) => ({ ...l, journal_id: jv.journal_id, line_no: i + 1 }))), `save ${j.id} lines`);
  await post('JOURNAL', jv.journal_id, j.id, iso, lines.map((l) => ({ ledgerId: l.ledger_id, partyId: l.party_id, debit: l.debit, credit: l.credit, narration: l.line_narration })));
  return j;
}

async function getAllJournals() {
  const w = await workspace();
  const [jvs, lines, parties] = await Promise.all([
    selectAll('journal_voucher', '*', (q) => q.eq('company_id', w.companyId).order('created_at', { ascending: false })),
    selectAll('journal_line', '*'),
    selectAll('party', 'party_id,party_name', (q) => q.eq('company_id', w.companyId)),
  ]);
  const name = new Map(parties.map((p) => [p.party_id, p.party_name]));
  const linesOf = new Map();
  lines.forEach((l) => { if (!linesOf.has(l.journal_id)) linesOf.set(l.journal_id, []); linesOf.get(l.journal_id).push(l); });
  return jvs.map((j) => {
    const ls = (linesOf.get(j.journal_id) || []).sort((a, b) => a.line_no - b.line_no);
    const debit = ls.filter((l) => Number(l.debit) > 0);
    const credit = ls.find((l) => Number(l.credit) > 0);
    const invoices = debit
      .map((l) => ({ m: AGAINST.exec(l.line_narration || ''), amount: Number(l.debit) }))
      .filter((x) => x.m)
      .map((x) => ({ id: x.m[1], amount: x.amount }));
    return {
      id: j.voucher_no,
      entryType: 'settlement',
      voucherType: 'Settlement',
      fromParty: credit ? name.get(credit.party_id) || '' : '',
      toParty: debit[0] ? name.get(debit[0].party_id) || '' : '',
      invoices,
      amount: Number(j.total_debit),
      date: fromIso(j.voucher_date),
      notes: j.narration || '',
      createdAt: j.created_at,
    };
  });
}

async function removeJournal(no) {
  const w = await workspace();
  const rows = await selectAll('journal_voucher', '*', (q) => q.eq('company_id', w.companyId).eq('voucher_no', no));
  for (const j of rows) {
    check(await db().from('journal_voucher').delete().eq('journal_id', j.journal_id), `delete ${no}`);
    await unpost('JOURNAL', j.journal_id);
  }
}

export const journals = { getAll: getAllJournals, add: addJournal, remove: removeJournal };
