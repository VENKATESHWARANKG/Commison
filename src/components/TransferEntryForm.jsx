import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { TouchableOpacity } from './motion';
import { COLORS } from '../app/utils/theme';
import { validateRequired, validateAmount } from '../app/utils/validators';
import { dataStore } from '../app/utils/dataStore';
import { summarizeInvoices, getSide, nextDocNumber, sameName } from '../app/utils/invoiceHelpers';
import DateField, { formatDate } from './DateField';
import DropdownField from './DropdownField';
import RadioGroup from './RadioGroup';

const round2 = (n) => Math.round(n * 100) / 100;
const money = (n) => `₹ ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// Transfer Goods Return: goods the buyer sends back to the seller. It is an entry AGAINST EXISTING Transfer Goods
// invoices (Transfer Goods itself creates a normal invoice) — it creates no invoice of its own.
export default function TransferEntryForm({ onSave, applyAgainst = 'single' }) {
  const word = 'Transfer Goods Return';
  const dateWord = 'Return Date';
  const prefix = 'TRR';
  const entryType = 'transfer-return';

  const [refNumber, setRefNumber] = useState('');
  const [refEdited, setRefEdited] = useState(false);
  const [seller, setSeller] = useState('');
  const [buyer, setBuyer] = useState('');
  const [invoiceMode, setInvoiceMode] = useState(applyAgainst); // 'single' | 'multiple'
  const [selectedInvoice, setSelectedInvoice] = useState('');
  const [amount, setAmount] = useState('');
  const [allocations, setAllocations] = useState({}); // multiple: { [invoiceId]: 'amountString' }
  const [allocationDates, setAllocationDates] = useState({}); // multiple: { [invoiceId]: Date }
  const [date, setDate] = useState(new Date());
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [data, setData] = useState({ buyerNames: [], sellerNames: [], invoices: [], payments: [], journals: [], transfers: [] });

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const [buyers, sellers, invoices, payments, journals, transfers] = await Promise.all([
        dataStore.buyers.getAll(),
        dataStore.sellers.getAll(),
        dataStore.invoices.getAll(),
        dataStore.payments.getAll(),
        dataStore.journals.getAll(),
        dataStore.transfers.getAll(),
      ]);
      if (!isMounted) return;
      setData({
        buyerNames: buyers.map((b) => b.name),
        sellerNames: sellers.map((s) => s.name),
        invoices,
        payments,
        journals,
        transfers,
      });
    })();
    return () => { isMounted = false; };
  }, []);

  // Suggested reference number (TRR-1001, TRR-1002, ...) unless the person typed their own
  useEffect(() => {
    if (!refEdited) setRefNumber(nextDocNumber(data.transfers, prefix, 1001));
  }, [data.transfers, refEdited, prefix]);

  const summaries = useMemo(
    () => summarizeInvoices(data.invoices, data.payments, data.journals, data.transfers),
    [data]
  );

  // The Transfer Goods invoices between this seller and buyer that still have goods that can come back
  // (invoice total less anything already returned against it).
  const candidates = useMemo(() => {
    const sel = seller.trim();
    const buy = buyer.trim();
    if (!sel || !buy) return [];
    return summaries.flatMap((inv) => {
      if (getSide(inv) !== 'transfer') return [];
      if (!sameName(inv.seller, sel) || !sameName(inv.buyer, buy)) return [];
      const available = Math.max(round2(inv.gross - inv.returned), 0);
      if (!(available > 0)) return [];
      return [{
        id: inv.id,
        balance: available,
        detail: `${inv.date || ''} · Invoice ${money(inv.gross)} · Can return ${money(available)}`,
      }];
    });
  }, [summaries, seller, buyer]);

  const selectedIds = Object.keys(allocations);
  const allocatedTotal = useMemo(
    () => Object.values(allocations).reduce((sum, v) => sum + (parseFloat(v) || 0), 0),
    [allocations]
  );

  const clearError = (field) => setErrors((e) => ({ ...e, [field]: '' }));
  const resetSelection = () => {
    setSelectedInvoice('');
    setAllocations({});
    setAllocationDates({});
    setAmount('');
  };

  // Ticking an invoice defaults its amount to everything available; edit it down for a part.
  const toggleInvoice = (inv) => {
    const isOn = allocations[inv.id] !== undefined;
    setAllocationDates((prev) => {
      const next = { ...prev };
      if (isOn) {
        delete next[inv.id];
      } else {
        const used = Object.values(next);
        next[inv.id] = used.length ? used[used.length - 1] : new Date();
      }
      return next;
    });
    setAllocations((prev) => {
      const next = { ...prev };
      if (next[inv.id] !== undefined) delete next[inv.id];
      else next[inv.id] = String(inv.balance);
      return next;
    });
    clearError('invoices');
    clearError('allocations');
  };

  const validate = () => {
    const next = {};
    const ref = refNumber.trim();
    if (!ref) next.refNumber = 'Reference number is required';
    else if (data.transfers.some((x) => sameName(x.id, ref))) next.refNumber = 'This reference number is already used';

    next.seller = validateRequired(seller, 'Seller');
    next.buyer = validateRequired(buyer, 'Buyer');
    if (!next.seller && !next.buyer && sameName(seller, buyer)) next.buyer = 'Buyer and seller must be different';

    next.date = invoiceMode === 'single' ? (date ? '' : 'Date is required') : '';

    if (invoiceMode === 'single') {
      const chosen = candidates.find((i) => i.id === selectedInvoice);
      if (!chosen) {
        next.invoices = 'Select an invoice';
      } else {
        next.amount = validateAmount(amount);
        if (!next.amount && Number(amount) > chosen.balance) {
          next.amount = `More than the ${money(chosen.balance)} that can be returned on this invoice`;
        }
      }
    } else {
      const chosen = candidates.filter((inv) => allocations[inv.id] !== undefined);
      if (chosen.length === 0) {
        next.invoices = 'Select at least one invoice';
      } else {
        const over = chosen.find((inv) => Number(allocations[inv.id]) <= 0 || Number(allocations[inv.id]) > inv.balance);
        if (over) next.allocations = `Amount for ${over.id} must be between ₹1 and ${money(over.balance)}`;
        else {
          const noDate = chosen.find((inv) => !allocationDates[inv.id]);
          if (noDate) next.allocations = `Choose a date for ${noDate.id}`;
        }
      }
    }

    setErrors(next);
    return Object.values(next).every((v) => !v);
  };

  const handleSave = () => {
    if (!validate()) return;

    // Each record needs its own reference number: the first uses the one shown, any others follow the series.
    const used = [...data.transfers, { id: refNumber.trim() }];
    let first = true;
    const nextId = () => {
      if (first) { first = false; return refNumber.trim(); }
      const id = nextDocNumber(used, prefix, 1001);
      used.push({ id });
      return id;
    };
    const base = { entryType, voucherType: word, seller: seller.trim(), buyer: buyer.trim(), notes: notes.trim() };

    if (invoiceMode === 'single') {
      if (onSave) {
        onSave([{ ...base, id: nextId(), invoices: [{ id: selectedInvoice, amount: Number(amount) }], amount: Number(amount), date: formatDate(date) }]);
      }
      return;
    }

    // Invoices on the same date stay together in one entry; different dates become separate entries.
    const groups = {};
    candidates
      .filter((inv) => allocations[inv.id] !== undefined)
      .forEach((inv) => {
        const dateText = formatDate(allocationDates[inv.id] || new Date());
        if (!groups[dateText]) groups[dateText] = [];
        groups[dateText].push({ id: inv.id, amount: Number(allocations[inv.id]) });
      });
    const records = Object.keys(groups).map((dateText) => ({
      ...base,
      id: nextId(),
      invoices: groups[dateText],
      amount: round2(groups[dateText].reduce((s, i) => s + i.amount, 0)),
      date: dateText,
    }));
    if (onSave) onSave(records);
  };

  const hasParties = seller.trim() && buyer.trim();

  return (
    <View>
      <Text style={styles.hintText}>
        Pick the Transfer Goods invoice(s) and how much of the goods came back.
      </Text>

      {/* Reference number */}
      <View style={[styles.labelRow, styles.labelSpacing]}>
        <Text style={styles.label}>Reference Number</Text>
        {refEdited ? (
          <TouchableOpacity onPress={() => setRefEdited(false)}>
            <Text style={styles.linkText}>Use suggested</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={[styles.inputRow, errors.refNumber ? styles.inputRowError : null]}>
        <TextInput
          style={styles.input}
          placeholder={`e.g. ${prefix}-1001`}
          placeholderTextColor={COLORS.lightGray}
          autoCapitalize="characters"
          value={refNumber}
          onChangeText={(t) => { setRefNumber(t); setRefEdited(true); clearError('refNumber'); }}
        />
      </View>
      {errors.refNumber ? <Text style={styles.errorText}>{errors.refNumber}</Text> : null}

      {/* Seller / buyer */}
      <Text style={[styles.label, styles.labelSpacing]}>Returned To (Seller)</Text>
      <DropdownField
        value={seller}
        options={data.sellerNames}
        allowCustom
        title="Select Seller"
        placeholder="Select or search a seller"
        error={errors.seller}
        onSelect={(v) => { setSeller(v); resetSelection(); clearError('seller'); }}
      />
      {errors.seller ? <Text style={styles.errorText}>{errors.seller}</Text> : null}

      <Text style={[styles.label, styles.labelSpacing]}>Returned By (Buyer)</Text>
      <DropdownField
        value={buyer}
        options={data.buyerNames}
        allowCustom
        title="Select Buyer"
        placeholder="Select or search a buyer"
        error={errors.buyer}
        onSelect={(v) => { setBuyer(v); resetSelection(); clearError('buyer'); }}
      />
      {errors.buyer ? <Text style={styles.errorText}>{errors.buyer}</Text> : null}

      {/* Against existing invoices */}
      <Text style={[styles.label, styles.labelSpacing]}>Apply Against</Text>
      <RadioGroup
        value={invoiceMode}
        options={[{ value: 'single', label: 'Single Invoice' }, { value: 'multiple', label: 'Multiple Invoices' }]}
        onChange={(v) => {
          if (v === 'single') { setInvoiceMode('single'); setAllocations({}); setAllocationDates({}); setAmount(''); }
          else { setInvoiceMode('multiple'); setSelectedInvoice(''); setAmount(''); }
        }}
      />

      {!hasParties ? (
        <Text style={styles.hintText}>Select the seller and the buyer above to see their Transfer Goods invoices</Text>
      ) : candidates.length === 0 ? (
        <Text style={styles.hintText}>
          No Transfer Goods invoices with goods left to return between this seller and buyer
        </Text>
      ) : invoiceMode === 'single' ? (
        <View style={styles.invoiceList}>
          {candidates.map((inv) => (
            <TouchableOpacity
              key={inv.id}
              style={[styles.invoiceOption, selectedInvoice === inv.id ? styles.invoiceOptionSelected : null]}
              onPress={() => { setSelectedInvoice(inv.id); setAmount(String(inv.balance)); clearError('invoices'); }}
            >
              <View style={styles.invoiceTopRow}>
                <View style={styles.radioOuter}>{selectedInvoice === inv.id ? <View style={styles.radioInner} /> : null}</View>
                <Text style={styles.invoiceIdText}>{inv.id}</Text>
                <Text style={styles.invoiceBalanceText}>{money(inv.balance)}</Text>
              </View>
              <Text style={styles.invoiceDetailText}>{inv.detail}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <View style={styles.invoiceList}>
          {candidates.map((inv) => {
            const isSelected = allocations[inv.id] !== undefined;
            const allocValue = allocations[inv.id] || '';
            const allocNum = Number(allocValue) || 0;
            const isFull = isSelected && allocNum === inv.balance;
            const isOver = isSelected && allocNum > inv.balance;
            return (
              <View key={inv.id} style={[styles.invoiceOption, isSelected ? styles.invoiceOptionSelected : null]}>
                <TouchableOpacity style={styles.invoiceTopRow} onPress={() => toggleInvoice(inv)} activeOpacity={0.7}>
                  <View style={[styles.checkboxOuter, isSelected ? styles.checkboxOuterChecked : null]}>
                    {isSelected ? <Text style={styles.checkmark}>✓</Text> : null}
                  </View>
                  <Text style={styles.invoiceIdText}>{inv.id}</Text>
                  <Text style={styles.invoiceBalanceText}>{money(inv.balance)}</Text>
                </TouchableOpacity>
                <Text style={styles.invoiceDetailText}>{inv.detail}</Text>

                {isSelected ? (
                  <>
                    <View style={styles.allocationRow}>
                      <Text style={styles.allocationLabel}>Amount</Text>
                      <View style={[styles.allocationInputWrap, isOver ? styles.inputRowError : null]}>
                        <Text style={styles.rupeeSign}>₹</Text>
                        <TextInput
                          style={styles.allocationInput}
                          keyboardType="decimal-pad"
                          value={allocValue}
                          onChangeText={(t) => { setAllocations((p) => ({ ...p, [inv.id]: t.replace(/[^0-9.]/g, '') })); clearError('allocations'); }}
                        />
                      </View>
                      <View style={[styles.statusPill, isFull ? styles.statusPillFull : styles.statusPillPartial]}>
                        <Text style={[styles.statusPillText, isFull ? styles.statusPillTextFull : styles.statusPillTextPartial]}>
                          {isFull ? 'Full' : 'Partial'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.allocationDateWrap}>
                      <Text style={styles.allocationDateLabel}>{dateWord}</Text>
                      <DateField
                        value={allocationDates[inv.id]}
                        onChange={(d) => { setAllocationDates((p) => ({ ...p, [inv.id]: d })); clearError('allocations'); }}
                        placeholder="Select date"
                        maximumDate={new Date()}
                      />
                    </View>
                  </>
                ) : null}
              </View>
            );
          })}
          {selectedIds.length > 0 ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Returned</Text>
              <Text style={styles.totalValue}>{money(allocatedTotal)}</Text>
            </View>
          ) : null}
          {errors.allocations ? <Text style={styles.errorText}>{errors.allocations}</Text> : null}
        </View>
      )}
      {errors.invoices ? <Text style={styles.errorText}>{errors.invoices}</Text> : null}

      {invoiceMode === 'single' ? (
        <>
          <Text style={[styles.label, styles.labelSpacing]}>Amount (₹)</Text>
          <View style={[styles.inputRow, errors.amount ? styles.inputRowError : null]}>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={(t) => { setAmount(t.replace(/[^0-9.]/g, '')); clearError('amount'); }}
            />
          </View>
          {errors.amount ? <Text style={styles.errorText}>{errors.amount}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>{dateWord}</Text>
          <DateField
            value={date}
            onChange={(d) => { setDate(d); clearError('date'); }}
            placeholder="Select date"
            error={errors.date}
            maximumDate={new Date()}
          />
          {errors.date ? <Text style={styles.errorText}>{errors.date}</Text> : null}
        </>
      ) : null}

      <Text style={[styles.label, styles.labelSpacing]}>Notes (optional)</Text>
      <View style={[styles.inputRow, styles.textArea]}>
        <TextInput
          style={[styles.input, styles.textAreaInput]}
          placeholder="Vehicle, LR number, remarks…"
          placeholderTextColor={COLORS.lightGray}
          value={notes}
          onChangeText={setNotes}
          multiline
        />
      </View>

      <TouchableOpacity style={styles.saveButton} activeOpacity={0.85} onPress={handleSave}>
        <Text style={styles.saveText}>Save {word}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginBottom: 8 },
  labelSpacing: { marginTop: 16 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkText: { fontSize: 12, fontWeight: '600', color: COLORS.blue, marginBottom: 8 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
  },
  inputRowError: { borderColor: COLORS.red },
  input: { flex: 1, fontSize: 15, color: COLORS.navy },
  textArea: { height: 90, alignItems: 'flex-start', paddingTop: 12 },
  textAreaInput: { height: '100%', textAlignVertical: 'top' },
  errorText: { fontSize: 12, color: COLORS.red, marginTop: 6 },
  hintText: { fontSize: 12, color: COLORS.gray, fontStyle: 'italic', marginTop: 10 },
  invoiceList: { marginTop: 10 },
  invoiceOption: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, marginBottom: 8 },
  invoiceOptionSelected: { borderColor: COLORS.blue, backgroundColor: '#EEF2FF' },
  invoiceTopRow: { flexDirection: 'row', alignItems: 'center' },
  invoiceIdText: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.navy },
  invoiceBalanceText: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  invoiceDetailText: { fontSize: 11, color: COLORS.gray, marginTop: 6, marginLeft: 32 },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.blue },
  checkboxOuter: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxOuterChecked: { backgroundColor: COLORS.blue },
  checkmark: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  allocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  allocationLabel: { fontSize: 12, color: COLORS.gray, fontWeight: '600', marginRight: 10 },
  allocationInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
    backgroundColor: COLORS.white,
  },
  rupeeSign: { fontSize: 13, color: COLORS.navy, marginRight: 4 },
  allocationInput: { flex: 1, fontSize: 13, color: COLORS.navy, padding: 0 },
  statusPill: { marginLeft: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  statusPillFull: { backgroundColor: COLORS.greenBg },
  statusPillPartial: { backgroundColor: COLORS.orangeBg },
  statusPillText: { fontSize: 10.5, fontWeight: '700' },
  statusPillTextFull: { color: COLORS.green },
  statusPillTextPartial: { color: COLORS.orange },
  allocationDateWrap: { marginTop: 10 },
  allocationDateLabel: { fontSize: 12, color: COLORS.gray, fontWeight: '600', marginBottom: 6 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  totalLabel: { fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  totalValue: { fontSize: 14, color: COLORS.navy, fontWeight: '700' },
  saveButton: {
    backgroundColor: COLORS.navy,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 28,
  },
  saveText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
});