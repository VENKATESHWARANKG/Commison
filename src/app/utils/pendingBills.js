import { getSide, sameName, summarizeInvoices } from './invoiceHelpers';

const round2 = (n) => Math.round(n * 100) / 100;
const DAY = 24 * 60 * 60 * 1000;

// dd/mm/yyyy -> Date at local midnight (null if unreadable)
function parseDate(text) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(text || '').trim());
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}
// Days past due for a bill dated `date` (dd/mm/yyyy) that falls due `dueDays` after it; 0 when not yet due
export function overdueDaysFor(date, dueDays = 0, today = new Date()) {
  const billDate = parseDate(date);
  if (!billDate) return 0;
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const due = new Date(billDate.getTime() + dueDays * DAY);
  return Math.max(Math.round((midnight - due) / DAY), 0);
}
const formatDate = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

// A party's bills that still have something to collect / pay, oldest first.
// role: 'buyers' (sales the buyer owes you) | 'sellers' (purchases you owe the seller).
// A bill falls due `dueDays` after its date; it is overdue once that day has passed.
export function pendingBillsFor({ partyName, role, dueDays = 0, invoices, payments, journals, transfers, today = new Date() }) {
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const isBuyer = role !== 'sellers';
  return summarizeInvoices(invoices, payments, journals, transfers)
    .flatMap((inv) => {
      const side = getSide(inv);
      let balance = null;
      if (side === 'transfer') {
        if (isBuyer && sameName(inv.buyer, partyName)) balance = inv.balanceIn;
        if (!isBuyer && sameName(inv.seller, partyName)) balance = inv.balanceOut;
      } else if (side === (isBuyer ? 'sales' : 'purchase') && sameName(inv.party, partyName)) {
        balance = inv.balance;
      }
      if (!balance || balance <= 0) return [];
      const billDate = parseDate(inv.date);
      const due = billDate ? new Date(billDate.getTime() + dueDays * DAY) : null;
      const overdueDays = due ? Math.round((midnight - due) / DAY) : 0;
      return [{
        id: inv.id,
        date: inv.date,
        dueDate: due ? formatDate(due) : '',
        amount: round2(inv.gross),
        settled: round2(inv.gross - balance), // paid + returned so far
        balance: round2(balance),
        overdueDays: Math.max(overdueDays, 0),
        isOverdue: overdueDays > 0,
        sortKey: billDate ? billDate.getTime() : 0,
      }];
    })
    .sort((a, b) => a.sortKey - b.sortKey || String(a.id).localeCompare(String(b.id)));
}
