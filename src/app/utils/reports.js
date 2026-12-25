import { getSide, summarizeInvoices } from './invoiceHelpers';
import { inRange } from './periods';

const round2 = (n) => Math.round(n * 100) / 100;
const num = (v) => Number(v) || 0;

// Report figures for one date range, worked out from the saved records (the same rules as the dashboard):
//   sales     = invoices to buyers (Sales, Transfer Goods) dated in the range, less their returns
//   purchases = bills from sellers (Purchase, Transfer Goods) dated in the range, less their returns
//   toCollect = what buyers still owe on those sales; toPay = what you still owe sellers on those purchases
//   received / paid = receipts and payments dated in the range (contra transfers between your own accounts excluded)
//   expenses  = expense vouchers dated in the range
//   topParties = buyers and sellers by sales + purchase volume in the range
export function buildReport({ invoices, payments, journals, transfers, expenses, range, topLimit = 5 }) {
  const totals = { sales: 0, purchases: 0, toCollect: 0, toPay: 0, received: 0, paid: 0, expenses: 0 };
  const volume = new Map(); // party name (lower case) -> { name, sales, purchases }
  const addVolume = (name, key, amount) => {
    const clean = String(name || '').trim();
    if (!clean || amount <= 0) return;
    const k = clean.toLowerCase();
    const row = volume.get(k) || { name: clean, sales: 0, purchases: 0 };
    row[key] += amount;
    volume.set(k, row);
  };

  summarizeInvoices(invoices, payments, journals, transfers).forEach((inv) => {
    if (!inRange(inv, range)) return;
    const net = Math.max(num(inv.gross) - num(inv.returned), 0);
    const side = getSide(inv);
    if (side === 'sales') {
      totals.sales += net;
      totals.toCollect += num(inv.balance);
      addVolume(inv.party, 'sales', net);
    } else if (side === 'purchase') {
      totals.purchases += net;
      totals.toPay += num(inv.balance);
      addVolume(inv.party, 'purchases', net);
    } else if (side === 'transfer') {
      // Goods bought from the seller and delivered straight to the buyer: a sale and a purchase
      totals.sales += net;
      totals.purchases += net;
      totals.toCollect += num(inv.balanceIn);
      totals.toPay += num(inv.balanceOut);
      addVolume(inv.buyer, 'sales', net);
      addVolume(inv.seller, 'purchases', net);
    }
  });

  payments.forEach((p) => {
    if (p.entryType === 'contra' || !inRange(p, range)) return;
    if (p.direction === 'in') totals.received += num(p.amount);
    else if (p.direction === 'out') totals.paid += num(p.amount);
  });

  expenses.forEach((e) => {
    if (inRange(e, range)) totals.expenses += num(e.amount);
  });

  Object.keys(totals).forEach((k) => { totals[k] = round2(totals[k]); });

  const topParties = [...volume.values()]
    .map((r) => ({ ...r, sales: round2(r.sales), purchases: round2(r.purchases), total: round2(r.sales + r.purchases) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, topLimit);

  return { totals, topParties };
}
