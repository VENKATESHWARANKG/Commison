import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../app/utils/theme';
import { describeOptions } from '../lib/invoiceSettings';
import InvoiceOptions from './InvoiceOptions';
import { TouchableOpacity } from './motion';

// One line saying which options this invoice / order uses; "Change" opens them, for this one only
export default function OptionsCard({ type, value, onChange, noun, settingsName }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.summary}>{describeOptions(type, value)}</Text>
        <TouchableOpacity onPress={() => setOpen((v) => !v)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={styles.link}>{open ? 'Done' : 'Change'}</Text>
        </TouchableOpacity>
      </View>
      {open ? (
        <>
          <Text style={styles.hint}>Changes here are for this {noun} only. Set your usual choices in Settings → {settingsName}.</Text>
          <InvoiceOptions type={type} value={value} onChange={onChange} oneInvoice />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12, padding: 14, borderRadius: 12, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center' },
  summary: { flex: 1, fontSize: 13, lineHeight: 19, color: COLORS.navy, marginRight: 12 },
  link: { fontSize: 13, fontWeight: '700', color: COLORS.blue },
  hint: { fontSize: 12, color: COLORS.gray, fontStyle: 'italic', marginTop: 6 },
});
