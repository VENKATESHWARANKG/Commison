import { StyleSheet, Text, TextInput, View } from 'react-native';
import { TouchableOpacity } from './motion';
import { COLORS } from '../app/utils/theme';

export const EMPTY_ACCOUNT = { bankName: '', accountNumber: '', ifsc: '' };

const FIELDS = [
  { key: 'bankName', label: 'Bank Name', placeholder: 'e.g. HDFC Bank', clean: (t) => t, maxLength: 150 },
  { key: 'accountNumber', label: 'Account Number', placeholder: 'e.g. 50100123456789', clean: (t) => t.replace(/[^0-9]/g, ''), maxLength: 18, keyboardType: 'number-pad' },
  { key: 'ifsc', label: 'IFSC Code', placeholder: 'e.g. HDFC0001234', clean: (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, ''), maxLength: 11, autoCapitalize: 'characters' },
];

// One card per bank account. accounts: [{ bankName, accountNumber, ifsc }]; errors: the same shape, one per account.
export default function BankAccountsField({ accounts, errors = [], onChange, allowMultiple = true }) {
  const setField = (index, key, value) => onChange(accounts.map((a, i) => (i === index ? { ...a, [key]: value } : a)));
  const remove = (index) => onChange(accounts.filter((_, i) => i !== index));

  return (
    <View>
      {accounts.map((account, index) => (
        <View key={index} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{accounts.length > 1 ? `Bank Account ${index + 1}` : 'Bank Account'}</Text>
            {accounts.length > 1 ? (
              <TouchableOpacity onPress={() => remove(index)} accessibilityLabel={`Remove bank account ${index + 1}`} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.removeText}>Remove</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {FIELDS.map(({ key, label, placeholder, clean, ...inputProps }) => {
            const error = errors[index]?.[key];
            return (
              <View key={key} style={styles.field}>
                <Text style={styles.label}>{label}</Text>
                <TextInput
                  {...inputProps}
                  style={[styles.input, error ? styles.inputError : null]}
                  accessibilityLabel={`${label} ${index + 1}`}
                  placeholder={placeholder}
                  placeholderTextColor={COLORS.lightGray}
                  autoCorrect={false}
                  value={account[key]}
                  onChangeText={(t) => setField(index, key, clean(t))}
                />
                {error ? <Text style={styles.errorText}>{error}</Text> : null}
              </View>
            );
          })}
        </View>
      ))}
      {allowMultiple || accounts.length === 0 ? (
        <TouchableOpacity style={styles.addButton} activeOpacity={0.7} onPress={() => onChange([...accounts, EMPTY_ACCOUNT])}>
          <Text style={styles.addText}>{accounts.length ? '+ Add another bank account' : '+ Add bank account'}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 14, marginBottom: 12, backgroundColor: COLORS.bg },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  removeText: { fontSize: 13, fontWeight: '600', color: COLORS.red },
  field: { marginTop: 12 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.navy, marginBottom: 6 },
  input: {
    height: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14,
    fontSize: 15, color: COLORS.navy, backgroundColor: COLORS.white,
  },
  inputError: { borderColor: COLORS.red },
  errorText: { fontSize: 12, color: COLORS.red, marginTop: 6 },
  addButton: { borderWidth: 1, borderStyle: 'dashed', borderColor: COLORS.blue, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  addText: { fontSize: 14, fontWeight: '600', color: COLORS.blue },
});
