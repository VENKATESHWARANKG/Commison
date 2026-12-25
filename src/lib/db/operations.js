// Orders, expenses, transporters and LRs.
//   Sales / Purchase Order -> sales_order / purchase_order (+ items); a Transfer Order is one of each, linked
//   Expense                -> expense_voucher + expense_voucher_line (expense ledger per category), posted
//   Transporter            -> transporter + vehicle (HIRED) + driver (when a licence is given)
//   LR (lorry receipt)     -> shipment (DIRECT_DELIVERY from the seller to the buyer) with lr_number
// getAll() returns the same record shapes the screens use.
import {
  check, coreLedger, db, ensureLedger, ensureParty, fromIso, fyFor, insertOne, itemColumns, itemReader, post,
  round2, selectAll, toIso, unpost, workspace,
} from './core.js';

// ------------------------------------------------------------------------------------------------
// Orders
// ------------------------------------------------------------------------------------------------
const ORDER_STATUS = { CONFIRMED: 'Pending', DRAFT: 'Draft', PARTIAL: 'Partially Delivered', COMPLETED: 'Completed', CANCELLED: 'Cancelled' };
const ORDER_STATUS_DB = Object.fromEntries(Object.entries(ORDER_STATUS).map(([k, v]) => [v, k]));

// Transfer Order (goods go straight from the seller to the buyer): a sales order to the buyer and a purchase
// order to the seller, linked together and sharing one order number, like Transfer Goods invoices.
async function addOrder(o) {
  const w = await workspace();
  const iso = toIso(o.orderDate);
  const taxable = o.taxType === 'Taxable';
  const lines = [];
  const source = o.hasItems === false
    ? [{ description: o.description || 'Lump sum', quantity: 1, rate: o.subtotal, amount: o.subtotal, taxRate: o.taxRate, taxAmount: o.taxAmount }]
    : o.items || [];
  const columns = await itemColumns(source, { isService: o.hasItems === false });
  for (const [i, it] of source.entries()) {
    const tax = taxable ? round2(it.taxAmount) : 0;
    lines.push({
      line_no: i + 1, ...columns[i], qty: Number(it.quantity) || 1, rate: Number(it.rate) || 0,
      tax_percent: taxable ? Number(it.taxRate) || 0 : 0, tax_amount: tax, line_total: round2(round2(it.amount) + tax),
    });
  }
  const head = {
    company_id: w.companyId, branch_id: w.branchId, fy_id: await fyFor(iso), order_no: o.id, order_date: iso,
    expected_delivery: o.deliveryDate ? toIso(o.deliveryDate) : null,
    sub_total: round2(o.subtotal), tax_amount: taxable ? round2(o.taxAmount) : 0, grand_total: round2(o.amount),
    status: ORDER_STATUS_DB[o.status] || 'CONFIRMED', remarks: o.notes || null,
    order_options: {
      withInvoice: o.withInvoice !== false, hasItems: o.hasItems !== false, taxType: o.taxType,
      supplyType: o.supplyType, paymentType: o.paymentType,
    },
  };
  const transfer = o.side === 'transfer';
  const buyer = o.side !== 'purchase' ? await ensureParty(transfer ? o.buyer : o.party, 'CUSTOMER') : null;
  const seller = o.side !== 'sales' ? await ensureParty(transfer ? o.seller : o.party, 'SUPPLIER') : null;

  const created = []; // [table, id column, id], newest first
  const save = async (table, columns) => {
    const key = `${table}_id`;
    const row = await insertOne(table, { ...head, ...columns }, `save order ${o.id}`);
    created.unshift([table, key, row[key]]);
    if (lines.length) check(await db().from(`${table}_item`).insert(lines.map((l) => ({ ...l, [key]: row[key] }))), `save order ${o.id} items`);
    return row;
  };
  try {
    const so = buyer ? await save('sales_order', {
      customer_id: buyer.party_id, invoice_type: 'WHOLESALE',
      ...(transfer ? { is_direct_delivery: true, supplier_party_id: seller.party_id } : {}),
    }) : null;
    if (seller) {
      await save('purchase_order', {
        supplier_id: seller.party_id,
        ...(transfer ? { is_direct_delivery: true, ship_to_party_id: buyer.party_id, linked_sales_order_id: so.sales_order_id } : {}),
      });
    }
  } catch (e) {
    // Never leave half an order behind
    for (const [table, key, id] of created) await db().from(table).delete().eq(key, id);
    if (e.code === 'PGRST204') {
      throw new Error('Your database needs an update before orders can be saved. Run supabase/migrations/20261225000300_order_settings.sql in Supabase, then save again.');
    }
    throw e;
  }
  return o;
}

async function getAllOrders() {
  const w = await workspace();
  const by = (q) => q.eq('company_id', w.companyId);
  const [so, soi, po, poi, parties, items, groups, units] = await Promise.all([
    selectAll('sales_order', '*', by), selectAll('sales_order_item', '*'),
    selectAll('purchase_order', '*', by), selectAll('purchase_order_item', '*'),
    selectAll('party', 'party_id,party_name', by), selectAll('item', 'item_id,item_name,product_category_id', by),
    selectAll('product_category', 'product_category_id,category_name', by), selectAll('unit', 'unit_id,unit_code', by),
  ]);
  const name = new Map(parties.map((p) => [p.party_id, p.party_name]));
  const readItem = itemReader(items, groups, units);
  const linesFor = (rows, key, id) => rows.filter((l) => l[key] === id).sort((a, b) => a.line_no - b.line_no)
    .map((l) => ({
      ...readItem(l), quantity: Number(l.qty), rate: Number(l.rate),
      amount: round2(Number(l.line_total) - Number(l.tax_amount)), taxRate: Number(l.tax_percent), taxAmount: Number(l.tax_amount),
    }));
  const map = (o, side) => {
    const options = o.order_options || {}; // orders saved before Order Settings existed have none
    const buyer = name.get(o.customer_id) || '';
    const seller = name.get(side === 'transfer' ? o.supplier_party_id : o.supplier_id) || '';
    return {
      id: o.order_no,
      orderType: { sales: 'Sales Order', purchase: 'Purchase Order', transfer: 'Transfer Order' }[side],
      side,
      party: side === 'transfer' ? '' : buyer || seller,
      ...(side === 'transfer' ? { buyer, seller } : {}),
      orderDate: fromIso(o.order_date),
      deliveryDate: fromIso(o.expected_delivery),
      items: side === 'purchase' ? linesFor(poi, 'purchase_order_id', o.purchase_order_id) : linesFor(soi, 'sales_order_id', o.sales_order_id),
      subtotal: Number(o.sub_total),
      taxAmount: Number(o.tax_amount),
      amount: Number(o.grand_total),
      withInvoice: options.withInvoice !== false,
      hasItems: options.hasItems !== false,
      taxType: options.taxType || 'Non-Taxable',
      supplyType: options.supplyType || 'intra',
      paymentType: options.paymentType || 'Credit',
      notes: o.remarks || '',
      status: ORDER_STATUS[o.status] || 'Pending',
      createdAt: o.created_at,
    };
  };
  return [
    ...so.map((o) => map(o, o.is_direct_delivery ? 'transfer' : 'sales')),
    // The purchase half of a Transfer Order is already shown by its sales order
    ...po.filter((o) => !o.linked_sales_order_id).map((o) => map(o, 'purchase')),
  ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

async function removeOrder(no) {
  const w = await workspace();
  // Purchase orders first: in a Transfer Order the purchase order points to the sales order
  check(await db().from('purchase_order').delete().eq('company_id', w.companyId).eq('order_no', no), `delete ${no}`);
  check(await db().from('sales_order').delete().eq('company_id', w.companyId).eq('order_no', no), `delete ${no}`);
}

export const orders = { getAll: getAllOrders, add: addOrder, remove: removeOrder };

// ------------------------------------------------------------------------------------------------
// Expenses: paid from a cash / bank ledger to an expense ledger named after the category
// ------------------------------------------------------------------------------------------------
async function addExpense(e) {
  const w = await workspace();
  const iso = toIso(e.date);
  const amount = round2(e.amount);
  const from = e.paidFrom && e.paidFrom.trim().toLowerCase() !== 'cash'
    ? await ensureLedger(e.paidFrom, 'Bank Accounts', 'BANK')
    : await coreLedger('cash');
  const expenseLedger = await ensureLedger(e.category || 'Other', 'Indirect Expenses', 'EXPENSE');
  const ev = await insertOne('expense_voucher', {
    company_id: w.companyId, branch_id: w.branchId, fy_id: await fyFor(iso), voucher_no: e.id, voucher_date: iso,
    paid_from_ledger_id: from.ledger_id, total_amount: amount, narration: e.notes || null,
  }, `save expense ${e.id}`);
  check(await db().from('expense_voucher_line').insert({
    expense_voucher_id: ev.expense_voucher_id, expense_ledger_id: expenseLedger.ledger_id, amount,
    description: e.mode ? `Paid by ${e.mode}` : null,
  }), `save expense ${e.id} line`);
  await post('EXPENSE', ev.expense_voucher_id, e.id, iso, [
    { ledgerId: expenseLedger.ledger_id, debit: amount, narration: e.notes },
    { ledgerId: from.ledger_id, credit: amount, narration: e.notes },
  ]);
  return e;
}

async function getAllExpenses() {
  const w = await workspace();
  const [evs, lines, ledgerRows] = await Promise.all([
    selectAll('expense_voucher', '*', (q) => q.eq('company_id', w.companyId).order('created_at', { ascending: false })),
    selectAll('expense_voucher_line', '*'),
    selectAll('ledger', 'ledger_id,ledger_name', (q) => q.eq('company_id', w.companyId)),
  ]);
  const ledgerName = new Map(ledgerRows.map((l) => [l.ledger_id, l.ledger_name]));
  return evs.map((e) => {
    const line = lines.find((l) => l.expense_voucher_id === e.expense_voucher_id);
    const mode = /^Paid by (.+)$/.exec(line?.description || '');
    return {
      id: e.voucher_no,
      category: line ? ledgerName.get(line.expense_ledger_id) || '' : '',
      amount: String(Number(e.total_amount)),
      paidFrom: ledgerName.get(e.paid_from_ledger_id) || '',
      mode: mode ? mode[1] : '',
      date: fromIso(e.voucher_date),
      notes: e.narration || '',
      createdAt: e.created_at,
    };
  });
}

async function removeExpense(no) {
  const w = await workspace();
  const rows = await selectAll('expense_voucher', '*', (q) => q.eq('company_id', w.companyId).eq('voucher_no', no));
  for (const e of rows) {
    check(await db().from('expense_voucher').delete().eq('expense_voucher_id', e.expense_voucher_id), `delete ${no}`);
    await unpost('EXPENSE', e.expense_voucher_id);
  }
}

export const expenses = { getAll: getAllExpenses, add: addExpense, remove: removeExpense };

// ------------------------------------------------------------------------------------------------
// Transporters: the company, its (hired) vehicle and, when a licence is given, its driver
// ------------------------------------------------------------------------------------------------
async function findTransporter(name) {
  const w = await workspace();
  return (await selectAll('transporter', '*', (q) => q.eq('company_id', w.companyId).ilike('transporter_name', String(name).trim().replace(/[%_]/g, '\\$&'))))[0] || null;
}

async function ensureVehicle(number, transporterId) {
  const w = await workspace();
  const num = String(number || '').trim().toUpperCase();
  if (!num) return null;
  const hit = (await selectAll('vehicle', '*', (q) => q.eq('company_id', w.companyId).eq('vehicle_number', num)))[0];
  if (hit) return hit;
  return insertOne('vehicle', {
    company_id: w.companyId, vehicle_number: num, ownership: transporterId ? 'HIRED' : 'OWN', transporter_id: transporterId || null,
  }, `save vehicle ${num}`);
}

async function addTransporter(t) {
  const w = await workspace();
  if (await findTransporter(t.name)) throw new Error(`A transporter named "${t.name}" already exists.`);
  const tr = await insertOne('transporter', {
    company_id: w.companyId, transporter_name: t.name.trim(), mobile_number: t.mobile || null, contact_person: t.name.trim(),
  }, `save transporter ${t.name}`);
  await ensureVehicle(t.vehicleNumber, tr.transporter_id);
  if (t.licenseNumber) {
    await insertOne('driver', {
      company_id: w.companyId, transporter_id: tr.transporter_id, driver_name: t.name.trim(), mobile_number: t.mobile || '',
      license_number: t.licenseNumber.trim().toUpperCase(), license_expiry: toIso(t.licenseExpiry),
    }, 'save the driver licence');
  }
  return { ...t, id: tr.transporter_id };
}

async function getAllTransporters() {
  const w = await workspace();
  const by = (q) => q.eq('company_id', w.companyId);
  const [trs, vehicles, drivers] = await Promise.all([
    selectAll('transporter', '*', (q) => by(q).order('transporter_name')),
    selectAll('vehicle', 'vehicle_number,transporter_id', by),
    selectAll('driver', 'license_number,license_expiry,transporter_id', by),
  ]);
  return trs.map((t) => {
    const v = vehicles.filter((x) => x.transporter_id === t.transporter_id).map((x) => x.vehicle_number);
    const d = drivers.find((x) => x.transporter_id === t.transporter_id);
    return {
      id: t.transporter_id, name: t.transporter_name, mobile: t.mobile_number || '', vehicleNumber: v[0] || '', vehicles: v,
      licenseNumber: d ? d.license_number : '', licenseExpiry: d ? fromIso(d.license_expiry) : '', createdAt: t.created_at,
    };
  });
}

async function removeTransporter(id) {
  check(await db().from('driver').delete().eq('transporter_id', id), 'delete the driver');
  check(await db().from('vehicle').delete().eq('transporter_id', id), 'delete the vehicles');
  check(await db().from('transporter').delete().eq('transporter_id', id), 'delete the transporter');
}

export const transporters = { getAll: getAllTransporters, add: addTransporter, remove: removeTransporter };

// ------------------------------------------------------------------------------------------------
// LRs: a shipment that carries goods straight from the seller to the buyer
// ------------------------------------------------------------------------------------------------
const LR_STATUS = { IN_TRANSIT: 'In Transit', DELIVERED: 'Delivered', PLANNED: 'Planned', CANCELLED: 'Cancelled', LOADING: 'Loading', UNLOADING: 'Unloading' };
const LR_STATUS_DB = Object.fromEntries(Object.entries(LR_STATUS).map(([k, v]) => [v, k]));

async function addLR(lr) {
  const w = await workspace();
  const iso = toIso(lr.date);
  // Check the invoices before anything is saved
  const numbers = lr.invoices || [];
  const found = numbers.length
    ? await selectAll('sales_invoice', 'sales_invoice_id,invoice_no', (q) => q.eq('company_id', w.companyId).in('invoice_no', numbers))
    : [];
  const linked = numbers.map((no) => {
    const si = found.find((x) => x.invoice_no === no);
    if (!si) throw new Error(`Invoice "${no}" was not found.`);
    return si;
  });
  const transporter = lr.transporter ? await findTransporter(lr.transporter) : null;
  if (lr.transporter && !transporter) throw new Error(`Transporter "${lr.transporter}" was not found. Add it first.`);
  const seller = await ensureParty(lr.from, 'SUPPLIER');
  const buyer = await ensureParty(lr.to, 'CUSTOMER');
  const vehicle = await ensureVehicle(lr.vehicleNumber, transporter?.transporter_id);
  const status = LR_STATUS_DB[lr.status] || 'IN_TRANSIT';
  const sh = await insertOne('shipment', {
    company_id: w.companyId, branch_id: w.branchId, fy_id: await fyFor(iso), shipment_no: lr.id, shipment_date: iso,
    shipment_type: 'DIRECT_DELIVERY', from_party_id: seller.party_id, to_party_id: buyer.party_id,
    vehicle_id: vehicle ? vehicle.vehicle_id : null, transporter_id: transporter ? transporter.transporter_id : null,
    lr_number: lr.id, total_packages: lr.packages ? Number(lr.packages) : null, freight_amount: round2(lr.freight),
    freight_paid_by: lr.freightPaidBy || 'COMPANY', status, dispatched_at: `${iso}T00:00:00`,
    delivered_at: status === 'DELIVERED' ? `${iso}T00:00:00` : null, remarks: lr.notes || null,
  }, `save LR ${lr.id}`);
  if (linked.length) {
    check(await db().from('shipment_document').insert(linked.map((si) => ({ shipment_id: sh.shipment_id, sales_invoice_id: si.sales_invoice_id }))), 'link the LR to its invoices');
  }
  return lr;
}

async function getAllLRs() {
  const w = await workspace();
  const by = (q) => q.eq('company_id', w.companyId);
  const [ships, parties, trs, vehicles, docs, sis] = await Promise.all([
    selectAll('shipment', '*', (q) => by(q).not('lr_number', 'is', null).order('shipment_id', { ascending: false })), // shipment has no created_at
    selectAll('party', 'party_id,party_name', by),
    selectAll('transporter', 'transporter_id,transporter_name', by),
    selectAll('vehicle', 'vehicle_id,vehicle_number', by),
    selectAll('shipment_document', 'shipment_id,sales_invoice_id'),
    selectAll('sales_invoice', 'sales_invoice_id,invoice_no', by),
  ]);
  const name = new Map(parties.map((p) => [p.party_id, p.party_name]));
  const trName = new Map(trs.map((t) => [t.transporter_id, t.transporter_name]));
  const vNum = new Map(vehicles.map((v) => [v.vehicle_id, v.vehicle_number]));
  const siNo = new Map(sis.map((s) => [s.sales_invoice_id, s.invoice_no]));
  return ships.map((s) => {
    const linked = docs.filter((d) => d.shipment_id === s.shipment_id && d.sales_invoice_id);
    return {
      id: s.lr_number,
      transporter: trName.get(s.transporter_id) || '',
      vehicleNumber: vNum.get(s.vehicle_id) || '',
      from: name.get(s.from_party_id) || '',
      to: name.get(s.to_party_id) || '',
      status: LR_STATUS[s.status] || s.status,
      date: fromIso(s.shipment_date),
      packages: s.total_packages != null ? String(s.total_packages) : '',
      freight: Number(s.freight_amount),
      invoices: linked.map((d) => siNo.get(d.sales_invoice_id)).filter(Boolean),
      notes: s.remarks || '',
      createdAt: s.dispatched_at || s.shipment_date,
    };
  });
}

async function removeLR(no) {
  const w = await workspace();
  check(await db().from('shipment').delete().eq('company_id', w.companyId).eq('lr_number', no), `delete LR ${no}`);
}

export const lrs = { getAll: getAllLRs, add: addLR, remove: removeLR };

