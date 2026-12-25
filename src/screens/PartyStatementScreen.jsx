import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlatList, ScrollView, TouchableOpacity } from '../components/motion';
import DateField, { formatDate } from '../components/DateField';
import { dataStore } from '../app/utils/dataStore';
import { COLORS } from '../app/utils/theme';
import { inYear } from '../app/utils/periods';
import FinancialYearBar, { useFinancialYear } from '../components/FinancialYear';
import { balanceDate, isPastYear, yearLabel, yearRange } from '../lib/financialYear';
import { getSide, sameName, summarizeInvoices } from '../app/utils/invoiceHelpers';
import { overdueDaysFor, pendingBillsFor } from '../app/utils/pendingBills';
import { shareBillsPdf, shareStatementPdf } from '../lib/statementPdf';

const money = (n) => `₹ ${Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const drCr = (n) => (n > 0 ? 'Dr' : n < 0 ? 'Cr' : '');

const VOUCHER_LABELS = {
  SALES_INVOICE: 'Sales',
  PURCHASE_INVOICE: 'Purchase',
  SALES_RETURN: 'Sales Return',
  PURCHASE_RETURN: 'Purchase Return',
  RECEIPT: 'Receipt',
  PAYMENT: 'Payment',
  JOURNAL: 'Journal',
  CONTRA: 'Contra',
  EXPENSE: 'Expense',
  OPENING: 'Opening',
};
// dd/mm/yyyy -> Date at local midnight (null if unreadable)
const parseDmy = (text) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(text || '').trim());
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
};
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const labelOf = (type) => VOUCHER_LABELS[type] || String(type || '').replace(/_/g, ' ').toLowerCase();

// The floating filter button's choices: which voucher types each one shows, or (bills) a bill-wise view of
// the party's unpaid bills instead of the ledger
const FILTERS = [
  { key: 'all', label: 'All', types: null },
  { key: 'sales', label: 'Sales', types: ['SALES_INVOICE'] },
  { key: 'purchase', label: 'Purchase', types: ['PURCHASE_INVOICE'] },
  { key: 'return', label: 'Returns', types: ['SALES_RETURN', 'PURCHASE_RETURN'] },
  { key: 'pending', label: 'Pending Bills', types: null, bills: 'pending' },
  { key: 'overdue', label: 'Overdue Bills', types: null, bills: 'overdue' },
];

// A buyer's or seller's account statement: debit and credit for every transaction, with the running balance.
// party: { id, name, type: 'buyers' | 'sellers' }
export default function PartyStatementScreen({ party, onBack }) {
  const { year } = useFinancialYear();
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [filterKey, setFilterKey] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState('');
  // Everything the pending-bill view needs (balances come from invoices, payments, settlements and returns)
  const [billSource, setBillSource] = useState(null);
  // Pending Bills PDF options: which seller (for a buyer) / buyer (for a seller), and an invoice date range
  const [exportOpen, setExportOpen] = useState(false);
  const [otherKey, setOtherKey] = useState('all');
  const [fromDate, setFromDate] = useState(null);
  const [toDate, setToDate] = useState(null);

  useEffect(() => {
    let isCurrent = true;
    const store = party.type === 'sellers' ? dataStore.sellers : dataStore.buyers;
    (async () => {
      try {
        const data = await store.statement(party.id);
        if (isCurrent) setState({ loading: false, error: '', data });
      } catch (e) {
        console.error('load party statement', e);
        if (isCurrent) setState({ loading: false, error: e.message || String(e), data: null });
      }
    })();
    return () => { isCurrent = false; };
  }, [party.id, party.type]);

  useEffect(() => {
    let isCurrent = true;
    (async () => {
      const [invoices, payments, journals, transfers] = await Promise.all([
        dataStore.invoices.getAll(),
        dataStore.payments.getAll(),
        dataStore.journals.getAll(),
        dataStore.transfers.getAll(),
      ]);
      if (isCurrent) setBillSource({ invoices, payments, journals, transfers });
    })();
    return () => { isCurrent = false; };
  }, []);

  const filter = FILTERS.find((f) => f.key === filterKey) || FILTERS[0];
  const isFiltered = filter.key !== 'all';
  const billMode = Boolean(filter.bills);
  const term = search.trim().toLowerCase();

  // Unpaid bills, oldest first; the Overdue filter keeps only those past their due date
  const allBills = useMemo(() => {
    if (!billSource || !state.data) return [];
    return pendingBillsFor({ partyName: party.name, role: party.type, dueDays: state.data.dueDays || 0, ...billSource });
  }, [billSource, state.data, party.name, party.type]);
  const bills = useMemo(
    () => allBills.filter((b) => (filter.bills !== 'overdue' || b.isOverdue) && (!term || String(b.id).toLowerCase().includes(term))),
    [allBills, filter.bills, term],
  );
  // Unpaid Transfer Goods bills with this party, grouped by the other party (a seller's buyers / a buyer's sellers)
  // for the PDF's Pending Bills section
  const transferGroups = useMemo(() => {
    if (!billSource || !state.data) return [];
    const dueDays = state.data.dueDays || 0;
    const isSeller = party.type === 'sellers';
    const { invoices, payments, journals, transfers } = billSource;
    const groups = new Map();
    summarizeInvoices(invoices, payments, journals, transfers).forEach((inv) => {
      if (getSide(inv) !== 'transfer' || !sameName(isSeller ? inv.seller : inv.buyer, party.name)) return;
      if (term && !String(inv.id).toLowerCase().includes(term)) return;
      const balance = Number(isSeller ? inv.balanceOut : inv.balanceIn) || 0;
      if (balance <= 0) return; // settled: not a pending bill
      const other = (isSeller ? inv.buyer : inv.seller) || 'Unknown';
      const key = other.trim().toLowerCase();
      const group = groups.get(key) || {
        key,
        otherParty: other,
        paidLabel: isSeller ? 'Payment Paid' : 'Payment Received',
        rows: [],
        totals: { amount: 0, returned: 0, paid: 0, balance: 0 },
      };
      const row = {
        id: inv.id,
        date: inv.date,
        amount: Number(inv.gross) || 0,
        returned: Number(inv.returned) || 0,
        paid: Number(isSeller ? inv.paidOut : inv.paidIn) || 0,
        balance,
        overdueDays: overdueDaysFor(inv.date, dueDays),
      };
      group.rows.push(row);
      Object.keys(group.totals).forEach((k) => { group.totals[k] += row[k]; });
      groups.set(key, group);
    });
    return [...groups.values()].sort((a, b) => a.otherParty.localeCompare(b.otherParty));
  }, [billSource, state.data, party.type, party.name, term]);

  const billTotals = useMemo(() => ({
    pending: allBills.reduce((t, b) => t + b.balance, 0),
    overdue: allBills.filter((b) => b.isOverdue).reduce((t, b) => t + b.balance, 0),
    overdueCount: allBills.filter((b) => b.isOverdue).length,
    shown: bills.reduce((t, b) => t + b.balance, 0),
  }), [allBills, bills]);
  // The ledger for the chosen financial year. Everything before it is carried forward as the opening balance.
  const ledgerYear = useMemo(() => {
    const all = state.data?.entries || []; // oldest first, each with the balance after it
    const { from } = yearRange(year);
    const inside = all.filter((e) => inYear(e, year));
    const before = all.filter((e) => parseDmy(e.date) < from);
    const opening = before.length ? before[before.length - 1].balance : state.data?.opening || 0;
    return { entries: inside, opening, closing: inside.length ? inside[inside.length - 1].balance : opening };
  }, [state.data, year]);
  const entries = useMemo(() => {
    return ledgerYear.entries.filter((e) => {
      if (filter.types && !filter.types.includes(e.voucherType)) return false;
      // Invoice / return / payment number, the payment's bank reference or cheque number, the invoices a
      // payment settled (so an invoice number also finds its payments), or the narration
      return !term || `${e.voucherNo} ${e.reference} ${e.settles.join(' ')} ${e.narration}`.toLowerCase().includes(term);
    });
  }, [ledgerYear, filter, term]);
  // Showing only some entries: the running balance and opening row would be misleading
  const narrowed = Boolean(filter.types || term);
  const totalsSuffix = filter.types ? ` (${filter.label})` : term ? ' (matching)' : '';
  const totals = useMemo(
    () => entries.reduce((t, e) => ({ debit: t.debit + e.debit, credit: t.credit + e.credit }), { debit: 0, credit: 0 }),
    [entries],
  );

  const [exporting, setExporting] = useState(false);
  const otherRole = party.type === 'sellers' ? 'Buyer' : 'Seller';
  const dateError = fromDate && toDate && startOfDay(fromDate) > startOfDay(toDate)
    ? 'The From date must be on or before the To date'
    : '';

  // A chosen seller / buyer that the search no longer matches falls back to all of them
  const activeOther = transferGroups.some((g) => g.key === otherKey) ? otherKey : 'all';
  // The Pending Bills PDF's groups after the export sheet's party and date filters (totals recomputed)
  const exportGroups = useMemo(() => {
    const from = fromDate ? startOfDay(fromDate).getTime() : null;
    const to = toDate ? startOfDay(toDate).getTime() : null;
    return transferGroups
      .filter((g) => activeOther === 'all' || g.key === activeOther)
      .map((g) => {
        const rows = g.rows.filter((r) => {
          if (from == null && to == null) return true;
          const d = parseDmy(r.date);
          if (!d) return false;
          const t = d.getTime();
          return (from == null || t >= from) && (to == null || t <= to);
        });
        const totals = { amount: 0, returned: 0, paid: 0, balance: 0 };
        rows.forEach((r) => Object.keys(totals).forEach((k) => { totals[k] += r[k]; }));
        return { ...g, rows, totals };
      })
      .filter((g) => g.rows.length);
  }, [transferGroups, activeOther, fromDate, toDate]);
  const exportCount = exportGroups.reduce((n, g) => n + g.rows.length, 0);
  const exportPending = exportGroups.reduce((t, g) => t + g.totals.balance, 0);

  // The bill-wise views export straight away; the ledger view opens the Pending Bills export sheet
  const handleExportPress = () => {
    if (billMode) runExport();
    else setExportOpen(true);
  };

  const confirmExport = () => {
    if (dateError) return;
    setExportOpen(false);
    // Let the sheet close before the share sheet opens (iOS can't present over a closing modal)
    setTimeout(runExport, 400);
  };

  const runExport = async () => {
    if (!state.data || exporting) return;
    if (!billSource) return;
    setExporting(true);
    try {
      const profile = await dataStore.profile.get();
      const notes = [];
      if (filter.types) notes.push(`Showing ${filter.label} only`);
      if (search.trim()) notes.push(`Matching "${search.trim()}"`);
      if (billMode) {
        // Bill-wise: one row per unpaid bill with its due date and overdue days
        await shareBillsPdf({
          partyName: party.name,
          partyRole: party.type === 'sellers' ? 'Seller' : 'Buyer',
          businessName: profile?.businessName || '',
          title: filter.bills === 'overdue' ? 'Overdue Bills' : 'Pending Bills',
          dueDays: state.data.dueDays || 0,
          bills,
          totals: billTotals,
          filterNote: notes.join(' · '),
        });
        return;
      }
      // Pending Bills only: the party's unpaid Transfer Goods bills, grouped by the other party
      const pdfNotes = [];
      const chosen = transferGroups.find((g) => g.key === activeOther);
      if (chosen) pdfNotes.push(`${otherRole}: ${chosen.otherParty}`);
      if (fromDate && toDate) pdfNotes.push(`Invoice date ${formatDate(fromDate)} to ${formatDate(toDate)}`);
      else if (fromDate) pdfNotes.push(`Invoice date from ${formatDate(fromDate)}`);
      else if (toDate) pdfNotes.push(`Invoice date up to ${formatDate(toDate)}`);
      if (search.trim()) pdfNotes.push(`Matching "${search.trim()}"`);
      await shareStatementPdf({
        partyName: party.name,
        partyRole: party.type === 'sellers' ? 'Seller' : 'Buyer',
        businessName: profile?.businessName || '',
        filterNote: pdfNotes.join(' · '),
        transferGroups: exportGroups,
      });
    } catch (e) {
      console.error('export statement pdf', e);
      Alert.alert('Could not export PDF', e.message || String(e));
    } finally {
      setExporting(false);
    }
  };

  const { closing, opening } = ledgerYear;

  let emptyText = `No transactions found · ${yearLabel(year)}`;
  if (state.error) emptyText = `Could not load the statement: ${state.error}`;
  else if (billMode && !billSource) emptyText = 'Loading bills…';
  else if (billMode && term) emptyText = `No ${filter.label.toLowerCase()} match "${search.trim()}"`;
  else if (billMode) emptyText = filter.bills === 'overdue' ? 'No overdue bills 🎉' : 'No pending bills — all settled';
  else if (search.trim()) emptyText = `No entry matches "${search.trim()}"${filter.types ? ` in ${filter.label}` : ''}`;
  else if (filter.types) emptyText = `No ${filter.label.toLowerCase()} entries`;

  const billHeader = (
    <View>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>{party.type === 'sellers' ? 'You still owe' : 'Still to collect'}</Text>
        <Text style={[styles.summaryValue, party.type === 'sellers' ? styles.crText : styles.drText]}>{money(billTotals.pending)}</Text>
        <Text style={styles.summaryHint}>
          {allBills.length} pending bill{allBills.length === 1 ? '' : 's'} · Due {state.data?.dueDays || 0} days after the bill date
        </Text>
        <View style={styles.totalsRow}>
          <View style={styles.totalCell}>
            <Text style={styles.totalLabel}>Overdue ({billTotals.overdueCount})</Text>
            <Text style={[styles.totalValue, styles.crText]}>{money(billTotals.overdue)}</Text>
          </View>
          <View style={styles.totalCell}>
            <Text style={styles.totalLabel}>Not yet due</Text>
            <Text style={[styles.totalValue, styles.navyText]}>{money(billTotals.pending - billTotals.overdue)}</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.activeFilter} onPress={() => setFilterKey('all')}>
        <Text style={styles.activeFilterText}>Showing {filter.label}  ✕</Text>
      </TouchableOpacity>

      <View style={styles.tableHead}>
        <Text style={[styles.headText, styles.colDesc]}>Bill / Due date</Text>
        <Text style={[styles.headText, styles.colAmt]}>Bill amount</Text>
        <Text style={[styles.headText, styles.colAmt]}>Pending</Text>
      </View>
    </View>
  );

  const header = (
    <View>
      <FinancialYearBar style={styles.yearBar} />
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Closing balance{isPastYear(year) ? ` as on ${formatDate(balanceDate(year))}` : ''}</Text>
        <Text style={[styles.summaryValue, closing > 0 ? styles.drText : closing < 0 ? styles.crText : null]}>
          {money(closing)} {drCr(closing)}
        </Text>
        <Text style={styles.summaryHint}>
          {closing > 0
            ? `${party.name} owes you`
            : closing < 0
              ? `You owe ${party.name}`
              : 'Settled'}
          {state.data?.dueDays ? ` · Bills due in ${state.data.dueDays} days` : ''}
        </Text>
        <View style={styles.totalsRow}>
          <View style={styles.totalCell}>
            <Text style={styles.totalLabel}>Debit{totalsSuffix}</Text>
            <Text style={[styles.totalValue, styles.drText]}>{money(totals.debit)}</Text>
          </View>
          <View style={styles.totalCell}>
            <Text style={styles.totalLabel}>Credit{totalsSuffix}</Text>
            <Text style={[styles.totalValue, styles.crText]}>{money(totals.credit)}</Text>
          </View>
        </View>
      </View>

      {filter.types ? (
        <TouchableOpacity style={styles.activeFilter} onPress={() => setFilterKey('all')}>
          <Text style={styles.activeFilterText}>Showing {filter.label} only  ✕</Text>
        </TouchableOpacity>
      ) : null}

    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onBack} style={styles.backButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>{party.name}</Text>
          <Text style={styles.headerSub}>{party.type === 'sellers' ? 'Seller' : 'Buyer'} statement</Text>
        </View>
        <TouchableOpacity
          onPress={handleExportPress}
          style={styles.exportButton}
          disabled={!state.data || exporting || !billSource}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          {exporting ? (
            <ActivityIndicator size="small" color={COLORS.navy} />
          ) : (
            <Text style={[styles.exportText, !state.data || !billSource ? styles.exportTextDisabled : null]}>PDF ⤓</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder={billMode ? 'Search bill number' : 'Invoice, return or payment ref no.'}
          placeholderTextColor={COLORS.lightGray}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {state.loading ? (
        <Text style={styles.emptyText}>Loading…</Text>
      ) : billMode ? (
        <FlatList
          data={bills}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={billHeader}
          renderItem={({ item }) => (
            <View style={styles.entryRow}>
              <View style={styles.colDesc}>
                <Text style={styles.entryType}>{item.id}</Text>
                <Text style={styles.entryDate}>Bill {item.date} · Due {item.dueDate}</Text>
                {item.isOverdue ? (
                  <Text style={styles.overdueBadge}>Overdue {item.overdueDays} day{item.overdueDays === 1 ? '' : 's'}</Text>
                ) : (
                  <Text style={styles.dueBadge}>Not yet due</Text>
                )}
                {item.settled > 0 ? <Text style={styles.entryNote}>Paid / returned {money(item.settled)}</Text> : null}
              </View>
              <Text style={[styles.amtText, styles.colAmt, styles.navyText]}>{money(item.amount)}</Text>
              <Text style={[styles.amtText, styles.colAmt, item.isOverdue ? styles.crText : styles.navyText]}>{money(item.balance)}</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>{emptyText}</Text>}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
          {header}
          {entries.length === 0 && (narrowed || opening === 0) ? (
            <Text style={styles.emptyText}>{emptyText}</Text>
          ) : (
            // Ledger account: Date | Particulars | Vch Type | Vch No. | Debit | Credit | Balance (scrolls sideways)
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View>
                <View style={styles.tableHead}>
                  <Text style={[styles.headText, styles.cDate]}>Date</Text>
                  <Text style={[styles.headText, styles.cPart]}>Particulars</Text>
                  <Text style={[styles.headText, styles.cType]}>Vch Type</Text>
                  <Text style={[styles.headText, styles.cNo]}>Vch No.</Text>
                  <Text style={[styles.headText, styles.cAmt]}>Debit</Text>
                  <Text style={[styles.headText, styles.cAmt]}>Credit</Text>
                  <Text style={[styles.headText, styles.cBal]}>Balance</Text>
                </View>
                {!narrowed && opening !== 0 ? (
                  <View style={styles.entryRow}>
                    <Text style={[styles.cellText, styles.cDate]} />
                    <Text style={[styles.entryType, styles.cPart]}>Opening Balance</Text>
                    <Text style={styles.cType} />
                    <Text style={styles.cNo} />
                    <Text style={[styles.amtText, styles.cAmt, styles.drText]}>{opening > 0 ? money(opening) : ''}</Text>
                    <Text style={[styles.amtText, styles.cAmt, styles.crText]}>{opening < 0 ? money(opening) : ''}</Text>
                    <Text style={[styles.amtText, styles.cBal]}>{money(opening)} {drCr(opening)}</Text>
                  </View>
                ) : null}
                {entries.map((item) => (
                  <View key={String(item.id)} style={styles.entryRow}>
                    <Text style={[styles.cellText, styles.cDate]}>{item.date}</Text>
                    <View style={styles.cPart}>
                      <Text style={styles.entryType}>{item.debit ? 'To' : 'By'} {item.account || labelOf(item.voucherType)}</Text>
                      {item.reference ? <Text style={styles.entryNote}>Ref: {item.reference}</Text> : null}
                      {item.settles.length ? <Text style={styles.entryNote}>Against: {item.settles.join(', ')}</Text> : null}
                      {item.narration ? <Text style={styles.entryNote} numberOfLines={2}>{item.narration}</Text> : null}
                    </View>
                    <Text style={[styles.cellText, styles.cType]}>{labelOf(item.voucherType)}</Text>
                    <Text style={[styles.cellText, styles.cNo]}>{item.voucherNo}</Text>
                    <Text style={[styles.amtText, styles.cAmt, styles.drText]}>{item.debit ? money(item.debit) : ''}</Text>
                    <Text style={[styles.amtText, styles.cAmt, styles.crText]}>{item.credit ? money(item.credit) : ''}</Text>
                    <Text style={[styles.amtText, styles.cBal]}>{money(item.balance)} {drCr(item.balance)}</Text>
                  </View>
                ))}
                <View style={[styles.entryRow, styles.totalRow]}>
                  <Text style={styles.cDate} />
                  <Text style={[styles.entryType, styles.cPart]}>Total</Text>
                  <Text style={styles.cType} />
                  <Text style={styles.cNo} />
                  <Text style={[styles.amtText, styles.cAmt, styles.drText]}>{money(totals.debit)}</Text>
                  <Text style={[styles.amtText, styles.cAmt, styles.crText]}>{money(totals.credit)}</Text>
                  <Text style={[styles.amtText, styles.cBal]}>{money(closing)} {drCr(closing)}</Text>
                </View>
              </View>
            </ScrollView>
          )}
        </ScrollView>
      )}

      {/* Floating filter button */}
      <TouchableOpacity style={styles.fab} activeOpacity={0.85} onPress={() => setFilterOpen(true)}>
        <Text style={styles.fabText}>{isFiltered ? filter.label : 'Filter'}  ▾</Text>
      </TouchableOpacity>

      <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setFilterOpen(false)}>
          <Pressable style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Show transactions</Text>
            {FILTERS.map((f) => (
              <TouchableOpacity
                key={f.key}
                style={styles.modalItem}
                onPress={() => { setFilterKey(f.key); setFilterOpen(false); }}
              >
                <Text style={[styles.modalItemText, f.key === filterKey ? styles.modalItemActive : null]}>{f.label}</Text>
                {f.key === filterKey ? <Text style={styles.modalCheck}>✓</Text> : null}
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Pending Bills PDF: pick the seller (buyer) and an invoice date range, then export */}
      <Modal visible={exportOpen} transparent animationType="slide" onRequestClose={() => setExportOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setExportOpen(false)}>
          <Pressable style={[styles.modalSheet, styles.exportSheet]}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Export Pending Bills</Text>

              <Text style={styles.sheetLabel}>{otherRole}</Text>
              {transferGroups.length === 0 ? (
                <Text style={styles.sheetHint}>No pending Transfer Goods bills with {party.name}</Text>
              ) : (
                <View style={styles.chipWrap}>
                  {[{ key: 'all', otherParty: `All ${otherRole.toLowerCase()}s` }, ...transferGroups].map((g) => {
                    const selected = activeOther === g.key;
                    return (
                      <TouchableOpacity
                        key={g.key}
                        style={[styles.chip, selected ? styles.chipSelected : null]}
                        onPress={() => setOtherKey(g.key)}
                      >
                        <Text style={[styles.chipText, selected ? styles.chipTextSelected : null]}>{g.otherParty}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <View style={styles.sheetLabelRow}>
                <Text style={styles.sheetLabel}>Invoice date</Text>
                {fromDate || toDate ? (
                  <TouchableOpacity onPress={() => { setFromDate(null); setToDate(null); }}>
                    <Text style={styles.clearDates}>Clear dates</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <Text style={styles.dateCaption}>From</Text>
              <DateField value={fromDate} onChange={setFromDate} placeholder="Any start date" maximumDate={toDate || undefined} />
              <Text style={[styles.dateCaption, styles.dateCaptionSpacing]}>To</Text>
              <DateField value={toDate} onChange={setToDate} placeholder="Any end date" minimumDate={fromDate || undefined} />
              {dateError ? <Text style={styles.dateError}>{dateError}</Text> : null}

              <Text style={styles.sheetHint}>
                {exportCount} bill{exportCount === 1 ? '' : 's'} · {money(exportPending)} pending
              </Text>
              <TouchableOpacity
                style={[styles.exportConfirm, dateError ? styles.exportConfirmDisabled : null]}
                onPress={confirmExport}
                disabled={Boolean(dateError)}
              >
                <Text style={styles.exportConfirmText}>Export PDF</Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.white },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backArrow: { fontSize: 22, color: COLORS.navy },
  exportButton: { minWidth: 40, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  exportText: { fontSize: 14, fontWeight: '700', color: COLORS.blue },
  exportTextDisabled: { color: COLORS.lightGray },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  headerSub: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.navy, paddingVertical: 0 },
  clearText: { fontSize: 14, color: COLORS.lightGray, marginLeft: 8 },
  listContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 100 },
  yearBar: { paddingHorizontal: 0, paddingTop: 0 },
  summaryCard: { backgroundColor: COLORS.bg, borderRadius: 14, padding: 16, marginBottom: 14 },
  summaryLabel: { fontSize: 12, color: COLORS.gray, fontWeight: '600' },
  summaryValue: { fontSize: 22, fontWeight: '700', color: COLORS.navy, marginTop: 4 },
  summaryHint: { fontSize: 12, color: COLORS.gray, marginTop: 4 },
  totalsRow: { flexDirection: 'row', marginTop: 14, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12 },
  totalCell: { flex: 1 },
  totalLabel: { fontSize: 11, color: COLORS.gray, fontWeight: '600' },
  totalValue: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  activeFilter: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 10,
  },
  activeFilterText: { fontSize: 12, color: COLORS.blue, fontWeight: '600' },
  tableHead: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headText: { fontSize: 11, color: COLORS.gray, fontWeight: '700' },
  colDesc: { flex: 1, paddingRight: 8 },
  cDate: { width: 84, paddingRight: 6 },
  cPart: { width: 170, paddingRight: 8 },
  cType: { width: 100, paddingRight: 6 },
  cNo: { width: 96, paddingRight: 6 },
  cAmt: { width: 100, textAlign: 'right', paddingRight: 6 },
  cBal: { width: 120, textAlign: 'right' },
  cellText: { fontSize: 12, color: COLORS.navy },
  totalRow: { backgroundColor: COLORS.bg, borderBottomWidth: 0 },
  colAmt: { width: 92, textAlign: 'right' },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  entryType: { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  entryDate: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  entryNote: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  entryBalance: { fontSize: 11, color: COLORS.lightGray, marginTop: 4 },
  amtText: { fontSize: 13, fontWeight: '600' },
  drText: { color: COLORS.green },
  crText: { color: COLORS.red },
  navyText: { color: COLORS.navy },
  overdueBadge: {
    alignSelf: 'flex-start', marginTop: 4, fontSize: 11, fontWeight: '700', color: COLORS.red,
    backgroundColor: '#FDECEC', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden',
  },
  dueBadge: {
    alignSelf: 'flex-start', marginTop: 4, fontSize: 11, fontWeight: '700', color: COLORS.green,
    backgroundColor: COLORS.greenBg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden',
  },
  emptyText: { textAlign: 'center', color: COLORS.gray, marginTop: 40, paddingHorizontal: 20 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    backgroundColor: COLORS.navy,
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 8 },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalItemText: { fontSize: 15, color: COLORS.navy },
  modalItemActive: { fontWeight: '700', color: COLORS.blue },
  modalCheck: { fontSize: 15, color: COLORS.blue, fontWeight: '700' },
  exportSheet: { maxHeight: '88%' },
  sheetLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetLabel: { fontSize: 13, fontWeight: '700', color: COLORS.navy, marginTop: 14, marginBottom: 8 },
  sheetHint: { fontSize: 12, color: COLORS.gray, marginTop: 14 },
  clearDates: { fontSize: 12, color: COLORS.blue, fontWeight: '600', marginTop: 14, marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  chipSelected: { backgroundColor: '#EEF2FF', borderColor: COLORS.blue },
  chipText: { fontSize: 13, color: COLORS.navy },
  chipTextSelected: { color: COLORS.blue, fontWeight: '700' },
  dateCaption: { fontSize: 12, color: COLORS.gray, marginBottom: 6 },
  dateCaptionSpacing: { marginTop: 10 },
  dateError: { fontSize: 12, color: COLORS.red, marginTop: 8 },
  exportConfirm: { backgroundColor: COLORS.navy, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  exportConfirmDisabled: { opacity: 0.5 },
  exportConfirmText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
});
