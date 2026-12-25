// Invoices, returns and transfer-goods entries.
//   Sales            -> sales_invoice (+ sales_invoice_item)
//   Purchase         -> purchase_invoice (+ purchase_invoice_item)
//   Sales Return     -> sales_return (+ items), against the original sales invoice
//   Purchase Return  -> purchase_return (+ items), against the original purchase invoice
//   Transfer Goods   -> the schema's direct delivery: a purchase invoice from the seller (is_direct_delivery,
//                       ship_to = buyer) + a sales invoice to the buyer linked to it (dispatch_from = seller),
//                       both numbered with the app's invoice number
//   Transfer Goods Return -> a sales return against that sales invoice + a purchase return against its purchase
// Cash invoices also get the receipt / payment voucher that settles them, and every document is posted to
// ledger_entry. getAll() returns the same record shape the screens used with the on-device store.
import {
  check, coreLedger, db, ensureLedger, ensureParty, fromIso, fyFor, insertOne, itemColumns, itemReader, partyLedgerId, post,
  round2, selectAll, toIso, unpost, walkinSupplier, workspace, WALKIN_SUPPLIER,
} from './core.js';

const isUnbilled = (no) => /^NBR?-/.test(String(no));
const CASH_NOTE = /^Cash (sale|purchase|refund) /;

// ------------------------------------------------------------------------------------------------
// Saving
// ------------------------------------------------------------------------------------------------

// Invoice lines from the app record. A lump-sum entry becomes one SERVICE line named by its description.
async function linesOf(r, onReturn = false) {
  const taxable = r.taxType === 'Taxable';
  const inter = r.supplyType === 'inter';
  const src = r.hasItems === false
    ? [{ description: r.description || 'Lump sum', quantity: 1, rate: r.subtotal, amount: r.subtotal, taxRate: r.taxRate, taxAmount: r.taxAmount }]
    : r.items || [];
  const out = [];
  const columns = await itemColumns(src, { isService: r.hasItems === false, onReturn });
  for (const [i, it] of src.entries()) {
    const gross = round2(it.amount);
    const tax = taxable ? round2(it.taxAmount) : 0;
    out.push({
      ...columns[i],
      qty: Number(it.quantity) || 1,
      rate: Number(it.rate) || 0,
      gross_amount: gross,
      taxable_amount: gross,
      tax_percent: taxable ? Number(it.taxRate) || 0 : 0,
      cgst_amount: inter ? 0 : round2(tax / 2),
      sgst_amount: inter ? 0 : round2(tax - round2(tax / 2)),
      igst_amount: inter ? tax : 0,
      line_total: round2(gross + tax),
    });
  }
  return out;
}

const headerAmounts = (r) => ({
  gross_amount: round2(r.subtotal),
  taxable_amount: round2(r.subtotal),
  cgst_amount: round2(r.cgst),
  sgst_amount: round2(r.sgst),
  igst_amount: round2(r.igst),
  round_off: round2(round2(r.amount) - round2(r.subtotal) - round2(r.cgst) - round2(r.sgst) - round2(r.igst)),
  grand_total: round2(r.amount),
  is_interstate: r.supplyType === 'inter',
});

// Tax postings: output tax on sales (credit), input tax on purchases (debit); returns reverse them
async function taxLines(r, kind, side) {
  const keys = kind === 'out' ? ['cgstOut', 'sgstOut', 'igstOut'] : ['cgstIn', 'sgstIn', 'igstIn'];
  const amounts = [r.cgst, r.sgst, r.igst];
  const lines = [];
  for (let i = 0; i < 3; i++) {
    if (round2(amounts[i]) > 0) lines.push({ ledgerId: (await coreLedger(keys[i])).ledger_id, [side]: amounts[i] });
  }
  return lines;
}
const roundOffLine = async (r, side) => {
  const ro = headerAmounts(r).round_off;
  if (!ro) return [];
  const id = (await ensureLedger('Round Off', 'Indirect Expenses', 'ROUND_OFF')).ledger_id;
  // A positive round-off adds to what the party owes: credit on a sale, debit on a purchase
  return [{ ledgerId: id, [ro > 0 ? side : side === 'credit' ? 'debit' : 'credit']: Math.abs(ro) }];
};

// The cash / bank ledger an app account name refers to ("Cash", "HDFC Bank", ...)
const accountLedger = async (name) => (name && name.trim() && name.trim().toLowerCase() !== 'cash'
  ? ensureLedger(name, 'Bank Accounts', 'BANK')
  : coreLedger('cash'));

// Receipt / payment voucher that settles a cash invoice or refunds a cash return
async function settleCash({ type, voucherNo, iso, fromLedger, toLedger, partyId, amount, note, alloc }) {
  const w = await workspace();
  const fyId = await fyFor(iso);
  const pay = await insertOne('payment', {
    company_id: w.companyId, branch_id: w.branchId, fy_id: fyId, voucher_no: voucherNo, voucher_date: iso,
    payment_type: type, party_id: partyId || null, from_ledger_id: fromLedger, to_ledger_id: toLedger,
    payment_mode: 'CASH', amount: round2(amount), allocated_amount: round2(amount), narration: note,
  }, `record ${note}`);
  check(await db().from('payment_allocation').insert({ payment_id: pay.payment_id, ...alloc, allocated_amount: round2(amount) }), 'link the cash payment');
  await post(type, pay.payment_id, voucherNo, iso, [
    { ledgerId: toLedger, partyId, debit: amount, narration: note },
    { ledgerId: fromLedger, partyId, credit: amount, narration: note },
  ]);
}

async function saveSalesInvoice(r, extra = {}) {
  const w = await workspace();
  const iso = toIso(r.date);
  const cash = r.paymentType === 'Cash';
  const customer = extra.customer || (!cash && r.party ? await ensureParty(r.party, 'CUSTOMER') : null);
  const debtorLedger = customer ? await partyLedgerId(customer, 'CUSTOMER') : (await coreLedger('walkinCustomer')).ledger_id;
  const lines = await linesOf(r); // before the invoice itself, so a problem with an item saves nothing
  const si = await insertOne('sales_invoice', {
    company_id: w.companyId, branch_id: w.branchId, fy_id: await fyFor(iso), invoice_no: r.id, invoice_date: iso,
    invoice_type: customer ? 'WHOLESALE' : 'RETAIL', is_cash_sale: cash, customer_id: customer ? customer.party_id : null,
    ...headerAmounts(r),
    received_amount: cash ? round2(r.amount) : 0, payment_status: cash ? 'PAID' : 'UNPAID',
    ...extra.columns,
  }, `save invoice ${r.id}`);
  if (lines.length) {
    check(await db().from('sales_invoice_item').insert(lines.map((l, i) => ({ ...l, sales_invoice_id: si.sales_invoice_id, line_no: i + 1 }))), 'save the invoice items');
  }
  await post('SALES_INVOICE', si.sales_invoice_id, r.id, iso, [
    { ledgerId: debtorLedger, partyId: customer?.party_id, debit: r.amount },
    { ledgerId: (await coreLedger('sales')).ledger_id, credit: r.subtotal },
    ...(await taxLines(r, 'out', 'credit')),
    ...(await roundOffLine(r, 'credit')),
  ]);
  if (cash) {
    await settleCash({
      type: 'RECEIPT', voucherNo: `CS-${r.id}`, iso, fromLedger: debtorLedger, toLedger: (await accountLedger(r.account)).ledger_id,
      amount: r.amount, note: `Cash sale ${r.id}`, alloc: { sales_invoice_id: si.sales_invoice_id },
    });
  }
  return si;
}

async function savePurchaseInvoice(r, extra = {}) {
  const w = await workspace();
  const iso = toIso(r.date);
  const cash = r.paymentType === 'Cash';
  const supplier = extra.supplier || (cash || !r.party ? await walkinSupplier() : await ensureParty(r.party, 'SUPPLIER'));
  const creditorLedger = await partyLedgerId(supplier, 'SUPPLIER');
  const lines = await linesOf(r);
  const pi = await insertOne('purchase_invoice', {
    company_id: w.companyId, branch_id: w.branchId, fy_id: await fyFor(iso), invoice_no: r.id, invoice_date: iso,
    supplier_id: supplier.party_id, supplier_invoice_no: r.id, supplier_invoice_date: iso,
    ...headerAmounts(r),
    paid_amount: cash ? round2(r.amount) : 0, payment_status: cash ? 'PAID' : 'UNPAID',
    ...extra.columns,
  }, `save purchase ${r.id}`);
  if (lines.length) {
    check(await db().from('purchase_invoice_item').insert(lines.map((l, i) => ({ ...l, purchase_invoice_id: pi.purchase_invoice_id, line_no: i + 1 }))), 'save the purchase items');
  }
  await post('PURCHASE_INVOICE', pi.purchase_invoice_id, r.id, iso, [
    { ledgerId: (await coreLedger('purchase')).ledger_id, debit: r.subtotal },
    ...(await taxLines(r, 'in', 'debit')),
    ...(await roundOffLine(r, 'debit')),
    { ledgerId: creditorLedger, partyId: supplier.party_id, credit: r.amount },
  ]);
  if (cash) {
    await settleCash({
      type: 'PAYMENT', voucherNo: `CP-${r.id}`, iso, fromLedger: (await accountLedger(r.account)).ledger_id, toLedger: creditorLedger,
      partyId: supplier.party_id, amount: r.amount, note: `Cash purchase ${r.id}`, alloc: { purchase_invoice_id: pi.purchase_invoice_id },
    });
  }
  return pi;
}

// Transfer Goods: purchase from the seller delivered straight to the buyer, and the sale to the buyer
async function saveTransfer(r) {
  const seller = await ensureParty(r.seller, 'SUPPLIER');
  const buyer = await ensureParty(r.buyer, 'CUSTOMER');
  const base = { ...r, paymentType: 'Credit' };
  const pi = await savePurchaseInvoice(base, {
    supplier: seller, columns: { is_direct_delivery: true, ship_to_party_id: buyer.party_id },
  });
  await saveSalesInvoice(base, {
    customer: buyer,
    columns: { is_direct_delivery: true, linked_purchase_invoice_id: pi.purchase_invoice_id, dispatch_from_party_id: seller.party_id },
  });
}

const findByNo = async (table, col, no) => (await selectAll(table, '*', (q) => q.eq(col, no)))[0] || null;

async function saveReturn(r) {
  const w = await workspace();
  const iso = toIso(r.date);
  const sales = r.invoiceType === 'Sales Return';
  const cash = r.paymentType === 'Cash';
  const lines = await linesOf(r, true);
  const lineRows = lines.map((l, i) => ({
    line_no: i + 1, item_id: l.item_id, qty: l.qty,
    ...('unit_id' in l ? { unit_id: l.unit_id } : {}), ...('color' in l ? { color: l.color } : {}),
    rate: l.rate, taxable_amount: l.taxable_amount,
    tax_percent: l.tax_percent, tax_amount: round2(l.cgst_amount + l.sgst_amount + l.igst_amount), line_total: l.line_total,
  }));
  const amounts = {
    gross_amount: round2(r.subtotal), taxable_amount: round2(r.subtotal), cgst_amount: round2(r.cgst),
    sgst_amount: round2(r.sgst), igst_amount: round2(r.igst), grand_total: round2(r.amount),
    round_off: headerAmounts(r).round_off,
  };
  const fyId = await fyFor(iso);

  if (sales) {
    const original = r.originalInvoice ? await findByNo('sales_invoice', 'invoice_no', r.originalInvoice) : null;
    const customer = !cash && r.party ? await ensureParty(r.party, 'CUSTOMER') : null;
    const debtorLedger = customer ? await partyLedgerId(customer, 'CUSTOMER') : (await coreLedger('walkinCustomer')).ledger_id;
    const sr = await insertOne('sales_return', {
      company_id: w.companyId, branch_id: w.branchId, fy_id: fyId, return_no: r.id, return_date: iso,
      customer_id: customer ? customer.party_id : original?.customer_id ?? null,
      sales_invoice_id: original ? original.sales_invoice_id : null,
      return_type: original && round2(r.amount) >= round2(original.grand_total) ? 'FULL' : 'PARTIAL',
      refund_mode: cash ? 'CASH' : 'ADJUST', ...amounts, adjusted_amount: round2(r.amount),
    }, `save return ${r.id}`);
    if (lineRows.length) check(await db().from('sales_return_item').insert(lineRows.map((l) => ({ ...l, sales_return_id: sr.sales_return_id }))), 'save the return items');
    await post('SALES_RETURN', sr.sales_return_id, r.id, iso, [
      { ledgerId: (await coreLedger('salesReturn')).ledger_id, debit: r.subtotal },
      ...(await taxLines(r, 'out', 'debit')),
      ...(await roundOffLine(r, 'debit')),
      { ledgerId: debtorLedger, partyId: customer?.party_id, credit: r.amount },
    ]);
    if (cash) {
      await settleCash({
        type: 'PAYMENT', voucherNo: `CR-${r.id}`, iso, fromLedger: (await accountLedger(r.account)).ledger_id, toLedger: debtorLedger,
        amount: r.amount, note: `Cash refund ${r.id}`, alloc: { sales_return_id: sr.sales_return_id },
      });
    }
    return;
  }

  const original = r.originalInvoice ? await findByNo('purchase_invoice', 'invoice_no', r.originalInvoice) : null;
  const supplier = !cash && r.party ? await ensureParty(r.party, 'SUPPLIER') : original ? (await selectAll('party', '*', (q) => q.eq('party_id', original.supplier_id)))[0] : await walkinSupplier();
  const creditorLedger = await partyLedgerId(supplier, 'SUPPLIER');
  const pr = await insertOne('purchase_return', {
    company_id: w.companyId, branch_id: w.branchId, fy_id: fyId, return_no: r.id, return_date: iso,
    supplier_id: supplier.party_id, purchase_invoice_id: original ? original.purchase_invoice_id : null,
    return_type: original && round2(r.amount) >= round2(original.grand_total) ? 'FULL' : 'PARTIAL',
    ...amounts, adjusted_amount: round2(r.amount),
  }, `save return ${r.id}`);
  if (lineRows.length) check(await db().from('purchase_return_item').insert(lineRows.map((l) => ({ ...l, purchase_return_id: pr.purchase_return_id }))), 'save the return items');
  await post('PURCHASE_RETURN', pr.purchase_return_id, r.id, iso, [
    { ledgerId: creditorLedger, partyId: supplier.party_id, debit: r.amount },
    { ledgerId: (await coreLedger('purchaseReturn')).ledger_id, credit: r.subtotal },
    ...(await taxLines(r, 'in', 'credit')),
    ...(await roundOffLine(r, 'credit')),
  ]);
  if (cash) {
    await settleCash({
      type: 'RECEIPT', voucherNo: `CR-${r.id}`, iso, fromLedger: creditorLedger, toLedger: (await accountLedger(r.account)).ledger_id,
      partyId: supplier.party_id, amount: r.amount, note: `Cash refund ${r.id}`, alloc: { purchase_return_id: pr.purchase_return_id },
    });
  }
}

async function addInvoice(r) {
  if (r.invoiceType === 'Sales Return' || r.invoiceType === 'Purchase Return') await saveReturn(r);
  else if (r.invoiceType === 'Transfer Goods' || r.side === 'transfer') await saveTransfer(r);
  else if (r.invoiceType === 'Purchase' || r.side === 'purchase') await savePurchaseInvoice(r);
  else await saveSalesInvoice(r);
  return r;
}

// ------------------------------------------------------------------------------------------------
// Loading
// ------------------------------------------------------------------------------------------------
async function loadAll() {
  const w = await workspace();
  const byCompany = (q) => q.eq('company_id', w.companyId);
  const [si, sii, pi, pii, sr, sri, pr, pri, parties, items, pays, allocs, ledgerRows, groups, units] = await Promise.all([
    selectAll('sales_invoice', '*', byCompany),
    selectAll('sales_invoice_item', '*'),
    selectAll('purchase_invoice', '*', byCompany),
    selectAll('purchase_invoice_item', '*'),
    selectAll('sales_return', '*', byCompany),
    selectAll('sales_return_item', '*'),
    selectAll('purchase_return', '*', byCompany),
    selectAll('purchase_return_item', '*'),
    selectAll('party', 'party_id,party_name,party_code', byCompany),
    selectAll('item', 'item_id,item_name,item_type,product_category_id', byCompany),
    selectAll('payment', 'payment_id,narration,from_ledger_id,to_ledger_id', byCompany),
    selectAll('payment_allocation', '*'),
    selectAll('ledger', 'ledger_id,ledger_name', byCompany),
    selectAll('product_category', 'product_category_id,category_name', byCompany),
    selectAll('unit', 'unit_id,unit_code', byCompany),
  ]);
  return { si, sii, pi, pii, sr, sri, pr, pri, parties, items, pays, allocs, ledgerRows, groups, units };
}

const groupBy = (rows, key) => {
  const m = new Map();
  rows.forEach((r) => { if (!m.has(r[key])) m.set(r[key], []); m.get(r[key]).push(r); });
  return m;
};

function recordFrom(doc, lines, d, extra) {
  const tax = round2(Number(doc.cgst_amount) + Number(doc.sgst_amount) + Number(doc.igst_amount));
  const taxable = tax > 0 || lines.some((l) => Number(l.tax_percent) > 0);
  const lump = lines.length === 1 && d.itemType.get(lines[0].item_id) === 'SERVICE';
  const items = lines.map((l) => {
    const base = {
      ...d.readItem(l),
      quantity: Number(l.qty),
      rate: Number(l.rate),
      amount: Number(l.taxable_amount ?? l.gross_amount),
    };
    if (!taxable) return base;
    const lineTax = l.tax_amount != null ? Number(l.tax_amount) : round2(Number(l.cgst_amount) + Number(l.sgst_amount) + Number(l.igst_amount));
    return { ...base, taxRate: Number(l.tax_percent), taxAmount: lineTax };
  });
  return {
    withInvoice: !isUnbilled(extra.id),
    taxType: taxable ? 'Taxable' : 'Non-Taxable',
    supplyType: taxable ? (doc.is_interstate || Number(doc.igst_amount) > 0 ? 'inter' : 'intra') : '',
    hasItems: !lump,
    items: lump ? [] : items,
    description: lump ? d.itemName.get(lines[0].item_id) || '' : '',
    taxRate: lump && taxable ? Number(lines[0].tax_percent) : 0,
    subtotal: Number(doc.taxable_amount),
    taxAmount: tax,
    cgst: Number(doc.cgst_amount),
    sgst: Number(doc.sgst_amount),
    igst: Number(doc.igst_amount),
    amount: Number(doc.grand_total),
    createdAt: doc.created_at,
    ...extra,
  };
}

// The cash / bank account of the cash voucher that settled a document, if any
function cashAccount(d, allocKey, docId, side) {
  const a = d.allocs.find((x) => x[allocKey] === docId && CASH_NOTE.test(d.payNote.get(x.payment_id) || ''));
  if (!a) return null;
  const p = d.payById.get(a.payment_id);
  return d.ledgerName.get(side === 'to' ? p.to_ledger_id : p.from_ledger_id) || 'Cash';
}

async function getAllInvoices() {
  const raw = await loadAll();
  const d = {
    ...raw,
    partyName: new Map(raw.parties.map((p) => [p.party_id, p.party_name])),
    partyCode: new Map(raw.parties.map((p) => [p.party_id, p.party_code])),
    itemName: new Map(raw.items.map((i) => [i.item_id, i.item_name])),
    readItem: itemReader(raw.items, raw.groups, raw.units),
    itemType: new Map(raw.items.map((i) => [i.item_id, i.item_type])),
    payNote: new Map(raw.pays.map((p) => [p.payment_id, p.narration])),
    payById: new Map(raw.pays.map((p) => [p.payment_id, p])),
    ledgerName: new Map(raw.ledgerRows.map((l) => [l.ledger_id, l.ledger_name])),
  };
  const siLines = groupBy(raw.sii, 'sales_invoice_id');
  const piLines = groupBy(raw.pii, 'purchase_invoice_id');
  const srLines = groupBy(raw.sri, 'sales_return_id');
  const prLines = groupBy(raw.pri, 'purchase_return_id');
  const siById = new Map(raw.si.map((x) => [x.sales_invoice_id, x]));
  const piById = new Map(raw.pi.map((x) => [x.purchase_invoice_id, x]));
  const transferPI = new Set(raw.si.filter((x) => x.is_direct_delivery && x.linked_purchase_invoice_id).map((x) => x.linked_purchase_invoice_id));
  const out = [];

  raw.si.forEach((x) => {
    const lines = (siLines.get(x.sales_invoice_id) || []).sort((a, b) => a.line_no - b.line_no);
    const transfer = x.is_direct_delivery && x.linked_purchase_invoice_id;
    const account = !transfer && x.is_cash_sale ? cashAccount(d, 'sales_invoice_id', x.sales_invoice_id, 'to') : null;
    out.push(recordFrom(x, lines, d, transfer
      ? {
          id: x.invoice_no, invoiceType: 'Transfer Goods', side: 'transfer', paymentType: 'Transfer', party: '', account: '',
          seller: d.partyName.get(x.dispatch_from_party_id) || '', buyer: d.partyName.get(x.customer_id) || '',
          originalInvoice: '', date: fromIso(x.invoice_date),
        }
      : {
          id: x.invoice_no, invoiceType: 'Sales', side: 'sales', paymentType: x.is_cash_sale ? 'Cash' : 'Credit',
          party: x.is_cash_sale ? '' : d.partyName.get(x.customer_id) || '', account: x.is_cash_sale ? account || 'Cash' : '',
          seller: '', buyer: '', originalInvoice: '', date: fromIso(x.invoice_date),
        }));
  });

  raw.pi.forEach((x) => {
    if (transferPI.has(x.purchase_invoice_id)) return; // shown once, as the transfer
    const lines = (piLines.get(x.purchase_invoice_id) || []).sort((a, b) => a.line_no - b.line_no);
    const account = cashAccount(d, 'purchase_invoice_id', x.purchase_invoice_id, 'from');
    const cash = Boolean(account) || d.partyCode.get(x.supplier_id) === WALKIN_SUPPLIER.code;
    out.push(recordFrom(x, lines, d, {
      id: x.invoice_no, invoiceType: 'Purchase', side: 'purchase', paymentType: cash ? 'Cash' : 'Credit',
      party: cash ? '' : d.partyName.get(x.supplier_id) || '', account: cash ? account || 'Cash' : '',
      seller: '', buyer: '', originalInvoice: '', date: fromIso(x.invoice_date),
    }));
  });

  raw.sr.forEach((x) => {
    const orig = x.sales_invoice_id ? siById.get(x.sales_invoice_id) : null;
    if (orig && orig.is_direct_delivery) return; // a transfer goods return (see transfers.getAll)
    const cash = x.refund_mode === 'CASH';
    out.push(recordFrom(x, (srLines.get(x.sales_return_id) || []).sort((a, b) => a.line_no - b.line_no), d, {
      id: x.return_no, invoiceType: 'Sales Return', side: 'sales', paymentType: cash ? 'Cash' : 'Credit',
      party: cash ? '' : d.partyName.get(x.customer_id) || '', account: cash ? cashAccount(d, 'sales_return_id', x.sales_return_id, 'from') || 'Cash' : '',
      seller: '', buyer: '', originalInvoice: orig ? orig.invoice_no : '', date: fromIso(x.return_date),
    }));
  });

  raw.pr.forEach((x) => {
    const orig = x.purchase_invoice_id ? piById.get(x.purchase_invoice_id) : null;
    if (orig && transferPI.has(orig.purchase_invoice_id)) return;
    const account = cashAccount(d, 'purchase_return_id', x.purchase_return_id, 'to');
    out.push(recordFrom(x, (prLines.get(x.purchase_return_id) || []).sort((a, b) => a.line_no - b.line_no), d, {
      id: x.return_no, invoiceType: 'Purchase Return', side: 'purchase', paymentType: account ? 'Cash' : 'Credit',
      party: account ? '' : d.partyName.get(x.supplier_id) || '', account: account || '',
      seller: '', buyer: '', originalInvoice: orig ? orig.invoice_no : '', date: fromIso(x.return_date),
    }));
  });

  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

// ------------------------------------------------------------------------------------------------
// Deleting
// ------------------------------------------------------------------------------------------------
// Removes the cash voucher(s) that settled a document (they belong to it), then its postings and the document
async function deleteDoc(table, idCol, voucherType, doc, allocKey) {
  const allocs = await selectAll('payment_allocation', '*', (q) => q.eq(allocKey, doc[idCol]));
  for (const a of allocs) {
    const [p] = await selectAll('payment', '*', (q) => q.eq('payment_id', a.payment_id));
    if (p && CASH_NOTE.test(p.narration || '')) {
      await unpost(p.payment_type, p.payment_id);
      check(await db().from('payment').delete().eq('payment_id', p.payment_id), `delete ${p.voucher_no}`);
    }
  }
  check(await db().from(table).delete().eq(idCol, doc[idCol]), `delete ${doc.invoice_no || doc.return_no}`);
  await unpost(voucherType, doc[idCol]);
}

async function removeInvoice(no) {
  const w = await workspace();
  const one = async (table, col) => (await selectAll(table, '*', (q) => q.eq('company_id', w.companyId).eq(col, no)))[0];
  const si = await one('sales_invoice', 'invoice_no');
  const pi = await one('purchase_invoice', 'invoice_no');
  const sr = await one('sales_return', 'return_no');
  const pr = await one('purchase_return', 'return_no');

  // Check everything first, so a refused delete never leaves half a transfer or an unpaid cash sale behind
  const blockers = [];
  const userAllocs = async (col, id) => {
    const allocs = await selectAll('payment_allocation', 'payment_id', (q) => q.eq(col, id));
    if (!allocs.length) return [];
    const pays = await selectAll('payment', 'voucher_no,narration', (q) => q.in('payment_id', allocs.map((a) => a.payment_id)));
    return pays.filter((p) => !CASH_NOTE.test(p.narration || '')).map((p) => p.voucher_no);
  };
  if (si) {
    blockers.push(...(await userAllocs('sales_invoice_id', si.sales_invoice_id)));
    blockers.push(...(await selectAll('sales_return', 'return_no', (q) => q.eq('sales_invoice_id', si.sales_invoice_id))).map((x) => x.return_no));
    const trips = await selectAll('shipment_document', 'shipment_id', (q) => q.eq('sales_invoice_id', si.sales_invoice_id));
    if (trips.length) {
      const ships = await selectAll('shipment', 'shipment_no', (q) => q.in('shipment_id', trips.map((t) => t.shipment_id)));
      blockers.push(...ships.map((x) => x.shipment_no));
    }
  }
  if (pi) {
    blockers.push(...(await userAllocs('purchase_invoice_id', pi.purchase_invoice_id)));
    blockers.push(...(await selectAll('purchase_return', 'return_no', (q) => q.eq('purchase_invoice_id', pi.purchase_invoice_id))).map((x) => x.return_no));
  }
  if (sr) blockers.push(...(await userAllocs('sales_return_id', sr.sales_return_id)));
  if (pr) blockers.push(...(await userAllocs('purchase_return_id', pr.purchase_return_id)));
  // Settlements name their invoices in the journal line narration (see money.js)
  const settled = await selectAll('journal_line', 'journal_id', (q) => q.eq('line_narration', `Settlement against ${no}`));
  if (settled.length) {
    const jvs = await selectAll('journal_voucher', 'voucher_no', (q) => q.in('journal_id', [...new Set(settled.map((l) => l.journal_id))]));
    blockers.push(...jvs.map((j) => j.voucher_no));
  }
  const unique = [...new Set(blockers)];
  if (unique.length) {
    throw new Error(`Can't delete ${no}: ${unique.join(', ')} ${unique.length === 1 ? 'is' : 'are'} recorded against it. Delete ${unique.length === 1 ? 'that' : 'those'} first.`);
  }

  if (si) await deleteDoc('sales_invoice', 'sales_invoice_id', 'SALES_INVOICE', si, 'sales_invoice_id');
  if (pi) await deleteDoc('purchase_invoice', 'purchase_invoice_id', 'PURCHASE_INVOICE', pi, 'purchase_invoice_id');
  if (sr) await deleteDoc('sales_return', 'sales_return_id', 'SALES_RETURN', sr, 'sales_return_id');
  if (pr) await deleteDoc('purchase_return', 'purchase_return_id', 'PURCHASE_RETURN', pr, 'purchase_return_id');
}

export const invoices = { getAll: getAllInvoices, add: addInvoice, remove: removeInvoice };

// ------------------------------------------------------------------------------------------------
// Transfer Goods Returns: a sales return to the buyer's invoice + a purchase return to the seller's
// ------------------------------------------------------------------------------------------------
async function addTransferReturn(e) {
  const w = await workspace();
  const iso = toIso(e.date);
  const fyId = await fyFor(iso);
  const seller = await ensureParty(e.seller, 'SUPPLIER');
  const buyer = await ensureParty(e.buyer, 'CUSTOMER');
  const lines = e.invoices || [];
  // The schema ties a return to one bill, so an entry against several invoices is saved as one return each
  const existing = (await selectAll('sales_return', 'return_no', (q) => q.eq('company_id', w.companyId).like('return_no', 'TRR-%'))).map((x) => x.return_no);
  let next = existing.reduce((hi, no) => Math.max(hi, parseInt(no.slice(4), 10) || 0), 1000);
  for (let k = 0; k < lines.length; k++) {
    const inv = lines[k];
    const no = k === 0 ? e.id : `TRR-${Math.max(++next, parseInt(String(e.id).slice(4), 10) + k)}`;
    const amount = round2(inv.amount);
    const si = await findByNo('sales_invoice', 'invoice_no', inv.id);
    const pi = si?.linked_purchase_invoice_id ? (await selectAll('purchase_invoice', '*', (q) => q.eq('purchase_invoice_id', si.linked_purchase_invoice_id)))[0] : null;
    const common = {
      company_id: w.companyId, branch_id: w.branchId, fy_id: fyId, return_no: no, return_date: iso,
      return_type: si && amount >= round2(si.grand_total) ? 'FULL' : 'PARTIAL', reason: 'Transfer goods return',
      gross_amount: amount, taxable_amount: amount, grand_total: amount, adjusted_amount: amount, remarks: e.notes || null,
    };
    const sr = await insertOne('sales_return', { ...common, customer_id: buyer.party_id, sales_invoice_id: si ? si.sales_invoice_id : null, refund_mode: 'ADJUST' }, `save return ${no}`);
    const pr = await insertOne('purchase_return', { ...common, supplier_id: seller.party_id, purchase_invoice_id: pi ? pi.purchase_invoice_id : null }, `save return ${no}`);
    await post('SALES_RETURN', sr.sales_return_id, no, iso, [
      { ledgerId: (await coreLedger('salesReturn')).ledger_id, debit: amount },
      { ledgerId: await partyLedgerId(buyer, 'CUSTOMER'), partyId: buyer.party_id, credit: amount },
    ]);
    await post('PURCHASE_RETURN', pr.purchase_return_id, no, iso, [
      { ledgerId: await partyLedgerId(seller, 'SUPPLIER'), partyId: seller.party_id, debit: amount },
      { ledgerId: (await coreLedger('purchaseReturn')).ledger_id, credit: amount },
    ]);
  }
  return e;
}

async function getAllTransferReturns() {
  const w = await workspace();
  const [srs, sis, parties, prs] = await Promise.all([
    selectAll('sales_return', '*', (q) => q.eq('company_id', w.companyId)),
    selectAll('sales_invoice', 'sales_invoice_id,invoice_no,is_direct_delivery,dispatch_from_party_id', (q) => q.eq('company_id', w.companyId).eq('is_direct_delivery', true)),
    selectAll('party', 'party_id,party_name', (q) => q.eq('company_id', w.companyId)),
    selectAll('purchase_return', 'return_no,supplier_id', (q) => q.eq('company_id', w.companyId)),
  ]);
  const siById = new Map(sis.map((x) => [x.sales_invoice_id, x]));
  const name = new Map(parties.map((p) => [p.party_id, p.party_name]));
  const prSupplier = new Map(prs.map((p) => [p.return_no, p.supplier_id]));
  return srs
    .filter((x) => x.sales_invoice_id && siById.has(x.sales_invoice_id))
    .map((x) => {
      const si = siById.get(x.sales_invoice_id);
      return {
        id: x.return_no,
        entryType: 'transfer-return',
        voucherType: 'Transfer Goods Return',
        seller: name.get(prSupplier.get(x.return_no) ?? si.dispatch_from_party_id) || '',
        buyer: name.get(x.customer_id) || '',
        notes: x.remarks || '',
        invoices: [{ id: si.invoice_no, amount: Number(x.grand_total) }],
        amount: Number(x.grand_total),
        date: fromIso(x.return_date),
        createdAt: x.created_at,
      };
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

async function removeTransferReturn(no) {
  const w = await workspace();
  const sr = (await selectAll('sales_return', '*', (q) => q.eq('company_id', w.companyId).eq('return_no', no)))[0];
  const pr = (await selectAll('purchase_return', '*', (q) => q.eq('company_id', w.companyId).eq('return_no', no)))[0];
  if (sr) await deleteDoc('sales_return', 'sales_return_id', 'SALES_RETURN', sr, 'sales_return_id');
  if (pr) await deleteDoc('purchase_return', 'purchase_return_id', 'PURCHASE_RETURN', pr, 'purchase_return_id');
}

export const transfers = { getAll: getAllTransferReturns, add: addTransferReturn, remove: removeTransferReturn };
