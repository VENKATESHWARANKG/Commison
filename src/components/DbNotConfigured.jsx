// Shown when the Supabase URL / key are missing. Login itself is mobile number + OTP (src/lib/phoneAuth.js).
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../app/utils/theme';

export function DbNotConfigured() {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Database not connected</Text>
      <Text style={styles.hint}>
        Copy .env.example to .env.local, fill in your Supabase project URL and publishable key, then restart the
        dev server (npx expo start).
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 16, backgroundColor: COLORS.white },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 6 },
  hint: { fontSize: 12, color: COLORS.gray, lineHeight: 18 },
});
