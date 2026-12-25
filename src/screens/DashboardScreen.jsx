import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
import { AnimatedPressable, CountUp, PopIn, ScrollView, TouchableOpacity } from '../components/motion';
import { ZoomIn } from 'react-native-reanimated';
import BottomTabBar from '../components/BottomTabBar';
import { dataStore } from '../app/utils/dataStore';
import { summarizeInvoices, getSide } from '../app/utils/invoiceHelpers';
import { PERIOD_OPTIONS, periodRange, periodLabel, inRange, inYear } from '../app/utils/periods';
import DateField from '../components/DateField';
import FinancialYearBar, { useFinancialYear } from '../components/FinancialYear';
import { isPastYear } from '../lib/financialYear';

const COLORS = {
  navy: '#1B2559',
  navyDark: '#141B3C',
  white: '#FFFFFF',
  gray: '#6B7280',
  lightGray: '#9CA3AF',
  border: '#E5E7EB',
  blue: '#3B5BDB',
  bg: '#F5F6FA',
  green: '#22C55E',
  greenBg: '#E9F9EF',
  orange: '#F97316',
  orangeBg: '#FFF3E8',
  purpleBg: '#F1EEFB',
  purple: '#7C5CFC',
  red: '#DC2626',
};

const round2 = (n) => Math.round(n * 100) / 100;
const money = (n) => `₹ ${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;


const QUICK_ACTIONS = [
  { key: 'createInvoice', label: 'Create Invoice', emoji: '🧾', bg: COLORS.greenBg, tint: COLORS.green },
  { key: 'createLedger', label: 'Create Ledger', emoji: '📒', bg: COLORS.purpleBg, tint: COLORS.purple },
  { key: 'createPayment', label: 'Create Payment', emoji: '💳', bg: COLORS.orangeBg, tint: COLORS.orange },
  { key: 'viewPayments', label: 'View Payment', emoji: '📥', bg: COLORS.purpleBg, tint: COLORS.purple },
  { key: 'viewInvoices', label: 'View Invoice', emoji: '📄', bg: '#E8EEFB', tint: COLORS.blue },
  { key: 'viewReturns', label: 'View Return', emoji: '↩️', bg: COLORS.greenBg, tint: COLORS.green },
];

const RECENT_LIMIT = 5;

// A saved invoice (summarized with its payments/returns) as one row of the Recent Invoices list
function toRecentRow(s) {
  return {
    id: s.id,
    name: getSide(s) === 'transfer' ? `${s.seller} → ${s.buyer}` : s.party || `Cash · ${s.account || 'Cash'}`,
    status: s.balance <= 0 ? 'Paid' : 'Pending',
    amount: `₹ ${(Number(s.gross) || 0).toLocaleString('en-IN')}`,
    date: s.date,
    createdAt: s.createdAt || '',
  };
}

function StatusBadge({ status }) {
  const isPaid = status === 'Paid';
  return (
    <View style={[styles.badge, isPaid ? styles.badgePaid : styles.badgePending]}>
      <Text style={[styles.badgeText, isPaid ? styles.badgeTextPaid : styles.badgeTextPending]}>
        {status}
      </Text>
    </View>
  );
}

export default function DashboardScreen({
  navigation = null,
  userName = 'Venkatesh',
  onMenuPress,
  onNotificationPress,
  onQuickAction,
  onViewAllInvoices,
  onInvoicePress,
  onTabPress,
}) {
  const [summaries, setSummaries] = useState([]); // every saved invoice, with its payments/returns applied

  // Business Summary period: 'today' | 'week' | 'month' | 'year' | 'custom'
  const [chosenPeriod, setPeriod] = useState('today');
  const { year } = useFinancialYear();
  // Today, this week and this month are never in a year that is over: show the whole year
  const period = isPastYear(year) && chosenPeriod !== 'custom' ? 'year' : chosenPeriod;
  const [customFrom, setCustomFrom] = useState(null);
  const [customTo, setCustomTo] = useState(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [draftFrom, setDraftFrom] = useState(null); // custom dates being chosen in the picker
  const [draftTo, setDraftTo] = useState(null);
  const [showCustom, setShowCustom] = useState(false);
  const [customError, setCustomError] = useState('');

  // Loads on every mount, so an invoice created moments ago shows up when you come back here
  useEffect(() => {
    let isMounted = true;
    (async () => {
      const [records, payments, journals, transfers] = await Promise.all([
        dataStore.invoices.getAll(),
        dataStore.payments.getAll(),
        dataStore.journals.getAll(),
        dataStore.transfers.getAll(),
      ]);
      if (!isMounted) return;
      setSummaries(summarizeInvoices(records, payments, journals, transfers));
    })();
    return () => { isMounted = false; };
  }, []);

  const recentInvoices = useMemo(() => {
    const rows = summaries.filter((inv) => inYear(inv, year)).map(toRecentRow);
    rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))); // newest first
    return rows.slice(0, RECENT_LIMIT);
  }, [summaries, year]);

  // Sales = invoices to buyers (Sales and Transfer Goods) dated in the period, less their returns.
  // Pending = what those buyers still owe on them.
  const totals = useMemo(() => {
    const range = periodRange(period, year, customFrom, customTo);
    let sales = 0;
    let pending = 0;
    summaries.forEach((inv) => {
      const side = getSide(inv);
      if ((side !== 'sales' && side !== 'transfer') || !inRange(inv, range)) return;
      sales += Math.max((Number(inv.gross) || 0) - (Number(inv.returned) || 0), 0);
      pending += side === 'transfer' ? Number(inv.balanceIn) || 0 : Number(inv.balance) || 0;
    });
    return { sales: round2(sales), pending: round2(pending) };
  }, [summaries, period, year, customFrom, customTo]);

  const summaryCards = [
    { key: 'sales', label: 'Total Sales', value: totals.sales, emoji: '💰', bg: COLORS.greenBg, tint: COLORS.green },
    // Commission isn't recorded anywhere in the app yet, so there is nothing to total
    { key: 'commission', label: 'Commission', value: '—', emoji: '🎯', bg: COLORS.purpleBg, tint: COLORS.purple },
    { key: 'pending', label: 'Pending Payments', value: totals.pending, emoji: '⏳', bg: COLORS.orangeBg, tint: COLORS.orange },
  ];

  const openPicker = () => {
    setDraftFrom(customFrom);
    setDraftTo(customTo);
    setShowCustom(period === 'custom');
    setCustomError('');
    setPickerVisible(true);
  };

  const choosePeriod = (key) => {
    if (key === 'custom') {
      setShowCustom(true);
      return;
    }
    setPeriod(key);
    setPickerVisible(false);
  };

  const applyCustom = () => {
    if (!draftFrom || !draftTo) {
      setCustomError('Choose both a start and an end date');
      return;
    }
    if (draftFrom > draftTo) {
      setCustomError('The start date must be on or before the end date');
      return;
    }
    setCustomFrom(draftFrom);
    setCustomTo(draftTo);
    setPeriod('custom');
    setPickerVisible(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.navy} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onMenuPress} style={styles.headerIconButton}>
          <Text style={styles.headerIcon}>☰</Text>
        </TouchableOpacity>

        <View style={styles.greetingWrap}>
          <Text style={styles.greetingText}>Good Morning,</Text>
          <Text style={styles.userName}>{userName} 👋</Text>
        </View>

        <TouchableOpacity onPress={onNotificationPress} style={styles.headerIconButton}>
          <Text style={styles.headerIcon}>🔔</Text>
          <View style={styles.notificationDot} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <FinancialYearBar style={styles.yearBar} onChange={() => setPeriod('year')} />

        {/* Business Summary */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Business Summary</Text>
          <TouchableOpacity style={styles.todayPill} onPress={openPicker}>
            <Text style={styles.todayText}>{periodLabel(period, year, customFrom, customTo)} ⌄</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.summaryRow}>
          {summaryCards.map((card) => (
            <View key={card.key} style={styles.summaryCard}>
              <View style={[styles.summaryIconWrap, { backgroundColor: card.bg }]}>
                <Text style={styles.summaryIconEmoji}>{card.emoji}</Text>
              </View>
              {typeof card.value === 'number'
                ? <CountUp style={styles.summaryValue} value={card.value} format={money} />
                : <Text style={styles.summaryValue}>{card.value}</Text>}
              <Text style={styles.summaryLabel}>{card.label}</Text>
            </View>
          ))}
        </View>

        {/* Quick Actions */}
        <Text style={[styles.sectionTitle, styles.sectionSpacing]}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {QUICK_ACTIONS.map((action, i) => (
            <TouchableOpacity
              key={action.key}
              style={styles.actionCard}
              activeOpacity={0.7}
              onPress={() => onQuickAction && onQuickAction(action.key)}
            >
              <PopIn delay={200 + i * 60} style={[styles.actionIconWrap, { backgroundColor: action.bg }]}>
                <Text style={styles.actionIconEmoji}>{action.emoji}</Text>
              </PopIn>
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Invoices */}
        <View style={[styles.sectionRow, styles.sectionSpacing]}>
          <Text style={styles.sectionTitle}>Recent Invoices</Text>
          <TouchableOpacity onPress={onViewAllInvoices}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        {recentInvoices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No invoices found · {periodLabel('year', year)}</Text>
          </View>
        ) : null}

        {recentInvoices.map((invoice) => (
          <TouchableOpacity
            key={invoice.id}
            style={styles.invoiceRow}
            activeOpacity={0.7}
            onPress={() => onInvoicePress && onInvoicePress(invoice)}
          >
            <View style={styles.invoiceLeft}>
              <Text style={styles.invoiceId}>{invoice.id}</Text>
              <Text style={styles.invoiceName}>{invoice.name}</Text>
            </View>
            <StatusBadge status={invoice.status} />
            <View style={styles.invoiceRight}>
              <Text style={styles.invoiceAmount}>{invoice.amount}</Text>
              <Text style={styles.invoiceDate}>{invoice.date}</Text>
            </View>
          </TouchableOpacity>
        ))}

        <View style={{ height: 12 }} />
      </ScrollView>

      {/* Business Summary period picker */}
      <Modal visible={pickerVisible} transparent animationType="fade" onRequestClose={() => setPickerVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setPickerVisible(false)}>
          <AnimatedPressable entering={ZoomIn.duration(220)} style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Show summary for</Text>
            {PERIOD_OPTIONS.filter((opt) => !isPastYear(year) || opt.key === 'year' || opt.key === 'custom').map((opt) => {
              const selected = opt.key === 'custom' ? showCustom : !showCustom && period === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.periodOption, selected ? styles.periodOptionSelected : null]}
                  onPress={() => choosePeriod(opt.key)}
                >
                  <Text style={[styles.periodOptionText, selected ? styles.periodOptionTextSelected : null]}>{opt.key === 'year' ? periodLabel('year', year) : opt.label}</Text>
                  {selected ? <Text style={styles.periodCheck}>✓</Text> : null}
                </TouchableOpacity>
              );
            })}

            {showCustom ? (
              <View style={styles.customWrap}>
                <Text style={styles.customLabel}>From</Text>
                <DateField
                  value={draftFrom}
                  onChange={(d) => { setDraftFrom(d); setCustomError(''); }}
                  placeholder="Start date"
                  maximumDate={new Date()}
                />
                <Text style={[styles.customLabel, styles.customLabelSpacing]}>To</Text>
                <DateField
                  value={draftTo}
                  onChange={(d) => { setDraftTo(d); setCustomError(''); }}
                  placeholder="End date"
                  minimumDate={draftFrom || undefined}
                  maximumDate={new Date()}
                />
                {customError ? <Text style={styles.customError}>{customError}</Text> : null}
                <TouchableOpacity style={styles.applyButton} onPress={applyCustom}>
                  <Text style={styles.applyText}>Apply</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </AnimatedPressable>
        </Pressable>
      </Modal>

      {/* Bottom tab bar */}
      <BottomTabBar activeTab="home" onTabPress={onTabPress} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 16 : 4,
    paddingBottom: 20,
    backgroundColor: COLORS.navy,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIcon: {
    fontSize: 20,
    color: COLORS.white,
  },
  notificationDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  greetingWrap: {
    flex: 1,
    alignItems: 'center',
  },
  greetingText: {
    fontSize: 12,
    color: '#C6CBEA',
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.white,
    marginTop: 2,
  },
  body: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  yearBar: { paddingHorizontal: 0, paddingTop: 0 },
  bodyContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.navy,
  },
  sectionSpacing: {
    marginTop: 24,
  },
  todayPill: {
    paddingHorizontal: 4,
  },
  todayText: {
    fontSize: 13,
    color: COLORS.lightGray,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 12,
    marginRight: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  summaryIconEmoji: {
    fontSize: 15,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 2,
  },
  summaryLabel: {
    fontSize: 11,
    color: COLORS.gray,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '31.5%',
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginBottom: 12,
  },
  actionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionIconEmoji: {
    fontSize: 18,
  },
  actionLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.navy,
    textAlign: 'center',
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.blue,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 18,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 12 },
  periodOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  periodOptionSelected: { backgroundColor: '#EEF2FF' },
  periodOptionText: { fontSize: 15, color: COLORS.navy },
  periodOptionTextSelected: { fontWeight: '700', color: COLORS.blue },
  periodCheck: { fontSize: 15, fontWeight: '700', color: COLORS.blue },
  customWrap: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.border },
  customLabel: { fontSize: 13, fontWeight: '600', color: COLORS.navy, marginBottom: 8 },
  customLabelSpacing: { marginTop: 12 },
  customError: { fontSize: 12, color: COLORS.red, marginTop: 8 },
  applyButton: {
    backgroundColor: COLORS.navy,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  applyText: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.gray,
    textAlign: 'center',
  },
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  invoiceLeft: {
    flex: 1.3,
  },
  invoiceId: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 2,
  },
  invoiceName: {
    fontSize: 12,
    color: COLORS.gray,
  },
  invoiceRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  invoiceAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 2,
  },
  invoiceDate: {
    fontSize: 11,
    color: COLORS.lightGray,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginHorizontal: 6,
  },
  badgePaid: {
    backgroundColor: COLORS.greenBg,
  },
  badgePending: {
    backgroundColor: COLORS.orangeBg,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextPaid: {
    color: COLORS.green,
  },
  badgeTextPending: {
    color: COLORS.orange,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 22 : 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
  },
  tabEmoji: {
    fontSize: 18,
    marginBottom: 2,
    opacity: 0.5,
  },
  tabEmojiActive: {
    opacity: 1,
  },
  tabLabel: {
    fontSize: 11,
    color: COLORS.lightGray,
  },
  tabLabelActive: {
    color: COLORS.blue,
    fontWeight: '700',
  },
});