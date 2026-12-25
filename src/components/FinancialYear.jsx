import { createContext, useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ZoomIn } from 'react-native-reanimated';
import { COLORS } from '../app/utils/theme';
import { ALL_YEARS, currentYear, yearLabel, yearOptions } from '../lib/financialYear';
import { AnimatedPressable, TouchableOpacity } from './motion';

// The financial year chosen for the whole app: { year, setYear }. Provided in src/app/index.jsx.
export const FinancialYearContext = createContext({ year: ALL_YEARS, setYear: () => {} });
export const useFinancialYear = () => useContext(FinancialYearContext);

export function FinancialYearSheet({ visible, onClose, onChange }) {
  const { year, setYear } = useFinancialYear();
  const choose = (next) => {
    setYear(next);
    if (onChange) onChange(next);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <AnimatedPressable entering={ZoomIn.duration(220)} style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>Financial year</Text>
          <Text style={styles.note}>1 April to 31 March</Text>
          {yearOptions().map((option) => {
            const selected = option === year;
            return (
              <TouchableOpacity
                key={yearLabel(option)}
                style={[styles.option, selected ? styles.optionOn : null]}
                onPress={() => choose(option)}
              >
                <Text style={[styles.optionText, selected ? styles.optionTextOn : null]}>
                  {yearLabel(option)}{option === currentYear() ? '  (current)' : ''}
                </Text>
                {selected ? <Text style={styles.optionTextOn}>✓</Text> : null}
              </TouchableOpacity>
            );
          })}
        </AnimatedPressable>
      </Pressable>
    </Modal>
  );
}

// "Financial year   2026-27 ⌄": sits at the top of every screen that follows the chosen year
export default function FinancialYearBar({ onChange, style }) {
  const { year } = useFinancialYear();
  const [open, setOpen] = useState(false);

  return (
    <View style={[styles.bar, style]}>
      <Text style={styles.barLabel}>Financial year</Text>
      <TouchableOpacity
        style={styles.pill}
        activeOpacity={0.7}
        accessibilityLabel={`Financial year ${yearLabel(year)}, change`}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={() => setOpen(true)}
      >
        <Text style={styles.pillText}>{yearLabel(year)}  ⌄</Text>
      </TouchableOpacity>
      <FinancialYearSheet visible={open} onClose={() => setOpen(false)} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  barLabel: { fontSize: 13, color: COLORS.gray },
  pill: { backgroundColor: '#EEF2FF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  pillText: { fontSize: 13, fontWeight: '700', color: COLORS.blue },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', paddingHorizontal: 24 },
  card: { backgroundColor: COLORS.white, borderRadius: 18, padding: 18 },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.navy },
  note: { fontSize: 12, color: COLORS.gray, marginTop: 2, marginBottom: 10 },
  option: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 12, borderRadius: 10 },
  optionOn: { backgroundColor: '#EEF2FF' },
  optionText: { fontSize: 15, color: COLORS.navy },
  optionTextOn: { fontSize: 15, fontWeight: '700', color: COLORS.blue },
});
