import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';

const COLORS = {
  navy: '#1B2559',
  white: '#FFFFFF',
  gray: '#6B7280',
  lightGray: '#9CA3AF',
  border: '#E5E7EB',
  blue: '#3B5BDB',
  bg: '#FFFFFF',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen({ navigation = null, onBack, onLogin, onGoogleSignIn, onSignUp }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({ email: '', password: '', form: '' });
  const [busy, setBusy] = useState(false);

  const handleBack = () => {
    if (onBack) return onBack();
    if (navigation) navigation.goBack();
  };

  const handleEmailChange = (text) => {
    setEmail(text);
    if (errors.email || errors.form) setErrors((e) => ({ ...e, email: '', form: '' }));
  };

  const handlePasswordChange = (text) => {
    setPassword(text);
    if (errors.password || errors.form) setErrors((e) => ({ ...e, password: '', form: '' }));
  };

  const handleLogin = async () => {
    if (busy) return;
    const next = { email: '', password: '', form: '' };
    const trimmedEmail = email.trim();
    if (!trimmedEmail) next.email = 'Email address is required';
    else if (!EMAIL_REGEX.test(trimmedEmail)) next.email = 'Enter a valid email address';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    if (next.email || next.password || !onLogin) return;
    setBusy(true);
    try {
      await onLogin(trimmedEmail, password);
    } catch (e) {
      setErrors((prev) => ({ ...prev, form: e.message || String(e) }));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = () => {
    if (onGoogleSignIn) onGoogleSignIn();
  };

  const handleSignUp = () => {
    if (onSignUp) onSignUp();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          {/* Back button */}
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          {/* Heading */}
          <Text style={styles.title}>Welcome Back! 👋</Text>
          <Text style={styles.subtitle}>Login to your account</Text>

          {/* Email */}
          <Text style={styles.label}>Email Address</Text>
          <View style={[styles.inputRow, errors.email ? styles.inputRowError : null]}>
            <Text style={styles.iconText}>✉️</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter email address"
              placeholderTextColor={COLORS.lightGray}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="username"
              value={email}
              onChangeText={handleEmailChange}
            />
          </View>
          {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : <View style={styles.fieldGap} />}

          {/* Password */}
          <Text style={styles.label}>Password</Text>
          <View style={[styles.inputRow, errors.password ? styles.inputRowError : null]}>
            <Text style={styles.iconText}>🔒</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter password"
              placeholderTextColor={COLORS.lightGray}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              value={password}
              onChangeText={handlePasswordChange}
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
              <Text style={styles.showText}>{showPassword ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
          {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : <View style={styles.fieldGap} />}
          {errors.form ? <Text style={styles.errorText}>{errors.form}</Text> : null}

          {/* Login button */}
          <TouchableOpacity
            style={styles.loginButton}
            activeOpacity={0.85}
            onPress={handleLogin}
            disabled={busy}
          >
            {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.loginText}>Login</Text>}
          </TouchableOpacity>

          {/* OR divider */}
          <View style={styles.orRow}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>OR</Text>
            <View style={styles.orLine} />
          </View>

          {/* Google button */}
          <TouchableOpacity
            style={styles.googleButton}
            activeOpacity={0.7}
            onPress={handleGoogleSignIn}
          >
            <Text style={styles.googleG}>G</Text>
            <Text style={styles.googleText}>Continue with Google</Text>
          </TouchableOpacity>

          <View style={styles.spacer} />

          {/* Sign up link */}
          <View style={styles.signUpRow}>
            <Text style={styles.signUpText}>Don't have an account? </Text>
            <TouchableOpacity onPress={handleSignUp}>
              <Text style={styles.signUpLink}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    marginBottom: 12,
  },
  backArrow: {
    fontSize: 22,
    color: COLORS.navy,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.navy,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 28,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.navy,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 6,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    marginBottom: 14,
  },
  fieldGap: {
    height: 14,
  },
  iconText: {
    fontSize: 16,
    marginRight: 10,
  },
  showText: {
    fontSize: 13,
    color: COLORS.blue,
    fontWeight: '600',
    marginLeft: 8,
  },
  inputRowError: {
    borderColor: '#DC2626',
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.navy,
  },
  loginButton: {
    backgroundColor: COLORS.navy,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 24,
  },
  loginText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  orText: {
    marginHorizontal: 12,
    color: COLORS.gray,
    fontSize: 13,
    fontWeight: '500',
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 15,
  },
  googleG: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4285F4',
    marginRight: 8,
  },
  googleText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.navy,
  },
  spacer: {
    flex: 1,
  },
  signUpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 24,
  },
  signUpText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  signUpLink: {
    fontSize: 14,
    color: COLORS.blue,
    fontWeight: '600',
  },
});