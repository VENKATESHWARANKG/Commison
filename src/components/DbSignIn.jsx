// Email + password sign-in to the Supabase database (Authentication → Users in the Supabase dashboard).
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../app/utils/theme';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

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

export default function DbSignIn({ onSignedIn, title = 'Sign in to your business data' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!isSupabaseConfigured) return <DbNotConfigured />;

  const run = async (mode) => {
    if (!email.trim() || !password) return setMessage('Enter your email and password');
    setBusy(true);
    setMessage('');
    const fn = mode === 'signup' ? supabase.auth.signUp : supabase.auth.signInWithPassword;
    const { data, error } = await fn.call(supabase.auth, { email: email.trim(), password });
    setBusy(false);
    if (error) return setMessage(error.message);
    if (data.session) onSignedIn && onSignedIn(data.session);
    else setMessage('Account created. Confirm the email Supabase sent you, then sign in.');
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>Invoices, parties and payments are saved in your Supabase database.</Text>
      <TextInput style={styles.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} placeholderTextColor={COLORS.lightGray} />
      <TextInput style={styles.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} placeholderTextColor={COLORS.lightGray} />
      {message ? <Text style={styles.error}>{message}</Text> : null}
      <TouchableOpacity style={styles.primary} disabled={busy} onPress={() => run('signin')}>
        {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.primaryText}>Sign in</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={styles.link} disabled={busy} onPress={() => run('signup')}>
        <Text style={styles.linkText}>Create account</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 16, backgroundColor: COLORS.white },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 6 },
  hint: { fontSize: 12, color: COLORS.gray, lineHeight: 18 },
  error: { fontSize: 12, color: COLORS.red, marginTop: 8 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: COLORS.navy, marginTop: 10 },
  primary: { backgroundColor: COLORS.navy, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
  primaryText: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  link: { alignItems: 'center', paddingVertical: 12 },
  linkText: { color: COLORS.blue, fontWeight: '600' },
});
