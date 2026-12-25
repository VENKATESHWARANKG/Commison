import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { FlatList, TouchableOpacity } from '../components/motion';
import { COLORS } from '../app/utils/theme';
import { inYear } from '../app/utils/periods';
import FinancialYearBar, { useFinancialYear } from '../components/FinancialYear';
import { yearLabel } from '../lib/financialYear';
import { dataStore } from '../app/utils/dataStore';


function StatusPill({ status }) {
  const delivered = status === 'Delivered';
  return (
    <View style={[styles.pill, delivered ? styles.pillDelivered : styles.pillTransit]}>
      <Text style={[styles.pillText, delivered ? styles.pillTextDelivered : styles.pillTextTransit]}>
        {status}
      </Text>
    </View>
  );
}

// LRs are loaded from the database (shipment table) every time this screen opens
export default function ViewLRsScreen({ navigation = null, onBack, onLRPress, onAddLR }) {
  const { year } = useFinancialYear();
  const [lrs, setLrs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const rows = await dataStore.lrs.getAll();
      if (isMounted) {
        setLrs(rows);
        setLoading(false);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  const showLR = (item) => {
    if (onLRPress) return onLRPress(item);
    const lines = [
      `${item.from} → ${item.to}`,
      item.transporter ? `Transporter: ${item.transporter}` : '',
      item.vehicleNumber ? `Vehicle: ${item.vehicleNumber}` : '',
      item.packages ? `Packages: ${item.packages}` : '',
      item.freight ? `Freight: ₹ ${Number(item.freight).toLocaleString('en-IN')}` : '',
      item.invoices.length ? `Invoices: ${item.invoices.join(', ')}` : '',
      item.notes ? `Notes: ${item.notes}` : '',
    ].filter(Boolean);
    Alert.alert(`${item.id} · ${item.status}`, lines.join('\n'), [
      { text: 'Close', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await dataStore.lrs.remove(item.id);
            setLrs((prev) => prev.filter((l) => l.id !== item.id));
          } catch (e) {
            Alert.alert('Could not delete', e.message || String(e));
          }
        },
      },
    ]);
  };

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
        <Text style={styles.headerTitle}>{"LR's (Lorry Receipts)"}</Text>
        <TouchableOpacity onPress={onAddLR} style={styles.backButton}>
          <Text style={styles.addIcon}>➕</Text>
        </TouchableOpacity>
      </View>

      <FinancialYearBar />

      <FlatList
        data={lrs.filter((lr) => inYear(lr, year))}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.lrRow}
            activeOpacity={0.7}
            onPress={() => showLR(item)}
          >
            <View style={styles.lrTopRow}>
              <Text style={styles.lrId}>{item.id}</Text>
              <StatusPill status={item.status} />
            </View>
            <Text style={styles.transporterText}>
              {[item.transporter, item.vehicleNumber].filter(Boolean).join(' · ') || 'No transporter'}
            </Text>
            {item.invoices.length ? <Text style={styles.invoicesText}>Invoices: {item.invoices.join(', ')}</Text> : null}
            <View style={styles.routeRow}>
              <Text style={styles.routeText}>{item.from}</Text>
              <Text style={styles.routeArrow}>→</Text>
              <Text style={styles.routeText}>{item.to}</Text>
              <Text style={styles.dateText}>{item.date}</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          loading ? <ActivityIndicator style={{ marginTop: 32 }} color={COLORS.navy} /> : <Text style={styles.emptyText}>{`No LR's found · ${yearLabel(year)}. Tap ➕ to add one.`}</Text>
        }
      />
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
  headerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  listContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
  lrRow: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  lrTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  lrId: { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  transporterText: { fontSize: 13, color: COLORS.gray, marginBottom: 10 },
  invoicesText: { fontSize: 12, color: COLORS.navy, marginTop: -4, marginBottom: 10 },
  routeRow: { flexDirection: 'row', alignItems: 'center' },
  routeText: { fontSize: 13, color: COLORS.navy, fontWeight: '600' },
  routeArrow: { fontSize: 13, color: COLORS.lightGray, marginHorizontal: 8 },
  dateText: { fontSize: 11, color: COLORS.lightGray, marginLeft: 'auto' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  pillDelivered: { backgroundColor: COLORS.greenBg },
  pillTransit: { backgroundColor: COLORS.orangeBg },
  pillText: { fontSize: 11, fontWeight: '700' },
  pillTextDelivered: { color: COLORS.green },
  pillTextTransit: { color: COLORS.orange },
  emptyText: { textAlign: 'center', color: COLORS.gray, marginTop: 40 },
});