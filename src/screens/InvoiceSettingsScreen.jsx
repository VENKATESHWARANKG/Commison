import { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, Switch, Text, View } from 'react-native';
import { COLORS } from '../app/utils/theme';
import InvoiceOptions from '../components/InvoiceOptions';
import { ScrollView, TouchableOpacity } from '../components/motion';
import { enabledTypes } from '../lib/invoiceSettings';

// The options each type of invoice (or order) starts with; used for Invoice Settings and Order Settings.
// types: [{ value, label }]; formName: the screen that offers them; noun: 'invoice' | 'order'. Every change is saved right away through onChange.
export default function InvoiceSettingsScreen({ title, types, formName, noun, settings, onChange, onBack }) {
  const [type, setType] = useState(types[0].value);
  const { enabled } = settings[type];
  const isLastOn = enabled && enabledTypes(settings, types).length === 1; // the form needs at least one type
  const change = (patch) => onChange({ ...settings, [type]: { ...settings[type], ...patch } });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onBack} style={styles.backButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.backButton} />
      </View>

      <View style={styles.tabs}>
        {types.map((t) => {
          const on = t.value === type;
          return (
            <TouchableOpacity key={t.value} style={[styles.tab, on ? styles.tabOn : null]} activeOpacity={0.7} onPress={() => setType(t.value)}>
              <Text style={[styles.tabText, on ? styles.tabTextOn : null, settings[t.value].enabled ? null : styles.tabTextOff]}>{t.value.replace(/ (Order|Goods)$/, '')}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.switchLabel}>Show {type} in {formName}</Text>
            <Text style={styles.note}>
              {isLastOn ? 'At least one type must stay on.' : enabled ? 'Switch off if you never use this type.' : `Off: not offered in ${formName}. Saved ${noun}s are not affected.`}
            </Text>
          </View>
          <Switch
            accessibilityLabel={`Show ${type} in ${formName}`}
            value={enabled}
            disabled={isLastOn}
            onValueChange={(v) => change({ enabled: v })}
            trackColor={{ false: COLORS.border, true: COLORS.blue }}
            thumbColor={COLORS.white}
          />
        </View>
        {enabled ? (
          <>
            <Text style={[styles.note, styles.optionsNote]}>Every new {type.toLowerCase()} starts with these choices. Changes are saved automatically.</Text>
            <InvoiceOptions type={type} value={settings[type]} onChange={change} />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.white },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backArrow: { fontSize: 22, color: COLORS.navy },
  headerTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  tabs: { flexDirection: 'row', marginHorizontal: 20, marginTop: 4, padding: 4, borderRadius: 12, backgroundColor: COLORS.bg },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  tabOn: { backgroundColor: COLORS.navy },
  tabText: { fontSize: 13, fontWeight: '600', color: COLORS.gray },
  tabTextOn: { color: COLORS.white },
  tabTextOff: { textDecorationLine: 'line-through', opacity: 0.6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 14 },
  switchText: { flex: 1, marginRight: 12 },
  switchLabel: { fontSize: 14, fontWeight: '700', color: COLORS.navy, marginBottom: 2 },
  optionsNote: { marginTop: 14 },
  container: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32 },
  note: { fontSize: 13, color: COLORS.gray },
});
