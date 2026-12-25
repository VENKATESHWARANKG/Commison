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
import { COLORS } from '../app/utils/theme';
import { validateAmount, validateRequired } from '../app/utils/validators';
import DateField, { formatDate } from '../components/DateField';
import DropdownField from '../components/DropdownField';
import ItemsEditor, {
  GST_RATES,
  createEmptyItem,
  itemsTax,
  itemsTotal,
  serializeItems,
  validateItems,
} from '../components/ItemsEditor';
import OptionsCard from '../components/OptionsCard';
import RadioGroup from '../components/RadioGroup';
import { enabledTypes } from '../lib/invoiceSettings';
import { useItemList } from '../lib/itemList';
import { DEFAULT_ORDER_SETTINGS, ORDER_TYPES } from '../lib/orderSettings';

const round2 = (n) => Math.round(n * 100) / 100;
const money = (n) => `₹ ${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export default function CreateOrderScreen({ navigation = null, settings = DEFAULT_ORDER_SETTINGS, onBack, onSave }) {
  const typeOptions = enabledTypes(settings, ORDER_TYPES); // types switched off in Order Settings are not offered
  const [orderType, setOrderType] = useState(typeOptions[0].value);
  // Starts from Order Settings; "Change" adjusts it for this order only
  const [options, setOptions] = useState(settings[orderType]);
  const { withInvoice, withItems, taxKind, supplyType, paymentType, gstRate } = options;
  const [party, setParty] = useState('');
  const [seller, setSeller] = useState(''); // Transfer Order: who the goods come from
  const [buyer, setBuyer] = useState(''); // Transfer Order: who the goods go to
  const [lumpAmount, setLumpAmount] = useState(''); // without item breakup: one amount
  const [lumpDescription, setLumpDescription] = useState('');
  const [lumpTaxRate, setLumpTaxRate] = useState(gstRate);
  const [orderDate, setOrderDate] = useState(new Date());
  const [deliveryDate, setDeliveryDate] = useState(null);
  const [items, setItems] = useState(() => [createEmptyItem(gstRate)]);
  const [itemErrors, setItemErrors] = useState([]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  const catalog = useItemList();
  const [buyerNames, setBuyerNames] = useState([]);
  const [sellerNames, setSellerNames] = useState([]);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const [buyers, sellers] = await Promise.all([dataStore.buyers.getAll(), dataStore.sellers.getAll()]);
      if (isMounted) {
        setBuyerNames(buyers.map((b) => b.name));
        setSellerNames(sellers.map((s) => s.name));
      }
    })();
    return () => { isMounted = false; };
  }, []);

  const isSales = orderType === 'Sales Order';
  const partyLabel = isSales ? 'Buyer' : 'Seller';
  const partyOptions = isSales ? buyerNames : sellerNames;
  const isTransfer = orderType === 'Transfer Order';
  const isTaxable = withInvoice && taxKind === 'tax';
  const subtotal = useMemo(() => round2(withItems ? itemsTotal(items) : Number(lumpAmount) || 0), [withItems, items, lumpAmount]);
  const tax = !isTaxable ? 0 : round2(withItems ? itemsTax(items) : (subtotal * Number(lumpTaxRate)) / 100);
  const total = round2(subtotal + tax);

  // Each type has its own settings; rows not filled in yet take the new type's usual GST rate
  const changeType = (type) => {
    const next = settings[type];
    setOrderType(type);
    setOptions(next);
    setParty('');
    setSeller('');
    setBuyer('');
    setErrors({});
    setItemErrors([]);
    setItems((prev) => prev.map((it) => (it.description || it.quantity || it.rate ? it : { ...it, taxRate: next.gstRate })));
    if (!lumpAmount) setLumpTaxRate(next.gstRate);
  };

  const handleBack = () => {
    if (onBack) return onBack();
    if (navigation) navigation.goBack();
  };

  const clearError = (field) => setErrors((e) => ({ ...e, [field]: '' }));

  const validate = () => {
    const next = {
      party: isTransfer ? '' : validateRequired(party, partyLabel),
      seller: isTransfer ? validateRequired(seller, 'Seller') : '',
      buyer: isTransfer ? validateRequired(buyer, 'Buyer') : '',
      lumpAmount: withItems ? '' : validateAmount(lumpAmount),
      orderDate: orderDate ? '' : 'Order date is required',
      deliveryDate: deliveryDate ? '' : 'Delivery date is required',
    };
    if (isTransfer && seller.trim() && seller.trim().toLowerCase() === buyer.trim().toLowerCase()) {
      next.buyer = 'Buyer and seller must be different';
    }
    if (orderDate && deliveryDate && startOfDay(deliveryDate) < startOfDay(orderDate)) {
      next.deliveryDate = 'Delivery date cannot be before the order date';
    }
    const { errors: itemErrs, valid: itemsValid } = withItems ? validateItems(items) : { errors: [], valid: true };
    setItemErrors(itemErrs);
    setErrors(next);
    return itemsValid && Object.values(next).every((v) => !v);
  };

  const handleSave = () => {
    if (!validate()) return;
    if (onSave) {
      onSave({
        orderType,
        side: isTransfer ? 'transfer' : isSales ? 'sales' : 'purchase',
        ...(isTransfer ? { party: '', seller: seller.trim(), buyer: buyer.trim() } : { party: party.trim() }),
        orderDate: formatDate(orderDate),
        deliveryDate: formatDate(deliveryDate),
        withInvoice,
        hasItems: withItems,
        items: withItems ? serializeItems(items, isTaxable) : [],
        description: withItems ? '' : lumpDescription.trim(),
        taxType: isTaxable ? 'Taxable' : 'Non-Taxable',
        taxRate: Number(lumpTaxRate) || 0, // used without item breakup
        supplyType,
        paymentType: isTransfer ? 'Credit' : paymentType,
        subtotal,
        taxAmount: tax,
        amount: total,
        notes: notes.trim(),
        status: 'Pending',
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Order Form</Text>
          <View style={styles.backButton} />
        </View>

        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Order Type</Text>
          <RadioGroup
            value={orderType}
            options={typeOptions}
            onChange={changeType}
          />
          <OptionsCard
            type={orderType}
            value={options}
            onChange={(patch) => setOptions((o) => ({ ...o, ...patch }))}
            noun="order"
            settingsName="Order Settings"
          />

          {isTransfer ? (
            <>
              <Text style={styles.transferHint}>Goods go directly from the seller to the buyer.</Text>
              <Text style={[styles.label, styles.labelSpacing]}>From (Seller)</Text>
              <DropdownField
                value={seller}
                options={sellerNames}
                allowCustom
                title="Select Seller"
                placeholder="Select or search a seller"
                error={errors.seller}
                onSelect={(v) => { setSeller(v); clearError('seller'); }}
              />
              {errors.seller ? <Text style={styles.errorText}>{errors.seller}</Text> : null}
              <Text style={[styles.label, styles.labelSpacing]}>To (Buyer)</Text>
              <DropdownField
                value={buyer}
                options={buyerNames}
                allowCustom
                title="Select Buyer"
                placeholder="Select or search a buyer"
                error={errors.buyer}
                onSelect={(v) => { setBuyer(v); clearError('buyer'); }}
              />
              {errors.buyer ? <Text style={styles.errorText}>{errors.buyer}</Text> : null}
            </>
          ) : (
            <>
              <Text style={[styles.label, styles.labelSpacing]}>{partyLabel}</Text>
              <DropdownField
                value={party}
                options={partyOptions}
                allowCustom
                title={`Select ${partyLabel}`}
                placeholder={`Select or search a ${partyLabel.toLowerCase()}`}
                error={errors.party}
                onSelect={(v) => { setParty(v); clearError('party'); }}
              />
              {errors.party ? <Text style={styles.errorText}>{errors.party}</Text> : null}
            </>
          )}

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={[styles.label, styles.labelSpacing]}>Order Date</Text>
              <DateField
                value={orderDate}
                onChange={(d) => { setOrderDate(d); clearError('orderDate'); }}
                placeholder="Order date"
                error={errors.orderDate}
              />
              {errors.orderDate ? <Text style={styles.errorText}>{errors.orderDate}</Text> : null}
            </View>
            <View style={styles.colGap} />
            <View style={styles.col}>
              <Text style={[styles.label, styles.labelSpacing]}>Delivery Date</Text>
              <DateField
                value={deliveryDate}
                onChange={(d) => { setDeliveryDate(d); clearError('deliveryDate'); }}
                placeholder="Expected delivery"
                error={errors.deliveryDate}
                minimumDate={orderDate || undefined}
              />
              {errors.deliveryDate ? <Text style={styles.errorText}>{errors.deliveryDate}</Text> : null}
            </View>
          </View>

          {withItems ? (
            <>
          <Text style={[styles.label, styles.labelSpacing]}>Items</Text>
          <ItemsEditor
            catalog={catalog}
            items={items}
            onChange={setItems}
            errors={itemErrors}
            onErrorsChange={setItemErrors}
            taxable={isTaxable}
            defaultTaxRate={gstRate}
          />
            </>
          ) : (
            <>
              <Text style={[styles.label, styles.labelSpacing]}>Description (optional)</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Goods as per sample"
                  placeholderTextColor={COLORS.lightGray}
                  value={lumpDescription}
                  onChangeText={setLumpDescription}
                />
              </View>
              <Text style={[styles.label, styles.labelSpacing]}>Amount (₹)</Text>
              <View style={[styles.inputRow, errors.lumpAmount ? styles.inputRowError : null]}>
                <TextInput
                  style={styles.input}
                  placeholder="0.00"
                  placeholderTextColor={COLORS.lightGray}
                  keyboardType="decimal-pad"
                  value={lumpAmount}
                  onChangeText={(v) => { setLumpAmount(v.replace(/[^0-9.]/g, '')); clearError('lumpAmount'); }}
                />
              </View>
              {errors.lumpAmount ? <Text style={styles.errorText}>{errors.lumpAmount}</Text> : null}
              {isTaxable ? (
                <>
                  <Text style={[styles.label, styles.labelSpacing]}>GST Rate</Text>
                  <RadioGroup value={lumpTaxRate} options={GST_RATES.map((r) => ({ value: r, label: `${r}%` }))} onChange={setLumpTaxRate} />
                </>
              ) : null}
            </>
          )}

          <View style={styles.totalBox}>
            <View>
              <Text style={styles.totalLabel}>Order Total</Text>
              <Text style={styles.totalSub}>
                {isTaxable
                  ? `${money(subtotal)} + ${supplyType === 'intra' ? 'CGST/SGST' : 'IGST'} ${money(tax)}`
                  : withItems ? `${items.length} item${items.length === 1 ? '' : 's'}` : 'Lump sum'}
              </Text>
            </View>
            <Text style={styles.totalValue}>{money(total)}</Text>
          </View>

          <Text style={[styles.label, styles.labelSpacing]}>Notes (optional)</Text>
          <View style={[styles.inputRow, styles.textArea]}>
            <TextInput
              style={[styles.input, styles.textAreaInput]}
              placeholder="Delivery instructions, terms, etc."
              placeholderTextColor={COLORS.lightGray}
              value={notes}
              onChangeText={setNotes}
              multiline
            />
          </View>

          <TouchableOpacity style={styles.saveButton} activeOpacity={0.85} onPress={handleSave}>
            <Text style={styles.saveText}>Save {orderType}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  container: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginBottom: 8 },
  labelSpacing: { marginTop: 18 },
  segmentRow: { flexDirection: 'row' },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 10,
    borderRadius: 10,
  },
  segmentActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  segmentText: { fontSize: 13, color: COLORS.navy, fontWeight: '600' },
  segmentTextActive: { color: COLORS.white },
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
  transferHint: { fontSize: 12, color: COLORS.gray, fontStyle: 'italic', marginTop: 14 },
  errorText: { fontSize: 12, color: COLORS.red, marginTop: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: { fontSize: 12, color: COLORS.navy },
  row2: { flexDirection: 'row' },
  col: { flex: 1 },
  colGap: { width: 12 },
  totalBox: {
    backgroundColor: COLORS.greenBg,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: { fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  totalSub: { fontSize: 11, color: COLORS.lightGray, marginTop: 2 },
  totalValue: { fontSize: 18, color: COLORS.green, fontWeight: '700' },
  saveButton: {
    backgroundColor: COLORS.navy,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 28,
  },
  saveText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
});