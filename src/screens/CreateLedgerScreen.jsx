import { useState } from 'react';
import {
  Alert,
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
import { COLORS } from '../app/utils/theme';
import { isBlankAccount, taxTypeOf, validateBankAccounts, validateRequired, validateTaxNumber } from '../app/utils/validators';
import BankAccountsField, { EMPTY_ACCOUNT } from '../components/BankAccountsField';
import DropdownField from '../components/DropdownField';
import RadioGroup from '../components/RadioGroup';

// Tally-style ledger groups
const LEDGER_GROUPS = [
  'Bank Accounts',
  'Cash-in-Hand',
  'Sundry Debtors',
  'Sundry Creditors',
  'Capital Account',
  'Loans (Liability)',
  'Current Assets',
  'Current Liabilities',
  'Fixed Assets',
  'Purchase Accounts',
  'Sales Accounts',
  'Direct Expenses',
  'Indirect Expenses',
  'Direct Income',
  'Indirect Income',
  'Duties & Taxes',
  'Investments',
];
const BALANCE_TYPES = ['Debit', 'Credit'];
// Parties' ledgers: their bills fall due this many days after the bill date
const DUE_DAYS_GROUPS = ['Sundry Debtors', 'Sundry Creditors'];
const TAX_TYPES = [{ value: 'GST', label: 'GST No.' }, { value: 'TAX', label: 'Tax No.' }, { value: 'ARN', label: 'ARN' }];
const TAX_PLACEHOLDERS = { GST: 'e.g. 29ABCDE1234F1Z5', TAX: 'Enter the tax number', ARN: 'e.g. AA290125000123A' };

// Pass `initialLedger` to edit an existing ledger instead of creating one
// and `onDelete` to offer a Delete button there
export default function CreateLedgerScreen({ navigation = null, onBack, onSave, onDelete, initialLedger = null }) {
  // Read everything from initialLedger once, into plain values: on Create it is null, and nothing below may
  // touch initialLedger.<field> directly (the React Compiler can hoist such reads and crash on null)
  const initial = initialLedger || {};
  const isEdit = Boolean(initialLedger);
  const locked = Boolean(initial.isSystem); // built-in ledgers keep their name and group
  const initialName = initial.ledgerName || '';
  const initialGroup = initial.ledgerGroup || '';
  const [ledgerName, setLedgerName] = useState(initialName);
  const [ledgerGroup, setLedgerGroup] = useState(initialGroup);
  const [openingBalance, setOpeningBalance] = useState(Number(initial.openingBalance) ? String(initial.openingBalance) : '');
  const [balanceType, setBalanceType] = useState(initial.balanceType || 'Debit');
  const [dueDays, setDueDays] = useState(initial.dueDays != null ? String(initial.dueDays) : '0');
  const [notes, setNotes] = useState(initial.notes || '');
  const initialAccounts = initial.bankAccounts || [];
  const [taxType, setTaxType] = useState(taxTypeOf(initial.gst));
  const [taxNumber, setTaxNumber] = useState(initial.gst || '');
  const [bankAccounts, setBankAccounts] = useState(initialAccounts.length ? initialAccounts : [EMPTY_ACCOUNT]);
  const isParty = DUE_DAYS_GROUPS.includes(ledgerGroup);
  const showDueDays = isParty;
  // Parties can have several accounts; a ledger under Bank Accounts is itself one account
  const showBank = isParty || ledgerGroup === 'Bank Accounts' || initialAccounts.length > 0;
  // An existing ledger may sit in a group that isn't in the standard list
  const groupOptions = initialGroup && !LEDGER_GROUPS.includes(initialGroup) ? [...LEDGER_GROUPS, initialGroup] : LEDGER_GROUPS;
  const [errors, setErrors] = useState({});

  const handleBack = () => {
    if (onBack) return onBack();
    if (navigation) navigation.goBack();
  };

  const clearError = (field) => setErrors((e) => ({ ...e, [field]: '' }));

  const validate = () => {
    const next = {
      ledgerName: validateRequired(ledgerName, 'Ledger name'),
      ledgerGroup: validateRequired(ledgerGroup, 'Ledger group'),
    };
    if (openingBalance && !/^\d+(\.\d{1,2})?$/.test(openingBalance)) {
      next.openingBalance = 'Enter a valid amount';
    }
    if (showDueDays && !/^\d{0,4}$/.test(dueDays)) {
      next.dueDays = 'Enter the number of days';
    }
    if (isParty) next.taxNumber = validateTaxNumber(taxType, taxNumber);
    if (showBank) next.bankAccounts = validateBankAccounts(bankAccounts);
    setErrors(next);
    return Object.values(next).every((v) => !v);
  };

  const handleSave = () => {
    if (!validate()) return;
    if (onSave) {
      onSave({
        ledgerName: ledgerName.trim(),
        ledgerGroup,
        openingBalance: openingBalance || '0',
        balanceType,
        dueDays: showDueDays ? String(parseInt(dueDays, 10) || 0) : '0',
        notes: notes.trim(),
        gst: isParty ? taxNumber : '',
        bankAccounts: showBank
          ? bankAccounts.filter((a) => !isBlankAccount(a)).map((a) => ({ ...a, bankName: a.bankName.trim() }))
          : [],
      });
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete ledger?',
      `"${initialName}" will be deleted permanently${
        DUE_DAYS_GROUPS.includes(initialGroup) ? ', along with its party' : ''
      }. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete && onDelete(initialLedger) },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isEdit ? 'Edit Ledger' : 'Create Ledger'}</Text>
          <View style={styles.backButton} />
        </View>

        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Ledger Name</Text>
          <View style={[styles.inputRow, errors.ledgerName ? styles.inputRowError : null, locked ? styles.inputRowLocked : null]}>
            <TextInput
              style={styles.input}
              editable={!locked}
              placeholder="e.g. Ravi Traders / HDFC Bank"
              placeholderTextColor={COLORS.lightGray}
              value={ledgerName}
              onChangeText={(t) => { setLedgerName(t); clearError('ledgerName'); }}
            />
          </View>
          {errors.ledgerName ? <Text style={styles.errorText}>{errors.ledgerName}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Ledger Group (Under)</Text>
          {locked ? (
            <View style={[styles.inputRow, styles.inputRowLocked]}>
              <Text style={styles.input}>{ledgerGroup}</Text>
            </View>
          ) : (
            <DropdownField
              value={ledgerGroup}
              options={groupOptions}
              title="Select Ledger Group"
              placeholder="Select or search a ledger group"
              error={errors.ledgerGroup}
              onSelect={(v) => { setLedgerGroup(v); clearError('ledgerGroup'); }}
            />
          )}
          {errors.ledgerGroup ? <Text style={styles.errorText}>{errors.ledgerGroup}</Text> : null}
          {locked ? <Text style={styles.hintText}>Built-in ledger: its name and group can&apos;t be changed.</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Due Days for Bills</Text>
          <View style={[styles.inputRow, errors.dueDays ? styles.inputRowError : null, showDueDays ? null : styles.inputRowLocked]}>
            <TextInput
              style={[styles.input, showDueDays ? null : styles.inputDisabled]}
              editable={showDueDays}
              placeholder="0"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="number-pad"
              maxLength={4}
              value={showDueDays ? dueDays : '0'}
              onChangeText={(t) => { setDueDays(t.replace(/[^0-9]/g, '')); clearError('dueDays'); }}
            />
            <Text style={styles.suffixText}>days</Text>
          </View>
          {errors.dueDays ? <Text style={styles.errorText}>{errors.dueDays}</Text> : (
            <Text style={styles.hintText}>
              {showDueDays
                ? 'Bills fall due this many days after the bill date (0 = due immediately).'
                : 'Choose Sundry Debtors or Sundry Creditors as the group to set due days.'}
            </Text>
          )}

          {isParty ? (
            <>
              <Text style={[styles.label, styles.labelSpacing]}>GST / Tax / ARN Number (optional)</Text>
              <RadioGroup value={taxType} options={TAX_TYPES} onChange={(v) => { setTaxType(v); clearError('taxNumber'); }} />
              <View style={[styles.inputRow, styles.taxRow, errors.taxNumber ? styles.inputRowError : null]}>
                <TextInput
                  style={styles.input}
                  accessibilityLabel="Tax number"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={taxType === 'TAX' ? 30 : 15}
                  placeholder={TAX_PLACEHOLDERS[taxType]}
                  placeholderTextColor={COLORS.lightGray}
                  value={taxNumber}
                  onChangeText={(t) => { setTaxNumber(t.toUpperCase().replace(/[^A-Z0-9]/g, '')); clearError('taxNumber'); }}
                />
              </View>
              {errors.taxNumber ? <Text style={styles.errorText}>{errors.taxNumber}</Text> : null}
            </>
          ) : null}

          {showBank ? (
            <>
              <Text style={[styles.label, styles.labelSpacing]}>{isParty ? 'Bank Accounts (optional)' : 'Bank Details (optional)'}</Text>
              <BankAccountsField
                accounts={bankAccounts}
                errors={errors.bankAccounts || []}
                allowMultiple={isParty}
                onChange={(next) => { setBankAccounts(next); clearError('bankAccounts'); }}
              />
            </>
          ) : null}

          <Text style={[styles.label, styles.labelSpacing]}>Opening Balance (₹, optional)</Text>
          <View style={[styles.inputRow, errors.openingBalance ? styles.inputRowError : null]}>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="decimal-pad"
              value={openingBalance}
              onChangeText={(t) => { setOpeningBalance(t.replace(/[^0-9.]/g, '')); clearError('openingBalance'); }}
            />
          </View>
          {errors.openingBalance ? <Text style={styles.errorText}>{errors.openingBalance}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Balance Type</Text>
          <RadioGroup value={balanceType} options={BALANCE_TYPES} onChange={setBalanceType} />

          <Text style={[styles.label, styles.labelSpacing]}>Notes (optional)</Text>
          <View style={[styles.inputRow, styles.textArea]}>
            <TextInput
              style={[styles.input, styles.textAreaInput]}
              placeholder="Add a note about this ledger"
              placeholderTextColor={COLORS.lightGray}
              value={notes}
              onChangeText={setNotes}
              multiline
            />
          </View>

          <TouchableOpacity style={styles.saveButton} activeOpacity={0.85} onPress={handleSave}>
            <Text style={styles.saveText}>{isEdit ? 'Update Ledger' : 'Save Ledger'}</Text>
          </TouchableOpacity>

          {isEdit && onDelete && !locked ? (
            <TouchableOpacity style={styles.deleteButton} activeOpacity={0.85} onPress={handleDelete}>
              <Text style={styles.deleteText}>Delete Ledger</Text>
            </TouchableOpacity>
          ) : null}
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
  labelSpacing: { marginTop: 16 },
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
  taxRow: { marginTop: 6 },
  inputRowLocked: { backgroundColor: COLORS.bg },
  inputDisabled: { color: COLORS.gray },
  suffixText: { fontSize: 14, color: COLORS.gray, marginLeft: 8 },
  hintText: { fontSize: 12, color: COLORS.gray, marginTop: 6 },
  input: { flex: 1, fontSize: 15, color: COLORS.navy },
  textArea: { height: 90, alignItems: 'flex-start', paddingTop: 12 },
  textAreaInput: { height: '100%', textAlignVertical: 'top' },
  errorText: { fontSize: 12, color: COLORS.red, marginTop: 6 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 10,
    marginBottom: 10,
  },
  chipSelected: { borderColor: COLORS.blue, backgroundColor: '#EEF2FF' },
  chipText: { fontSize: 13, color: COLORS.navy, fontWeight: '500' },
  chipTextSelected: { color: COLORS.blue, fontWeight: '700' },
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
  segmentText: { fontSize: 14, color: COLORS.navy, fontWeight: '600' },
  segmentTextActive: { color: COLORS.white },
  saveButton: {
    backgroundColor: COLORS.navy,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 28,
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: COLORS.red,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  deleteText: { color: COLORS.red, fontSize: 16, fontWeight: '600' },
  saveText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
  },
  selectPlaceholderText: { fontSize: 14, color: COLORS.lightGray },
  selectValueText: { fontSize: 14, color: COLORS.navy, fontWeight: '500' },
  chevron: { fontSize: 14, color: COLORS.gray },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    maxHeight: '70%',
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 12 },
  modalItem: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalItemText: { fontSize: 15, color: COLORS.navy },
  modalCancel: { alignItems: 'center', paddingVertical: 14, marginTop: 8 },
  modalCancelText: { fontSize: 15, fontWeight: '600', color: COLORS.gray },
});