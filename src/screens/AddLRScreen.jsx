// New LR (lorry receipt): goods carried by a transporter from the seller straight to the buyer.
// Saved as a shipment (DIRECT_DELIVERY) with the LR number; see src/lib/db/operations.js.
import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScrollView, TouchableOpacity } from '../components/motion';
import { dataStore } from '../app/utils/dataStore';
import { getSide, isReturn, nextDocNumber, sameName } from '../app/utils/invoiceHelpers';
import { COLORS } from '../app/utils/theme';
import { validateRequired } from '../app/utils/validators';
import DateField, { formatDate } from '../components/DateField';
import DropdownField from '../components/DropdownField';
import RadioGroup from '../components/RadioGroup';

const STATUSES = ['In Transit', 'Delivered'];
const PAID_BY = [
  { value: 'COMPANY', label: 'Us' },
  { value: 'CUSTOMER', label: 'Buyer' },
  { value: 'SUPPLIER', label: 'Seller' },
];

// The seller and buyer an invoice's goods travel between (a sales invoice does not name the seller)
const invoiceRoute = (r) => (getSide(r) === 'transfer' ? { from: r.seller, to: r.buyer } : { from: '', to: r.party });
const fitsRoute = (r, from, to) => {
  const route = invoiceRoute(r);
  return (!to || sameName(route.to, to)) && (!from || !route.from || sameName(route.from, from));
};

export default function AddLRScreen({ onBack, onSave }) {
  const [typedNumber, setTypedNumber] = useState(null); // null = use the suggested number
  const [date, setDate] = useState(new Date());
  const [transporter, setTransporter] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [invoices, setInvoices] = useState([]); // numbers of the invoices clubbed on this LR
  const [filled, setFilled] = useState({ from: false, to: false }); // filled in from an invoice, not by the person
  const [packages, setPackages] = useState('');
  const [freight, setFreight] = useState('');
  const [freightPaidBy, setFreightPaidBy] = useState('COMPANY');
  const [status, setStatus] = useState('In Transit');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [data, setData] = useState({ lrs: [], transporters: [], sellers: [], buyers: [], invoices: [] });

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const [lrs, transporters, sellers, buyers, allInvoices] = await Promise.all([
        dataStore.lrs.getAll(),
        dataStore.transporters.getAll(),
        dataStore.sellers.getAll(),
        dataStore.buyers.getAll(),
        dataStore.invoices.getAll(),
      ]);
      if (isMounted) setData({ lrs, transporters, sellers, buyers, invoices: allInvoices });
    })();
    return () => { isMounted = false; };
  }, []);

  // Suggested LR number (LR-5001, LR-5002, ...) unless the person typed their own
  const suggestedNumber = useMemo(() => nextDocNumber(data.lrs, 'LR', 5001), [data.lrs]);
  const lrNumber = typedNumber ?? suggestedNumber;

  const vehicles = useMemo(() => {
    const t = data.transporters.find((x) => sameName(x.name, transporter));
    return t ? t.vehicles : [];
  }, [data.transporters, transporter]);

  // Sales and transfer goods invoices that can travel on this LR: all of them until a seller or buyer is chosen
  const clubbable = useMemo(() => data.invoices.filter((r) => !isReturn(r) && getSide(r) !== 'purchase' && invoiceRoute(r).to), [data.invoices]);
  const invoiceOptions = useMemo(() => clubbable
    .filter((r) => fitsRoute(r, from, to))
    .map((r) => {
      const route = invoiceRoute(r);
      const usedOn = data.lrs.filter((l) => l.invoices.includes(r.id)).map((l) => l.id);
      return {
        value: r.id,
        label: r.id,
        description: [
          route.from ? `${route.from} → ${route.to}` : route.to,
          r.date,
          `₹ ${Number(r.amount).toLocaleString('en-IN')}`,
          usedOn.length ? `Already on ${usedOn.join(', ')}` : '',
        ].filter(Boolean).join(' · '),
      };
    }), [clubbable, data.lrs, from, to]);

  const clearError = (f) => setErrors((e) => ({ ...e, [f]: '' }));

  // Adds or removes an invoice. The first one fills in the buyer (and seller), so the rest must match them.
  const toggleInvoice = (id) => {
    const next = invoices.includes(id) ? invoices.filter((x) => x !== id) : [...invoices, id];
    setInvoices(next);
    const routes = clubbable.filter((r) => next.includes(r.id)).map(invoiceRoute);
    const nowFilled = { ...filled };
    [['from', from, setFrom], ['to', to, setTo]].forEach(([field, current, setField]) => {
      if (current && !filled[field]) return; // chosen by the person
      const name = routes.map((route) => route[field]).find(Boolean) || '';
      setField(name);
      nowFilled[field] = !!name;
      if (name) clearError(field);
    });
    setFilled(nowFilled);
  };

  // Choosing a seller or buyer by hand drops the invoices that do not belong to them
  const chooseParty = (field, name) => {
    if (field === 'from') setFrom(name);
    else setTo(name);
    setFilled((f) => ({ ...f, [field]: false }));
    const route = { from, to, [field]: name };
    setInvoices((ids) => ids.filter((id) => clubbable.some((r) => r.id === id && fitsRoute(r, route.from, route.to))));
    clearError(field);
  };

  const handleSave = () => {
    const next = {
      lrNumber: validateRequired(lrNumber, 'LR number') || (data.lrs.some((l) => sameName(l.id, lrNumber)) ? 'This LR number is already used' : ''),
      from: validateRequired(from, 'From (seller)'),
      to: validateRequired(to, 'To (buyer)'),
      freight: freight && Number.isNaN(Number(freight)) ? 'Enter a number' : '',
    };
    if (!next.from && !next.to && sameName(from, to)) next.to = 'Seller and buyer must be different';
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    if (onSave) {
      onSave({
        id: lrNumber.trim().toUpperCase(),
        date: formatDate(date),
        transporter: transporter.trim(),
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        from: from.trim(),
        to: to.trim(),
        invoices,
        packages: packages.trim(),
        freight: Number(freight) || 0,
        freightPaidBy,
        status,
        notes: notes.trim(),
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>New LR</Text>
          <View style={styles.backButton} />
        </View>

        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>LR Number</Text>
          <View style={[styles.inputRow, errors.lrNumber ? styles.inputRowError : null]}>
            <TextInput
              style={styles.input}
              autoCapitalize="characters"
              value={lrNumber}
              onChangeText={(t) => { setTypedNumber(t); clearError('lrNumber'); }}
              placeholder="e.g. LR-5001"
              placeholderTextColor={COLORS.lightGray}
            />
          </View>
          {errors.lrNumber ? <Text style={styles.errorText}>{errors.lrNumber}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Date</Text>
          <DateField value={date} onChange={setDate} maximumDate={new Date()} />

          <Text style={[styles.label, styles.labelSpacing]}>Club with Invoices (optional)</Text>
          <DropdownField
            multiple
            value={invoices}
            options={invoiceOptions}
            title="Select Invoices"
            placeholder={invoiceOptions.length || !(from || to) ? 'Select one or more invoices' : 'No invoices for this seller and buyer'}
            searchPlaceholder="Search invoice number or party…"
            onSelect={toggleInvoice}
          />

          <Text style={[styles.label, styles.labelSpacing]}>Transporter (optional)</Text>
          <DropdownField
            value={transporter}
            options={data.transporters.map((t) => t.name)}
            title="Select Transporter"
            placeholder={data.transporters.length ? 'Select a transporter' : 'No transporters yet (Menu → Add Transporter)'}
            onSelect={(v) => { setTransporter(v); setVehicleNumber(''); }}
          />

          <Text style={[styles.label, styles.labelSpacing]}>Vehicle Number (optional)</Text>
          <DropdownField
            value={vehicleNumber}
            options={vehicles}
            allowCustom
            title="Vehicle"
            placeholder="Select or type a vehicle number"
            onSelect={setVehicleNumber}
          />

          <Text style={[styles.label, styles.labelSpacing]}>From (Seller)</Text>
          <DropdownField
            value={from}
            options={data.sellers.map((p) => p.name)}
            allowCustom
            title="Select Seller"
            placeholder="Select or search a seller"
            error={errors.from}
            onSelect={(v) => chooseParty('from', v)}
          />
          {errors.from ? <Text style={styles.errorText}>{errors.from}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>To (Buyer)</Text>
          <DropdownField
            value={to}
            options={data.buyers.map((p) => p.name)}
            allowCustom
            title="Select Buyer"
            placeholder="Select or search a buyer"
            error={errors.to}
            onSelect={(v) => chooseParty('to', v)}
          />
          {errors.to ? <Text style={styles.errorText}>{errors.to}</Text> : null}

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={[styles.label, styles.labelSpacing]}>Packages</Text>
              <View style={styles.inputRow}>
                <TextInput style={styles.input} keyboardType="number-pad" value={packages} onChangeText={(t) => setPackages(t.replace(/[^0-9]/g, ''))} placeholder="0" placeholderTextColor={COLORS.lightGray} />
              </View>
            </View>
            <View style={styles.col}>
              <Text style={[styles.label, styles.labelSpacing]}>Freight (₹)</Text>
              <View style={[styles.inputRow, errors.freight ? styles.inputRowError : null]}>
                <TextInput style={styles.input} keyboardType="decimal-pad" value={freight} onChangeText={(t) => { setFreight(t.replace(/[^0-9.]/g, '')); clearError('freight'); }} placeholder="0.00" placeholderTextColor={COLORS.lightGray} />
              </View>
            </View>
          </View>
          {errors.freight ? <Text style={styles.errorText}>{errors.freight}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Freight Paid By</Text>
          <RadioGroup value={freightPaidBy} options={PAID_BY} onChange={setFreightPaidBy} />

          <Text style={[styles.label, styles.labelSpacing]}>Status</Text>
          <RadioGroup value={status} options={STATUSES} onChange={setStatus} />

          <Text style={[styles.label, styles.labelSpacing]}>Notes (optional)</Text>
          <View style={[styles.inputRow, styles.textArea]}>
            <TextInput style={[styles.input, styles.textAreaInput]} value={notes} onChangeText={setNotes} multiline placeholder="Packing, e-way bill, remarks…" placeholderTextColor={COLORS.lightGray} />
          </View>

          <TouchableOpacity style={styles.saveButton} activeOpacity={0.85} onPress={handleSave}>
            <Text style={styles.saveText}>Save LR</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.white },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backButton: { width: 36, height: 36, justifyContent: 'center' },
  backArrow: { fontSize: 22, color: COLORS.navy },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.navy },
  container: { paddingHorizontal: 20, paddingBottom: 32 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginBottom: 8 },
  labelSpacing: { marginTop: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14, height: 52 },
  inputRowError: { borderColor: COLORS.red },
  input: { flex: 1, fontSize: 15, color: COLORS.navy },
  textArea: { height: 90, alignItems: 'flex-start', paddingTop: 12 },
  textAreaInput: { height: '100%', textAlignVertical: 'top' },
  errorText: { fontSize: 12, color: COLORS.red, marginTop: 6 },
  twoCol: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  saveButton: { backgroundColor: COLORS.navy, paddingVertical: 16, borderRadius: 14, alignItems: 'center', marginTop: 28 },
  saveText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
});
