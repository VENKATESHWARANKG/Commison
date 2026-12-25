// Builds a party statement as a PDF and opens the share sheet (save to Files, WhatsApp, email…)
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
const amount = (n) => Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const BASE_CSS = `
  @page { margin: 16mm 12mm; }
  body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #1B2559; font-size: 11px; }
  h1 { font-size: 18px; margin: 0; }
  h2 { font-size: 13px; margin: 4px 0 0; color: #6B7280; font-weight: 600; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1B2559; padding-bottom: 8px; }
  .meta { text-align: right; color: #6B7280; }
  .party { margin: 14px 0 4px; font-size: 14px; font-weight: 700; }
  .note { color: #6B7280; margin-bottom: 10px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; background: #F5F6FA; padding: 7px 6px; font-size: 10px; text-transform: uppercase; color: #6B7280; }
  td { padding: 7px 6px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .num { text-align: right; white-space: nowrap; }
  th.num { text-align: right; }
  .date, .nowrap { white-space: nowrap; }
  .sub { color: #6B7280; font-size: 10px; margin-top: 2px; }
  .total td { font-weight: 700; border-top: 2px solid #1B2559; background: #F5F6FA; }
  .closing { margin-top: 14px; font-size: 13px; font-weight: 700; text-align: right; }
  .empty { text-align: center; color: #6B7280; padding: 20px; }
  h3 { font-size: 13px; margin: 22px 0 8px; padding-left: 8px; border-left: 3px solid #3B5BDB; }
  h4 { font-size: 12px; margin: 14px 0 6px; color: #3B5BDB; }
  .late { color: #DC2626; font-weight: 700; }
  .ok { color: #22C55E; font-weight: 700; }
`;

// Unpaid Transfer Goods bills with one other party: invoice no., date, amount, returned, payment, overdue days
function transferTable(group) {
  const rows = group.rows.map((r) => `<tr>
      <td class="nowrap"><b>${esc(r.id)}</b></td>
      <td class="date">${esc(r.date)}</td>
      <td class="num">${amount(r.amount)}</td>
      <td class="num">${r.returned ? amount(r.returned) : ''}</td>
      <td class="num">${r.paid ? amount(r.paid) : ''}</td>
      <td class="num ${r.overdueDays > 0 ? 'late' : 'ok'}">${r.overdueDays > 0 ? `${r.overdueDays} day${r.overdueDays === 1 ? '' : 's'}` : 'Not due'}</td>
    </tr>`).join('');
  return `<h4>${esc(group.otherParty)}</h4>
  <table>
    <thead><tr>
      <th>Invoice No.</th><th>Invoice Date</th><th class="num">Invoice Amount (₹)</th><th class="num">Returned Invoice Amount (₹)</th>
      <th class="num">${group.paidLabel} (₹)</th><th class="num">Overdue Days</th>
    </tr></thead>
    <tbody>
      ${rows}
      <tr class="total"><td>Total</td><td></td><td class="num">${amount(group.totals.amount)}</td>
        <td class="num">${amount(group.totals.returned)}</td><td class="num">${amount(group.totals.paid)}</td>
        <td></td></tr>
    </tbody>
  </table>`;
}

// statement: { partyName, partyRole: 'Buyer' | 'Seller', businessName, filterNote,
//   transferGroups: [{ otherParty, paidLabel, rows: [{ id, date, amount, returned, paid, balance, overdueDays }], totals }] }
// Only the party's unpaid Transfer Goods bills, one table per buyer (for a seller) or per seller (for a buyer).
function statementHtml(s) {
  const groups = (s.transferGroups || []).filter((g) => g.rows.length);
  const body = groups.length
    ? groups.map(transferTable).join('')
    : '<div class="empty">No pending bills</div>';

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/>
<style>
${BASE_CSS}</style></head>
<body>
  <div class="head">
    <div><h1>${esc(s.businessName || 'Pending Bills')}</h1><h2>Pending Bills</h2></div>
    <div class="meta">Generated on ${today()}</div>
  </div>
  <div class="party">${esc(s.partyName)} <span style="color:#6B7280;font-weight:600">(${esc(s.partyRole)})</span></div>
  ${s.filterNote ? `<div class="note">${esc(s.filterNote)}</div>` : ''}
  ${body}
</body></html>`;
}

async function sharePdf(html, title) {
  const { uri } = await Print.printToFileAsync({ html });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: '.pdf', dialogTitle: title });
}

// Pending Bills statement: the party's unpaid Transfer Goods bills with overdue days
export async function shareStatementPdf(statement) {
  await sharePdf(statementHtml(statement), `${statement.partyName} pending bills`);
}

// Bill-wise statement of unpaid bills.
// s: { partyName, partyRole, businessName, title, dueDays, bills, totals: { pending, overdue, overdueCount, shown }, filterNote }
function billsHtml(s) {
  const rows = s.bills.map((b) => `<tr>
      <td class="nowrap"><b>${esc(b.id)}</b></td>
      <td class="date">${esc(b.date)}</td>
      <td class="date">${esc(b.dueDate)}</td>
      <td class="num">${amount(b.amount)}</td>
      <td class="num">${b.settled ? amount(b.settled) : ''}</td>
      <td class="num"><b>${amount(b.balance)}</b></td>
      <td class="num ${b.isOverdue ? 'late' : 'ok'}">${b.isOverdue ? `${b.overdueDays} day${b.overdueDays === 1 ? '' : 's'}` : 'Not due'}</td>
    </tr>`).join('');
  const empty = s.bills.length === 0 ? '<tr><td colspan="7" class="empty">No bills</td></tr>' : '';
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><style>${BASE_CSS}
  .cards { display: flex; gap: 10px; margin: 10px 0 14px; }
  .card { flex: 1; background: #F5F6FA; border-radius: 6px; padding: 8px 10px; }
  .card .k { color: #6B7280; font-size: 10px; text-transform: uppercase; }
  .card .v { font-size: 14px; font-weight: 700; margin-top: 2px; }
</style></head>
<body>
  <div class="head">
    <div><h1>${esc(s.businessName || s.title)}</h1><h2>${esc(s.title)}</h2></div>
    <div class="meta">Generated on ${today()}</div>
  </div>
  <div class="party">${esc(s.partyName)} <span style="color:#6B7280;font-weight:600">(${esc(s.partyRole)})</span></div>
  <div class="note">Bills fall due ${s.dueDays} day${s.dueDays === 1 ? '' : 's'} after the bill date${s.filterNote ? ` · ${esc(s.filterNote)}` : ''}</div>
  <div class="cards">
    <div class="card"><div class="k">Total pending</div><div class="v">₹ ${amount(s.totals.pending)}</div></div>
    <div class="card"><div class="k">Overdue (${s.totals.overdueCount})</div><div class="v late">₹ ${amount(s.totals.overdue)}</div></div>
    <div class="card"><div class="k">Not yet due</div><div class="v">₹ ${amount(s.totals.pending - s.totals.overdue)}</div></div>
  </div>
  <table>
    <thead><tr>
      <th>Bill No.</th><th>Bill Date</th><th>Due Date</th><th class="num">Bill Amt (₹)</th>
      <th class="num">Paid / Returned (₹)</th><th class="num">Pending (₹)</th><th class="num">Overdue</th>
    </tr></thead>
    <tbody>
      ${rows}${empty}
      <tr class="total"><td>Total</td><td></td><td></td><td></td><td></td><td class="num">${amount(s.totals.shown)}</td><td></td></tr>
    </tbody>
  </table>
</body></html>`;
}

export async function shareBillsPdf(statement) {
  await sharePdf(billsHtml(statement), `${statement.partyName} ${statement.title.toLowerCase()}`);
}
