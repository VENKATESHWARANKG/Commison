import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FlatList, TouchableOpacity } from '../components/motion';
import { dataStore } from '../app/utils/dataStore';
import { COLORS } from '../app/utils/theme';
import FinancialYearBar, { useFinancialYear } from '../components/FinancialYear';
import { balanceDate } from '../lib/financialYear';
import { formatDate } from '../components/DateField';

const money = (n) => `₹ ${Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Every ledger with its closing balance as on the chosen date; type in the search box to find one
// Tap a ledger to edit it; long-press to delete it
export default function ViewLedgersScreen({ navigation = null, onBack, onAddLedger, onEditLedger }) {
  const { year } = useFinancialYear();
  const [asOf, setAsOf] = useState(() => balanceDate(year)); // a finished year: its last day
  const [showPicker, setShowPicker] = useState(false); // Android opens the calendar as a dialog
  const [search, setSearch] = useState('');
  // The last finished load and the date it was for; while that differs from the chosen date, a load is running
  const [loaded, setLoaded] = useState({ date: '', ledgers: [], error: '' });
  const [reloadKey, setReloadKey] = useState(0); // bumped after a delete to load the list again

  const asOfText = formatDate(asOf);
  const { ledgers, error } = loaded;
  const loading = loaded.date !== asOfText;

  // Balances depend on the date: load again whenever it changes (a slower, older request never overwrites a newer one)
  useEffect(() => {
    let isCurrent = true;
    (async () => {
      try {
        const rows = await dataStore.ledgers.closingBalances(asOfText);
        if (isCurrent) setLoaded({ date: asOfText, ledgers: rows, error: '' });
      } catch (e) {
        console.error('load ledger balances', e);
        if (isCurrent) setLoaded({ date: asOfText, ledgers: [], error: e.message || String(e) });
      }
    })();
    return () => { isCurrent = false; };
  }, [asOfText, reloadKey]);

  const confirmDelete = (ledger) => {
    if (ledger.isSystem) {
      Alert.alert('Built-in ledger', `"${ledger.ledgerName}" is a built-in ledger and can't be deleted.`);
      return;
    }
    const withParty = ledger.ledgerGroup === 'Sundry Debtors' || ledger.ledgerGroup === 'Sundry Creditors';
    Alert.alert(
      'Delete ledger?',
      `"${ledger.ledgerName}" will be deleted permanently${withParty ? ', along with its party' : ''}. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await dataStore.ledgers.remove(ledger.id);
              setReloadKey((k) => k + 1);
            } catch (e) {
              Alert.alert('Could not delete', e.message || String(e));
            }
          },
        },
      ],
    );
  };

  const handleBack = () => {
    if (onBack) return onBack();
    if (navigation) navigation.goBack();
  };

  const handleDateChange = (event, selected) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'dismissed') return;
    if (selected) setAsOf(selected);
  };

  // Matches the ledger name or its group, ignoring case
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return ledgers;
    return ledgers.filter((l) => l.ledgerName.toLowerCase().includes(term) || l.ledgerGroup.toLowerCase().includes(term));
  }, [ledgers, search]);

  let emptyText = 'No ledgers yet — tap ➕ to create one';
  if (error) emptyText = `Could not load ledgers: ${error}`;
  else if (search.trim()) emptyText = `No ledger matches "${search.trim()}"`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.headerRow}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ledgers</Text>
        <TouchableOpacity onPress={onAddLedger} style={styles.backButton}>
          <Text style={styles.addIcon}>➕</Text>
        </TouchableOpacity>
      </View>

      <FinancialYearBar onChange={(next) => setAsOf(balanceDate(next))} />

      <View style={styles.searchRow}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search ledger"
          placeholderTextColor={COLORS.lightGray}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.dateRow}>
        <Text style={styles.dateLabel}>Closing balance as on</Text>
        {Platform.OS === 'ios' ? (
          <DateTimePicker value={asOf} mode="date" display="compact" onChange={handleDateChange} />
        ) : (
          <TouchableOpacity style={styles.datePill} onPress={() => setShowPicker(true)} activeOpacity={0.7}>
            <Text style={styles.datePillText}>{asOfText}  📅</Text>
          </TouchableOpacity>
        )}
      </View>
      {Platform.OS !== 'ios' && showPicker ? (
        <DateTimePicker value={asOf} mode="date" display="default" onChange={handleDateChange} />
      ) : null}

      {loading && ledgers.length === 0 ? (
        <Text style={styles.emptyText}>Loading…</Text>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          style={loading ? styles.listLoading : null}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.ledgerRow} activeOpacity={0.7} onPress={() => onEditLedger && onEditLedger(item)} onLongPress={() => confirmDelete(item)}>
              <View style={styles.ledgerInfo}>
                <Text style={styles.ledgerName} numberOfLines={1}>{item.ledgerName}</Text>
                <Text style={styles.ledgerGroup} numberOfLines={1}>
                  {item.ledgerGroup}
                  {item.ledgerGroup === 'Sundry Debtors' || item.ledgerGroup === 'Sundry Creditors' ? ` · Due ${item.dueDays} days` : ''}
                </Text>
              </View>
              <View style={styles.balanceWrap}>
                <Text style={styles.balanceText}>{money(item.closing)}</Text>
                {item.closing !== 0 ? (
                  <Text style={[styles.drCrText, item.closing > 0 ? styles.drText : styles.crText]}>
                    {item.closing > 0 ? 'Dr' : 'Cr'}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>{emptyText}</Text>}
        />
      )}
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
  addIcon: { fontSize: 16 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.navy, paddingVertical: 0 },
  clearText: { fontSize: 14, color: COLORS.lightGray, marginLeft: 8 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 6,
    minHeight: 36,
  },
  dateLabel: { fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  datePill: { backgroundColor: COLORS.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  datePillText: { fontSize: 13, color: COLORS.navy, fontWeight: '600' },
  listContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  listLoading: { opacity: 0.5 },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  ledgerInfo: { flex: 1, marginRight: 12 },
  ledgerName: { fontSize: 14, fontWeight: '700', color: COLORS.navy, marginBottom: 2 },
  ledgerGroup: { fontSize: 12, color: COLORS.gray },
  balanceWrap: { alignItems: 'flex-end' },
  balanceText: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  drCrText: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  drText: { color: COLORS.green },
  crText: { color: COLORS.red },
  chevron: { fontSize: 22, color: COLORS.lightGray, marginLeft: 10 },
  emptyText: { textAlign: 'center', color: COLORS.gray, marginTop: 40, paddingHorizontal: 20 },
});
