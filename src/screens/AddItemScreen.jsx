import { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { ScrollView, TouchableOpacity } from '../components/motion';
import { COLORS } from '../app/utils/theme';
import { validateRequired } from '../app/utils/validators';
import DropdownField from '../components/DropdownField';
import { DEFAULT_UNIT, MAX_UNIT_LENGTH, distinct, groupsOf, unitsOf, useItemList } from '../lib/itemList';

// Adds an item, or edits `initialItem`: { group, name, colors, unit, rate }
export default function AddItemScreen({ initialItem = null, onBack, onSave }) {
  const [group, setGroup] = useState(initialItem?.group || '');
  const [name, setName] = useState(initialItem?.name || '');
  const [colors, setColors] = useState((initialItem?.colors || []).join(', '));
  const [unit, setUnit] = useState(initialItem?.unit || DEFAULT_UNIT);
  const [rate, setRate] = useState(initialItem?.rate ? String(initialItem.rate) : '');
  const [errors, setErrors] = useState({});
  const items = useItemList();

  const clearError = (field) => setErrors((e) => ({ ...e, [field]: '' }));

  const handleSave = () => {
    const next = {
      group: validateRequired(group, 'Item group'),
      name: validateRequired(name, 'Item name'),
      unit: unit.trim().length > MAX_UNIT_LENGTH ? `At most ${MAX_UNIT_LENGTH} letters` : '',
      rate: rate && !/^\d+(\.\d+)?$/.test(rate) ? 'Enter a valid rate' : '',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    onSave({ group: group.trim(), name: name.trim(), colors: distinct(colors.split(',')), unit: unit.trim(), rate: Number(rate) || 0 });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{initialItem ? 'Edit Item' : 'Add Item'}</Text>
          <View style={styles.backButton} />
        </View>

        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Item Group</Text>
          <DropdownField
            value={group}
            options={distinct([...groupsOf(items), group])}
            allowCustom
            title="Select Item Group"
            placeholder="Select or type a group"
            searchPlaceholder="Search or type a new group"
            error={errors.group}
            onSelect={(v) => { setGroup(v); clearError('group'); }}
          />
          {errors.group ? <Text style={styles.errorText}>{errors.group}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Item Name</Text>
          <View style={[styles.inputRow, errors.name ? styles.inputRowError : null]}>
            <TextInput
              style={styles.input}
              placeholder="e.g. Cotton Shirt"
              placeholderTextColor={COLORS.lightGray}
              maxLength={200}
              value={name}
              onChangeText={(t) => { setName(t); clearError('name'); }}
            />
          </View>
          {errors.name ? <Text style={styles.errorText}>{errors.name}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Colours (optional)</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="e.g. Red, Blue, White"
              placeholderTextColor={COLORS.lightGray}
              value={colors}
              onChangeText={setColors}
            />
          </View>
          <Text style={styles.hint}>Separate colours with a comma.</Text>

          <Text style={[styles.label, styles.labelSpacing]}>Unit</Text>
          <DropdownField
            value={unit}
            options={distinct([...unitsOf(items), unit])}
            allowCustom
            title="Select Unit"
            searchPlaceholder="Search or type a new unit"
            error={errors.unit}
            onSelect={(v) => { setUnit(v); clearError('unit'); }}
          />
          {errors.unit ? <Text style={styles.errorText}>{errors.unit}</Text> : null}

          <Text style={[styles.label, styles.labelSpacing]}>Rate (₹ / {unit}, optional)</Text>
          <View style={[styles.inputRow, errors.rate ? styles.inputRowError : null]}>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="decimal-pad"
              value={rate}
              onChangeText={(t) => { setRate(t.replace(/[^0-9.]/g, '')); clearError('rate'); }}
            />
          </View>
          {errors.rate ? <Text style={styles.errorText}>{errors.rate}</Text> : null}
          <Text style={styles.hint}>Filled in on orders and invoices; you can change it there.</Text>

          <TouchableOpacity style={styles.saveButton} activeOpacity={0.85} onPress={handleSave}>
            <Text style={styles.saveText}>{initialItem ? 'Save Changes' : 'Save Item'}</Text>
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
  hint: { fontSize: 12, color: COLORS.gray, marginTop: 6 },
  input: { flex: 1, fontSize: 15, color: COLORS.navy },
  errorText: { fontSize: 12, color: COLORS.red, marginTop: 6 },
  saveButton: {
    backgroundColor: COLORS.navy,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 28,
  },
  saveText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
});
