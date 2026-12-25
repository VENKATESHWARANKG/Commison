import { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../app/utils/theme';
import BottomTabBar from '../components/BottomTabBar';
import { FinancialYearSheet, useFinancialYear } from '../components/FinancialYear';
import { ScrollView, TouchableOpacity } from '../components/motion';
import { yearLabel } from '../lib/financialYear';

const FORM_SETTINGS = [
  { key: 'invoiceSettings', label: 'Invoice Settings', description: 'Defaults for sales, purchase, return and transfer', emoji: '🧾' },
  { key: 'orderSettings', label: 'Order Settings', description: 'Defaults for sales, purchase and transfer orders', emoji: '📦' },
];

export default function SettingsScreen({ onSelect, onTabPress }) {
  const { year } = useFinancialYear();
  const [yearOpen, setYearOpen] = useState(false);
  const items = [
    { key: 'financialYear', label: 'Financial Year', description: `Showing ${yearLabel(year)} · April to March`, emoji: '📅', onPress: () => setYearOpen(true) },
    ...FORM_SETTINGS.map((item) => ({ ...item, onPress: () => onSelect(item.key) })),
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        {items.map((item) => (
          <TouchableOpacity key={item.key} style={styles.row} activeOpacity={0.7} onPress={item.onPress}>
            <View style={styles.iconWrap}>
              <Text style={styles.iconEmoji}>{item.emoji}</Text>
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>{item.label}</Text>
              <Text style={styles.rowDescription}>{item.description}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FinancialYearSheet visible={yearOpen} onClose={() => setYearOpen(false)} />
      <BottomTabBar activeTab="settings" onTabPress={onTabPress} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.white },
  headerRow: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: COLORS.navy },
  scroll: { flex: 1 },
  container: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 14, marginBottom: 10 },
  iconWrap: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.purpleBg, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  iconEmoji: { fontSize: 18 },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  rowDescription: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  chevron: { fontSize: 22, color: COLORS.lightGray, marginLeft: 10 },
});
