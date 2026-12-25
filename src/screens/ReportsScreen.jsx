import { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar } from 'react-native';
import { Appear, CountUp, GrowBar, ScrollView, TouchableOpacity } from '../components/motion';
import { dataStore } from '../app/utils/dataStore';
import { periodLabel, periodRange } from '../app/utils/periods';
import { buildReport } from '../app/utils/reports';
import { COLORS } from '../app/utils/theme';
import FinancialYearBar, { useFinancialYear } from '../components/FinancialYear';
import { isPastYear } from '../lib/financialYear';

const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const money = (n) => `₹ ${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// Cards are grouped so each bar compares like with like (the longest bar in a group is 100%)
const GROUPS = [
  {
    title: 'Trading',
    items: [
      { key: 'sales', label: 'Total Sales', hint: 'Net of returns', tint: COLORS.green, bg: COLORS.greenBg },
      { key: 'purchases', label: 'Total Purchases', hint: 'Net of returns', tint: COLORS.blue, bg: '#E8EEFB' },
    ],
  },
  {
    title: 'Money',
    items: [
      { key: 'received', label: 'Received from Buyers', tint: COLORS.green, bg: COLORS.greenBg },
      { key: 'paid', label: 'Paid to Sellers', tint: COLORS.purple, bg: COLORS.purpleBg },
      { key: 'expenses', label: 'Expenses', tint: COLORS.red, bg: '#FDECEC' },
    ],
  },
  {
    title: 'Pending on these bills',
    items: [
      { key: 'toCollect', label: 'To Collect from Buyers', tint: COLORS.orange, bg: COLORS.orangeBg },
      { key: 'toPay', label: 'To Pay Sellers', tint: COLORS.red, bg: '#FDECEC' },
    ],
  },
];

export default function ReportsScreen({ navigation = null, onBack }) {
  const { year } = useFinancialYear();
  const [chosenPeriod, setPeriod] = useState('month');
  // Today, this week and this month are never in a year that is over: show the whole year
  const period = isPastYear(year) ? 'year' : chosenPeriod;
  const [source, setSource] = useState(null); // every record the report is built from

  // Loads on every open, so anything saved moments ago is counted
  useEffect(() => {
    let isMounted = true;
    (async () => {
      const [invoices, payments, journals, transfers, expenses] = await Promise.all([
        dataStore.invoices.getAll(),
        dataStore.payments.getAll(),
        dataStore.journals.getAll(),
        dataStore.transfers.getAll(),
        dataStore.expenses.getAll(),
      ]);
      if (isMounted) setSource({ invoices, payments, journals, transfers, expenses });
    })();
    return () => { isMounted = false; };
  }, []);

  const report = useMemo(
    () => (source ? buildReport({ ...source, range: periodRange(period, year) }) : null),
    [source, period, year],
  );

  const handleBack = () => {
    if (onBack) return onBack();
    if (navigation) navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.headerRow}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Reports</Text>
        <View style={styles.backButton} />
      </View>

      <FinancialYearBar onChange={() => setPeriod('year')} />

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.periodRow}>
          {PERIODS.filter((p) => p.key === 'year' || !isPastYear(year)).map((p) => (
            <TouchableOpacity
              key={p.key}
              style={[styles.periodChip, period === p.key ? styles.periodChipActive : null]}
              onPress={() => setPeriod(p.key)}
            >
              <Text style={[styles.periodText, period === p.key ? styles.periodTextActive : null]}>{p.key === 'year' ? periodLabel('year', year) : p.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {!report ? (
          <Text style={styles.emptyText}>Loading…</Text>
        ) : (
          <Appear>
            {GROUPS.map((group) => {
              const max = Math.max(...group.items.map((i) => report.totals[i.key]), 0);
              return (
                <View key={group.title}>
                  <Text style={styles.groupTitle}>{group.title}</Text>
                  {group.items.map((item, i) => {
                    const value = report.totals[item.key];
                    const pct = max > 0 ? Math.max(Math.round((value / max) * 100), value > 0 ? 2 : 0) : 0;
                    return (
                      <View key={item.key} style={styles.summaryCard}>
                        <View style={styles.summaryTopRow}>
                          <View>
                            <Text style={styles.summaryLabel}>{item.label}</Text>
                            {item.hint ? <Text style={styles.summaryHint}>{item.hint}</Text> : null}
                          </View>
                          <CountUp style={[styles.summaryValue, { color: item.tint }]} value={value} format={money} />
                        </View>
                        <View style={[styles.barTrack, { backgroundColor: item.bg }]}>
                          <GrowBar pct={pct} delay={200 + i * 120} style={[styles.barFill, { backgroundColor: item.tint }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })}

            <Text style={styles.sectionTitle}>Top Parties by Volume</Text>
            {report.topParties.length === 0 ? (
              <Text style={styles.emptyText}>No sales or purchases in this period</Text>
            ) : (
              report.topParties.map((party, index) => (
                <View key={party.name} style={styles.partyRow}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{index + 1}</Text>
                  </View>
                  <View style={styles.partyInfo}>
                    <Text style={styles.partyName} numberOfLines={1}>{party.name}</Text>
                    <Text style={styles.partySplit} numberOfLines={1}>
                      {[party.sales ? `Sales ${money(party.sales)}` : '', party.purchases ? `Purchases ${money(party.purchases)}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <Text style={styles.partyAmount}>{money(party.total)}</Text>
                </View>
              ))
            )}
          </Appear>
        )}
      </ScrollView>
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
  periodRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, marginBottom: 20 },
  periodChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 10,
  },
  periodChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  periodText: { fontSize: 13, color: COLORS.navy, fontWeight: '500' },
  periodTextActive: { color: COLORS.white },
  summaryCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  summaryTopRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  summaryLabel: { fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  summaryHint: { fontSize: 11, color: COLORS.lightGray, marginTop: 2 },
  groupTitle: { fontSize: 12, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', marginBottom: 8, marginTop: 4 },
  emptyText: { textAlign: 'center', color: COLORS.gray, marginTop: 16, marginBottom: 16 },
  partyInfo: { flex: 1, marginRight: 8 },
  partySplit: { fontSize: 11, color: COLORS.gray, marginTop: 2 },
  summaryValue: { fontSize: 15, fontWeight: '700' },
  barTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy, marginTop: 12, marginBottom: 12 },
  partyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rankText: { fontSize: 12, fontWeight: '700', color: COLORS.navy },
  partyName: { fontSize: 14, color: COLORS.navy, fontWeight: '600' },
  partyAmount: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
});